// Midnight Derby — audio.js
// One job: every sound in the game, synthesized live with WebAudio.
// No audio files, no network: thumps, whistles, cheers and a goal horn.

(function () {
  "use strict";
  var MD = (window.MD = window.MD || {});

  function AudioBank() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  AudioBank.prototype.ensure = function () {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (e) {
      return false;
    }
    return true;
  };

  AudioBank.prototype.tone = function (freq, dur, type, vol, slideTo) {
    if (!this.ensure() || this.muted) return;
    var t = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  AudioBank.prototype.noise = function (dur, vol, filterFreq) {
    if (!this.ensure() || this.muted) return;
    var t = this.ctx.currentTime;
    var len = Math.floor(this.ctx.sampleRate * dur);
    var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    var data = buf.getChannelData(0);
    var i;
    for (i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = this.ctx.createBufferSource();
    src.buffer = buf;
    var filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq || 900;
    filter.Q.value = 0.6;
    var g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  };

  // A boot hitting the ball: a low thump, harder for a shot.
  AudioBank.prototype.playKick = function (power) {
    this.tone(150, 0.09, "sine", 0.25 + 0.35 * power, 60);
    this.noise(0.05, 0.12 * power, 500);
  };

  // The referee's whistle: one blast, or three at full time.
  AudioBank.prototype.playWhistle = function (blasts) {
    var self = this;
    var i;
    for (i = 0; i < (blasts || 1); i++) {
      (function (n) {
        setTimeout(function () {
          self.tone(2350, 0.28, "square", 0.12);
          self.tone(2480, 0.28, "square", 0.08);
        }, n * 380);
      })(i);
    }
  };

  // The crowd rising as the ball crosses the line.
  AudioBank.prototype.playCheer = function () {
    this.noise(2.4, 0.5, 1100);
    this.noise(1.8, 0.35, 700);
    this.tone(523, 0.5, "triangle", 0.1, 784);
  };

  // The stadium horn that follows a goal.
  AudioBank.prototype.playGoalHorn = function () {
    this.tone(220, 1.1, "sawtooth", 0.22, 220);
    this.tone(277, 1.1, "sawtooth", 0.18, 277);
    this.tone(330, 1.1, "sawtooth", 0.16, 330);
  };

  // A soft click for menus.
  AudioBank.prototype.playClick = function () {
    this.tone(660, 0.06, "triangle", 0.15);
  };

  MD.audio = new AudioBank();
})();
