// Midnight Derby — main.js
// One job: boot the game, run the frame loop, and wire input, world,
// audio and rendering together. No rules live here.

(function () {
  "use strict";
  var MD = (window.MD = window.MD || {});
  var C = MD.config;

  function boot() {
    var canvas = document.getElementById("game");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    canvas.width = C.canvasWidth;
    canvas.height = C.canvasHeight;

    var params = new URLSearchParams(window.location.search);
    var seed = parseInt(params.get("seed") || "20261207", 10) || 20261207;
    var state = MD.createMatch(seed);
    var input = MD.createInput(canvas);

    // Screenshot staging: ?shot=1|2|3 jumps straight into a real scene.
    var shot = params.get("shot");
    if (shot) MD.applyShot(state, shot);

    var muted = false;
    window.addEventListener("keydown", function (e) {
      if (e.code === "KeyM") {
        muted = !muted;
        MD.audio.muted = muted;
      }
    });

    // First gesture unlocks audio.
    function unlockAudio() {
      MD.audio.ensure();
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    }
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);

    var last = performance.now();
    function frame(now) {
      var dt = (now - last) / 1000;
      last = now;
      var polled = input.poll();

      if (input.consume("restart") && state.phase !== "menu") {
        var keepScore = state.phase === "fulltime";
        state = MD.createMatch(seed + (keepScore ? 1 : 0));
        if (shot) MD.applyShot(state, shot);
      }
      if (state.phase === "menu" && input.consume("confirm")) {
        MD.audio.ensure();
        MD.audio.playClick();
        MD.startMatch(state);
      }
      // A mouse click passes toward the click point (or shoots when the
      // click lands near the opponent's goal).
      if (polled.mousePass && state.phase === "play" && state.ball.owner) {
        var carrier = state.ball.owner;
        if (carrier.team === "home") {
          var p = C.pitch;
          var gx = p.x + p.w;
          if (Math.abs(polled.mousePass.x - gx) < 170 && Math.abs(polled.mousePass.y - (p.y + p.h / 2)) < 130) {
            MD.shootAtGoal(state, carrier);
          } else {
            var target = MD.pickPassTarget(state, carrier);
            if (target) MD.passBall(state, carrier, target);
          }
        }
      }

      MD.stepMatch(state, dt, polled);
      MD.drawMatch(ctx, state);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
