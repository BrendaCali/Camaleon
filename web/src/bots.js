// Simulated players, so one person can try a full game. They sign real testnet
// transactions through the same contract calls as everybody else.
import { Keypair, createAccounts, newSalt, now, sealOf } from './game.js';
import { api } from './app.js';
import { CONTRACT_ID } from './config.js';

const slot = (game) => `bots:${CONTRACT_ID}:${game}`;
const NAMES = ['Kala', 'Tito', 'Nina', 'Rayo', 'Uma', 'Beto', 'Lía', 'Max', 'Sami', 'Pía', 'Leo', 'Mora'];

export class Bots {
  constructor(game) {
    this.game = game;
    this.keys = JSON.parse(sessionStorage.getItem(slot(game)) ?? '[]').map((s) => Keypair.fromSecret(s));
    this.round = 0;
    this.votes = [];
  }

  get addresses() { return new Set(this.keys.map((k) => k.publicKey())); }

  async add(host) {
    const keys = NAMES.map(() => Keypair.random());
    await createAccounts(host, keys.map((k) => k.publicKey()));
    this.keys = keys;
    sessionStorage.setItem(slot(this.game), JSON.stringify(keys.map((k) => k.secret())));
    await Promise.allSettled(keys.map((k, i) => api.join(k, this.game, NAMES[i])));
  }

  /** Called on every poll. Votes once per round, then opens the votes. */
  tick(g) {
    if (!this.keys.length) return;
    if (this.round !== g.round) {
      this.round = g.round;
      this.votes = this.keys.flatMap((key) => {
        const index = g.players.findIndex((p) => p.addr === key.publicKey());
        if (index < 0) return [];
        const v = { key, index, choice: Math.floor(Math.random() * 3), salt: newSalt(), sealed: false, open: false, busy: true };
        const seal = sealOf(this.game, g.round, index, v.choice, v.salt);
        api.vote(key, this.game, index, seal).then(() => { v.sealed = true; }, () => {}).finally(() => { v.busy = false; });
        return [v];
      });
    } else if (now() > Number(g.vote_ends) + 1) {
      for (const v of this.votes) {
        if (!v.sealed || v.open || v.busy) continue;
        v.busy = true;
        api.reveal(v.key, this.game, v.index, v.choice, v.salt)
          .then(() => { v.open = true; }, () => {}).finally(() => { v.busy = false; });
      }
    }
  }
}
