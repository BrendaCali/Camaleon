// Plays one full game on testnet with simulated players.
// Usage: npm run simulate -- [players] [colors] [maxRounds]
import { Camaleon, Keypair, PAY_BATCH, STATUS, UNIT, VOTE_SECS, botScore, createAccounts, fund, latestLedger, newSalt, sealOf, shareOf, sleep } from '../src/game.js';
import { CONTRACT_ID, TOKEN_ID } from '../src/config.js';

const [n = 30, colors = 4, maxRounds = 5] = process.argv.slice(2).map(Number);
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(3)}s]`, ...a);
const all = async (label, jobs) => {
  const s = Date.now();
  const r = await Promise.allSettled(jobs);
  const bad = r.filter((x) => x.status === 'rejected');
  log(`${label}: ${r.length - bad.length}/${r.length} ok in ${((Date.now() - s) / 1000).toFixed(1)}s`);
  [...new Set(bad.map((b) => String(b.reason?.message).slice(0, 160)))].slice(0, 3).forEach((m) => log('   ', m));
  return r;
};

const c = new Camaleon(CONTRACT_ID, TOKEN_ID);
const host = Keypair.random();
const players = Array.from({ length: n }, () => Keypair.random());
await fund(host.publicKey());
await createAccounts(host, players.map((p) => p.publicKey()));
log(`host and ${n} players ready`);

const from = await latestLedger();
const made = await c.create(host, { prize: 3n * UNIT, colors, maxRounds, voteSecs: VOTE_SECS, revealSecs: 30 });
const id = made.value;
log(`game ${id} created, prize locked. tx ${made.hash}`);
await all('join', players.map((p, i) => c.join(p, id, `Bot ${i + 1}`)));
const list = await c.joined(id, from);
log(`join requests seen in events: ${list.length}`);
log('started, tx', (await c.start(host, id, players.map((p) => p.publicKey()))).hash);

let g = await c.game(id);
while (g.status === STATUS.PLAYING) {
  const { round } = g;
  const mine = players.map(() => ({ score: botScore(g.stage), salt: newSalt() }));
  await all(`round ${round} vote`, players.map((p, i) => c.vote(p, id, i, sealOf(id, round, i, mine[i].score, mine[i].salt), g.vote_ends)));
  try { log(`round ${round} closed early, tx`, (await c.close(host, id)).hash); g = await c.game(id); }
  catch (e) { log(`   not closed early: ${e.message}`); }
  while (Date.now() / 1000 < Number(g.vote_ends) + 1) await sleep(300);
  // The ledger clock moves every few seconds, so retry until it catches up.
  await all(`round ${round} reveal`, players.map(async (p, i) => {
    for (let k = 0; ; k++) {
      try { return await c.reveal(p, id, i, mine[i].score, mine[i].salt); }
      catch (e) { if (e.code !== 8 || k > 8) throw e; await sleep(1500 + Math.random() * 1500); }
    }
  }));
  for (let k = 0; ; k++) {
    try { log(`round ${round} resolved, tx`, (await c.resolve(host, id)).hash); break; }
    catch (e) { if (e.code !== 8 || k > 40) throw e; await sleep(1000); }
  }
  g = await c.game(id);
  log('   ', ['fly', 'race', 'hawk'][g.last.stage], g.last.clashes.map((d) => `${d.color_a}(${d.result_a}) vs ${d.color_b}(${d.result_b}) -> ${d.winner} +${d.converted}`).join(' | '),
    ' teams', [0, 1, 2, 3].map((k) => g.players.filter((p) => p.color === k).length).join('/'));
}
const due = g.players.filter((p) => shareOf(g, p) > 0n);
const total = due.reduce((s, p) => s + shareOf(g, p), 0n);
log(`finished: colour ${g.winner_color} wins, ${due.length} players share ${total} of ${g.settings.prize}. Points: ${due.map((p) => p.points).join(' ')}`);
for (let i = 0; i < n; i += PAY_BATCH) {
  const r = await c.pay(host, id, i);
  log(`paid ${r.value} players in one tx ${r.hash}`);
}
g = await c.game(id);
log(`players paid: ${g.players.filter((p) => p.paid).length}/${due.length}`);
