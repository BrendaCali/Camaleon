# Camaleón

**A live team game for events. If your team loses, you change colour and keep playing.**

An organizer locks a prize in a Stellar contract. People at the event scan a QR code, join free and get a random colour. Everybody runs the same race on their phones, seeing the others next to them: first eating flies with the chameleon's tongue, then jumping over obstacles and grabbing bottles that give each colour its own power, and at the end getting past a hawk to the finish. After each stretch, losers turn into the winner's colour and keep running. When the game ends, the biggest team takes the prize and the contract pays each member by the points they earned.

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

Open http://localhost:5173 and press **Watch a demo** (the page is in English or Spanish). It creates a real game on testnet with 12 simulated players. Press **Start** when they have joined. A demo takes about five minutes. To try the three stretches without a match, press **Practice**.

To play along, open the link under the QR code in another tab before you press **Start**. To use a phone, open the site through your computer's network address, which `npm run dev` prints.

Other commands:

```bash
npm test                      # web tests
npm run simulate -- 40 4 3    # a full testnet game: 40 players, 4 teams, 3 stages
cargo test                    # contract tests, from the repository root (Rust 1.91+)
stellar contract build        # builds the contract (Stellar CLI 30+, target wasm32v1-none)
```

## Rules

The organizer approves the player list, and it can't change after that. Colours are dealt at random, in even teams. The race has three stretches (or five, seven or nine). Everybody starts each one at the same second, with the same obstacles and the same hawk. The game runs on each phone, so a slow connection is no disadvantage.

| Stretch | What you do | Who wins | What changes |
|---|---|---|---|
| **Flies** | Run, and tap the flies to eat them with your tongue. The total of each colour is shown live at the top. 18 seconds | In each pair of teams, the one that ate more flies per player | Half of the losing team changes colour |
| **Obstacles** | Tap to jump over logs, rocks, thorns, water, wasps and a low hawk, or climb to the paths above. Bottles change your colour and give you a power for 7 seconds: red burns what is on the ground, blue swims, green jumps twice, purple shoots down what flies. Bottles come in pairs, one up and one down, and you can only take one. Water slows you down unless you swim, and a fall costs 3 seconds. A small map shows how far the tree is. 45 seconds | In each pair of teams, the one that got further per player | Half of the losing team changes colour |
| **The hawk** | Hold to run to the tree, let go when the hawk looks. 12.5 seconds | The team with the most players at the finish | Everyone the hawk caught, or who did not play, joins that team |

- In longer races, flies and obstacles alternate. The hawk is always last. "Half" is rounded up, and a tie changes nobody.
- A player who sends no score counts as zero.
- A stretch closes as soon as everyone has finished, or after 110 seconds. Then there is a break of about 30 seconds with a countdown: first how many chameleons each colour has and how well it did, then how the next game is played.
- When a team converts somebody, everyone who was already in it earns a point.
- The biggest team at the end wins the whole prize. Equal teams are decided by points.
- The prize is split into shares: one for finishing in the winning team, plus one per point. Players who never sent a score get none.

## Why it needs Stellar

- **The organizer can't back out.** The prize is locked before anyone joins. It can only be refunded before the start, if nobody votes, or if a running game is abandoned for 30 minutes.
- **Nobody can change a score.** Each phone sends a hash of its score first and opens it after the stretch closes. Seeing how the others did doesn't let anybody touch their own result.
- **Anyone can recompute a stage.** Averages come from the revealed scores. Pairings, ties and who changes colour are seeded by their salts, so the result is the same whoever settles the round.
- **The game can't be stalled.** Any player's phone can settle a round or trigger the payment if the organizer's screen goes away.

## Proof on testnet

Contract: [`CATX642D3K3WSQS6QZGFQ3GM7FINFYSHADC4FV5KEWTQ7EHR6TXWFPPH`](https://stellar.expert/explorer/testnet/contract/CATX642D3K3WSQS6QZGFQ3GM7FINFYSHADC4FV5KEWTQ7EHR6TXWFPPH)

The deployed code is `build/camaleon.wasm`, sha256 `b6d60f27746222f870b864cd6267983de9732d157136632d47a34eb3d82811ff`.

A simulated game with 40 players, the maximum. All 40 scores of each stage were sent at the same time and confirmed in under 6 seconds, and all 27 winners were paid. When the public testnet server is busy it takes longer: in a later run of the same test they took up to 24 seconds, and all 40 still arrived. The scores were random; the games themselves are played by hand:

| Step | Transaction |
|---|---|
| Prize locked | [`7bae3e59…`](https://stellar.expert/explorer/testnet/tx/7bae3e5947abdd64e5a46838ed3c511503d3dd4acc701b31040fb931e4e082b2) |
| Colours dealt | [`7361abf9…`](https://stellar.expert/explorer/testnet/tx/7361abf95d3682704bf0dcea6ef85d11465b83c0f7d8f9c20af345c1ec70a91e) |
| First stretch settled | [`43b68dd5…`](https://stellar.expert/explorer/testnet/tx/43b68dd5afba6b74266416b1bfbd8c1624376de3891a1a510a264c3bec6a4416) |
| Second stretch settled | [`d1ddd2cb…`](https://stellar.expert/explorer/testnet/tx/d1ddd2cb07a43b7bde64f94e65a3637707d1ed242974be1dda711f6e2a480686) |
| Hawk settled | [`81386a36…`](https://stellar.expert/explorer/testnet/tx/81386a36fae050a50accc6233848b2ceaf86c46f9bdb1d2658a98a06f98e4e97) |
| First payment batch | [`1cf678a8…`](https://stellar.expert/explorer/testnet/tx/1cf678a8b74a07c212778dd42e9173e86a1b6f3783701695776a297a9cb528fd) |

## Code map

| Path | What is there |
|---|---|
| `contracts/camaleon/src/lib.rs` | The contract |
| `contracts/camaleon/src/test.rs` | 31 tests, including cheating attempts |
| `web/src/game.js` | Contract calls, shared by the pages and the simulator |
| `web/src/screen.js` | Big screen and organizer controls |
| `web/src/play.js` | The phone |
| `web/src/hunt.js`, `race.js`, `sneak.js` | The three stretches |
| `web/src/tally.js` | Flies eaten by each colour, live |
| `web/src/track.js`, `run.js` | Obstacles, bottles and hawk, the same for a whole match, and the rules of the obstacle stretch |
| `web/src/next.js`, `web/src/trail.js` | The break between games; the map to the tree and the names |
| `web/src/live.js`, `web/src/pack.js` | Where everybody is, live, and the other runners on your phone |
| `web/src/lanes.js` | The whole race, live on the big screen |
| `web/src/board.js`, `web/src/stats.js` | The table of teams after each stretch |
| `web/src/jungle.js`, `web/src/sound.js` | The moving background, and sounds made in code |
| `web/src/scene.js`, `web/src/art.js` | The big screen's strip and all the drawings, as SVG code |
| `web/src/bots.js` | Simulated players |

There is no backend of our own. The pages read and write Stellar directly, and live positions go through two free public MQTT relays (EMQX and HiveMQ).

## What is simulated, and known limits

- **Scores are reported by the players' phones.** Somebody who can program could send a false one. The contract rejects impossible scores (over 40 flies, 100% or 1), so a cheater counts as one very good player, no more. That is fine for small event prizes and not for large ones.
- **Live positions are only for show.** They carry the game number, the player's place in the list and how far it has got, with no names or wallets. Anybody could read or fake them, but scores and prizes come only from the contract. The live count of flies comes from them too. If the relays fail, you run without seeing the others, and the table after each stretch still comes from Stellar. A phone shows up to 10 rivals; the big screen shows everybody.
- In **Practice**, the other runners are made up.
- The demo's 12 players are bots with random scores. They are labelled as simulated and sign real testnet transactions.
- The prize is testnet XLM. The contract accepts any Stellar asset contract, but the pages only offer XLM.
- The page creates a test wallet in the browser. Clearing browser data loses it. Players can send their prize to another Stellar address. Connecting an existing wallet is not built yet.
- One person with several phones could join several times. The organizer's approval of the list is the only defence.
- Starting colours use the network's own randomness, which is fine for small prizes and not for large ones.
- The last player to open a score could decide not to, which changes that stage's random seed. That score then counts as zero, and in the hawk stage the player is caught.
- A game holds up to 40 players.
- Phones talk to Stellar through one free public server. When it is overloaded, a score can arrive late and count as zero. A real event should use its own Stellar RPC provider.
- If a prize can't be delivered, it stays in the contract and the payment can be tried again.

## License

MIT
