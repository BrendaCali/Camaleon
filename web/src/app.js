import { Camaleon, Keypair, UNIT, fund } from './game.js';
import { CONTRACT_ID, TOKEN_ID } from './config.js';
import { lang, t, toggleLang } from './i18n.js';
import { h } from './ui.js';

export const api = new Camaleon(CONTRACT_ID, TOKEN_ID);
export const explorer = (kind, id) => `https://stellar.expert/explorer/testnet/${kind}/${id}`;
export const fmt = (stroops) =>
  (Number(stroops) / Number(UNIT)).toLocaleString(lang, { maximumFractionDigits: 3 });
export const langButton = () => h('button', { class: 'link', onclick: toggleLang }, t.switchLang);
export const teamVar = (c) => ({ '--team': `var(--c${c})` });

/** Test keys live in this browser only. `slot` keeps host and player apart. */
export async function wallet(slot) {
  const stored = localStorage.getItem(`key:${slot}`);
  const kp = stored ? Keypair.fromSecret(stored) : Keypair.random();
  if (!stored) localStorage.setItem(`key:${slot}`, kp.secret());
  if (!localStorage.getItem(`funded:${slot}`)) {
    await fund(kp.publicKey());
    localStorage.setItem(`funded:${slot}`, '1');
  }
  return kp;
}
export const existingWallet = (slot) => {
  const s = localStorage.getItem(`key:${slot}`);
  return s ? Keypair.fromSecret(s) : null;
};
