// Gilded Reef — render.js
// Everything the player sees: procedural SVG suit art, card elements,
// the table, life bars, energy pips, banners, and the animated sea behind.
(function () {
  'use strict';
  var GR = (window.GR = window.GR || {});

  function el(id) { return document.getElementById(id); }
  GR.el = el;

  // Hand-drawn-feel suit emblems as inline SVG — no image files anywhere.
  GR.suitArt = function (suit) {
    var c = suit.color, d = suit.deep;
    if (suit.art === 'wave') {
      return '<svg viewBox="0 0 64 64"><path d="M6 26 Q18 12 30 26 T54 26" fill="none" stroke="' + c +
        '" stroke-width="6" stroke-linecap="round"/><path d="M6 40 Q18 26 30 40 T54 40" fill="none" stroke="' + d +
        '" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="12" r="5" fill="' + c + '"/></svg>';
    }
    if (suit.art === 'coral') {
      return '<svg viewBox="0 0 64 64"><path d="M32 56 V30 M32 40 L18 26 M32 34 L46 20 M18 26 L14 14 M46 20 L50 9 M32 30 L28 16" ' +
        'fill="none" stroke="' + c + '" stroke-width="6" stroke-linecap="round"/>' +
        '<circle cx="14" cy="12" r="5" fill="' + d + '"/><circle cx="51" cy="8" r="5" fill="' + d +
        '"/><circle cx="27" cy="13" r="5" fill="' + d + '"/></svg>';
    }
    if (suit.art === 'pearl') {
      return '<svg viewBox="0 0 64 64"><path d="M10 44 Q32 62 54 44 L48 30 Q32 40 16 30 Z" fill="' + d + '"/>' +
        '<circle cx="32" cy="28" r="14" fill="' + c + '"/><circle cx="27" cy="22" r="5" fill="#fff" opacity=".85"/></svg>';
    }
    // sun
    var rays = '';
    for (var i = 0; i < 8; i++) {
      var a = (Math.PI / 4) * i;
      rays += '<line x1="' + (32 + 17 * Math.cos(a)).toFixed(1) + '" y1="' + (32 + 17 * Math.sin(a)).toFixed(1) +
        '" x2="' + (32 + 25 * Math.cos(a)).toFixed(1) + '" y2="' + (32 + 25 * Math.sin(a)).toFixed(1) +
        '" stroke="' + c + '" stroke-width="5" stroke-linecap="round"/>';
    }
    return '<svg viewBox="0 0 64 64">' + rays + '<circle cx="32" cy="32" r="13" fill="' + c +
      '"/><circle cx="32" cy="32" r="13" fill="none" stroke="' + d + '" stroke-width="3"/></svg>';
  };

  // One face-up card element: rank + suit top-left, gold cost coin top-right,
  // big emblem centre, name and suit power along the bottom.
  GR.cardElement = function (card, trumpId) {
    var suit = GR.suitById(card.suit);
    var div = document.createElement('div');
    div.className = 'card suit-' + suit.id;
    div.dataset.uid = card.uid;
    div.title = card.name + ' — power ' + GR.cardPower(card, trumpId) + ', cost ' + card.cost +
      '. ' + suit.power + '.';
    div.innerHTML =
      '<div class="corner" style="color:' + suit.deep + '"><span class="rank">' + card.rank +
      '</span><span class="corner-suit" style="color:' + suit.color + '">' + suit.glyph + '</span></div>' +
      '<div class="cost" title="Energy cost">' + card.cost + '</div>' +
      '<div class="art">' + GR.suitArt(suit) + '</div>' +
      (card.suit === trumpId ? '<div class="trump-tag">current +3</div>' : '') +
      '<div class="card-name" style="color:' + suit.deep + '">' + card.name + '</div>' +
      '<div class="card-power">' + suit.power + '</div>';
    return div;
  };

  GR.cardBackElement = function () {
    var div = document.createElement('div');
    div.className = 'card card-back';
    div.innerHTML = '<span class="back-glyph">⚓</span>';
    return div;
  };

  function strengthText(str, label) {
    if (!str || str.total === 0) return '';
    var combos = str.combos.map(function (c) {
      return '<span class="combo">' + c.label + ' +' + c.bonus + '</span>';
    }).join(' · ');
    return label + ' <b>' + str.total + '</b>' + (combos ? ' — ' + combos : '');
  }

  // Full table redraw from state. view: {intent, banner, foeRevealed,
  // clashWinner, swapArmed, onCardClick}
  GR.renderTable = function (state, view) {
    var trump = GR.trump(state);
    var p = state.player, f = state.foe;

    el('foe-life-fill').style.width = Math.max(0, (f.life / f.maxLife) * 100) + '%';
    el('foe-life-text').textContent = '♥ ' + Math.max(0, f.life) + ' / ' + f.maxLife;
    el('player-life-fill').style.width = Math.max(0, (p.life / p.maxLife) * 100) + '%';
    el('player-life-text').textContent = '♥ ' + Math.max(0, p.life) + ' / ' + p.maxLife;
    el('player-streak').textContent = p.streak >= 2 ? '🔥 ' + p.streak + ' clash streak' : '';

    var intent = GR.INTENTS[view.intent];
    el('foe-intent').textContent = intent.icon + ' ' + intent.label;
    el('foe-intent').title = intent.hint;

    // Opponent hand: face-down backs, count readable at a glance.
    var foeHand = el('foe-hand');
    foeHand.innerHTML = '';
    f.hand.forEach(function () { foeHand.appendChild(GR.cardBackElement()); });
    el('deck-count').textContent = state.deck.length;

    // Committed rows (foe's stay hidden until the clash is revealed).
    var foeRow = el('foe-committed');
    foeRow.innerHTML = '';
    if (view.foeRevealed && view.foeCards && view.foeCards.length) {
      view.foeCards.forEach(function (c) {
        var node = GR.cardElement(c, trump.id);
        if (view.clashWinner === 'foe') node.classList.add('winning');
        if (view.clashWinner === 'player') node.classList.add('losing');
        foeRow.appendChild(node);
      });
    } else if (view.foeRevealed) {
      foeRow.innerHTML = '<div class="empty-slot">∅</div>';
    } else {
      foeRow.innerHTML = '<div class="empty-slot">?</div>';
    }

    var playerRow = el('player-committed');
    playerRow.innerHTML = '';
    var shownPlayer = view.playerCards || p.committed;
    if (shownPlayer.length) {
      shownPlayer.forEach(function (c) {
        var node = GR.cardElement(c, trump.id);
        if (view.clashWinner === 'player') node.classList.add('winning');
        if (view.clashWinner === 'foe') node.classList.add('losing');
        playerRow.appendChild(node);
      });
    } else {
      playerRow.innerHTML = '<div class="empty-slot">✦</div>';
    }

    el('foe-strength').innerHTML = view.foeRevealed
      ? strengthText(view.foeStrength, 'Mirelle') : '';
    el('player-strength').innerHTML = strengthText(
      GR.clashStrength(shownPlayer, trump.id), 'Your strength');

    var banner = el('clash-banner');
    if (banner.textContent !== (view.banner || '')) {
      banner.textContent = view.banner || '';
      banner.classList.remove('pop');
      void banner.offsetWidth;
      banner.classList.add('pop');
    }

    el('round-badge').innerHTML = 'Round <b>' + state.round + '</b> · ' +
      GR.DIFFICULTIES[state.difficulty].label + '<br>Clashes won <b>' + state.clashesWon + '</b>';
    el('trump-badge').innerHTML = '<span class="trump-glyph" style="color:' + trump.color + '">' +
      trump.glyph + '</span><b>' + trump.name + ' current</b><br>' + trump.name +
      ' cards get +3 power this round.';
    el('score-badge').innerHTML = 'Score <b>' + state.score + '</b>';
    el('log').innerHTML = state.log.slice(-5).map(function (line) {
      return '<div>' + line.replace(/</g, '&lt;') + '</div>';
    }).join('');

    // Energy pips: filled = still available, dim = committed.
    var left = GR.energyLeft(state);
    var pips = '<span class="energy-label">ENERGY</span>';
    for (var i = 0; i < p.energy; i++) {
      pips += '<span class="' + (i < left ? '' : 'spent') + '">◆</span>';
    }
    el('energy-pips').innerHTML = pips;

    // Player hand, fanned, with number-key hints.
    var hand = el('player-hand');
    hand.innerHTML = '';
    var committedIds = {};
    p.committed.forEach(function (c) { committedIds[c.uid] = true; });
    p.hand.forEach(function (card, i) {
      var node = GR.cardElement(card, trump.id);
      var mid = (p.hand.length - 1) / 2;
      node.style.transform = 'rotate(' + ((i - mid) * 3.5).toFixed(1) + 'deg) translateY(' +
        Math.abs(i - mid) * 4 + 'px)';
      if (committedIds[card.uid]) node.classList.add('selected');
      else if (card.cost > left) node.classList.add('unaffordable');
      if (view.swapArmed) node.classList.add('swap-armed');
      var hint = document.createElement('span');
      hint.className = 'key-hint';
      hint.textContent = i + 1;
      node.appendChild(hint);
      node.addEventListener('click', function () { view.onCardClick(card.uid); });
      hand.appendChild(node);
    });

    el('hand-hint').textContent = view.hint || '';
    el('btn-clash').disabled = state.phase !== 'commit' || p.committed.length === 0;
    el('btn-swap').disabled = state.phase !== 'commit' || state.swappedThisRound;
    el('btn-swap').classList.toggle('armed', !!view.swapArmed);
    el('status').textContent = view.banner || '';
  };

  GR.renderTitleSuits = function () {
    var wrap = document.querySelector('.title-suits');
    wrap.innerHTML = '';
    GR.SUITS.forEach(function (suit) {
      var mini = document.createElement('div');
      mini.className = 'card mini-card';
      mini.innerHTML = '<div class="art">' + GR.suitArt(suit) + '</div>';
      mini.title = suit.name + ' — ' + suit.power;
      wrap.appendChild(mini);
    });
  };

  GR.renderHelp = function () {
    var suits = GR.SUITS.map(function (s) {
      return '<div class="suit-line"><span class="suit-dot" style="background:' + s.color + '">' +
        s.glyph + '</span><b>' + s.name + '</b> — ' + s.power + '.</div>';
    }).join('');
    el('help-body').innerHTML =
      '<p>Each round, click cards (or press <b>1–7</b>) to commit up to 4 of them, ' +
      'spending energy ◆ equal to each card\'s gold cost coin. Press <b>Space</b> to clash: ' +
      'the higher total strength deals the difference as damage. A tie costs both duelists 1 life.</p>' +
      '<p><b>The current:</b> one suit is trump each round (shown at right) — its cards get ' +
      '<b>+3 power</b>. It rotates Tide → Coral → Pearl → Sun, so plan a round ahead.</p>' +
      '<p><b>Combos:</b> a pair +4, a triple +9, three of a suit (flush) +6, ' +
      'a run of 3 +5, a run of 4 +8. Combos stack.</p>' +
      '<p><b>Suit powers</b> trigger for the clash winner:</p>' + suits +
      '<p>Energy grows as rounds pass (4 → 7) and you draw 2 cards a round. ' +
      'Once per round you may <b>swap</b> one card for a fresh draw (<b>S</b>). ' +
      'Mirelle\'s intent chip tells you how she will play — counter it: ' +
      'go small against Guarding, out-combo Greedy, and brace when she is Desperate.</p>' +
      '<p>First to reduce the other to 0 life wins the reef. Score rewards damage, ' +
      'combos, streaks and a healthy finish.</p>';
  };

  GR.renderEnd = function (state) {
    var won = state.winner === 'player';
    var draw = state.winner === 'draw';
    el('end-glyph').textContent = won ? '🏆' : draw ? '≋' : '🌊';
    el('end-title').textContent = won ? 'The reef is yours!' :
      draw ? 'Both ships sink' : 'Mirelle takes the reef';
    el('end-blurb').textContent = won
      ? 'Captain Mirelle strikes her colours. The gilded reef, its pearls and its currents, belong to you.'
      : draw
        ? 'A dead heat beneath the waves. Neither duelist surfaces with the prize.'
        : 'The tide turns against you this time. Mirelle sails off with the gilded reef — shuffle up and take it back.';
    el('end-stats').innerHTML =
      '<div class="stat"><b>' + state.score + '</b><span>Final score</span></div>' +
      '<div class="stat"><b>' + state.round + '</b><span>Rounds</span></div>' +
      '<div class="stat"><b>' + state.clashesWon + '</b><span>Clashes won</span></div>' +
      '<div class="stat"><b>' + state.biggestHit + '</b><span>Biggest hit</span></div>' +
      '<div class="stat"><b>' + Math.max(0, state.player.life) + '–' + Math.max(0, state.foe.life) +
      '</b><span>Life left</span></div>';
  };

  GR.celebrate = function () {
    var colors = ['#f2c94c', '#2ec48f', '#e04a63', '#7ce0ff', '#8a6fd6'];
    for (var i = 0; i < 90; i++) {
      var bit = document.createElement('div');
      bit.className = 'confetti';
      bit.style.left = Math.random() * 100 + 'vw';
      bit.style.width = bit.style.height = 6 + Math.random() * 8 + 'px';
      bit.style.background = colors[i % colors.length];
      bit.style.borderRadius = Math.random() < 0.5 ? '50%' : '2px';
      bit.style.animationDuration = 2.2 + Math.random() * 2 + 's';
      bit.style.animationDelay = Math.random() * 0.7 + 's';
      document.body.appendChild(bit);
      setTimeout(function (node) { node.remove(); }, 5500, bit);
    }
  };

  // Animated sea: rising bubbles and drifting light rays on a canvas.
  GR.startSea = function () {
    var canvas = el('sea'), ctx = canvas.getContext('2d');
    var bubbles = [];
    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);
    for (var i = 0; i < 70; i++) {
      bubbles.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 4,
        speed: 0.0004 + Math.random() * 0.0012, wobble: Math.random() * 6.28 });
    }
    var t = 0;
    (function frame() {
      t += 0.016;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Light rays from the surface.
      ctx.save();
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = '#bfeaff';
      for (var r = 0; r < 5; r++) {
        var x = canvas.width * (0.12 + r * 0.19) + Math.sin(t * 0.4 + r) * 30;
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0);
        ctx.lineTo(x + 230, canvas.height); ctx.lineTo(x + 60, canvas.height);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      bubbles.forEach(function (b) {
        b.y -= b.speed;
        if (b.y < -0.02) { b.y = 1.02; b.x = Math.random(); }
        var bx = (b.x + Math.sin(t * 2 + b.wobble) * 0.004) * canvas.width;
        var by = b.y * canvas.height;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, 6.29);
        ctx.strokeStyle = 'rgba(190,235,255,.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.3, 0, 6.29);
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.fill();
      });
      requestAnimationFrame(frame);
    })();
  };
})();
