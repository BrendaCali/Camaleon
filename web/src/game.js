// Everything the app needs to talk to the Camaleon contract.
// Used by the web pages and by the Node simulator alike.
import {
  Account, Address, Asset, BASE_FEE, Contract, Keypair, Networks, Operation, TransactionBuilder,
  hash, nativeToScVal, rpc, scValToNative, xdr,
} from '@stellar/stellar-sdk';

export const RPC_URL = 'https://soroban-testnet.stellar.org';
export const PASSPHRASE = Networks.TESTNET;
export const FRIENDBOT = 'https://friendbot.stellar.org';
export const UNIT = 10_000_000n;

export const STATUS = { OPEN: 0, PLAYING: 1, FINISHED: 2, REFUNDED: 3 };
export const STAGE = { FLY: 0, RACE: 1, FRUIT: 2 };
/** Highest score per stage, same as `MAX_SCORE` in the contract. */
export const MAX_SCORE = [40, 100, 100];
export const NONE = 99;
/** The longest a stage waits for scores. It closes as soon as everyone is done. */
export const VOTE_SECS = 110;
/** How long each stretch lasts. */
export const STAGE_SECS = [18, 45, 40];

const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
/** What a simulated player gets in a stage: decent, and a few reach the tree. */
export const botScore = (stage) => [between(10, 24), Math.min(100, between(50, 115)), between(20, 45)][stage];
export const PAY_BATCH = 10;

/** How far back to look for who joined: ledgers, about 11 hours. */
export const LOOKBACK = 8000;
/** The break before a game: the results first, and then how the next one is played. */
export const BREAK_SECS = 32;
export const LEARN_SECS = 18;
/** Everybody starts a stage at the same second, and with the same track. The
 *  first one needs less time, because there is no result to look at before. */
export const startOf = (g) => Number(g.vote_ends) - Number(g.settings.vote_secs) + (g.round === 1 ? 14 : BREAK_SECS);
/** About when a stage's results are in: everybody plays, and then the scores are opened. */
export const resultsOf = (g) => startOf(g) + STAGE_SECS[g.stage] + 28;
/** What is played after this stage, as the contract decides it. Nothing after the last one. */
export const stageAfter = ({ round, settings: { max_rounds: last } }) => (round >= last ? NONE : round % 3);
export const seedOf = (game, round) => game * 1000 + round;

/** The most a transaction may pay to get in when the network is busy (0.5 test XLM).
 *  The network charges the going rate, which is usually far lower. */
const MAX_FEE = String(+BASE_FEE * 50_000);

const server = new rpc.Server(RPC_URL);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const u32 = (n) => nativeToScVal(n, { type: 'u32' });
const addr = (a) => Address.fromString(a).toScVal();
const bytes = (b) => xdr.ScVal.scvBytes(b);

/** Same bytes as `seal_of` in the contract. */
export function sealOf(game, round, index, score, salt) {
  const head = new Uint8Array(16);
  const view = new DataView(head.buffer);
  [game, round, index, score].forEach((n, i) => view.setUint32(i * 4, n));
  const all = new Uint8Array(48);
  all.set(head);
  all.set(salt, 16);
  return hash(all);
}

export const newSalt = () => crypto.getRandomValues(new Uint8Array(32));

export async function fund(publicKey) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`${FRIENDBOT}?addr=${publicKey}`);
    if (r.ok) return;
    if ((await r.text()).includes('already funded')) return;
    await sleep(1500 * (i + 1));
  }
  throw new Error('friendbot');
}

/** Runs `send` again, with a new transaction, when the network turned the last one down. */
async function insist(send) {
  for (let i = 0; ; i++) {
    try { return await send(); }
    catch (e) {
      if (!e.rejected || i >= 3) throw e;
      await sleep(2500);
    }
  }
}

/** Creates many testnet accounts in one transaction, paid by `from`. */
export const createAccounts = (from, publicKeys, startingBalance = '20') => insist(async () => {
  const source = await accountOf(from);
  const b = new TransactionBuilder(source, { fee: MAX_FEE, networkPassphrase: PASSPHRASE });
  for (const destination of publicKeys) b.addOperation(Operation.createAccount({ destination, startingBalance }));
  const tx = b.setTimeout(60).build();
  tx.sign(from);
  return submit(tx);
});

async function submit(tx) {
  let sent;
  for (let i = 0; i < 6; i++) {
    sent = await server.sendTransaction(tx);
    if (sent.status !== 'TRY_AGAIN_LATER') break;
    await sleep(1000);
  }
  if (sent.status !== 'PENDING' && sent.status !== 'DUPLICATE') {
    // The network never accepted it, so it is safe to build it again.
    throw Object.assign(new Error(`send: ${sent.status} ${sent.errorResult?.toXDR?.('base64') ?? ''}`), { rejected: true });
  }
  // A whole room shares one public server, so ask it as little as possible.
  await sleep(2500);
  for (let i = 0; i < 25; i++) {
    const got = await server.getTransaction(sent.hash);
    if (got.status === 'SUCCESS') return { hash: sent.hash, value: got.returnValue && scValToNative(got.returnValue) };
    // It changed nothing, so it can be built again. Happens when two people
    // create a game in the same ledger.
    if (got.status === 'FAILED') throw Object.assign(new Error(`failed: ${sent.hash}`), { rejected: true });
    // The network can drop a transaction when it is busy. Sending the same one
    // again is safe: it can only be applied once.
    if (i % 4 === 3) {
      const again = await server.sendTransaction(tx).catch(() => null);
      // Refused and nowhere to be seen: another transaction of the same account,
      // from a second tab, took its place. It can be built again.
      if (again?.status === 'ERROR') {
        await sleep(4000);
        if ((await server.getTransaction(sent.hash)).status === 'NOT_FOUND') throw Object.assign(new Error(`replaced: ${sent.hash}`), { rejected: true });
      }
    }
    await sleep(1500);
  }
  throw new Error(`timeout: ${sent.hash}`);
}

/**
 * The public RPC sometimes says that an account does not exist when it does.
 * Nothing has been sent yet at this point, so asking again is always safe.
 */
async function accountOf(signer) {
  for (let i = 0; ; i++) {
    try { return await server.getAccount(signer.publicKey()); }
    catch (e) { if (i >= 5) throw e; }
    await sleep(700 + Math.random() * 800);
  }
}

/** The public RPC refuses work for a moment when a whole room acts at once. */
async function simulate(tx) {
  for (let i = 0; ; i++) {
    let problem;
    try {
      const sim = await server.simulateTransaction(tx);
      if (!/retry later/i.test(sim.error ?? '')) return sim;
      problem = new Error(sim.error);
    } catch (e) { problem = e; }
    if (i >= 3) throw problem;
    await sleep(500 + Math.random() * 1000);
  }
}

export class Camaleon {
  constructor(contractId, token) {
    this.id = contractId;
    this.token = token;
    this.contract = new Contract(contractId);
  }

  #call(signer, fn, ...args) { return insist(() => this.#send(signer, fn, args)); }

  async #send(signer, fn, args) {
    const source = await accountOf(signer);
    const raw = new TransactionBuilder(source, { fee: MAX_FEE, networkPassphrase: PASSPHRASE })
      .addOperation(this.contract.call(fn, ...args)).setTimeout(60).build();
    const sim = await simulate(raw);
    if (rpc.Api.isSimulationError(sim)) throw new ContractError(sim.error);
    const tx = rpc.assembleTransaction(raw, sim).build();
    tx.sign(signer);
    return submit(tx);
  }

  async #view(fn, ...args) {
    // Reads are simulated, so any well formed account works as the source.
    const source = new Account('GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', '0');
    const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: PASSPHRASE })
      .addOperation(this.contract.call(fn, ...args)).setTimeout(60).build();
    const sim = await simulate(tx);
    if (rpc.Api.isSimulationError(sim)) throw new ContractError(sim.error);
    return scValToNative(sim.result.retval);
  }

  create(host, { prize, colors = 4, maxRounds = 3, voteSecs = 25, revealSecs = 25 }) {
    const settings = nativeToScVal(
      {
        token: Address.fromString(this.token), prize: BigInt(prize), colors, max_rounds: maxRounds,
        vote_secs: BigInt(voteSecs), reveal_secs: BigInt(revealSecs),
      },
      {
        type: {
          token: ['symbol'], prize: ['symbol', 'i128'], colors: ['symbol', 'u32'], max_rounds: ['symbol', 'u32'],
          vote_secs: ['symbol', 'u64'], reveal_secs: ['symbol', 'u64'],
        },
      },
    );
    return this.#call(host, 'create', addr(host.publicKey()), settings);
  }

  join(player, game, name) {
    return this.#call(player, 'join', u32(game), addr(player.publicKey()), nativeToScVal(name, { type: 'string' }));
  }

  start(host, game, list) {
    return this.#call(host, 'start', u32(game), xdr.ScVal.scvVec(list.map(addr)));
  }

  /** Sends a sealed score, and insists while the stage is open: a public RPC node
   *  that is a few seconds behind may still answer for the previous stage. Never
   *  sends after `voteEnds`, so a late score can't land in the next stage. */
  async vote(player, game, index, seal, voteEnds) {
    for (let problem = new Error('too late'); ; await sleep(1500 + Math.random() * 2000)) {
      if (now() >= Number(voteEnds)) throw problem;
      try { return await this.#call(player, 'vote', u32(game), u32(index), bytes(seal)); }
      catch (e) {
        if (e.code === 9) return null; // it had already arrived
        problem = e;
      }
    }
  }

  close(sender, game) { return this.#call(sender, 'close', u32(game)); }

  reveal(sender, game, index, score, salt) {
    return this.#call(sender, 'reveal', u32(game), u32(index), u32(score), bytes(salt));
  }

  resolve(sender, game) { return this.#call(sender, 'resolve', u32(game)); }
  pay(sender, game, from, count = PAY_BATCH) { return this.#call(sender, 'pay', u32(game), u32(from), u32(count)); }
  refund(host, game) { return this.#call(host, 'refund', u32(game)); }

  game(id) { return this.#view('get_game', u32(id)); }
  votes(id) { return this.#view('vote_status', u32(id)); }
  name(id, player) { return this.#view('get_name', u32(id), addr(player)); }

  /** Join requests, read from contract events. */
  async joined(game, fromLedger) {
    const filters = [{
      type: 'contract', contractIds: [this.id],
      topics: [[nativeToScVal('joined', { type: 'symbol' }).toXDR('base64'), u32(game).toXDR('base64')]],
    }];
    const out = new Map();
    let page = await server.getEvents({ startLedger: fromLedger, filters, limit: 100 });
    for (let i = 0; i < 20; i++) {
      for (const e of page.events) {
        const { player, name } = scValToNative(e.value);
        out.set(player, String(name));
      }
      if (!page.cursor || page.events.length < 100) break;
      page = await server.getEvents({ cursor: page.cursor, filters, limit: 100 });
    }
    return [...out].map(([player, name]) => ({ player, name }));
  }
}

export class ContractError extends Error {
  constructor(text) {
    super(text.split('\n')[0]);
    this.code = Number(/Error\(Contract, #(\d+)\)/.exec(text)?.[1] ?? 0);
  }
}

export const latestLedger = async () => (await server.getLatestLedger()).sequence;
export { Keypair };

/** Ledger time in seconds. Only corrects phones whose clock is clearly wrong. */
let skew = 0;
export async function syncClock() {
  const { closeTime } = await server.getLatestLedger();
  const d = Number(closeTime) - Date.now() / 1000;
  skew = Math.abs(d) > 12 ? d : 0;
}
export const now = () => Date.now() / 1000 + skew;

/** The match a QR code or a link leads to. `null` if it is not one of ours. */
export const gameIn = (text) => {
  const id = Number(/#\/jugar\/(\d{1,9})(?:\/|$)/.exec(text)?.[1]);
  return id > 0 ? id : null;
};

/** "12.5" or "12,5" in stroops. `null` if it is not an amount. */
export function toStroops(text) {
  const m = /^(\d{1,9})(?:[.,](\d{1,7}))?$/.exec(String(text).trim());
  if (!m) return null;
  const n = BigInt(m[1]) * UNIT + BigInt((m[2] ?? '').padEnd(7, '0'));
  return n > 0n ? n : null;
}

/** What an account must keep: the network's minimum, and some change for fees. */
export const RESERVE = 2n * UNIT;

/** XLM of an account, in stroops. `null` if it does not exist on testnet yet. */
export async function balanceOf(address) {
  for (let i = 0; ; i++) {
    try { return (await server.getAccountEntry(address)).balance; }
    catch (e) {
      // The public RPC sometimes misses an account that is there, so ask twice.
      if (i >= 1) { if (/not found/i.test(e.message)) return null; throw e; }
    }
    await sleep(800);
  }
}

/** A payment of test XLM, still to be signed. */
export async function paymentTx(from, destination, stroops) {
  if (await balanceOf(destination) == null) await fund(destination);
  const source = await accountOf({ publicKey: () => from });
  const s = String(stroops).padStart(8, '0');
  const amount = `${s.slice(0, -7)}.${s.slice(-7)}`;
  return new TransactionBuilder(source, { fee: MAX_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(Operation.payment({ destination, asset: Asset.native(), amount })).setTimeout(180).build();
}

/** Moves XLM out of one of this browser's wallets. */
export async function sendOut(from, destination, stroops) {
  const tx = await paymentTx(from.publicKey(), destination, stroops);
  tx.sign(from);
  return submit(tx);
}

/** Sends a transaction that another wallet signed. */
export const submitSigned = (signedXdr) => submit(TransactionBuilder.fromXDR(signedXdr, PASSPHRASE));

/** Free test XLM. The faucet pays each account only once, so from the second
 *  time on a new account asks for it and hands everything over. */
export async function topUp(address) {
  if (await balanceOf(address) == null) return fund(address);
  const helper = Keypair.random();
  await fund(helper.publicKey());
  const tx = new TransactionBuilder(await accountOf(helper), { fee: MAX_FEE, networkPassphrase: PASSPHRASE })
    .addOperation(Operation.accountMerge({ destination: address })).setTimeout(60).build();
  tx.sign(helper);
  return submit(tx);
}

/** Shares of the prize, same rule as `shares_of` in the contract. */
export const sharesOf = (g, p) => (p.played && p.color === g.winner_color ? 1 + p.points : 0);
export const shareOf = (g, p) => BigInt(sharesOf(g, p)) * BigInt(g.share_value);
