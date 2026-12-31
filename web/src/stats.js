// What each team did in a stretch, from the players' scores.
import { STAGE } from './game.js';

/** One entry per colour that played, best first. `before` and `after` are the
 *  players' colours when they ran and now; `scores` are in the same order. */
export function teamStats(stage, before, after, scores) {
  const teams = [0, 1, 2, 3].map((color) => {
    const own = scores.filter((_, i) => before[i] === color);
    const sum = own.reduce((a, b) => a + b, 0);
    return { color, ran: own.length, now: after.filter((c) => c === color).length, sum, average: own.length ? sum / own.length : 0 };
  }).filter((x) => x.ran || x.now);
  const total = teams.reduce((a, x) => a + x.average, 0);
  for (const x of teams) {
    // Flies: share of the total. Obstacles: how far. Hawk: how many got there.
    x.percent = Math.round(stage === STAGE.RACE ? x.average : stage === STAGE.HAWK ? x.average * 100 : total ? (x.average / total) * 100 : 0);
  }
  return teams.sort((a, b) => b.now - a.now || b.percent - a.percent);
}
