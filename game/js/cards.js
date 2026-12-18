// Gilded Reef — cards.js
// The deck: four reef suits told apart by colour AND shape, card costs,
// combo detection (pairs, flushes, runs) and the rotating trump "current".
(function () {
  'use strict';
  var GR = (window.GR = window.GR || {});

  // Each suit: a shape glyph, a colour pair, a one-line power, and the
  // effect it grants its owner when that owner wins a clash with it in play.
  GR.SUITS = [
    { id: 'tide',  name: 'Tide',  glyph: '≋', color: '#0e7c9c', deep: '#083f57', soft: '#d9f2fa',
      power: 'Win: draw a card', art: 'wave' },
    { id: 'coral', name: 'Coral', glyph: '✿', color: '#e04a63', deep: '#7c1d31', soft: '#fde3e8',
      power: 'Win: +2 damage', art: 'coral' },
    { id: 'pearl', name: 'Pearl', glyph: '●', color: '#8a6fd6', deep: '#46307e', soft: '#ece5fb',
      power: 'Win: heal 3 life', art: 'pearl' },
    { id: 'sun',   name: 'Sun',   glyph: '☀', color: '#e08a00', deep: '#7a4a00', soft: '#fdf0d3',
      power: 'Win: +1 energy', art: 'sun' },
  ];
  GR.suitById = function (id) {
    for (var i = 0; i < GR.SUITS.length; i++) if (GR.SUITS[i].id === id) return GR.SUITS[i];
    return GR.SUITS[0];
  };

  GR.RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  GR.RANK_NAMES = { J: 'Herald', Q: 'Sovereign', K: 'Tideking', A: 'Leviathan' };

  // Energy cost by rank value (2..14): cheap cards are efficient filler,
  // face cards hit hard but eat the whole turn's energy.
  GR.cardCost = function (value) {
    if (value <= 5) return 1;
    if (value <= 9) return 2;
    if (value <= 13) return 3;
    return 4; // Ace
  };

  var nextId = 1;
  GR.makeCard = function (suitId, value) {
    return {
      uid: nextId++,
      suit: suitId,
      value: value,
      rank: GR.RANKS[value - 2],
      cost: GR.cardCost(value),
      name: (GR.RANK_NAMES[GR.RANKS[value - 2]] || GR.RANKS[value - 2]) + ' of ' + GR.suitById(suitId).name,
    };
  };

  // A seeded RNG so screenshot staging (?seed=) and tests are deterministic.
  GR.makeRng = function (seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  GR.buildDeck = function (rng) {
    var deck = [];
    GR.SUITS.forEach(function (suit) {
      for (var v = 2; v <= 14; v++) deck.push(GR.makeCard(suit.id, v));
    });
    return GR.shuffle(deck, rng);
  };

  GR.shuffle = function (cards, rng) {
    var a = cards.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };

  // The trump suit ("the current") rotates every round in suit order.
  GR.trumpForRound = function (round) {
    return GR.SUITS[(round - 1) % GR.SUITS.length];
  };

  // Effective power of one card this round: face value, +3 if it rides
  // the current (trump suit).
  GR.cardPower = function (card, trumpId) {
    return card.value + (card.suit === trumpId ? 3 : 0);
  };

  // Combo bonuses for a committed set of cards. Returns a list of
  // {label, bonus} so the UI can name exactly what scored.
  GR.comboBonuses = function (cards) {
    var out = [];
    if (cards.length < 2) return out;
    var byValue = {}, bySuit = {}, values = [];
    cards.forEach(function (c) {
      byValue[c.value] = (byValue[c.value] || 0) + 1;
      bySuit[c.suit] = (bySuit[c.suit] || 0) + 1;
      if (values.indexOf(c.value) < 0) values.push(c.value);
    });
    Object.keys(byValue).forEach(function (v) {
      if (byValue[v] >= 3) out.push({ label: 'Triple ' + GR.RANKS[v - 2] + 's', bonus: 9 });
      else if (byValue[v] === 2) out.push({ label: 'Pair of ' + GR.RANKS[v - 2] + 's', bonus: 4 });
    });
    Object.keys(bySuit).forEach(function (s) {
      if (bySuit[s] >= 3) out.push({ label: GR.suitById(s).name + ' flush', bonus: 6 });
    });
    values.sort(function (a, b) { return a - b; });
    var run = 1, bestRun = 1;
    for (var i = 1; i < values.length; i++) {
      run = values[i] === values[i - 1] + 1 ? run + 1 : 1;
      if (run > bestRun) bestRun = run;
    }
    if (bestRun >= 4) out.push({ label: 'Reef run of ' + bestRun, bonus: 8 });
    else if (bestRun === 3) out.push({ label: 'Reef run of 3', bonus: 5 });
    return out;
  };

  // Total clash strength of a committed set, with a readable breakdown.
  GR.clashStrength = function (cards, trumpId) {
    var base = 0;
    cards.forEach(function (c) { base += GR.cardPower(c, trumpId); });
    var combos = GR.comboBonuses(cards);
    var comboTotal = combos.reduce(function (s, c) { return s + c.bonus; }, 0);
    return { base: base, combos: combos, comboTotal: comboTotal, total: base + comboTotal };
  };

  GR.totalCost = function (cards) {
    return cards.reduce(function (s, c) { return s + c.cost; }, 0);
  };
})();
