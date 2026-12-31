#![no_std]
//! Camaleon: a live team game for events, with a prize held by the contract.
//!
//! Each round is a short game played on every phone: catch flies, match a
//! colour, or hide from the hawk, which always comes last. Players send their
//! score sealed and open it later. Nobody is eliminated: losers change colour and
//! keep playing. The biggest team at the end takes the prize, shared by the
//! points each member earned.

use core::cmp::Ordering;
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Bytes,
    BytesN, Env, String, Vec,
};

#[cfg(test)]
mod test;

/// `resolve` reads one vote per player, so the group size is bounded.
pub const MAX_PLAYERS: u32 = 40;
pub const MAX_COLORS: u32 = 4;
pub const MAX_ROUNDS: u32 = 20;
pub const MAX_NAME_BYTES: u32 = 24;
pub const MIN_PHASE_SECS: u64 = 5;
pub const MAX_PHASE_SECS: u64 = 600;
/// A running game that nobody advances for this long can be refunded.
pub const ABANDON_SECS: u64 = 1800;

const DAY_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 7 * DAY_LEDGERS;
const TTL_EXTEND: u32 = 30 * DAY_LEDGERS;

/// Stages, and the highest score each one accepts. Scores come from the players'
/// phones, so the limit is what keeps a forged one from outweighing a team.
pub const FLY: u32 = 0;
pub const CAMO: u32 = 1;
pub const HAWK: u32 = 2;
/// Flies eaten; likeness to the colour in percent; 1 for reaching the tree unseen.
pub const MAX_SCORE: [u32; 3] = [40, 100, 1];
/// "Nothing": a round without a winner, no stage yet.
pub const NONE: u32 = 99;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    GameNotFound = 1,
    BadSettings = 2,
    WrongStatus = 3,
    AlreadyJoined = 4,
    BadName = 5,
    BadPlayerList = 6,
    NotJoined = 7,
    WrongPhase = 8,
    AlreadyVoted = 9,
    NoVote = 10,
    VoteMismatch = 11,
    BadScore = 12,
    NotPlayer = 13,
    NotAbandoned = 14,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Status {
    Open = 0,
    Playing = 1,
    Finished = 2,
    Refunded = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Settings {
    pub token: Address,
    pub prize: i128,
    pub colors: u32,
    pub max_rounds: u32,
    pub vote_secs: u64,
    pub reveal_secs: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Player {
    pub addr: Address,
    pub start_color: u32,
    pub color: u32,
    /// Rounds in which this player's team converted others while they were in it.
    pub points: u32,
    /// Revealed at least one vote. Only these players can be paid.
    pub played: bool,
    pub paid: bool,
}

/// One team against another. The hawk is one clash with `color_b` = NONE: the
/// team that hid best against everybody else.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Clash {
    pub color_a: u32,
    pub color_b: u32,
    /// Hawk: players safe. Otherwise the team's average score, in tenths.
    pub result_a: u32,
    pub result_b: u32,
    pub winner: u32,
    pub converted: u32,
}

/// How a round ended, kept so the screens can show it.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Outcome {
    pub stage: u32,
    pub clashes: Vec<Clash>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Game {
    pub host: Address,
    pub settings: Settings,
    pub status: Status,
    pub round: u32,
    pub stage: u32,
    pub vote_ends: u64,
    pub reveal_ends: u64,
    pub players: Vec<Player>,
    pub last: Outcome,
    pub winner_color: u32,
    /// What each share is worth. See `shares_of`.
    pub share_value: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Vote {
    pub seal: BytesN<32>,
    pub revealed: bool,
    pub score: u32,
    pub salt: BytesN<32>,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    NextId,
    Game(u32),
    Entry(u32, Address),
    Vote(u32, u32, u32),
}

#[contractevent]
pub struct Created {
    #[topic]
    pub game: u32,
    pub host: Address,
    pub prize: i128,
}

#[contractevent]
pub struct Joined {
    #[topic]
    pub game: u32,
    pub player: Address,
    pub name: String,
}

#[contractevent]
pub struct RoundResolved {
    #[topic]
    pub game: u32,
    pub round: u32,
    pub outcome: Outcome,
}

#[contractevent]
pub struct Finished {
    #[topic]
    pub game: u32,
    pub winner_color: u32,
    pub share_value: i128,
}

#[contractevent]
pub struct Paid {
    #[topic]
    pub game: u32,
    pub player: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Refunded {
    #[topic]
    pub game: u32,
    pub amount: i128,
}

#[contract]
pub struct Camaleon;

#[contractimpl]
impl Camaleon {
    /// Opens a game and moves the prize from the host into the contract.
    pub fn create(env: Env, host: Address, settings: Settings) -> Result<u32, Error> {
        host.require_auth();
        let phase_ok = |s: u64| (MIN_PHASE_SECS..=MAX_PHASE_SECS).contains(&s);
        if settings.prize <= 0
            || !(2..=MAX_COLORS).contains(&settings.colors)
            || !(1..=MAX_ROUNDS).contains(&settings.max_rounds)
            || !phase_ok(settings.vote_secs)
            || !phase_ok(settings.reveal_secs)
        {
            return Err(Error::BadSettings);
        }
        let store = env.storage().instance();
        let id: u32 = store.get(&Key::NextId).unwrap_or(1);
        store.set(&Key::NextId, &(id + 1));
        store.extend_ttl(TTL_THRESHOLD, TTL_EXTEND);

        let prize = settings.prize;
        let token = settings.token.clone();
        save(
            &env,
            id,
            &Game {
                host: host.clone(),
                settings,
                status: Status::Open,
                round: 0,
                stage: NONE,
                vote_ends: 0,
                reveal_ends: 0,
                players: Vec::new(&env),
                last: Outcome { stage: NONE, clashes: Vec::new(&env) },
                winner_color: NONE,
                share_value: 0,
            },
        );
        token::Client::new(&env, &token).transfer(&host, env.current_contract_address(), &prize);
        Created { game: id, host, prize }.publish(&env);
        Ok(id)
    }

    /// Asks to enter a game. Free. The host still has to approve the player.
    pub fn join(env: Env, game: u32, player: Address, name: String) -> Result<(), Error> {
        player.require_auth();
        if load(&env, game)?.status != Status::Open {
            return Err(Error::WrongStatus);
        }
        if name.is_empty() || name.len() > MAX_NAME_BYTES {
            return Err(Error::BadName);
        }
        let key = Key::Entry(game, player.clone());
        let store = env.storage().persistent();
        if store.has(&key) {
            return Err(Error::AlreadyJoined);
        }
        store.set(&key, &name);
        store.extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND);
        Joined { game, player, name }.publish(&env);
        Ok(())
    }

    /// The host approves the final list. Colours are dealt at random, in even
    /// teams, and the first round begins. The list can't change afterwards.
    pub fn start(env: Env, game: u32, players: Vec<Address>) -> Result<(), Error> {
        let mut g = load(&env, game)?;
        g.host.require_auth();
        if g.status != Status::Open {
            return Err(Error::WrongStatus);
        }
        let n = players.len();
        if n < g.settings.colors || n > MAX_PLAYERS {
            return Err(Error::BadPlayerList);
        }
        let mut deck: Vec<u32> = Vec::new(&env);
        for i in 0..n {
            deck.push_back(i % g.settings.colors);
        }
        env.prng().shuffle(&mut deck);

        for (i, addr) in players.iter().enumerate() {
            let i = i as u32;
            if players.first_index_of(&addr) != Some(i) {
                return Err(Error::BadPlayerList);
            }
            if !env.storage().persistent().has(&Key::Entry(game, addr.clone())) {
                return Err(Error::NotJoined);
            }
            let color = deck.get_unchecked(i);
            g.players.push_back(Player {
                addr,
                start_color: color,
                color,
                points: 0,
                played: false,
                paid: false,
            });
        }
        g.status = Status::Playing;
        next_round(&env, &mut g);
        save(&env, game, &g);
        Ok(())
    }

    /// Stores a sealed vote. `seal` is `seal_of(game, round, index, score, salt)`.
    pub fn vote(env: Env, game: u32, index: u32, seal: BytesN<32>) -> Result<(), Error> {
        let g = load(&env, game)?;
        let player = g.players.get(index).ok_or(Error::NotPlayer)?;
        player.addr.require_auth();
        if g.status != Status::Playing {
            return Err(Error::WrongStatus);
        }
        if env.ledger().timestamp() >= g.vote_ends {
            return Err(Error::WrongPhase);
        }
        let key = Key::Vote(game, g.round, index);
        let store = env.storage().temporary();
        if store.has(&key) {
            return Err(Error::AlreadyVoted);
        }
        store.set(
            &key,
            &Vote { seal, revealed: false, score: 0, salt: BytesN::from_array(&env, &[0; 32]) },
        );
        store.extend_ttl(&key, DAY_LEDGERS, DAY_LEDGERS);
        Ok(())
    }

    /// Opens a sealed vote once voting has closed. Anyone holding the salt can
    /// send it, so no signature from the player is needed.
    pub fn reveal(
        env: Env,
        game: u32,
        index: u32,
        score: u32,
        salt: BytesN<32>,
    ) -> Result<(), Error> {
        let g = load(&env, game)?;
        if g.status != Status::Playing {
            return Err(Error::WrongStatus);
        }
        let now = env.ledger().timestamp();
        if now < g.vote_ends || now >= g.reveal_ends {
            return Err(Error::WrongPhase);
        }
        if score > MAX_SCORE[g.stage as usize] {
            return Err(Error::BadScore);
        }
        let key = Key::Vote(game, g.round, index);
        let store = env.storage().temporary();
        let mut v: Vote = store.get(&key).ok_or(Error::NoVote)?;
        if v.revealed {
            return Err(Error::AlreadyVoted);
        }
        if v.seal != Self::seal_of(env.clone(), game, g.round, index, score, salt.clone()) {
            return Err(Error::VoteMismatch);
        }
        v.revealed = true;
        v.score = score;
        v.salt = salt;
        store.set(&key, &v);
        Ok(())
    }

    /// Ends the stage early once every player has sent a sealed score, so nobody
    /// waits for the clock. Anyone can call it.
    pub fn close(env: Env, game: u32) -> Result<(), Error> {
        let mut g = load(&env, game)?;
        if g.status != Status::Playing {
            return Err(Error::WrongStatus);
        }
        let now = env.ledger().timestamp();
        let store = env.storage().temporary();
        let everyone = (0..g.players.len()).all(|i| store.has(&Key::Vote(game, g.round, i)));
        if now >= g.vote_ends || !everyone {
            return Err(Error::WrongPhase);
        }
        g.vote_ends = now;
        g.reveal_ends = now + g.settings.reveal_secs;
        save(&env, game, &g);
        Ok(())
    }

    /// Settles the round. Anyone can call it, so the host can't stall a game.
    /// All randomness is seeded by the revealed salts: the outcome is the same
    /// whoever calls, and can be recomputed from public data.
    pub fn resolve(env: Env, game: u32) -> Result<(), Error> {
        let mut g = load(&env, game)?;
        if g.status != Status::Playing {
            return Err(Error::WrongStatus);
        }
        let now = env.ledger().timestamp();
        if now < g.vote_ends {
            return Err(Error::WrongPhase);
        }

        let n = g.players.len();
        let mut scores = [0; MAX_PLAYERS as usize];
        let mut seed = Bytes::new(&env);
        seed.extend_from_array(&game.to_be_bytes());
        seed.extend_from_array(&g.round.to_be_bytes());
        let mut still_sealed = false;
        for i in 0..n {
            let key = Key::Vote(game, g.round, i);
            let vote: Option<Vote> = env.storage().temporary().get(&key);
            if let Some(v) = vote {
                if !v.revealed {
                    still_sealed = true;
                    continue;
                }
                let mut p = g.players.get_unchecked(i);
                scores[i as usize] = v.score;
                seed.append(&v.salt.into());
                if !p.played {
                    p.played = true;
                    g.players.set(i, p);
                }
            }
        }
        // No need to wait for the deadline once every sealed vote is open.
        if now < g.reveal_ends && still_sealed {
            return Err(Error::WrongPhase);
        }
        let seed: BytesN<32> = env.crypto().sha256(&seed).into();
        env.prng().seed(seed.into());

        let mut clashes = Vec::new(&env);
        if g.stage == HAWK {
            clashes.push_back(play_hawk(&env, &mut g, &scores));
        } else {
            let mut active = active_colors(&env, &g);
            env.prng().shuffle(&mut active);
            let mut i = 0;
            // With an odd number of colours the last one rests this round.
            while i + 1 < active.len() {
                let (a, b) = (active.get_unchecked(i), active.get_unchecked(i + 1));
                clashes.push_back(play_clash(&env, &mut g, &scores, a, b));
                i += 2;
            }
        }
        g.last = Outcome { stage: g.stage, clashes };
        RoundResolved { game, round: g.round, outcome: g.last.clone() }.publish(&env);

        if active_colors(&env, &g).len() == 1 || g.round >= g.settings.max_rounds {
            finish(&env, game, &mut g);
        } else {
            next_round(&env, &mut g);
        }
        save(&env, game, &g);
        Ok(())
    }

    /// Pays up to `count` players starting at `from`. Anyone can call it and
    /// the money only goes to the players. Returns how many were paid. A
    /// transfer that fails (no trustline) is skipped and can be tried again.
    pub fn pay(env: Env, game: u32, from: u32, count: u32) -> Result<u32, Error> {
        let mut g = load(&env, game)?;
        if g.status != Status::Finished {
            return Err(Error::WrongStatus);
        }
        let end = from.saturating_add(count).min(g.players.len());
        let mut todo: Vec<(u32, i128)> = Vec::new(&env);
        for i in from..end {
            let mut p = g.players.get_unchecked(i);
            let amount = shares_of(&g, &p) * g.share_value;
            if !p.paid && amount > 0 {
                p.paid = true;
                g.players.set(i, p);
                todo.push_back((i, amount));
            }
        }
        // Mark first, transfer after, so a hostile token can't get paid twice.
        save(&env, game, &g);
        let token = token::Client::new(&env, &g.settings.token);
        let mut failed: Vec<u32> = Vec::new(&env);
        for (i, amount) in todo.iter() {
            let player = g.players.get_unchecked(i).addr;
            match token.try_transfer(&env.current_contract_address(), &player, &amount) {
                Ok(Ok(())) => Paid { game, player, amount }.publish(&env),
                _ => failed.push_back(i),
            }
        }
        if !failed.is_empty() {
            for i in failed.iter() {
                let mut p = g.players.get_unchecked(i);
                p.paid = false;
                g.players.set(i, p);
            }
            save(&env, game, &g);
        }
        Ok(todo.len() - failed.len())
    }

    /// Returns the prize to the host: any time before the game starts, or if a
    /// running game was abandoned. Never while a game is being played.
    pub fn refund(env: Env, game: u32) -> Result<(), Error> {
        let mut g = load(&env, game)?;
        g.host.require_auth();
        match g.status {
            Status::Open => {}
            Status::Playing => {
                if env.ledger().timestamp() < g.reveal_ends + ABANDON_SECS {
                    return Err(Error::NotAbandoned);
                }
            }
            _ => return Err(Error::WrongStatus),
        }
        refund_to_host(&env, game, &mut g);
        save(&env, game, &g);
        Ok(())
    }

    pub fn get_game(env: Env, game: u32) -> Result<Game, Error> {
        load(&env, game)
    }

    pub fn get_name(env: Env, game: u32, player: Address) -> Option<String> {
        env.storage().persistent().get(&Key::Entry(game, player))
    }

    /// Current round, one item per player: 0 no vote, 1 sealed, 2 revealed.
    pub fn vote_status(env: Env, game: u32) -> Result<Vec<u32>, Error> {
        let g = load(&env, game)?;
        let mut out = Vec::new(&env);
        for i in 0..g.players.len() {
            let v: Option<Vote> = env.storage().temporary().get(&Key::Vote(game, g.round, i));
            out.push_back(v.map_or(0, |v| if v.revealed { 2 } else { 1 }));
        }
        Ok(out)
    }

    /// sha256(game | round | index | score | salt), integers as 4 bytes big
    /// endian. The index stops a player from copying somebody else's seal.
    pub fn seal_of(
        env: Env,
        game: u32,
        round: u32,
        index: u32,
        score: u32,
        salt: BytesN<32>,
    ) -> BytesN<32> {
        let mut b = Bytes::new(&env);
        for n in [game, round, index, score] {
            b.extend_from_array(&n.to_be_bytes());
        }
        b.append(&salt.into());
        env.crypto().sha256(&b).into()
    }
}

/// One score per player. Whoever did not send one counts as zero.
type Scores = [u32; MAX_PLAYERS as usize];

fn load(env: &Env, id: u32) -> Result<Game, Error> {
    env.storage().persistent().get(&Key::Game(id)).ok_or(Error::GameNotFound)
}

fn save(env: &Env, id: u32, g: &Game) {
    let key = Key::Game(id);
    env.storage().persistent().set(&key, g);
    env.storage().persistent().extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND);
}

fn next_round(env: &Env, g: &mut Game) {
    g.round += 1;
    g.stage = if g.round >= g.settings.max_rounds {
        HAWK
    } else if g.round % 2 == 1 {
        FLY
    } else {
        CAMO
    };
    g.vote_ends = env.ledger().timestamp() + g.settings.vote_secs;
    g.reveal_ends = g.vote_ends + g.settings.reveal_secs;
}

fn count_color(g: &Game, color: u32) -> u32 {
    g.players.iter().filter(|p| p.color == color).count() as u32
}

fn active_colors(env: &Env, g: &Game) -> Vec<u32> {
    let mut out = Vec::new(env);
    for c in 0..g.settings.colors {
        if count_color(g, c) > 0 {
            out.push_back(c);
        }
    }
    out
}

/// Sum of a team's scores.
fn team_score(g: &Game, scores: &Scores, color: u32) -> u32 {
    g.players.iter().zip(scores).filter(|(p, _)| p.color == color).map(|(_, s)| s).sum()
}

/// Every member of a team that converted somebody earns a point.
fn give_points(g: &mut Game, color: u32) {
    for i in 0..g.players.len() {
        let mut p = g.players.get_unchecked(i);
        if p.color == color {
            p.points += 1;
            g.players.set(i, p);
        }
    }
}

/// Two teams compare their average score, so size is no advantage. Half of the
/// losing team changes colour.
fn play_clash(env: &Env, g: &mut Game, scores: &Scores, a: u32, b: u32) -> Clash {
    let (sum_a, sum_b) = (team_score(g, scores, a), team_score(g, scores, b));
    let (size_a, size_b) = (count_color(g, a), count_color(g, b));
    let mut clash = Clash {
        color_a: a,
        color_b: b,
        result_a: sum_a * 10 / size_a,
        result_b: sum_b * 10 / size_b,
        winner: NONE,
        converted: 0,
    };
    let (winner, loser) = match (sum_a * size_b).cmp(&(sum_b * size_a)) {
        Ordering::Greater => (a, b),
        Ordering::Less => (b, a),
        Ordering::Equal => return clash,
    };
    let mut losers: Vec<u32> = Vec::new(env);
    for (i, p) in g.players.iter().enumerate() {
        if p.color == loser {
            losers.push_back(i as u32);
        }
    }
    losers.shuffle();
    // Rounded up, so a team of one is converted too.
    clash.converted = losers.len().div_ceil(2);
    clash.winner = winner;
    give_points(g, winner);
    for i in losers.iter().take(clash.converted as usize) {
        let mut p = g.players.get_unchecked(i);
        p.color = winner;
        g.players.set(i, p);
    }
    clash
}

/// The hawk catches whoever it saw, and whoever did not play. The caught players
/// join the team with the most members safe, so the players won in earlier
/// rounds count here.
fn play_hawk(env: &Env, g: &mut Game, scores: &Scores) -> Clash {
    let safe: [u32; MAX_COLORS as usize] =
        core::array::from_fn(|c| team_score(g, scores, c as u32));
    let safe_in = |c: u32| safe[c as usize];
    let top = (0..MAX_COLORS).map(safe_in).max().unwrap_or(0);
    let mut best: Vec<u32> = Vec::new(env);
    for c in 0..MAX_COLORS {
        if top > 0 && safe_in(c) == top {
            best.push_back(c);
        }
    }
    best.shuffle();
    let mut clash = Clash {
        color_a: NONE,
        color_b: NONE,
        result_a: 0,
        result_b: 0,
        winner: NONE,
        converted: 0,
    };
    let Some(winner) = best.first() else { return clash };
    clash.color_a = winner;
    clash.result_a = safe_in(winner);
    let caught = |i: u32| scores[i as usize] == 0;
    let n = g.players.len();
    clash.converted =
        (0..n).filter(|i| caught(*i) && g.players.get_unchecked(*i).color != winner).count() as u32;
    if clash.converted == 0 {
        return clash;
    }
    clash.winner = winner;
    give_points(g, winner);
    for i in 0..n {
        let mut p = g.players.get_unchecked(i);
        if caught(i) && p.color != winner {
            p.color = winner;
            g.players.set(i, p);
        }
    }
    clash
}

/// Shares of the prize: one for finishing in the winning team, plus one per
/// point. Players who never voted get none.
fn shares_of(g: &Game, p: &Player) -> i128 {
    if p.played && p.color == g.winner_color {
        1 + p.points as i128
    } else {
        0
    }
}

fn finish(env: &Env, id: u32, g: &mut Game) {
    // Most players, then most points. A full tie is broken by the round's seed.
    let mut leaders: Vec<u32> = Vec::new(env);
    let mut top = (0, 0);
    for c in 0..g.settings.colors {
        let team = || g.players.iter().filter(|p| p.color == c);
        if !team().any(|p| p.played) {
            continue; // nobody to pay in this team
        }
        let score = (team().count() as u32, team().map(|p| p.points).sum::<u32>());
        if score > top {
            top = score;
            leaders = Vec::new(env);
        }
        if score == top {
            leaders.push_back(c);
        }
    }
    if leaders.is_empty() {
        refund_to_host(env, id, g);
        return;
    }
    leaders.shuffle();
    g.winner_color = leaders.get_unchecked(0);
    g.status = Status::Finished;

    let prize = g.settings.prize;
    let shares: i128 = g.players.iter().map(|p| shares_of(g, &p)).sum();
    g.share_value = prize / shares;
    Finished { game: id, winner_color: g.winner_color, share_value: g.share_value }.publish(env);
    // What the division leaves over goes back to the host.
    let dust = prize - g.share_value * shares;
    if dust > 0 {
        let from = env.current_contract_address();
        let _ = token::Client::new(env, &g.settings.token).try_transfer(&from, &g.host, &dust);
    }
}

fn refund_to_host(env: &Env, id: u32, g: &mut Game) {
    g.status = Status::Refunded;
    let amount = g.settings.prize;
    token::Client::new(env, &g.settings.token).transfer(
        &env.current_contract_address(),
        &g.host,
        &amount,
    );
    Refunded { game: id, amount }.publish(env);
}
