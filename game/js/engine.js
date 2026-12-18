// Gilded Reef — engine.js
// Match state and rules: life totals, energy that grows each round, drawing,
// committing cards to a clash, suit effects on a clash win, streaks, score,
// and the win/loss check. Pure logic — no DOM — so it can be tested headless.
(function () {
  'use strict';
  var GR = (window.GR = window.GR || {});

  GR.DIFFICULTIES = {
    calm:    { label: 'Calm',    foeLife: 26, foeEnergyBonus: 0, blurb: 'A gentle current. Learn the reef.' },
    storm:   { label: 'Storm',   foeLife: 30, foeEnergyBonus: 0, blurb: 'The true duel. Even tides.' },
    tempest: { label: 'Tempest', foeLife: 34, foeEnergyBonus: 1, blurb: 'The reef fights back. +1 foe energy.' },
  };
  GR.START_LIFE = 30;
  GR.HAND_LIMIT = 7;
  GR.MAX_COMMIT = 4;

  // Energy for a round: 4 in round 1, +1 every two rounds, capped at 7.
  GR.energyForRound = function (round) {
    return Math.min(7, 4 + Math.floor((round - 1) / 2));
  };

  GR.newMatch = function (difficulty, seed) {
    var diff = GR.DIFFICULTIES[difficulty] || GR.DIFFICULTIES.storm;
    var rng = GR.makeRng(seed || (Date.now() % 2147483647));
    var state = {
      difficulty: difficulty in GR.DIFFICULTIES ? difficulty : 'storm',
      rng: rng,
      deck: GR.buildDeck(rng),
      discard: [],
      round: 1,
      phase: 'commit', // commit -> clash -> over
      player: { name: 'You', life: GR.START_LIFE, maxLife: GR.START_LIFE, hand: [], committed: [], energy: 0, bonusEnergy: 0, streak: 0 },
      foe: { name: 'Captain Mirelle', life: diff.foeLife, maxLife: diff.foeLife, hand: [], committed: [], energy: 0, bonusEnergy: 0, streak: 0 },
      score: 0,
      clashesWon: 0,
      biggestHit: 0,
      log: [],
      lastClash: null,
      winner: null,
      swappedThisRound: false,
    };
    GR.drawCards(state, state.player, 5);
    GR.drawCards(state, state.foe, 5);
    GR.beginRound(state);
    return state;
  };

  GR.drawCards = function (state, who, count) {
    var drawn = [];
    for (var i = 0; i < count && who.hand.length < GR.HAND_LIMIT; i++) {
      if (state.deck.length === 0) {
        if (state.discard.length === 0) break;
        state.deck = GR.shuffle(state.discard, state.rng);
        state.discard = [];
        GR.log(state, 'The discard pile is shuffled back into the deck.');
      }
      var card = state.deck.pop();
      who.hand.push(card);
      drawn.push(card);
    }
    return drawn;
  };

  GR.log = function (state, text) {
    state.log.push(text);
    if (state.log.length > 40) state.log.shift();
  };

  GR.beginRound = function (state) {
    var base = GR.energyForRound(state.round);
    state.player.energy = base + state.player.bonusEnergy;
    state.foe.energy = base + state.foe.bonusEnergy +
      (GR.DIFFICULTIES[state.difficulty].foeEnergyBonus || 0);
    state.player.bonusEnergy = 0;
    state.foe.bonusEnergy = 0;
    state.player.committed = [];
    state.foe.committed = [];
    state.swappedThisRound = false;
    state.phase = 'commit';
  };

  GR.trump = function (state) { return GR.trumpForRound(state.round); };

  // Toggle a hand card in/out of the player's commitment, respecting
  // energy and the commit cap. Returns an error string or null.
  GR.toggleCommit = function (state, uid) {
    if (state.phase !== 'commit') return 'The clash is already joined.';
    var p = state.player;
    var idx = -1;
    for (var i = 0; i < p.committed.length; i++) if (p.committed[i].uid === uid) idx = i;
    if (idx >= 0) { p.committed.splice(idx, 1); return null; }
    var card = null;
    p.hand.forEach(function (c) { if (c.uid === uid) card = c; });
    if (!card) return 'That card is not in your hand.';
    if (p.committed.length >= GR.MAX_COMMIT) return 'At most ' + GR.MAX_COMMIT + ' cards per clash.';
    if (GR.totalCost(p.committed) + card.cost > p.energy) {
      return 'Not enough energy — that card costs ' + card.cost + '.';
    }
    p.committed.push(card);
    return null;
  };

  // Once per round the player may swap one hand card for a fresh draw —
  // the mulligan that turns a dead hand into a decision.
  GR.swapCard = function (state, uid) {
    if (state.phase !== 'commit') return 'Too late to swap.';
    if (state.swappedThisRound) return 'You have already swapped this round.';
    var p = state.player, idx = -1;
    p.hand.forEach(function (c, i) { if (c.uid === uid) idx = i; });
    if (idx < 0) return 'That card is not in your hand.';
    var out = p.hand.splice(idx, 1)[0];
    p.committed = p.committed.filter(function (c) { return c.uid !== uid; });
    state.discard.push(out);
    state.swappedThisRound = true;
    var drawn = GR.drawCards(state, p, 1);
    GR.log(state, 'You swap the ' + out.name + (drawn.length ? ' for a fresh card.' : '.'));
    return null;
  };

  // Suit effects granted to the clash winner for each distinct suit they
  // committed. Returns human-readable effect lines.
  GR.applySuitEffects = function (state, winner, loser, committed, damage) {
    var effects = [], seen = {};
    committed.forEach(function (c) { seen[c.suit] = true; });
    if (seen.coral) { damage += 2; effects.push('Coral bites: +2 damage'); }
    if (seen.pearl) {
      var healed = Math.min(3, winner.maxLife - winner.life);
      winner.life += healed;
      effects.push('Pearl mends: +' + healed + ' life');
    }
    if (seen.tide) {
      var d = GR.drawCards(state, winner, 1);
      effects.push(d.length ? 'Tide provides: draw a card' : 'Tide provides: hand full');
    }
    if (seen.sun) { winner.bonusEnergy += 1; effects.push('Sun favours: +1 energy next round'); }
    return { damage: damage, effects: effects };
  };

  // Resolve a clash once both sides have committed. The stronger total
  // deals the difference (plus Coral) to the loser; a tie deals 1 to both
  // ("the reef takes its toll") so stalling never wins.
  GR.resolveClash = function (state) {
    var trumpId = GR.trump(state).id;
    var p = state.player, f = state.foe;
    var pStr = GR.clashStrength(p.committed, trumpId);
    var fStr = GR.clashStrength(f.committed, trumpId);
    var result = {
      round: state.round, trump: trumpId,
      playerCards: p.committed.slice(), foeCards: f.committed.slice(),
      playerStrength: pStr, foeStrength: fStr,
      winner: null, damage: 0, effects: [], headline: '',
    };
    if (pStr.total === fStr.total) {
      p.life -= 1; f.life -= 1;
      p.streak = 0; f.streak = 0;
      result.headline = 'Dead heat at ' + pStr.total + ' — the reef takes 1 life from both.';
    } else {
      var playerWon = pStr.total > fStr.total;
      var winner = playerWon ? p : f;
      var loser = playerWon ? f : p;
      var margin = Math.abs(pStr.total - fStr.total);
      var applied = GR.applySuitEffects(state, winner, loser, winner.committed, margin);
      loser.life -= applied.damage;
      winner.streak += 1;
      loser.streak = 0;
      result.winner = playerWon ? 'player' : 'foe';
      result.damage = applied.damage;
      result.effects = applied.effects;
      result.headline = (playerWon ? 'You win the clash ' : 'Mirelle wins the clash ') +
        pStr.total + '–' + fStr.total + ' and deal' + (playerWon ? '' : 's') + ' ' + applied.damage + ' damage.';
      if (playerWon) {
        state.clashesWon += 1;
        state.biggestHit = Math.max(state.biggestHit, applied.damage);
        state.score += applied.damage * 10 + pStr.comboTotal * 5 + (p.streak - 1) * 15;
      }
    }
    // Committed cards leave both hands for the discard pile.
    [p, f].forEach(function (who) {
      who.committed.forEach(function (c) {
        who.hand = who.hand.filter(function (h) { return h.uid !== c.uid; });
        state.discard.push(c);
      });
      who.committed = [];
    });
    state.lastClash = result;
    GR.log(state, 'Round ' + state.round + ': ' + result.headline);
    result.effects.forEach(function (e) { GR.log(state, '  ' + e + '.'); });

    if (p.life <= 0 || f.life <= 0) {
      state.phase = 'over';
      state.winner = f.life <= 0 && p.life > 0 ? 'player' : (p.life <= 0 && f.life > 0 ? 'foe' : 'draw');
      if (state.winner === 'player') state.score += p.life * 25 + 500;
      return result;
    }
    state.round += 1;
    GR.drawCards(state, p, 2);
    GR.drawCards(state, f, 2);
    GR.beginRound(state);
    return result;
  };

  GR.energyLeft = function (state) {
    return state.player.energy - GR.totalCost(state.player.committed);
  };
})();
