// Midnight Derby — shots.js
// One job: stage the three screenshot scenes from a ?shot= query param,
// so each render shows a real state of the game, never a mock-up.
//
//   ?shot=1  open play: a pass travelling between Owls, full checklist
//   ?shot=2  the goal moment: GOAL! banner, confetti, crowd on its feet
//   ?shot=3  full time: the final whistle, the derby decided

(function () {
  "use strict";
  var MD = (window.MD = window.MD || {});
  var C = MD.config;

  MD.applyShot = function (state, shot) {
    var p = C.pitch;
    var cy = p.y + p.h / 2;
    state.autoPilot = true;
    state.inMenu = false; // staged scenes play, they never sit on the menu
    if (shot === "1") {
      // Mid-derby: Owls building a triangle on the right, the ball
      // travelling between two teammates, Rovers pressing in pairs.
      state.phase = "play";
      state.timeLeft = 131; // 02:11 on the clock
      state.score.home = 0;
      state.score.away = 0;
      var carrier = state.players[4]; // home FW
      var mate = state.players[3]; // home MF
      carrier.x = p.x + p.w * 0.62;
      carrier.y = cy + 60;
      mate.x = p.x + p.w * 0.78;
      mate.y = cy - 110;
      state.ball.owner = null;
      state.ball.x = p.x + p.w * 0.68;
      state.ball.y = cy - 10;
      state.ball.vx = 420;
      state.ball.vy = -260;
      state.ball.intended = mate;
      state.lastTouch = "home";
      // Rovers pressing: two on the carrier, the rest goalside.
      state.players[9].x = carrier.x - 70;
      state.players[9].y = carrier.y - 40;
      state.players[8].x = carrier.x - 30;
      state.players[8].y = carrier.y + 90;
      state.players[7].x = p.x + p.w * 0.8;
      state.players[7].y = cy + 120;
      state.players[6].x = p.x + p.w * 0.86;
      state.players[6].y = cy - 60;
      state.players[5].x = p.x + p.w - 40;
      state.players[5].y = cy + 30;
      // Owls supporting the triangle.
      state.players[2].x = p.x + p.w * 0.5;
      state.players[2].y = cy + 150;
      state.players[1].x = p.x + p.w * 0.42;
      state.players[1].y = cy - 140;
      state.players[0].x = p.x + 60;
      state.players[0].y = cy - 20;
      state.crowdExcite = 0.45;
    } else if (shot === "2") {
      // The ball has just crossed the line: GOAL! banner, confetti,
      // the crowd on its feet, Owls 1–0 up with 01:47 left.
      state.phase = "goal";
      state.phaseTimer = 2.4;
      state.timeLeft = 107;
      state.score.home = 1;
      state.score.away = 0;
      state.banner = "GOAL!";
      state.bannerSub = "Midnight Owls 1 — 0";
      state.goalScorer = "#5 OWLS";
      state.crowdExcite = 1;
      var gx = p.x + p.w;
      state.ball.owner = null;
      state.ball.x = gx + 12;
      state.ball.y = cy - 20;
      state.ball.vx = 120;
      state.ball.vy = -40;
      state.ball.z = 0;
      var i;
      for (i = 0; i < 90; i++) {
        state.confetti.push({
          x: gx - state.rng() * 160,
          y: cy + (state.rng() - 0.5) * 300,
          vx: (state.rng() - 0.5) * 160,
          vy: -40 - state.rng() * 160,
          life: 1.6 + state.rng() * 1.2,
          color: ["#f7b500", "#19b8e6", "#ffffff", "#ff5a7a"][i % 4],
          size: 3 + state.rng() * 4,
        });
      }
      // Scorer wheeling away, keeper beaten on the turf.
      state.players[4].x = gx - 190;
      state.players[4].y = cy - 90;
      state.players[3].x = gx - 260;
      state.players[3].y = cy + 60;
      state.players[5].x = gx - 60;
      state.players[5].y = cy + 110;
      state.players[5].vy = 0;
      state.players[2].x = p.x + p.w * 0.55;
      state.players[2].y = cy + 130;
      state.players[1].x = p.x + p.w * 0.5;
      state.players[1].y = cy - 120;
      state.players[0].x = p.x + 70;
      state.players[0].y = cy;
    } else if (shot === "3") {
      // Full time: the derby is decided 2–1, players spread across the
      // pitch, the final score on the board.
      state.phase = "fulltime";
      state.timeLeft = 0;
      state.score.home = 2;
      state.score.away = 1;
      state.banner = "FULL TIME";
      state.bannerSub = "Midnight Owls win the derby 2 — 1";
      state.crowdExcite = 0.6;
      state.players[4].x = p.x + p.w * 0.6;
      state.players[4].y = cy - 80;
      state.players[3].x = p.x + p.w * 0.45;
      state.players[3].y = cy + 90;
      state.players[9].x = p.x + p.w * 0.7;
      state.players[9].y = cy + 40;
      state.players[8].x = p.x + p.w * 0.55;
      state.players[8].y = cy - 60;
      state.players[0].x = p.x + 70;
      state.players[0].y = cy - 30;
      state.players[5].x = p.x + p.w - 70;
      state.players[5].y = cy + 30;
      state.ball.owner = null;
      state.ball.x = p.x + p.w * 0.52;
      state.ball.y = cy + 20;
      state.ball.vx = 0;
      state.ball.vy = 0;
    }
  };
})();
