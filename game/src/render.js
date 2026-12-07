// Midnight Derby — render.js
// One job: draw everything. Floodlit night stadium, marked pitch,
// readable kits, a ball that reads at speed, the scoreboard and the
// banners. Canvas 2D only; all art is drawn, nothing is loaded.

(function () {
  "use strict";
  var MD = (window.MD = window.MD || {});
  var C = MD.config;

  var crowdDots = null;
  function buildCrowd(state) {
    if (crowdDots) return crowdDots;
    var dots = [];
    var rng = state.rng;
    var i;
    for (i = 0; i < C.crowdCount; i++) {
      // Two tight rows that never climb over the scoreboard.
      var top = i % 2 === 0;
      dots.push({
        x: 30 + rng() * 1220,
        y: top ? 64 + rng() * 20 : 652 + rng() * 52,
        r: 2 + rng() * 1.6,
        hue: Math.floor(rng() * 360),
        phase: rng() * Math.PI * 2,
        speed: 2 + rng() * 3,
      });
    }
    crowdDots = dots;
    return dots;
  }

  function fmtClock(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  MD.drawMatch = function (ctx, state) {
    var W = C.canvasWidth, H = C.canvasHeight;
    drawNight(ctx, W, H);
    drawStands(ctx, state, W, H);
    drawPitch(ctx);
    drawGoals(ctx);
    drawPlayers(ctx, state);
    drawBall(ctx, state);
    drawConfetti(ctx, state);
    drawFloodlightGlare(ctx);
    drawScoreboard(ctx, state);
    drawHud(ctx, state);
    drawBanner(ctx, state);
    if (state.phase === "menu") drawMenu(ctx, state);
    if (state.phase === "fulltime") drawFullTime(ctx, state);
  };

  function drawNight(ctx, W, H) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#070a1c");
    g.addColorStop(0.55, "#0a0e24");
    g.addColorStop(1, "#0d1026");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Stars above the stands.
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    var i;
    for (i = 0; i < 40; i++) {
      var sx = (i * 173) % W;
      var sy = (i * 61) % 46;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
  }

  function drawStands(ctx, state, W, H) {
    var dots = buildCrowd(state);
    ctx.fillStyle = C.standBase;
    ctx.fillRect(0, 0, W, 88);
    ctx.fillRect(0, 640, W, 80);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, 86, W, 4);
    ctx.fillRect(0, 636, W, 4);
    // Advertising boards between stands and pitch.
    ctx.fillStyle = "#101736";
    ctx.fillRect(0, 88, W, 8);
    ctx.fillRect(0, 628, W, 8);
    var i, d;
    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      var jump = state.crowdExcite * Math.abs(Math.sin(Date.now() / 130 + d.phase)) * d.speed * 3;
      var light = 34 + state.crowdExcite * 22;
      ctx.fillStyle = "hsl(" + d.hue + ", 45%, " + light + "%)";
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch(ctx) {
    var p = C.pitch;
    // Mown stripes.
    var stripes = 11;
    var i;
    for (i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? C.grassA : C.grassB;
      ctx.fillRect(p.x + (i * p.w) / stripes, p.y, p.w / stripes + 1, p.h);
    }
    // Floodlight pools of light.
    var g = ctx.createRadialGradient(640, 360, 60, 640, 360, 720);
    g.addColorStop(0, "rgba(255,244,200,0.20)");
    g.addColorStop(1, "rgba(255,244,200,0)");
    ctx.fillStyle = g;
    ctx.fillRect(p.x, p.y, p.w, p.h);

    ctx.strokeStyle = C.lineWhite;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(p.x + p.w / 2, p.y);
    ctx.lineTo(p.x + p.w / 2, p.y + p.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.lineWhite;
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    drawBox(ctx, p.x, 1);
    drawBox(ctx, p.x + p.w, -1);
    // Corner arcs.
    ctx.lineWidth = 2;
    var corners = [
      [p.x, p.y, 0],
      [p.x + p.w, p.y, Math.PI / 2],
      [p.x + p.w, p.y + p.h, Math.PI],
      [p.x, p.y + p.h, -Math.PI / 2],
    ];
    for (i = 0; i < corners.length; i++) {
      ctx.beginPath();
      ctx.arc(corners[i][0], corners[i][1], 16, corners[i][2], corners[i][2] + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawBox(ctx, edgeX, dir) {
    var p = C.pitch;
    var cy = p.y + p.h / 2;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = C.lineWhite;
    ctx.beginPath();
    ctx.rect(Math.min(edgeX, edgeX + dir * 150), cy - 150, 150, 300);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(Math.min(edgeX, edgeX + dir * 62), cy - 84, 62, 168);
    ctx.stroke();
    // Penalty spot and arc.
    ctx.fillStyle = C.lineWhite;
    ctx.beginPath();
    ctx.arc(edgeX + dir * 106, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(edgeX + dir * 106, cy, 62, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }

  function drawGoals(ctx) {
    var p = C.pitch;
    var cy = p.y + p.h / 2;
    drawOneGoal(ctx, p.x, cy, -1);
    drawOneGoal(ctx, p.x + p.w, cy, 1);
  }

  function drawOneGoal(ctx, x, cy, dir) {
    var top = cy - C.goalMouthHalf;
    var h = C.goalMouthHalf * 2;
    // Net, drawn as a mesh behind the mouth.
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1;
    var i, j;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.min(x, x + dir * C.goalDepth), top, C.goalDepth, h);
    ctx.clip();
    for (i = 0; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x + dir * (i * C.goalDepth) / 6, top);
      ctx.lineTo(x + dir * (i * C.goalDepth) / 6, top + h);
      ctx.stroke();
    }
    for (j = 0; j <= 10; j++) {
      ctx.beginPath();
      ctx.moveTo(x, top + (j * h) / 10);
      ctx.lineTo(x + dir * C.goalDepth, top + (j * h) / 10);
      ctx.stroke();
    }
    ctx.restore();
    // Posts and crossbar.
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + dir * C.goalDepth, top);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, top + h);
    ctx.lineTo(x + dir * C.goalDepth, top + h);
    ctx.stroke();
  }

  function drawShadow(ctx, x, y, r, z) {
    var s = C.shadowOffset;
    var squash = 0.55;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x + s.x * (1 + z / 60), y + s.y * (1 + z / 60), r * (1 - z / 220), r * squash * (1 - z / 220), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayers(ctx, state) {
    var i;
    // Keepers first so outfielders draw over them.
    for (i = 0; i < state.players.length; i++) {
      if (state.players[i].role === "GK") drawPlayer(ctx, state, state.players[i]);
    }
    for (i = 0; i < state.players.length; i++) {
      if (state.players[i].role !== "GK") drawPlayer(ctx, state, state.players[i]);
    }
  }

  function drawPlayer(ctx, state, pl) {
    var team = C[pl.team];
    var controlled = state.players[state.controlled] === pl && pl.team === "home";
    var sprinting = pl.sprinting;
    drawShadow(ctx, pl.x, pl.y, C.playerRadius + 2, 0);
    // Ring under the controlled Owl, and a marker over the ball carrier.
    if (controlled) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, C.playerRadius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (state.ball.owner === pl) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y - C.playerRadius - 12);
      ctx.lineTo(pl.x - 5, pl.y - C.playerRadius - 20);
      ctx.lineTo(pl.x + 5, pl.y - C.playerRadius - 20);
      ctx.closePath();
      ctx.fill();
    }
    // Body: shirt circle, shorts arc, head.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, C.playerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y + 7, 7, 0, Math.PI);
    ctx.fill();
    // Facing tick, drawn from the shirt's edge outward so it never
    // crosses the shirt number.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pl.x + Math.cos(pl.facing) * (C.playerRadius - 1), pl.y + Math.sin(pl.facing) * (C.playerRadius - 1));
    ctx.lineTo(pl.x + Math.cos(pl.facing) * (C.playerRadius + 5), pl.y + Math.sin(pl.facing) * (C.playerRadius + 5));
    ctx.stroke();
    // Shirt number, readable at a glance.
    ctx.fillStyle = team.trim === "#1b1b22" ? "#1b1b22" : "#0d2b3d";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(pl.num), pl.x, pl.y - 1);
    // Stamina bar under a tired player.
    if (pl.stamina < 55) {
      var w = 26;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(pl.x - w / 2, pl.y + C.playerRadius + 5, w, 4);
      ctx.fillStyle = pl.stamina < C.tiredBelow ? "#ff5a5a" : "#ffd23f";
      ctx.fillRect(pl.x - w / 2, pl.y + C.playerRadius + 5, (w * pl.stamina) / C.staminaMax, 4);
    }
    if (sprinting) {
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pl.x - Math.cos(pl.facing) * 14, pl.y - Math.sin(pl.facing) * 14);
      ctx.lineTo(pl.x - Math.cos(pl.facing) * 26, pl.y - Math.sin(pl.facing) * 26);
      ctx.stroke();
    }
  }

  function drawBall(ctx, state) {
    var b = state.ball;
    var i;
    // Motion trail so the ball reads at speed.
    for (i = 0; i < b.trail.length; i++) {
      var t = b.trail[i];
      var a = (i / b.trail.length) * 0.35;
      ctx.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(t.x, t.y - t.z, C.ballRadius * (0.4 + 0.6 * (i / b.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    drawShadow(ctx, b.x, b.y, C.ballRadius + 1, b.z);
    var bx = b.x, by = b.y - b.z;
    ctx.fillStyle = "#f8f8f2";
    ctx.beginPath();
    ctx.arc(bx, by, C.ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#22242e";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#22242e";
    ctx.beginPath();
    ctx.arc(bx - 1.5, by - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 3, by + 2.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(ctx, state) {
    var i, cf;
    for (i = 0; i < state.confetti.length; i++) {
      cf = state.confetti[i];
      ctx.fillStyle = cf.color;
      ctx.fillRect(cf.x, cf.y, cf.size, cf.size * 0.6);
    }
  }

  function drawFloodlightGlare(ctx) {
    var i, L;
    for (i = 0; i < C.lights.length; i++) {
      L = C.lights[i];
      // Light cones sweeping in from the towers.
      var g = ctx.createRadialGradient(L.x, L.y, 4, L.x, L.y, 260);
      g.addColorStop(0, "rgba(255,246,210,0.5)");
      g.addColorStop(0.25, "rgba(255,246,210,0.12)");
      g.addColorStop(1, "rgba(255,246,210,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(L.x, L.y, 260, 0, Math.PI * 2);
      ctx.fill();
      // Tower mast and lamp head.
      ctx.fillStyle = "#1a2038";
      ctx.fillRect(L.x - 3, L.y - 26, 6, 30);
      ctx.fillStyle = "#ffeeb0";
      ctx.beginPath();
      ctx.arc(L.x, L.y - 28, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,238,176,0.9)";
      ctx.beginPath();
      ctx.arc(L.x, L.y - 28, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(ctx, state) {
    var W = C.canvasWidth;
    var cx = W / 2;
    var top = 8;
    ctx.fillStyle = "rgba(8,10,24,0.88)";
    roundRect(ctx, cx - 250, top, 500, 52, 10);
    ctx.fill();
    ctx.strokeStyle = "#f7b500";
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 250, top, 500, 52, 10);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f7b500";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText("MIDNIGHT DERBY  •  FLOODLIT 5v5", cx, top + 11);
    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = "#f7b500";
    ctx.fillText("OWL", cx - 150, top + 33);
    ctx.fillStyle = "#19b8e6";
    ctx.fillText("LAN", cx + 150, top + 33);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(state.score.home + "  —  " + state.score.away, cx, top + 33);
    // Clock sits on its own line under the score.
    ctx.font = "bold 13px monospace";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(fmtClock(state.timeLeft), cx, top + 47);
    ctx.textAlign = "center";
  }

  function drawHud(ctx, state) {
    var W = C.canvasWidth;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = "12px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText("Move: WASD / Arrows    Pass: X    Shoot: C    Tackle: Z    Sprint: Shift    Click: pass to point", 16, 712);
    ctx.textAlign = "right";
    ctx.fillText("R: restart   •   M: mute", W - 16, 712);
    ctx.textAlign = "center";
    // Controlled player's stamina gauge, on a dark panel so the crowd
    // never crowds it out.
    var pl = state.players[state.controlled];
    if (pl && state.phase !== "menu" && state.phase !== "fulltime") {
      ctx.fillStyle = "rgba(8,10,24,0.75)";
      ctx.fillRect(10, 652, 176, 34);
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText("STAMINA  #" + pl.num, 16, 666);
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(16, 672, 164, 8);
      ctx.fillStyle = pl.stamina < C.tiredBelow ? "#ff5a5a" : "#37d67a";
      ctx.fillRect(16, 672, (164 * pl.stamina) / C.staminaMax, 8);
    }
  }

  function drawBanner(ctx, state) {
    if (!state.banner || state.phase === "menu" || state.phase === "fulltime") return;
    var W = C.canvasWidth;
    var cy = 300;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = state.banner === "GOAL!" ? "#f7b500" : "rgba(8,10,24,0.88)";
    roundRect(ctx, W / 2 - 190, cy - 46, 380, 92, 12);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = state.banner === "GOAL!" ? "#1b1b22" : "#ffffff";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText(state.banner, W / 2, cy - 12);
    ctx.font = "16px sans-serif";
    ctx.fillStyle = state.banner === "GOAL!" ? "#1b1b22" : "rgba(255,255,255,0.8)";
    ctx.fillText(state.bannerSub || "", W / 2, cy + 26);
  }

  function drawMenu(ctx, state) {
    var W = C.canvasWidth, H = C.canvasHeight;
    ctx.fillStyle = "rgba(5,7,18,0.72)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f7b500";
    ctx.font = "bold 64px sans-serif";
    ctx.fillText("MIDNIGHT DERBY", W / 2, 250);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("Floodlit 5v5  •  Midnight Owls vs Lantern Rovers", W / 2, 292);
    ctx.font = "16px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText("Pass in triangles, press in pairs, and finish under the lights.", W / 2, 330);
    ctx.fillText("A 3:00 derby — the team ahead at full time takes the night.", W / 2, 356);
    ctx.fillStyle = "#f7b500";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("Press ENTER or click to kick off", W / 2, 420);
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.font = "14px sans-serif";
    ctx.fillText("WASD move  •  X pass  •  C shoot  •  Z tackle  •  Shift sprint  •  Click pass to point", W / 2, 462);
    ctx.fillText("Corners, free kicks, throw-ins and goal kicks all play out live.", W / 2, 488);
  }

  function drawFullTime(ctx, state) {
    var W = C.canvasWidth, H = C.canvasHeight;
    ctx.fillStyle = "rgba(5,7,18,0.78)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f7b500";
    ctx.font = "bold 56px sans-serif";
    ctx.fillText("FULL TIME", W / 2, 260);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText(state.score.home + "  —  " + state.score.away, W / 2, 320);
    ctx.font = "20px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillText(state.bannerSub || "", W / 2, 362);
    ctx.fillStyle = "#f7b500";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("Press R to play the derby again", W / 2, 420);
    // The scoreboard stays bright above the dim.
    drawScoreboard(ctx, state);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  MD.fmtClock = fmtClock;
})();
