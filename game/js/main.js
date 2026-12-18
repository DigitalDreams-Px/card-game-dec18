// Gilded Reef — main.js
// Game flow and input: title -> commit -> reveal -> clash -> next round,
// keyboard and mouse controls, and deterministic screenshot staging via
// ?screen=title|game|win|loss&seed=N (used for the entry screenshots).
(function () {
  'use strict';
  var GR = window.GR;
  var el = GR.el;

  var state = null;
  var difficulty = 'storm';
  var busy = false;       // true while a clash animation is playing
  var swapArmed = false;
  var view = freshView();

  function freshView() {
    return { intent: 'aggressive', banner: '', hint: '', foeRevealed: false,
      foeCards: null, foeStrength: null, playerCards: null, clashWinner: null,
      swapArmed: false, onCardClick: onCardClick };
  }

  function render() {
    view.swapArmed = swapArmed;
    GR.renderTable(state, view);
    if (busy) { el('btn-clash').disabled = true; el('btn-swap').disabled = true; }
  }

  function roundHint() {
    var intent = GR.INTENTS[view.intent];
    return intent.hint + '  Click cards to commit (energy ◆ ' + GR.energyLeft(state) +
      ' left), then Clash!';
  }

  function startMatch(diff, seed) {
    difficulty = diff;
    state = GR.newMatch(diff, seed);
    view = freshView();
    busy = false;
    swapArmed = false;
    view.intent = GR.foeIntent(state);
    view.banner = 'Round 1 — the ' + GR.trump(state).name + ' current runs strong. Commit your cards!';
    view.hint = roundHint();
    el('title-screen').classList.add('hidden');
    el('end-screen').classList.add('hidden');
    el('help-screen').classList.add('hidden');
    GR.sfx.deal();
    render();
  }

  function onCardClick(uid) {
    if (!state || busy || state.phase !== 'commit') return;
    if (swapArmed) {
      var swapErr = GR.swapCard(state, uid);
      swapArmed = false;
      if (swapErr) { view.banner = swapErr; GR.sfx.denied(); }
      else { view.banner = 'Swapped. Fresh card drawn.'; GR.sfx.deal(); }
      view.hint = roundHint();
      render();
      return;
    }
    var wasCommitted = state.player.committed.some(function (c) { return c.uid === uid; });
    var err = GR.toggleCommit(state, uid);
    if (err) { view.banner = err; GR.sfx.denied(); }
    else if (wasCommitted) GR.sfx.deselect();
    else GR.sfx.select();
    view.hint = roundHint();
    render();
  }

  // The clash sequence: Mirelle reveals, strengths compare, damage lands,
  // then the next round is dealt (or the end screen rises).
  function doClash() {
    if (!state || busy || state.phase !== 'commit' || state.player.committed.length === 0) return;
    busy = true;
    swapArmed = false;
    var foeCards = GR.chooseFoeCommit(state, view.intent);
    state.foe.committed = foeCards;
    view.foeRevealed = true;
    view.foeCards = foeCards;
    view.foeStrength = GR.clashStrength(foeCards, GR.trump(state).id);
    view.playerCards = state.player.committed.slice();
    view.banner = 'Mirelle reveals her commitment…';
    view.hint = '';
    GR.sfx.deal();
    render();

    setTimeout(function () {
      var result = GR.resolveClash(state);
      view.clashWinner = result.winner;
      view.banner = result.headline +
        (result.effects.length ? '  ' + result.effects.join(' · ') + '.' : '');
      if (result.winner === 'player') GR.sfx.clashWin();
      else if (result.winner === 'foe') GR.sfx.clashLose();
      else GR.sfx.clashTie();
      render();

      setTimeout(function () {
        busy = false;
        view = freshView();
        if (state.phase === 'over') {
          view.foeRevealed = true;
          view.foeCards = result.foeCards;
          view.foeStrength = result.foeStrength;
          view.playerCards = result.playerCards;
          view.clashWinner = result.winner;
          view.banner = result.headline;
          render();
          GR.renderEnd(state);
          el('end-screen').classList.remove('hidden');
          if (state.winner === 'player') { GR.sfx.victory(); GR.celebrate(); }
          else if (state.winner === 'foe') GR.sfx.defeat();
          return;
        }
        view.intent = GR.foeIntent(state);
        view.banner = 'Round ' + state.round + ' — the ' + GR.trump(state).name +
          ' current runs strong. ' + GR.INTENTS[view.intent].hint;
        view.hint = roundHint();
        GR.sfx.deal();
        render();
      }, 2600);
    }, 1100);
  }

  function toggleSwap() {
    if (!state || busy || state.phase !== 'commit' || state.swappedThisRound) return;
    swapArmed = !swapArmed;
    view.banner = swapArmed ? 'Choose a card to swap for a fresh draw.' : view.banner;
    GR.sfx.select();
    render();
  }

  function showHelp(show) {
    if (show) GR.renderHelp();
    el('help-screen').classList.toggle('hidden', !show);
  }

  // ---- deterministic staging for screenshots ----
  function stageTable() {
    // A mid-duel tableau: round 5, Tide trump, a committed pair of Queens
    // (one riding the current), readable hands, life and score in play.
    state = GR.newMatch('storm', 20261218);
    state.round = 5;
    state.player.life = 24;
    state.foe.life = 19;
    state.score = 640;
    state.clashesWon = 3;
    state.player.streak = 2;
    state.player.energy = 6;
    state.foe.energy = 6;
    var qTide = GR.makeCard('tide', 12), qCoral = GR.makeCard('coral', 12);
    state.player.hand = [qTide, qCoral, GR.makeCard('sun', 9), GR.makeCard('pearl', 7),
      GR.makeCard('coral', 14), GR.makeCard('tide', 5)];
    state.player.committed = [qTide, qCoral];
    state.foe.hand = [GR.makeCard('pearl', 11), GR.makeCard('sun', 8), GR.makeCard('tide', 6),
      GR.makeCard('coral', 10), GR.makeCard('pearl', 4), GR.makeCard('sun', 13)];
    state.deck = state.deck.slice(0, 27);
    state.log = [
      'Round 3: You win 24–18, deal 8.',
      '  Coral bites: +2 damage.',
      'Round 4: Mirelle wins 19–26, deals 7.',
      '  Pearl mends: +3 life.',
    ];
    view = freshView();
    view.intent = 'greedy';
    view.banner = 'Round 5 — pair of Queens committed! Mirelle is Greedy: out-combo her.';
    view.hint = 'Click cards to commit (energy ◆ 0 left), then Clash!  ' +
      'Tide cards ride the current for +3 power.';
  }

  function stageEnd(won) {
    stageTable();
    state.phase = 'over';
    state.winner = won ? 'player' : 'foe';
    state.round = 9;
    state.score = won ? 1840 : 920;
    state.clashesWon = won ? 6 : 3;
    state.biggestHit = won ? 14 : 9;
    state.player.life = won ? 14 : 0;
    state.foe.life = won ? 0 : 11;
    var playerCards = won
      ? [GR.makeCard('sun', 14), GR.makeCard('sun', 13), GR.makeCard('sun', 12)]
      : [GR.makeCard('pearl', 8), GR.makeCard('tide', 7)];
    var foeCards = won
      ? [GR.makeCard('coral', 10), GR.makeCard('pearl', 9)]
      : [GR.makeCard('coral', 14), GR.makeCard('coral', 13), GR.makeCard('coral', 12)];
    state.player.hand = [GR.makeCard('tide', 6), GR.makeCard('pearl', 5), GR.makeCard('sun', 4)];
    state.foe.hand = [GR.makeCard('tide', 3), GR.makeCard('pearl', 6)];
    view.foeRevealed = true;
    view.foeCards = foeCards;
    view.foeStrength = GR.clashStrength(foeCards, GR.trump(state).id);
    view.playerCards = playerCards;
    view.clashWinner = won ? 'player' : 'foe';
    var pTotal = GR.clashStrength(playerCards, GR.trump(state).id).total;
    var fTotal = view.foeStrength.total;
    view.banner = won
      ? 'Sun flush and a reef run! You win the clash ' + pTotal + '–' + fTotal +
        ' and deal the finishing blow.'
      : 'Coral flush and a reef run — Mirelle wins the clash ' + pTotal + '–' + fTotal +
        ' and deals the finishing blow.';
    view.hint = '';
    el('title-screen').classList.add('hidden');
    render();
    GR.renderEnd(state);
    el('end-screen').classList.remove('hidden');
    if (won) GR.celebrate();
  }

  // ---- wiring ----
  function init() {
    GR.startSea();
    GR.renderTitleSuits();
    el('difficulty-blurb').textContent = GR.DIFFICULTIES[difficulty].blurb;

    document.querySelectorAll('.difficulty').forEach(function (btn) {
      btn.addEventListener('click', function () {
        difficulty = btn.dataset.difficulty;
        document.querySelectorAll('.difficulty').forEach(function (b) {
          b.classList.toggle('selected', b === btn);
        });
        el('difficulty-blurb').textContent = GR.DIFFICULTIES[difficulty].blurb;
        GR.sfx.select();
      });
    });
    el('btn-start').addEventListener('click', function () { startMatch(difficulty); });
    el('btn-clash').addEventListener('click', doClash);
    el('btn-swap').addEventListener('click', toggleSwap);
    el('btn-help').addEventListener('click', function () { showHelp(true); });
    el('btn-help-close').addEventListener('click', function () { showHelp(false); });
    el('btn-sound').addEventListener('click', function () {
      el('btn-sound').innerHTML = 'Sound: ' + (GR.toggleSound() ? 'on' : 'off') + ' <kbd>M</kbd>';
    });
    el('btn-restart').addEventListener('click', function () { startMatch(difficulty); });
    el('btn-again').addEventListener('click', function () { startMatch(difficulty); });
    el('btn-to-title').addEventListener('click', function () {
      el('end-screen').classList.add('hidden');
      el('title-screen').classList.remove('hidden');
    });

    document.addEventListener('keydown', function (ev) {
      var key = ev.key.toLowerCase();
      if (!el('help-screen').classList.contains('hidden')) {
        if (key === 'h' || key === 'escape' || key === 'enter') showHelp(false);
        return;
      }
      if (!el('title-screen').classList.contains('hidden')) {
        if (key === 'enter' || key === ' ') { ev.preventDefault(); startMatch(difficulty); }
        return;
      }
      if (!el('end-screen').classList.contains('hidden')) {
        if (key === 'enter' || key === 'r') startMatch(difficulty);
        return;
      }
      if (key >= '1' && key <= '7') {
        var card = state && state.player.hand[Number(key) - 1];
        if (card) onCardClick(card.uid);
      } else if (key === ' ' || key === 'enter') { ev.preventDefault(); doClash(); }
      else if (key === 's') toggleSwap();
      else if (key === 'h') showHelp(true);
      else if (key === 'm') el('btn-sound').click();
      else if (key === 'r') startMatch(difficulty);
    });

    // Screenshot staging / deep links.
    var params = new URLSearchParams(window.location.search);
    var screen = params.get('screen');
    if (screen) document.body.classList.add('staged');
    if (screen === 'game') {
      el('title-screen').classList.add('hidden');
      stageTable();
      render();
    } else if (screen === 'win') {
      stageEnd(true);
    } else if (screen === 'loss') {
      stageEnd(false);
    } else {
      // Title over a live table backdrop.
      stageTable();
      view.banner = '';
      view.hint = '';
      render();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
