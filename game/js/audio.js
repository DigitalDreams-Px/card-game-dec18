// Gilded Reef — audio.js
// Procedural WebAudio sound: card slides, clash splashes, win/lose
// flourishes. No audio files, nothing fetched. M toggles mute.
(function () {
  'use strict';
  var GR = (window.GR = window.GR || {});
  var ctx = null;
  GR.soundOn = true;

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // One soft plucked note with a gentle decay.
  function tone(freq, when, dur, gain, type) {
    var ac = ensureCtx();
    if (!ac || !GR.soundOn) return;
    var osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    var t = ac.currentTime + (when || 0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.35));
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + (dur || 0.35) + 0.05);
  }

  // Filtered noise burst — the splash under a clash.
  function splash(when, dur, gain) {
    var ac = ensureCtx();
    if (!ac || !GR.soundOn) return;
    var len = Math.floor(ac.sampleRate * dur);
    var buffer = ac.createBuffer(1, len, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource(); src.buffer = buffer;
    var filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    var g = ac.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(ac.currentTime + (when || 0));
  }

  GR.sfx = {
    select: function () { tone(660, 0, 0.12, 0.06, 'triangle'); },
    deselect: function () { tone(440, 0, 0.1, 0.05, 'triangle'); },
    denied: function () { tone(180, 0, 0.18, 0.08, 'square'); },
    deal: function () { splash(0, 0.15, 0.05); tone(520, 0.02, 0.1, 0.04, 'triangle'); },
    clashWin: function () {
      splash(0, 0.4, 0.16);
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.4, 0.1, 'triangle'); });
    },
    clashLose: function () {
      splash(0, 0.4, 0.14);
      [392, 330, 262].forEach(function (f, i) { tone(f, i * 0.12, 0.4, 0.09, 'sine'); });
    },
    clashTie: function () { splash(0, 0.3, 0.1); tone(440, 0, 0.3, 0.07); },
    heal: function () { tone(880, 0, 0.3, 0.06); tone(1175, 0.1, 0.35, 0.05); },
    victory: function () {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) {
        tone(f, i * 0.14, 0.55, 0.11, 'triangle');
      });
      splash(0.2, 0.8, 0.08);
    },
    defeat: function () {
      [440, 415, 349, 262].forEach(function (f, i) { tone(f, i * 0.2, 0.6, 0.1, 'sine'); });
    },
  };

  GR.toggleSound = function () {
    GR.soundOn = !GR.soundOn;
    if (GR.soundOn) GR.sfx.select();
    return GR.soundOn;
  };
})();
