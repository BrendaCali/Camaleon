// How each team is doing, from what the contract keeps.

/** One entry per colour, the one with the best total first. Every game shares
 *  out 100 points between the teams, so a game's percentage is also what it adds
 *  to the total. */
export function standings({ players, last, totals }) {
  return totals.map((total, color) => ({
    color,
    size: players.filter((p) => p.start_color === color).length,
    now: players.filter((p) => p.color === color).length,
    average: last.averages[color] / 10,
    percent: Math.round(last.shares[color] / 100),
    total: Math.round(total / 100),
  })).sort((a, b) => totals[b.color] - totals[a.color]);
}

/** How many end up in the winning colour: its team, and half of every other one. */
export function winnersOf(people, teams) {
  const size = (i) => Math.floor(people / teams) + (i < people % teams ? 1 : 0);
  return Array.from({ length: teams }, (_, i) => (i ? Math.ceil(size(i) / 2) : size(0))).reduce((a, b) => a + b, 0);
}
