// The person's money. This browser keeps two test wallets, one to play and one to
// organize, and it can remember one more: the person's own, to move money in and out.
import { StrKey } from '@stellar/stellar-sdk';
import { PASSPHRASE, balanceOf, paymentTx, submitSigned, topUp } from './game.js';
import { existingWallet, wallet } from './app.js';

export const SLOTS = ['player', 'host'];
export const validAddress = (a) => StrKey.isValidEd25519PublicKey(a);
export const short = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`;

const listeners = new Set();
/** Calls `fn` whenever some balance may have changed. Returns how to stop. */
export const onMoney = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const moneyMoved = () => listeners.forEach((fn) => fn());

/** Creates the two wallets of this browser, with free test XLM. */
export async function openPurse() {
  await Promise.all(SLOTS.map(wallet));
  moneyMoved();
}

/** What both wallets hold together, or `null` if there are none yet. */
export async function total() {
  const kps = SLOTS.map(existingWallet).filter(Boolean);
  if (!kps.length) return null;
  const all = await Promise.all(kps.map((k) => balanceOf(k.publicKey())));
  return all.reduce((s, x) => s + (x ?? 0n), 0n);
}

export async function refill(address) {
  await topUp(address);
  moneyMoved();
}

/** The person's own wallet: { address, signs }. `signs` when Varial is behind it;
 *  with a pasted address it can only receive. */
export function linked() {
  try {
    const l = JSON.parse(localStorage.getItem('linked'));
    return l && validAddress(l.address) ? l : null;
  } catch { return null; }
}
export function link(address, signs) {
  localStorage.setItem('linked', JSON.stringify({ address, signs }));
  moneyMoved();
}
export function unlink() {
  localStorage.removeItem('linked');
  moneyMoved();
}

// Loaded only when somebody connects, so the game stays light.
const varial = async () => { const m = await import('@stellar/varial-sdk'); return m.default ?? m; };
const fail = (code) => { throw Object.assign(new Error(code), { why: code }); };

export async function connectVarial() {
  const v = await varial();
  if (!(await v.isConnected()).isConnected) fail('noVarial');
  const { address, error } = await v.requestAccess();
  if (error || !validAddress(address)) fail('refused');
  link(address, true);
}

/** Varial asks its owner to approve, and the money goes to one of our wallets. */
export async function depositFromVarial(to, stroops) {
  const { address } = linked();
  const tx = await paymentTx(address, to, stroops);
  const { signedTxXdr, error } = await (await varial()).signTransaction(tx.toXDR(), { networkPassphrase: PASSPHRASE, address });
  if (error || !signedTxXdr) fail('refused');
  const r = await submitSigned(signedTxXdr);
  moneyMoved();
  return r;
}
