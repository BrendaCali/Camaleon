# Camaleón

**A live team game for events. If your team loses, you change colour and keep playing.**

An organizer locks a prize in a Stellar contract. People at the event scan a QR code, join free and get a random colour. Through three kinds of stage they catch a fly, duel and hide from a hawk, always choosing in secret. Losers turn into the winner's colour. When the game ends, the biggest team takes the prize and the contract pays each member by the points they earned.

Built for Stellar Hacks: Full Orbit. **Testnet only, not audited, no real money.**

**Play it: https://brendacali.github.io/Camaleon/** (press **Watch a demo**)

## Who it is for

Communities, universities and meetups that want the whole room to take part. A raffle has one winner and everybody else watches. Here nobody is eliminated: if your team loses, you join the other one and can still win with it.

Entry is always free and the organizer provides the prize. It is not a betting product.

## How to run

You need Node 22.12 or newer. No keys, wallet or environment variables.

```bash
git clone https://github.com/BrendaCali/Camaleon.git
cd Camaleon/web
npm install
npm run dev
```

Open http://localhost:5173 and press **Watch a demo** (the page is in English or Spanish). It creates a real game on testnet with 12 simulated players. Press **Start** when they have joined. A demo takes about two minutes.

To play along, open the link under the QR code in another tab before you press **Start**. To use a phone, open the site through your computer's network address, which `npm run dev` prints.

Other commands:

```bash
npm test                      # web tests
npm run simulate -- 40 4 3    # a full testnet game: 40 players, 4 teams, 3 stages
cargo test                    # contract tests, from the repository root (Rust 1.91+)
stellar contract build        # builds the contract (Stellar CLI 30+, target wasm32v1-none)
```

## Rules

The organizer approves the player list, and it can't change after that. Colours are dealt at random, in even teams. In every stage each player makes one secret choice out of three.

| Stage | What you choose | Who wins | What changes |
|---|---|---|---|
| **Catch the fly** | The flower where it will land | In each pair of teams, the one where a larger share of members guessed right | Half of the losing team changes colour |
| **Duel** | A move, and the team plays its most voted one. Tongue catches Jump, Jump spots Camouflage, Camouflage fools Tongue | The team with the better move | Half of the losing team changes colour |
| **The hawk** | A hiding place | The team with the most players safe | Everyone the hawk caught, or who did not hide, joins that team |

- Fly and duel alternate. The hawk is always the last stage. "Half" is rounded up, and a tie changes nobody.
- When a team converts somebody, everyone who was already in it earns a point.
- The biggest team at the end wins the whole prize. Equal teams are decided by points.
- The prize is split into shares: one for finishing in the winning team, plus one per point. Players who never made a choice get none.

## Why it needs Stellar

- **The organizer can't back out.** The prize is locked before anyone joins. It can only be refunded before the start, if nobody votes, or if a running game is abandoned for 30 minutes.
- **Votes are really secret.** Each phone sends a hash first and opens it after voting closes. Nobody, the organizer included, can see or change a vote early.
- **Anyone can recompute a round.** The fly, the hawk, pairings, ties and who changes colour are seeded by the revealed votes' salts, so the result is the same whoever settles the round.
- **The game can't be stalled.** Any player's phone can settle a round or trigger the payment if the organizer's screen goes away.

## Proof on testnet

Contract: [`CCBC7B7XLHXQAOQWIFSDT7NZRUM2XZQ6V7NPYNU5XF36CKOF4ELND2FD`](https://stellar.expert/explorer/testnet/contract/CCBC7B7XLHXQAOQWIFSDT7NZRUM2XZQ6V7NPYNU5XF36CKOF4ELND2FD)

The deployed code is `build/camaleon.wasm`, sha256 `66a83193b4608b4a26322406e7c23fdc2c79b56cc03a9cf82539713ad4d0e61f`.

A simulated game with 40 players, the maximum. All 40 choices of each stage were sent at the same time and confirmed in under 6 seconds:

| Step | Transaction |
|---|---|
| Prize locked | [`0032d232…`](https://stellar.expert/explorer/testnet/tx/0032d232eb9a2c5112b94dc58b44252f4ff010cfe7fc10e83e650deaf21926ce) |
| Colours dealt | [`cd66eaf2…`](https://stellar.expert/explorer/testnet/tx/cd66eaf27598d1fecf94524803f6876ba2f4acd2ecd9f668d98d35d06c04fd0f) |
| Fly settled | [`162d3383…`](https://stellar.expert/explorer/testnet/tx/162d33832a4b397797e67947af6a2cc3d958ced64fc87a81bf9a7fe7b07913f4) |
| Duel settled | [`b5f01293…`](https://stellar.expert/explorer/testnet/tx/b5f01293ba05622b3cca9a0adf961d1cf26df3cbd72360931bc06a35badd4222) |
| Hawk settled | [`8f197b47…`](https://stellar.expert/explorer/testnet/tx/8f197b47ba6b8e3cda9be556f60f51972eeab5819465edc36e6ca0c972fdf308) |
| First payment batch | [`58541acb…`](https://stellar.expert/explorer/testnet/tx/58541acbbf4f0cd7ac0fbb405cb001bff8a9c4ef4cbd8fb3fc0648922b69c211) |

## Code map

| Path | What is there |
|---|---|
| `contracts/camaleon/src/lib.rs` | The contract |
| `contracts/camaleon/src/test.rs` | 30 tests, including cheating attempts |
| `web/src/game.js` | Contract calls, shared by the pages and the simulator |
| `web/src/screen.js` | Big screen and organizer controls |
| `web/src/play.js` | The phone |
| `web/src/scene.js`, `web/src/art.js` | The stages and all the drawings, as SVG code |
| `web/src/bots.js` | Simulated players |

There is no backend. The pages read and write Stellar directly.

## What is simulated, and known limits

- The demo's 12 players are bots that choose at random. They are labelled as simulated and sign real testnet transactions.
- The prize is testnet XLM. The contract accepts any Stellar asset contract, but the pages only offer XLM.
- The page creates a test wallet in the browser. Clearing browser data loses it. Players can send their prize to another Stellar address. Connecting an existing wallet is not built yet.
- One person with several phones could join several times. The organizer's approval of the list is the only defence.
- Starting colours use the network's own randomness, which is fine for small prizes and not for large ones.
- The last player to open a choice could decide not to, which changes that stage's random seed. That choice then doesn't count, and in the hawk stage the player is caught.
- A game holds up to 40 players.
- If a prize can't be delivered, it stays in the contract and the payment can be tried again.

## License

MIT
