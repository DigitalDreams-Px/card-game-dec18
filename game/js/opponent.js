// Gilded Reef — opponent.js
// Captain Mirelle's brain. Her intent is telegraphed each round (so the
// player can read and counter her), then she picks a legal commitment by
// scoring candidate subsets against that intent and the player's visible
// committed strength — she never sees the player's uncommitted hand.
(function () {
  'use strict';
  var GR = (window.GR = window.GR || {});

  GR.INTENTS = {
    aggressive: { label: 'Aggressive', icon: '⚔', hint: 'Mirelle is reaching for her biggest cards.' },
    guarding:   { label: 'Guarding',   icon: '🛡', hint: 'Mirelle will spend little and heal if she can.' },
    greedy:     { label: 'Greedy',     icon: '✦', hint: 'Mirelle is hunting a combo, whatever it costs.' },
    desperate:  { label: 'Desperate',  icon: '🔥', hint: 'Mirelle is hurt and will throw everything in.' },
  };

  // Intent follows from the visible game state, so it is honest telegraphing.
  GR.foeIntent = function (state) {
    var f = state.foe, p = state.player;
    if (f.life <= 9) return 'desperate';
    var hasPair = false, seen = {};
    f.hand.forEach(function (c) { if (seen[c.value]) hasPair = true; seen[c.value] = true; });
    if (hasPair && state.round % 2 === 0) return 'greedy';
    if (f.life < p.life - 6 && f.hand.some(function (c) { return c.suit === 'pearl'; })) return 'guarding';
    if (state.round % 3 === 0) return 'guarding';
    return 'aggressive';
  };

  function subsets(hand, maxSize) {
    var out = [[]];
    function walk(start, picked) {
      if (picked.length > 0) out.push(picked.slice());
      if (picked.length >= maxSize) return;
      for (var i = start; i < hand.length; i++) {
        picked.push(hand[i]);
        walk(i + 1, picked);
        picked.pop();
      }
    }
    walk(0, []);
    return out;
  }

  // Score one candidate commitment under an intent. Higher is better for her.
  GR.scoreFoeCandidate = function (state, cards, intent, playerStrength) {
    var trumpId = GR.trump(state).id;
    var str = GR.clashStrength(cards, trumpId);
    var cost = GR.totalCost(cards);
    var score = str.total * 2 - cost * 2.2; // raw strength, real thrift:
    // Mirelle commits second, so she must not win every clash by overspending
    var suits = {};
    cards.forEach(function (c) { suits[c.suit] = true; });
    if (intent === 'aggressive') {
      score += str.total; // chase the biggest number
      if (suits.coral) score += 4;
    } else if (intent === 'guarding') {
      score -= cost * 3; // keep cards and energy in reserve
      if (suits.pearl) score += 10;
      if (str.total > playerStrength) score += 12; // still win cheaply if possible
      if (cards.length > 2) score -= 8;
    } else if (intent === 'greedy') {
      score += str.comboTotal * 4; // combos above all
    } else if (intent === 'desperate') {
      score += str.total * 2 + cards.length * 3; // everything, now
      if (suits.pearl) score += 6;
    }
    // Winning the clash at all is worth a bonus; winning by a landslide
    // with expensive cards is waste she avoids on lower difficulties.
    if (str.total > playerStrength) score += 15;
    if (state.difficulty === 'calm') score -= Math.max(0, str.total - playerStrength - 6);
    return score;
  };

  // Pick Mirelle's commitment. Calm difficulty sometimes plays the
  // second-best line, so new players can punish mistakes.
  GR.chooseFoeCommit = function (state, intent) {
    var f = state.foe;
    // She reads the committed cards but underestimates combo synergy,
    // which offsets the player's disadvantage of committing first.
    var playerStrength = Math.max(0,
      GR.clashStrength(state.player.committed, GR.trump(state).id).total - 4);
    var legal = subsets(f.hand, GR.MAX_COMMIT).filter(function (cards) {
      return GR.totalCost(cards) <= f.energy;
    });
    var scored = legal.map(function (cards) {
      return { cards: cards, score: GR.scoreFoeCandidate(state, cards, intent, playerStrength) };
    }).sort(function (a, b) { return b.score - a.score; });
    if (!scored.length) return [];
    var pick = scored[0];
    if (state.difficulty === 'calm' && scored.length > 3 && state.rng() < 0.35) {
      pick = scored[1 + Math.floor(state.rng() * Math.min(3, scored.length - 1))];
    }
    // Never commit literally nothing while holding a playable card.
    if (pick.cards.length === 0 && f.hand.length) {
      var cheapest = f.hand.slice().sort(function (a, b) { return a.cost - b.cost; })[0];
      if (cheapest.cost <= f.energy) return [cheapest];
    }
    return pick.cards;
  };
})();
