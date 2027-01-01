// The three games, by stage. Each one runs on the phone and gives a score.
// The second argument can hold a `seed`, so a whole match gets the same game.
import { STAGE_SECS } from './game.js';
import { fruits } from './fruits.js';
import { hunt } from './hunt.js';
import { race } from './race.js';

export const GAMES = [hunt, race, fruits];
/** The longest each game can take, from its first frame to its score. */
export const GAME_SECS = STAGE_SECS.map((s) => s + 1.5);
