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
export const STAGE = { FLY: 0, DUEL: 1, HAWK: 2 };
export const NONE = 99;
export const PAY_BATCH = 10;

const server = new rpc.Server(RPC_URL);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const u32 = (n) => nativeToScVal(n, { type: 'u32' });
const addr = (a) => Address.fromString(a).toScVal();
const bytes = (b) => xdr.ScVal.scvBytes(b);

/** Same bytes as `seal_of` in the contract. */
export function sealOf(game, round, index, choice, salt) {
  const head = new Uint8Array(16);
  const view = new DataView(head.buffer);
  [game, round, index, choice].forEach((n, i) => view.setUint32(i * 4, n));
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

/** Creates many testnet accounts in one transaction, paid by `from`. */
export async function createAccounts(from, publicKeys, startingBalance = '5') {
  const source = await server.getAccount(from.publicKey());
  const b = new TransactionBuilder(source, { fee: String(+BASE_FEE * 100), networkPassphrase: PASSPHRASE });
  for (const destination of publicKeys) b.addOperation(Operation.createAccount({ destination, startingBalance }));
  const tx = b.setTimeout(60).build();
  tx.sign(from);
  return submit(tx);
}

async function submit(tx) {
  let sent;
  for (let i = 0; i < 6; i++) {
    sent = await server.sendTransaction(tx);
    if (sent.status !== 'TRY_AGAIN_LATER') break;
    await sleep(1000);
  }
  if (sent.status === 'ERROR') throw new Error(`send: ${sent.errorResult?.result().switch().name ?? 'error'}`);
  for (let i = 0; i < 40; i++) {
    const got = await server.getTransaction(sent.hash);
    if (got.status === 'SUCCESS') return { hash: sent.hash, value: got.returnValue && scValToNative(got.returnValue) };
    if (got.status === 'FAILED') throw new Error(`failed: ${sent.hash}`);
    await sleep(700);
  }
  throw new Error(`timeout: ${sent.hash}`);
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

  async #call(signer, fn, ...args) {
    const source = await server.getAccount(signer.publicKey());
    const raw = new TransactionBuilder(source, { fee: String(+BASE_FEE * 100), networkPassphrase: PASSPHRASE })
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

  create(host, { prize, colors = 4, maxRounds = 5, voteSecs = 25, revealSecs = 25 }) {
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

  vote(player, game, index, seal) {
    return this.#call(player, 'vote', u32(game), u32(index), bytes(seal));
  }

  reveal(sender, game, index, choice, salt) {
    return this.#call(sender, 'reveal', u32(game), u32(index), u32(choice), bytes(salt));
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

/** Plain payment, used to move a prize out of the phone's test wallet. */
export async function sendOut(from, destination, stroops) {
  try { await server.getAccount(destination); } catch { await fund(destination); }
  const source = await server.getAccount(from.publicKey());
  const s = String(stroops).padStart(8, '0');
  const amount = `${s.slice(0, -7)}.${s.slice(-7)}`;
  const tx = new TransactionBuilder(source, { fee: String(+BASE_FEE * 100), networkPassphrase: PASSPHRASE })
    .addOperation(Operation.payment({ destination, asset: Asset.native(), amount })).setTimeout(60).build();
  tx.sign(from);
  return submit(tx);
}

/** Shares of the prize, same rule as `shares_of` in the contract. */
export const sharesOf = (g, p) => (p.played && p.color === g.winner_color ? 1 + p.points : 0);
export const shareOf = (g, p) => BigInt(sharesOf(g, p)) * BigInt(g.share_value);
