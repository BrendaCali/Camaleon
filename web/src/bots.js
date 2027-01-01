// Simulated players, so one person can try a full game. They sign real testnet
// transactions through the same contract calls as everybody else.
import { Keypair, botScore, createAccounts, newSalt, now, sealOf, seedOf, sleep, startOf, STAGE_SECS } from './game.js';
import { api } from './app.js';
import { CONTRACT_ID } from './config.js';
import { NAMES, botMove } from './pack.js';

const slot = (game) => `bots:${CONTRACT_ID}:${game}`;

export class Bots {
  constructor(game, live) {
    this.game = game;
    this.live = live;
    this.g = null;
    this.timer = setInterval(() => this.run(), 450);
    this.keys = JSON.parse(sessionStorage.getItem(slot(game)) ?? '[]').map((s) => Keypair.fromSecret(s));
    this.round = 0;
    this.votes = [];
  }

  stop() { clearInterval(this.timer); }

  get addresses() { return new Set(this.keys.map((k) => k.publicKey())); }

  async add(host) {
    const keys = NAMES.map(() => Keypair.random());
    await createAccounts(host, keys.map((k) => k.publicKey()), '8');
    this.keys = keys;
    sessionStorage.setItem(slot(this.game), JSON.stringify(keys.map((k) => k.secret())));
    await Promise.allSettled(keys.map((k, i) => api.join(k, this.game, NAMES[i])));
  }

  /** Shows the simulated players running towards the score they will get. */
  run() {
    const { g } = this;
    if (!g || !this.live.open || this.round !== g.round) return;
    const ms = (now() - startOf(g)) * 1000;
    if (ms < 0 || ms > STAGE_SECS[g.stage] * 1000 + 3000 || !this.votes.length) return;
    this.live.send(g.round, this.votes.map((v) => [v.index, ...botMove(g.stage, v.score, v.index, ms, seedOf(this.game, g.round))]));
  }

  /** Called on every poll. Sends one score per round, then opens it. */
  tick(g) {
    if (!this.keys.length) return;
    this.g = g;
    if (this.round !== g.round) {
      this.round = g.round;
      this.votes = this.keys.flatMap((key) => {
        const index = g.players.findIndex((p) => p.addr === key.publicKey());
        if (index < 0) return [];
        const v = { key, index, score: botScore(g.stage), salt: newSalt(), sealed: false, open: false, busy: true };
        const seal = sealOf(this.game, g.round, index, v.score, v.salt);
        // Like everybody else, they send it when their run is over.
        const wait = Math.max(0, startOf(g) + STAGE_SECS[g.stage] + (index % 5) * 0.4 - now());
        sleep(wait * 1000).then(() => api.vote(key, this.game, index, seal, g.vote_ends)).then(() => { v.sealed = true; }, () => {}).finally(() => { v.busy = false; });
        return [v];
      });
    } else if (now() > Number(g.vote_ends) + 1) {
      for (const v of this.votes) {
        if (!v.sealed || v.open || v.busy) continue;
        v.busy = true;
        api.reveal(v.key, this.game, v.index, v.score, v.salt)
          .then(() => { v.open = true; }, () => {}).finally(() => { v.busy = false; });
      }
    }
  }
}
