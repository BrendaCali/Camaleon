# Camaleón

**A live team game for events. Three games with your team, and at the end the losers turn into the winning colour.**

An organizer locks a prize in a Stellar contract. People at the event scan a QR code, join free and get a random colour. Everybody runs the same race on their phones, seeing the others next to them: first eating flies with the chameleon's tongue, then jumping over obstacles all the way to a tree, grabbing bottles that give each colour its own power, and last catching the fruit that rains from the trees. After each game everybody sees how every colour is doing. When the last one ends, the colour with the best total wins, half of every other team turns into it, and the contract pays each member of the winning team by the points they earned.

Built for Stellar Hacks: Full Orbit. **Testnet only, not audited, no real money.**

**Play it: https://brendacali.github.io/Camaleon/** (press **Watch a demo**)

**Watch the one-minute video: https://youtu.be/2ZhFxvyKxL0**

![The home page: four chameleons running through the jungle, and the live Stellar ledger](docs/img/home.png)

<p>
  <img src="docs/img/race.png" alt="The fruit rain on the big screen: every player live, and the four teams below" width="70%">
  <img src="docs/img/phone.png" alt="The obstacle stretch on a phone, running with the red power" width="21%">
</p>

| Joining with a QR code | After the game, the winning team is paid |
|---|---|
| ![The lobby: a QR code, the prize and the players who joined](docs/img/lobby.png) | ![The final screen: the winning colour and what each player received](docs/img/paid.png) |

<p>
  <img src="docs/img/prize.png" alt="A winner sees the prize on the phone, and then the same prize in the wallet" width="60%">
</p>

Real screenshots, from testnet games where 12 of the players are simulated. The phone running the obstacles is in **Practice**, where the other runners are made up. In the video, the three phones are simulated too, and so is the camera that reads the QR code.

## Who it is for

Communities, universities and meetups that want the whole room to take part. A raffle has one winner and everybody else watches. Here nobody is eliminated: everybody plays all the games, and even if your team loses you may end up in the winning one.

Entry is always free and the organizer provides the prize. It is not a betting product.

## What is different

| | A usual raffle | A usual quiz game | Camaleón |
|---|---|---|---|
| Who takes part | Everybody waits, one person wins | Everybody plays | Everybody plays, until the end |
| Who gets the prize | One person | Usually the top few | A whole team, by points |
| Where the prize is before the game | With the organizer | With the organizer | Locked in a contract |
| Who hands it out | The organizer | The organizer | The contract, and anyone can trigger it |
| Can you check the result? | You trust the organizer | You trust the platform | Anyone can recompute it from public data |

## How to run

You need Node 22.12 or newer. No keys, wallet or environment variables.

```bash
git clone https://github.com/BrendaCali/Camaleon.git
cd Camaleon/web
npm install
npm run dev
```

Open http://localhost:5173 and press **Watch a demo** (the page is in English or Spanish). It creates a real game on testnet with 12 simulated players. Press **Start** when they have joined. A demo takes about five minutes. To try the three stretches without a match, press **Practice**.

In the demo you play too: your phone fills the window, and **See the big screen** shows what the room would see. In your own games, press **Play here** to play on the same computer. To use a phone, open the site through your computer's network address, which `npm run dev` prints.

Other commands:

```bash
npm test                      # web tests
npm run simulate -- 40 4 3    # a full testnet game: 40 players, 4 teams, 3 stages
cargo test                    # contract tests, from the repository root (Rust 1.91+)
stellar contract build        # builds the contract (Stellar CLI 30+, target wasm32v1-none)
```

## The wallet

Nobody needs to install anything. **Wallet** creates two test wallets in the browser, with free test XLM:

- **To play**: prizes arrive here.
- **To organize**: the prize of your event leaves from here.

Each one shows its balance, read from Stellar, and has two buttons. **Deposit** adds free test XLM, or shows a QR code and the address. **Send** moves money to any Stellar address. You can also connect [Varial](https://www.npmjs.com/package/@stellar/varial-sdk) (formerly Freighter), or save the address of another wallet, to take your prizes there.

**Join** opens the camera to scan the QR code of a match. It also reads a photo of it, or takes the number by hand. It only uses the game's number and never opens the address in the code.

When you create a game, the page shows what you have, what you will have left and about how much each winner would get. It doesn't let you lock a prize you can't pay. It also shows what that much real XLM is worth in dollars, at Coinbase's current price. That is only a reference: the game uses test money.

## Rules

The organizer approves the player list, and it can't change after that. Colours are dealt at random, in even teams. The race has three stretches (or six or nine). Everybody starts each one at the same second, with the same obstacles and the same fruit. The game runs on each phone, so a slow connection is no disadvantage.

| Stretch | What you do | Who does best |
|---|---|---|
| **Flies** | Run, and tap the flies to eat them with your tongue. The total of each colour is shown live at the top. 18 seconds | The team that eats more flies per player |
| **Obstacles** | Tap to jump over logs, rocks, thorns, water, wasps and a low hawk, or climb to the paths above, and reach the tree before the time runs out. Bottles change your colour and give you a power for 7 seconds: red burns what is on the ground, blue swims, green jumps twice, purple shoots down what flies. Bottles come in pairs, one up and one down, and you can only take one. Water slows you down unless you swim, and a fall costs 3 seconds. A small map shows how far the tree is. 45 seconds | The team that gets further per player |
| **Fruit rain** | Move from side to side and catch what falls. Fruit gives 1 point and a bottle of your colour gives 2. A bottle of another colour takes 1 away and dyes you that colour for a moment, and a chili takes 1 away. Every team gets as many bottles of its own colour. 40 seconds | The team with more points per player |

- Each stretch shares out 100% between the teams, according to their average score, and each team adds its percentage to its total. So every stretch weighs the same, and a bigger team has no advantage. Longer races repeat the three in the same order.
- Nobody changes colour until the last stretch is over. Then the best total wins, and half of every other team, rounded up and drawn at random, turns into the winning colour. That makes it the colour with the most chameleons, and the phones count them one by one.
- A player who sends no score counts as zero.
- A stretch closes as soon as everyone has finished, or after 110 seconds. Then there is a break of about 30 seconds with a countdown: first the percentage and the total of each colour, then how the next game is played. Phones already show the next game and the seconds left while the others finish.
- The best team of each stretch earns a point for each of its members. If several tie at the top, all of them do.
- The winning colour takes the whole prize, including those who have just joined it. Equal totals are decided by stretches won.
- The prize is split into shares: one for finishing in the winning team, plus one per point. Players who never sent a score get none.

## Why it needs Stellar

- **The organizer can't back out.** The prize is locked before anyone joins. It can only be refunded before the start, if nobody votes, or if a running game is abandoned for 30 minutes.
- **Nobody can change a score.** Each phone sends a hash of its score first and opens it after the stretch closes. Seeing how the others did doesn't let anybody touch their own result.
- **Anyone can recompute a stage.** Averages come from the revealed scores. Ties and who changes colour are seeded by their salts, so the result is the same whoever settles the round.
- **The game can't be stalled.** Any player's phone can settle a round or trigger the payment if the organizer's screen goes away.

## Proof on testnet

Contract: [`CCHO3REJ3R7S4RFVQORDXQTMPHUVGUSVXPIEIS4JW5T63NFLOF7TJGMG`](https://stellar.expert/explorer/testnet/contract/CCHO3REJ3R7S4RFVQORDXQTMPHUVGUSVXPIEIS4JW5T63NFLOF7TJGMG)

The deployed code is `build/camaleon.wasm`, sha256 `327ba012538d7316009c8ada0b42e0e659797d90ed3ebbdecb814819fbe40fbf`.

A simulated game with 40 players, the maximum. All 40 scores of each stage were sent at the same time and confirmed in about 5 seconds, and all 25 winners were paid. The time depends on how busy the public testnet server is: with earlier versions of the contract, runs took from 6 to 24 seconds, and all 40 still arrived. The scores were random; the games themselves are played by hand:

| Step | Transaction |
|---|---|
| Prize locked | [`0e382cdc…`](https://stellar.expert/explorer/testnet/tx/0e382cdc519d7d4d602b500eeab9afd10ee79ec7a940dd9f3902e79821567658) |
| Colours dealt | [`f03a9951…`](https://stellar.expert/explorer/testnet/tx/f03a9951e73b730e4a9201b29ad0347bd9b5b4e4696d4fe05fbf473e9d2d56f3) |
| Flies settled | [`140bf9a1…`](https://stellar.expert/explorer/testnet/tx/140bf9a10409cf786bbeec7478e16baec9a0489c0ce6146d421031c046e50a01) |
| Obstacles settled | [`006de394…`](https://stellar.expert/explorer/testnet/tx/006de3943f4f9287146eebd813fc42c21b39e740dc0275b58d81d977ad2a0cca) |
| Fruit rain settled, colours changed | [`fa1f421c…`](https://stellar.expert/explorer/testnet/tx/fa1f421c3f2df7eb9e147df23d3e28fa0c09c0bf4822317175ae6b3b871f1e23) |
| First payment batch | [`13889378…`](https://stellar.expert/explorer/testnet/tx/138893782864685c8c4415edef0d2c35b31f8dc5f1e3420f785b5875780fa3bc) |

### Following the money

On 1 January 2027 we ran a short scripted game with 4 simulated players and a prize of 100 test XLM, and read every balance before and after:

| Step | Result | Transaction |
|---|---|---|
| Prize locked | The contract's balance went up by exactly 100 XLM | [`c8d2d06d…`](https://stellar.expert/explorer/testnet/tx/c8d2d06d14af72488f61a21b975fa9e1552f4e54175d6e34c3c76fadd1d563f0) |
| Game settled | 5 shares of 20 XLM each | [`e0227896…`](https://stellar.expert/explorer/testnet/tx/e022789601edbc89f86537421c56d90ffa27c548e9616eaa4e1334d0f37e32a5) |
| Prize paid | The three winners received 40, 40 and 20 XLM, and the contract kept nothing | [`cbc2a32c…`](https://stellar.expert/explorer/testnet/tx/cbc2a32c5fa5684cfda6ba5bbc6c38853cf71fc6a1de250e89607271f0a672e7) |

We also tried to cheat against the deployed contract. These calls were simulated on testnet, so they left no transaction, and the contract refused them all. `cargo test` covers each one:

| Attempt | Answer | Test |
|---|---|---|
| The organizer takes the prize back during a game | Error 14, `NotAbandoned` | `host_cannot_take_the_prize_during_a_game` |
| Asking for the payment before the end | Error 3, `WrongStatus` | `cannot_be_paid_twice_or_early` |
| Asking for the payment twice | Nobody is paid again | `cannot_be_paid_twice_or_early` |
| Changing a score after sealing it | Error 11, `VoteMismatch` | `sealed_vote_cannot_change` |
| Sending an impossible score | Error 12, `BadScore` | `scores_over_the_limit_are_rejected` |

## Code map

| Path | What is there |
|---|---|
| `contracts/camaleon/src/lib.rs` | The contract |
| `contracts/camaleon/src/test.rs` | 31 tests, including cheating attempts |
| `web/src/game.js` | Contract calls, shared by the pages and the simulator |
| `web/src/home.js`, `web/src/start.js` | Home page; creating a game and joining one |
| `web/src/price.js` | The reference price of XLM in dollars |
| `web/src/scan.js` | Reads the QR code of a match, with the camera or from a photo |
| `web/src/purse.js`, `web/src/walletpage.js` | The wallets: balance, deposits, sending and connecting your own |
| `web/src/shell.js`, `web/src/words.js` | The bars around those pages, and their texts in both languages |
| `web/src/screen.js` | Big screen and organizer controls |
| `web/src/play.js` | The phone |
| `web/src/hunt.js`, `race.js`, `fruits.js` | The three stretches |
| `web/src/orchard.js` | What falls in the fruit rain, the same for a whole match, and what it is worth |
| `web/src/tally.js` | Flies or fruit of each colour, live |
| `web/src/track.js`, `run.js` | Obstacles and bottles, the same for a whole match, and the rules of the obstacle stretch |
| `web/src/next.js`, `web/src/clip.js`, `web/src/trail.js` | The break between games, with a short animation of how each one is played; the map to the tree and the names |
| `web/src/live.js`, `web/src/pack.js` | Where everybody is, live, and the other runners on your phone |
| `web/src/lanes.js` | The whole race, live on the big screen |
| `web/src/board.js`, `web/src/stats.js` | The table after each stretch, the change of colours and the final count |
| `web/src/jungle.js`, `web/src/sound.js` | The moving background, and sounds made in code |
| `web/src/art.js` | All the drawings, as SVG code |
| `web/src/bots.js` | Simulated players |

There is no backend of our own. The pages read and write Stellar directly, and live positions go through two free public MQTT relays (EMQX and HiveMQ).

## What is simulated, and known limits

- **Scores are reported by the players' phones.** Somebody who can program could send a false one. The contract rejects impossible scores (over 40 flies, 100% of the way or 100 fruit points), so a cheater counts as one very good player, no more. That is fine for small event prizes and not for large ones.
- **Live positions are only for show.** They carry the game number, the player's place in the list, how far it has got and, in the fruit rain, where it stands, with no names or wallets. Anybody could read or fake them, but scores and prizes come only from the contract. The live count of flies and fruit comes from them too. If the relays fail, you run without seeing the others, and the table after each stretch still comes from Stellar. A phone shows up to 10 rivals; the big screen shows everybody.
- In **Practice**, the other runners are made up.
- The demo's 12 players are bots with random scores. They are labelled as simulated and sign real testnet transactions.
- The prize is testnet XLM. The contract accepts any Stellar asset contract, but the pages only offer XLM.
- The page creates its test wallets in the browser, and their keys stay there without encryption. Clearing browser data loses them. That is fine for test money only.
- Matches are always signed by those wallets, so nobody has to approve a window in the middle of a race. Your own wallet is for moving money in and out.
- Connecting Varial and depositing from it follows its official SDK, but we have not tried it with the real extension yet. Without the extension, the page says so and offers to paste an address.
- One person with several phones could join several times. The organizer's approval of the list is the only defence.
- Starting colours use the network's own randomness, which is fine for small prizes and not for large ones.
- The last player to open a score could decide not to, which changes that stage's random seed. That score then counts as zero.
- A game holds up to 40 players.
- Phones talk to Stellar through one free public server. When it is overloaded, a score can arrive late and count as zero. A real event should use its own Stellar RPC provider.
- If a prize can't be delivered, it stays in the contract and the payment can be tried again.

## License

MIT
