extern crate std;

use super::*;
use soroban_sdk::testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke};
use soroban_sdk::token::{StellarAssetClient, TokenClient};
use soroban_sdk::IntoVal;

const PRIZE: i128 = 30_000_000;
// Valid scores in the fly and colour stages.
const GOOD: u32 = 12;
const POOR: u32 = 5;

struct T {
    env: Env,
    c: CamaleonClient<'static>,
    token: TokenClient<'static>,
    host: Address,
}

fn setup() -> T {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);
    let host = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env)).address();
    StellarAssetClient::new(&env, &sac).mint(&host, &(PRIZE * 10));
    let c = CamaleonClient::new(&env, &env.register(Camaleon, ()));
    let token = TokenClient::new(&env, &sac);
    T { env, c, token, host }
}

impl T {
    fn settings(&self, colors: u32, max_rounds: u32) -> Settings {
        Settings {
            token: self.token.address.clone(),
            prize: PRIZE,
            colors,
            max_rounds,
            vote_secs: 20,
            reveal_secs: 20,
        }
    }

    fn open(&self, n: u32, colors: u32, max_rounds: u32) -> (u32, Vec<Address>) {
        let id = self.c.create(&self.host, &self.settings(colors, max_rounds));
        let mut list = Vec::new(&self.env);
        for _ in 0..n {
            let a = Address::generate(&self.env);
            self.c.join(&id, &a, &String::from_str(&self.env, "Ana"));
            list.push_back(a);
        }
        (id, list)
    }

    fn started(&self, n: u32, colors: u32, max_rounds: u32) -> (u32, Vec<Address>) {
        let (id, list) = self.open(n, colors, max_rounds);
        self.c.start(&id, &list);
        (id, list)
    }

    fn salt(&self, i: u32) -> BytesN<32> {
        let mut b = [7u8; 32];
        b[..4].copy_from_slice(&i.to_be_bytes());
        BytesN::from_array(&self.env, &b)
    }

    fn vote(&self, id: u32, i: u32, score: u32) {
        let round = self.c.get_game(&id).round;
        self.c.vote(&id, &i, &self.c.seal_of(&id, &round, &i, &score, &self.salt(i)));
    }

    fn to_reveal(&self, id: u32) {
        self.env.ledger().set_timestamp(self.c.get_game(&id).vote_ends);
    }

    /// Every player votes what `f(colour, index)` says. `None` stays silent.
    fn round(&self, id: u32, f: impl Fn(u32, u32) -> Option<u32>) {
        let g = self.c.get_game(&id);
        let plan: std::vec::Vec<_> =
            g.players.iter().enumerate().map(|(i, p)| (i as u32, f(p.color, i as u32))).collect();
        for (i, m) in &plan {
            if let Some(m) = m {
                self.vote(id, *i, *m);
            }
        }
        self.to_reveal(id);
        for (i, m) in &plan {
            if let Some(m) = m {
                self.c.reveal(&id, i, m, &self.salt(*i));
            }
        }
        self.c.resolve(&id);
    }

    /// Puts the current round in the given stage.
    fn stage(&self, id: u32, stage: u32) {
        self.env.as_contract(&self.c.address, || {
            let mut g = load(&self.env, id).unwrap();
            g.stage = stage;
            save(&self.env, id, &g);
        });
    }

    fn pot(&self) -> i128 {
        self.token.balance(&self.c.address)
    }
}

fn colors_of(g: &Game) -> std::vec::Vec<u32> {
    g.players.iter().map(|p| p.color).collect()
}

#[test]
fn prize_is_locked_on_create() {
    let t = setup();
    t.c.create(&t.host, &t.settings(4, 8));
    assert_eq!(t.pot(), PRIZE);
    assert_eq!(t.token.balance(&t.host), PRIZE * 9);
}

#[test]
fn teams_are_even() {
    let t = setup();
    let (id, _) = t.started(10, 4, 8);
    let g = t.c.get_game(&id);
    for c in 0..4 {
        assert!((2..=3).contains(&count_color(&g, c)));
    }
}

#[test]
fn scores_over_the_limit_are_rejected() {
    let t = setup();
    for (stage, max) in MAX_SCORE.iter().enumerate() {
        let (id, _) = t.started(4, 2, 8);
        t.stage(id, stage as u32);
        t.vote(id, 0, max + 1);
        t.vote(id, 1, *max);
        t.to_reveal(id);
        let r = t.c.try_reveal(&id, &0, &(max + 1), &t.salt(0));
        assert_eq!(r, Err(Ok(Error::BadScore)));
        t.c.reveal(&id, &1, max, &t.salt(1));
    }
}

#[test]
fn losers_change_colour_and_stay() {
    let t = setup();
    let (id, _) = t.started(16, 2, 8);
    t.stage(id, CAMO);
    t.round(id, |color, _| Some(if color == 0 { GOOD } else { POOR }));
    let g = t.c.get_game(&id);
    assert_eq!(g.players.len(), 16);
    assert_eq!(count_color(&g, 0), 12);
    assert_eq!(count_color(&g, 1), 4);
    let d = g.last.clashes.get_unchecked(0);
    assert_eq!((d.winner, d.converted), (0, 4));
    // Only the 8 who were already in the winning team earn the point.
    for p in g.players.iter() {
        assert_eq!(p.points, if p.start_color == 0 { 1 } else { 0 });
    }
}

#[test]
fn tie_changes_nobody() {
    let t = setup();
    let (id, _) = t.started(8, 2, 8);
    t.stage(id, CAMO);
    let before = colors_of(&t.c.get_game(&id));
    t.round(id, |_, _| Some(POOR));
    let g = t.c.get_game(&id);
    assert_eq!(colors_of(&g), before);
    assert_eq!(g.round, 2);
}

#[test]
fn average_decides_so_size_is_no_advantage() {
    let t = setup();
    let (id, _) = t.started(9, 2, 8);
    // Team 0 has 5 players and a bigger total: 5 x 12 = 60 against 4 x 14 = 56.
    t.round(id, |color, _| Some(if color == 0 { 12 } else { 14 }));
    let d = t.c.get_game(&id).last.clashes.get_unchecked(0);
    assert_eq!((d.winner, d.converted), (1, 3));
    let results = if d.color_a == 0 { (d.result_a, d.result_b) } else { (d.result_b, d.result_a) };
    assert_eq!(results, (120, 140));
}

#[test]
fn players_who_send_nothing_count_as_zero() {
    let t = setup();
    let (id, _) = t.started(8, 2, 8);
    let g = t.c.get_game(&id);
    let one = g.players.iter().position(|p| p.color == 0).unwrap() as u32;
    // One great score out of four players averages less than four fair ones.
    t.round(id, |color, i| match color {
        0 if i == one => Some(20),
        0 => None,
        _ => Some(6),
    });
    assert_eq!(t.c.get_game(&id).last.clashes.get_unchecked(0).winner, 1);
}

#[test]
fn stages_alternate_and_the_hawk_is_last() {
    let t = setup();
    let (id, _) = t.started(8, 4, 5);
    let mut seen = std::vec![];
    while t.c.get_game(&id).status == Status::Playing {
        seen.push(t.c.get_game(&id).stage);
        t.stage(id, CAMO); // a tie, so that every round is played
        t.round(id, |_, _| Some(POOR));
    }
    assert_eq!(seen, [FLY, CAMO, FLY, CAMO, HAWK]);
}

#[test]
fn hawk_moves_exactly_the_caught_players() {
    for s in 0..8u32 {
        let t = setup();
        let (id, _) = t.started(16, 4, 1);
        let before = t.c.get_game(&id);
        assert_eq!(before.stage, HAWK);
        let pick = |i: u32| if i == s { None } else { Some(((i * 7 + s) % 3).min(1)) };
        t.round(id, |_, i| pick(i));
        let g = t.c.get_game(&id);
        let d = g.last.clashes.get_unchecked(0);
        let mut moved = 0;
        for i in 0..16 {
            let (old, new) = (before.players.get_unchecked(i).color, g.players.get_unchecked(i).color);
            let caught = pick(i) != Some(1);
            assert_eq!(new, if caught && d.winner != NONE { d.winner } else { old });
            moved += (old != new) as u32;
        }
        assert_eq!(d.converted, moved);
        let safe = |c: u32| {
            (0..16u32)
                .filter(|i| before.players.get_unchecked(*i).color == c && pick(*i) == Some(1))
                .count() as u32
        };
        assert_eq!(d.result_a, (0..4).map(safe).max().unwrap());
    }
}

#[test]
fn nobody_hides_so_nobody_wins_the_hawk() {
    let t = setup();
    let (id, _) = t.started(8, 2, 8);
    t.stage(id, HAWK);
    let before = colors_of(&t.c.get_game(&id));
    t.round(id, |_, _| None);
    let g = t.c.get_game(&id);
    assert_eq!(colors_of(&g), before);
    assert_eq!(g.last.clashes.get_unchecked(0).winner, NONE);
}

#[test]
fn winning_team_takes_the_whole_prize_by_points() {
    let t = setup();
    let (id, list) = t.started(12, 2, 3);
    // Team 0 wins two duels, then a tie ends the game: 6 -> 9 -> 11 players.
    for _ in 0..2 {
        t.stage(id, CAMO);
        t.round(id, |color, _| Some(if color == 0 { GOOD } else { POOR }));
    }
    t.stage(id, CAMO);
    t.round(id, |_, _| Some(POOR));
    let g = t.c.get_game(&id);
    assert_eq!((g.status, g.winner_color, count_color(&g, 0)), (Status::Finished, 0, 11));
    // 6 starters with 3 shares, 3 with 2 and 2 with 1.
    assert_eq!(g.share_value, PRIZE / 26);

    assert_eq!(t.c.pay(&id, &0, &7) + t.c.pay(&id, &7, &20), 11);
    for (i, a) in list.iter().enumerate() {
        let p = g.players.get_unchecked(i as u32);
        let shares = if p.color == 0 { 1 + p.points as i128 } else { 0 };
        assert_eq!(t.token.balance(&a), shares * g.share_value);
    }
    assert_eq!(t.pot(), 0);
}

#[test]
fn equal_teams_are_decided_by_points() {
    let t = setup();
    let (id, _) = t.started(8, 2, 1);
    t.stage(id, CAMO);
    t.env.as_contract(&t.c.address, || {
        let mut g = load(&t.env, id).unwrap();
        let i = g.players.iter().position(|p| p.color == 1).unwrap() as u32;
        let mut p = g.players.get_unchecked(i);
        p.points = 1;
        g.players.set(i, p);
        save(&t.env, id, &g);
    });
    t.round(id, |_, _| Some(POOR));
    assert_eq!(t.c.get_game(&id).winner_color, 1);
}

#[test]
fn a_team_that_never_voted_cannot_win() {
    let t = setup();
    let (id, _) = t.started(8, 2, 1);
    t.stage(id, CAMO);
    // Team 0 is alone in voting, with one player. The others never do.
    let g = t.c.get_game(&id);
    let one = g.players.iter().position(|p| p.color == 0).unwrap() as u32;
    t.round(id, |_, i| if i == one { Some(POOR) } else { None });
    let g = t.c.get_game(&id);
    assert_eq!(g.winner_color, 0);
    assert_eq!(t.c.pay(&id, &0, &8), 1);
    assert_eq!(t.token.balance(&g.players.get_unchecked(one).addr), PRIZE);
}

#[test]
fn four_colours_random_votes_always_balance() {
    let t = setup();
    StellarAssetClient::new(&t.env, &t.token.address).mint(&t.host, &(PRIZE * 10));
    for s in 0..12u32 {
        let (id, _) = t.started(8 + s, 4, 6);
        while t.c.get_game(&id).status == Status::Playing {
            let r = t.c.get_game(&id).round;
            t.round(id, |c, i| if (i + r + s) % 5 == 0 { None } else { Some((c * 2 + i * r + s) % 2) });
        }
        t.c.pay(&id, &0, &40);
        assert_eq!(t.pot(), 0, "game {s}");
    }
}

#[test]
fn only_players_who_voted_share_the_prize() {
    let t = setup();
    let (id, list) = t.started(4, 2, 1);
    t.stage(id, CAMO);
    t.round(id, |_, i| if i == 0 { None } else { Some(POOR) });
    t.c.pay(&id, &0, &4);
    let g = t.c.get_game(&id);
    for (i, a) in list.iter().enumerate() {
        let wins = i != 0 && g.players.get_unchecked(i as u32).color == g.winner_color;
        assert_eq!(t.token.balance(&a) > 0, wins);
    }
    assert_eq!(t.pot(), 0);
}

#[test]
fn nobody_voted_refunds_the_host() {
    let t = setup();
    let (id, _) = t.started(4, 2, 1);
    t.round(id, |_, _| None);
    assert_eq!(t.c.get_game(&id).status, Status::Refunded);
    assert_eq!(t.token.balance(&t.host), PRIZE * 10);
}

#[test]
fn outcome_does_not_depend_on_who_or_when_resolves() {
    let run = |delay: u64, stage: u32| {
        let t = setup();
        let (id, _) = t.started(20, 4, 8);
        let mut g = t.c.get_game(&id);
        // Same starting colours in both runs.
        for i in 0..20 {
            let mut p = g.players.get_unchecked(i);
            p.color = i % 4;
            g.players.set(i, p);
        }
        g.stage = stage;
        t.env.as_contract(&t.c.address, || save(&t.env, id, &g));
        for i in 0..20 {
            t.vote(id, i, (i / 4) % 2);
        }
        t.to_reveal(id);
        for i in 0..20 {
            t.c.reveal(&id, &i, &((i / 4) % 2), &t.salt(i));
        }
        t.env.ledger().with_mut(|l| {
            l.timestamp += delay;
            l.sequence_number += delay as u32;
        });
        t.c.resolve(&id);
        colors_of(&t.c.get_game(&id))
    };
    for stage in [FLY, CAMO, HAWK] {
        assert_eq!(run(0, stage), run(500, stage));
    }
}

// ---- Cheating attempts ----

#[test]
fn cannot_join_or_vote_twice() {
    let t = setup();
    let (id, list) = t.open(4, 2, 8);
    let a = list.get_unchecked(0);
    let name = String::from_str(&t.env, "Otra");
    assert_eq!(t.c.try_join(&id, &a, &name), Err(Ok(Error::AlreadyJoined)));
    t.c.start(&id, &list);
    t.vote(id, 0, GOOD);
    let again = t.c.seal_of(&id, &1, &0, &POOR, &t.salt(0));
    assert_eq!(t.c.try_vote(&id, &0, &again), Err(Ok(Error::AlreadyVoted)));
}

#[test]
fn list_cannot_repeat_or_include_strangers() {
    let t = setup();
    let (id, mut list) = t.open(4, 2, 8);
    list.push_back(list.get_unchecked(0));
    assert_eq!(t.c.try_start(&id, &list), Err(Ok(Error::BadPlayerList)));
    list.set(4, Address::generate(&t.env));
    assert_eq!(t.c.try_start(&id, &list), Err(Ok(Error::NotJoined)));
}

#[test]
fn nobody_enters_after_the_start() {
    let t = setup();
    let (id, _) = t.started(4, 2, 8);
    let late = Address::generate(&t.env);
    let r = t.c.try_join(&id, &late, &String::from_str(&t.env, "Tarde"));
    assert_eq!(r, Err(Ok(Error::WrongStatus)));
}

#[test]
fn sealed_vote_cannot_change() {
    let t = setup();
    let (id, _) = t.started(4, 2, 8);
    t.vote(id, 0, GOOD);
    t.to_reveal(id);
    let r = t.c.try_reveal(&id, &0, &POOR, &t.salt(0));
    assert_eq!(r, Err(Ok(Error::VoteMismatch)));
    let r = t.c.try_reveal(&id, &0, &GOOD, &t.salt(1));
    assert_eq!(r, Err(Ok(Error::VoteMismatch)));
    t.c.reveal(&id, &0, &GOOD, &t.salt(0));
}

#[test]
fn copied_seal_is_useless() {
    let t = setup();
    let (id, _) = t.started(4, 2, 8);
    let seal = t.c.seal_of(&id, &1, &0, &GOOD, &t.salt(0));
    t.c.vote(&id, &0, &seal);
    t.c.vote(&id, &1, &seal);
    t.to_reveal(id);
    let r = t.c.try_reveal(&id, &1, &GOOD, &t.salt(0));
    assert_eq!(r, Err(Ok(Error::VoteMismatch)));
}

#[test]
fn phases_are_enforced() {
    let t = setup();
    let (id, _) = t.started(4, 2, 8);
    t.vote(id, 0, GOOD);
    assert_eq!(t.c.try_reveal(&id, &0, &GOOD, &t.salt(0)), Err(Ok(Error::WrongPhase)));
    assert_eq!(t.c.try_resolve(&id), Err(Ok(Error::WrongPhase)));
    t.to_reveal(id);
    let seal = t.c.seal_of(&id, &1, &1, &POOR, &t.salt(1));
    assert_eq!(t.c.try_vote(&id, &1, &seal), Err(Ok(Error::WrongPhase)));
    // A sealed vote is still closed, so the round has to wait for it.
    assert_eq!(t.c.try_resolve(&id), Err(Ok(Error::WrongPhase)));
    t.env.ledger().set_timestamp(t.c.get_game(&id).reveal_ends);
    assert_eq!(t.c.try_reveal(&id, &0, &GOOD, &t.salt(0)), Err(Ok(Error::WrongPhase)));
    t.c.resolve(&id);
}

#[test]
fn cannot_vote_for_someone_else() {
    let t = setup();
    let (id, list) = t.started(4, 2, 8);
    let seal = t.c.seal_of(&id, &1, &1, &POOR, &t.salt(1));
    let thief = list.get_unchecked(0);
    let r = t
        .c
        .mock_auths(&[MockAuth {
            address: &thief,
            invoke: &MockAuthInvoke {
                contract: &t.c.address,
                fn_name: "vote",
                args: (id, 1u32, seal.clone()).into_val(&t.env),
                sub_invokes: &[],
            },
        }])
        .try_vote(&id, &1, &seal);
    assert!(r.is_err());
    assert_eq!(t.c.vote_status(&id).get_unchecked(1), 0);
}

#[test]
fn only_the_host_starts_or_refunds() {
    let t = setup();
    let (id, list) = t.open(4, 2, 8);
    t.env.set_auths(&[]);
    assert!(t.c.try_start(&id, &list).is_err());
    assert!(t.c.try_refund(&id).is_err());
    assert_eq!(t.pot(), PRIZE);
}

#[test]
fn host_cannot_take_the_prize_during_a_game() {
    let t = setup();
    let (id, _) = t.started(4, 2, 1);
    assert_eq!(t.c.try_refund(&id), Err(Ok(Error::NotAbandoned)));
    t.round(id, |_, _| Some(1));
    assert_eq!(t.c.try_refund(&id), Err(Ok(Error::WrongStatus)));
}

#[test]
fn abandoned_or_unstarted_game_is_refunded_once() {
    let t = setup();
    let (a, _) = t.open(2, 2, 8);
    t.c.refund(&a);
    assert_eq!(t.c.try_refund(&a), Err(Ok(Error::WrongStatus)));
    let (b, _) = t.started(4, 2, 8);
    t.env.ledger().set_timestamp(t.c.get_game(&b).reveal_ends + ABANDON_SECS);
    t.c.refund(&b);
    assert_eq!(t.token.balance(&t.host), PRIZE * 10);
}

#[test]
fn cannot_be_paid_twice_or_early() {
    let t = setup();
    let (id, list) = t.started(4, 2, 1);
    assert_eq!(t.c.try_pay(&id, &0, &4), Err(Ok(Error::WrongStatus)));
    t.stage(id, CAMO);
    t.round(id, |_, _| Some(POOR));
    assert_eq!(t.c.pay(&id, &0, &4), 2);
    assert_eq!(t.c.pay(&id, &0, &4), 0);
    let total: i128 = list.iter().map(|a| t.token.balance(&a)).sum();
    assert_eq!(total, PRIZE);
}

#[test]
fn games_do_not_share_money() {
    let t = setup();
    let (a, _) = t.started(4, 2, 1);
    let (b, _) = t.open(4, 2, 8);
    t.round(a, |_, _| Some(1));
    t.c.pay(&a, &0, &4);
    assert_eq!(t.pot(), PRIZE);
    t.c.refund(&b);
    assert_eq!(t.pot(), 0);
}

#[test]
fn bad_settings_are_rejected() {
    let t = setup();
    let ok = t.settings(4, 8);
    for s in [
        Settings { prize: 0, ..ok.clone() },
        Settings { prize: -5, ..ok.clone() },
        Settings { colors: 1, ..ok.clone() },
        Settings { colors: 5, ..ok.clone() },
        Settings { max_rounds: 0, ..ok.clone() },
        Settings { vote_secs: 1, ..ok.clone() },
        Settings { reveal_secs: 601, ..ok.clone() },
    ] {
        assert_eq!(t.c.try_create(&t.host, &s), Err(Ok(Error::BadSettings)));
    }
}

#[test]
fn a_stage_closes_early_only_when_everyone_has_played() {
    let t = setup();
    let (id, _) = t.started(4, 2, 8);
    let long = t.c.get_game(&id).vote_ends;
    for i in 0..3 {
        t.vote(id, i, GOOD);
    }
    assert_eq!(t.c.try_close(&id), Err(Ok(Error::WrongPhase)));
    assert_eq!(t.c.try_reveal(&id, &0, &GOOD, &t.salt(0)), Err(Ok(Error::WrongPhase)));

    t.vote(id, 3, POOR);
    t.c.close(&id);
    let g = t.c.get_game(&id);
    assert!(g.vote_ends < long);
    assert_eq!(g.reveal_ends, g.vote_ends + g.settings.reveal_secs);
    // It can't be closed again to stretch the time to open scores.
    assert_eq!(t.c.try_close(&id), Err(Ok(Error::WrongPhase)));

    for (i, score) in [GOOD, GOOD, GOOD, POOR].iter().enumerate() {
        t.c.reveal(&id, &(i as u32), score, &t.salt(i as u32));
    }
    t.c.resolve(&id);
    assert_eq!(t.c.get_game(&id).round, 2);
    // Scores of the last stage do not count for the new one.
    assert_eq!(t.c.try_close(&id), Err(Ok(Error::WrongPhase)));
}
