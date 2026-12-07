// Midnight Derby — world.js
// One job: the match itself. Physics, possession, passing triangles,
// pressing traps, shooting, stamina, set pieces, goals and the clock.
// No DOM in here, so the same code can be simulated headlessly.

(function () {
  "use strict";
  var MD = (window.MD = window.MD || {});
  var C = MD.config;

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  function dist(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function angleTo(ax, ay, bx, by) {
    return Math.atan2(by - ay, bx - ax);
  }

  // Which end a team attacks: home attacks right, away attacks left.
  function attackSign(team) {
    return team === "home" ? 1 : -1;
  }
  function goalX(team) {
    var p = C.pitch;
    return team === "home" ? p.x + p.w : p.x;
  }
  function ownGoalX(team) {
    return team === "home" ? C.pitch.x : C.pitch.x + C.pitch.w;
  }

  function makePlayer(team, slot, mirror) {
    var p = C.pitch;
    var fx = mirror ? 1 - slot.fx : slot.fx;
    return {
      team: team,
      role: slot.role,
      num: slot.num,
      x: p.x + fx * p.w,
      y: p.y + slot.fy * p.h,
      hx: p.x + fx * p.w,
      hy: p.y + slot.fy * p.h,
      vx: 0,
      vy: 0,
      facing: team === "home" ? 0 : Math.PI,
      stamina: C.staminaMax,
      sprinting: false,
      passCd: 0, // seconds before this player may pass again
      tackleTimer: 0,
      tackleCd: 0,
      pressRole: "",
    };
  }

  MD.createMatch = function (seed) {
    var players = [];
    var i;
    for (i = 0; i < C.formation.length; i++) {
      players.push(makePlayer("home", C.formation[i], false));
    }
    for (i = 0; i < C.formation.length; i++) {
      players.push(makePlayer("away", C.formation[i], true));
    }
    var state = {
      seed: seed,
      rng: mulberry32(seed || 1),
      phase: "menu",
      phaseTimer: 0,
      timeLeft: C.matchSeconds,
      score: { home: 0, away: 0 },
      players: players,
      ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, trail: [] },
      lastTouch: "home",
      controlled: 4, // index of the controlled home outfielder (the FW)
      crowdExcite: 0.25,
      confetti: [],
      banner: "",
      bannerSub: "",
      goalScorer: "",
      stats: { passes: 0, shots: 0, tackles: 0, fouls: 0, corners: 0 },
      events: [],
      setPiece: null,
      autoPilot: false,
      inMenu: true,
      started: false,
    };
    resetForKickoff(state, "home");
    // resetForKickoff leaves the match in its kickoff state; the title
    // screen owns the opening until the player kicks off.
    state.phase = "menu";
    state.phaseTimer = 0;
    state.banner = "";
    state.bannerSub = "";
    return state;
  };

  function resetForKickoff(state, kickoffTeam) {
    var p = C.pitch;
    var i, pl;
    for (i = 0; i < state.players.length; i++) {
      pl = state.players[i];
      pl.x = pl.hx;
      pl.y = pl.hy;
      pl.vx = 0;
      pl.vy = 0;
      pl.tackleTimer = 0;
      pl.tackleCd = 0;
      pl.facing = pl.team === "home" ? 0 : Math.PI;
    }
    state.ball.x = p.x + p.w / 2;
    state.ball.y = p.y + p.h / 2;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.trail.length = 0;
    var fw = state.players.filter(function (q) {
      return q.team === kickoffTeam && q.role === "FW";
    })[0];
    state.ball.owner = fw;
    state.ball.x = fw.x - attackSign(kickoffTeam) * 14;
    state.lastTouch = kickoffTeam;
    state.phase = "kickoff";
    state.phaseTimer = C.setPieceSeconds;
    state.banner = "";
    state.bannerSub = "";
    pickControlled(state);
  }

  // The controlled Owl is the outfielder nearest the ball (switches on a pass).
  function pickControlled(state) {
    var best = null, bestD = 1e9, i, pl;
    for (i = 0; i < state.players.length; i++) {
      pl = state.players[i];
      if (pl.team !== "home" || pl.role === "GK") continue;
      var d = dist(pl.x, pl.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best !== null) state.controlled = best;
  }

  function teamHasBall(state) {
    return state.ball.owner ? state.ball.owner.team : null;
  }

  // --- Passing: pick the teammate who best opens a triangle. ----------
  // Scores every teammate on forward progress, the angle they open
  // relative to the ball carrier, and how clear the lane is, then
  // returns the best one. A pass is a choice, not a dice roll.
  MD.pickPassTarget = function (state, passer) {
    var best = null, bestScore = -1e9, i, mate;
    var gx = goalX(passer.team);
    for (i = 0; i < state.players.length; i++) {
      mate = state.players[i];
      if (mate.team !== passer.team || mate === passer) continue;
      var d = dist(passer.x, passer.y, mate.x, mate.y);
      if (d < 40 || d > 520) continue;
      var forward = (mate.x - passer.x) * attackSign(passer.team);
      var laneClear = 1;
      var j, opp;
      for (j = 0; j < state.players.length; j++) {
        opp = state.players[j];
        if (opp.team === passer.team) continue;
        var midX = (passer.x + mate.x) / 2, midY = (passer.y + mate.y) / 2;
        if (dist(opp.x, opp.y, midX, midY) < 46) laneClear = 0.35;
      }
      var spread = Math.abs(mate.y - passer.y) / 220;
      var score = forward * 1.4 + spread * 120 + laneClear * 160 - d * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  };

  function passBall(state, passer, target) {
    if (!target) return false;
    var leadX = target.x + target.vx * C.passLead;
    var leadY = target.y + target.vy * C.passLead;
    var a = angleTo(passer.x, passer.y, leadX, leadY);
    var d = dist(passer.x, passer.y, leadX, leadY);
    var speed = Math.min(C.passSpeed, 380 + d * 0.7);
    state.ball.owner = null;
    state.ball.vx = Math.cos(a) * speed;
    state.ball.vy = Math.sin(a) * speed;
    state.ball.vz = 0;
    state.ball.intended = target;
    state.lastTouch = passer.team;
    state.stats.passes++;
    passer.passCd = 0.9; // a pass is a decision, not a reflex: no ping-pong
    state.events.push("pass");
    if (passer.team === "home") pickControlled(state);
    if (MD.audio) MD.audio.playKick(0.5);
    return true;
  }
  MD.passBall = passBall;

  // --- Shooting: a rising shot at the far corner. ----------------------
  function shootAtGoal(state, shooter) {
    var gx = goalX(shooter.team);
    var p = C.pitch;
    var cy = p.y + p.h / 2;
    // Aim at the far post from the shooter, with a little error.
    var targetY = cy + (shooter.y > cy ? -1 : 1) * (C.goalMouthHalf - 18);
    targetY += (state.rng() - 0.5) * 26;
    var a = angleTo(shooter.x, shooter.y, gx, targetY);
    state.ball.owner = null;
    state.ball.vx = Math.cos(a) * C.shootSpeed;
    state.ball.vy = Math.sin(a) * C.shootSpeed;
    state.ball.vz = C.shootLift;
    state.ball.intended = null;
    state.lastTouch = shooter.team;
    state.stats.shots++;
    state.events.push("shot");
    if (MD.audio) MD.audio.playKick(1);
    return true;
  }
  MD.shootAtGoal = shootAtGoal;

  // --- Tackling and fouls. ---------------------------------------------
  function tryTackle(state, tackler) {
    if (tackler.tackleCd > 0 || tackler.tackleTimer > 0) return;
    var owner = state.ball.owner;
    if (!owner || owner.team === tackler.team) return;
    tackler.tackleTimer = 0.22;
    tackler.tackleCd = 1.1;
    var d = dist(tackler.x, tackler.y, owner.x, owner.y);
    if (d > C.tackleRange + 14) return;
    state.stats.tackles++;
    var ballClose = dist(tackler.x, tackler.y, state.ball.x, state.ball.y) < 30;
    if (ballClose || state.rng() < 0.55) {
      // Won the ball cleanly.
      state.ball.owner = tackler;
      state.lastTouch = tackler.team;
      state.events.push("tackle");
      if (tackler.team === "home") pickControlled(state);
    } else if (state.rng() < C.foulChance) {
      // Mistimed: caught the legs, not the ball. Free kick.
      state.stats.fouls++;
      state.events.push("foul");
      awardFreeKick(state, owner.team, owner.x, owner.y);
    }
  }
  MD.tryTackle = tryTackle;

  // --- Set pieces: corners, free kicks, throw-ins, goal kicks. --------
  function placeBall(state, x, y) {
    state.ball.x = x;
    state.ball.y = y;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.owner = null;
    state.ball.intended = null;
    state.ball.trail.length = 0;
  }

  function awardCorner(state, attackingTeam) {
    var p = C.pitch;
    var nearTop = state.ball.y < p.y + p.h / 2;
    var cx = attackingTeam === "home" ? p.x + p.w - 14 : p.x + 14;
    var cy = nearTop ? p.y + 14 : p.y + p.h - 14;
    state.setPiece = { kind: "corner", team: attackingTeam, x: cx, y: cy };
    placeBall(state, cx, cy);
    var taker = nearestOutfielder(state, attackingTeam, cx, cy);
    if (taker) {
      taker.x = cx - attackSign(attackingTeam) * 26;
      taker.y = cy + (nearTop ? 26 : -26);
    }
    positionForSetPiece(state, attackingTeam, cx, cy);
    state.phase = "corner";
    state.phaseTimer = C.setPieceSeconds;
    state.banner = "CORNER";
    state.bannerSub = attackingTeam === "home" ? "Owls to deliver" : "Rovers to deliver";
    state.stats.corners++;
  }

  function awardFreeKick(state, team, x, y) {
    state.setPiece = { kind: "freekick", team: team, x: x, y: y };
    placeBall(state, x, y);
    var taker = nearestOutfielder(state, team, x, y);
    if (taker) {
      taker.x = x - attackSign(team) * 24;
      taker.y = y;
    }
    // A two-man wall between the ball and the goal it threatens.
    var gx = goalX(team);
    var wx = x + (gx - x) * 0.12;
    var defenders = state.players.filter(function (q) {
      return q.team !== team && q.role !== "GK";
    });
    defenders.sort(function (a, b) {
      return dist(a.x, a.y, wx, y) - dist(b.x, b.y, wx, y);
    });
    if (defenders[0]) { defenders[0].x = wx; defenders[0].y = y - 26; }
    if (defenders[1]) { defenders[1].x = wx; defenders[1].y = y + 26; }
    state.phase = "freekick";
    state.phaseTimer = C.setPieceSeconds;
    state.banner = "FREE KICK";
    state.bannerSub = team === "home" ? "Owls — foul on the Rovers" : "Rovers — foul on the Owls";
    if (MD.audio) MD.audio.playWhistle(1);
  }

  function awardThrowIn(state, team, x, y) {
    var p = C.pitch;
    var ty = y < p.y + p.h / 2 ? p.y + 6 : p.y + p.h - 6;
    state.setPiece = { kind: "throwin", team: team, x: clamp(x, p.x + 40, p.x + p.w - 40), y: ty };
    placeBall(state, state.setPiece.x, ty);
    var taker = nearestOutfielder(state, team, state.setPiece.x, ty);
    if (taker) {
      taker.x = state.setPiece.x;
      taker.y = ty + (ty < p.y + p.h / 2 ? 24 : -24);
    }
    state.phase = "throwin";
    state.phaseTimer = C.setPieceSeconds;
    state.banner = "THROW-IN";
    state.bannerSub = team === "home" ? "Owls ball" : "Rovers ball";
  }

  function awardGoalKick(state, team) {
    var p = C.pitch;
    var gx = ownGoalX(team);
    var bx = team === "home" ? p.x + 70 : p.x + p.w - 70;
    state.setPiece = { kind: "goalkick", team: team, x: bx, y: p.y + p.h / 2 };
    placeBall(state, bx, p.y + p.h / 2);
    var gk = state.players.filter(function (q) {
      return q.team === team && q.role === "GK";
    })[0];
    if (gk) { gk.x = bx - attackSign(team) * 10; gk.y = p.y + p.h / 2; }
    state.phase = "goalkick";
    state.phaseTimer = C.setPieceSeconds;
    state.banner = "GOAL KICK";
    state.bannerSub = team === "home" ? "Owls to restart" : "Rovers to restart";
  }

  function nearestOutfielder(state, team, x, y) {
    var best = null, bestD = 1e9, i, pl;
    for (i = 0; i < state.players.length; i++) {
      pl = state.players[i];
      if (pl.team !== team || pl.role === "GK") continue;
      var d = dist(pl.x, pl.y, x, y);
      if (d < bestD) { bestD = d; best = pl; }
    }
    return best;
  }

  // Attackers crowd the box, defenders track back, for a set piece.
  function positionForSetPiece(state, attackingTeam, x, y) {
    var p = C.pitch;
    var gx = goalX(attackingTeam);
    var i, pl;
    for (i = 0; i < state.players.length; i++) {
      pl = state.players[i];
      if (pl === state.ball.owner) continue;
      if (pl.team === attackingTeam && pl.role !== "GK") {
        pl.x = gx - attackSign(attackingTeam) * (90 + (pl.num % 3) * 55);
        pl.y = p.y + p.h / 2 + (pl.num % 2 === 0 ? -64 : 64) + (pl.num - 3) * 22;
      } else if (pl.team !== attackingTeam && pl.role !== "GK") {
        pl.x = gx - attackSign(attackingTeam) * (60 + (pl.num % 3) * 48);
        pl.y = p.y + p.h / 2 + (pl.num % 2 === 0 ? -40 : 40);
      }
    }
  }

  // Restart a set piece: a short pass infield (or a shot from a free kick
  // in range). The taker is whoever stands nearest the dead ball.
  function takeSetPiece(state) {
    var sp = state.setPiece;
    if (!sp) { state.phase = "play"; return; }
    var taker = nearestOutfielder(state, sp.team, sp.x, sp.y);
    if (!taker) { state.phase = "play"; return; }
    state.ball.owner = taker;
    if (sp.kind === "freekick" && dist(sp.x, sp.y, goalX(sp.team), C.pitch.y + C.pitch.h / 2) < C.shotRange) {
      shootAtGoal(state, taker);
    } else if (sp.kind === "corner") {
      // Whip it into the six-yard box.
      var gx = goalX(sp.team);
      var cy = C.pitch.y + C.pitch.h / 2 + (state.rng() - 0.5) * 60;
      var a = angleTo(sp.x, sp.y, gx - attackSign(sp.team) * 60, cy);
      state.ball.owner = null;
      state.ball.vx = Math.cos(a) * 560;
      state.ball.vy = Math.sin(a) * 560;
      state.ball.vz = 150;
      state.lastTouch = sp.team;
      state.events.push("cross");
    } else {
      var target = MD.pickPassTarget(state, taker);
      if (!target) { state.phase = "play"; return; }
      passBall(state, taker, target);
    }
    state.setPiece = null;
    state.banner = "";
    state.bannerSub = "";
    state.phase = "play";
  }

  // --- Goals, out of bounds, and the full-time whistle. ---------------
  function onGoal(state, scoringTeam) {
    state.score[scoringTeam]++;
    var scorer = state.players.filter(function (q) {
      return q.team === scoringTeam && q.role !== "GK";
    })[Math.floor(state.rng() * 4)];
    state.goalScorer = scorer ? "#" + scorer.num + " " + (scoringTeam === "home" ? "OWLS" : "ROVERS") : "";
    state.phase = "goal";
    state.phaseTimer = C.goalCelebrationSeconds;
    state.banner = "GOAL!";
    state.bannerSub =
      (scoringTeam === "home" ? "Midnight Owls" : "Lantern Rovers") +
      " " + state.score.home + " — " + state.score.away;
    state.crowdExcite = 1;
    spawnConfetti(state, scoringTeam);
    state.events.push("goal:" + scoringTeam);
    if (MD.audio) {
      MD.audio.playGoalHorn();
      MD.audio.playCheer();
    }
  }

  function spawnConfetti(state, team) {
    var p = C.pitch;
    var gx = goalX(team);
    var i;
    for (i = 0; i < 90; i++) {
      state.confetti.push({
        x: gx - attackSign(team) * state.rng() * 120,
        y: p.y + p.h / 2 + (state.rng() - 0.5) * 260,
        vx: (state.rng() - 0.5) * 160,
        vy: -40 - state.rng() * 160,
        life: 1.6 + state.rng() * 1.2,
        color: ["#f7b500", "#19b8e6", "#ffffff", "#ff5a7a"][i % 4],
        size: 3 + state.rng() * 4,
      });
    }
  }

  function checkBallOut(state) {
    var p = C.pitch;
    var b = state.ball;
    if (b.owner) return;
    var cy = p.y + p.h / 2;
    // Over the goal line.
    if (b.x < p.x - 4 || b.x > p.x + p.w + 4) {
      var attackingRight = b.x > p.x + p.w / 2;
      var inMouth = Math.abs(b.y - cy) < C.goalMouthHalf;
      if (inMouth && b.z < C.crossbarZ) {
        onGoal(state, attackingRight ? "home" : "away");
        return;
      }
      // Not a goal: corner if a defender touched it last, else goal kick.
      var attackingTeam = attackingRight ? "home" : "away";
      if (state.lastTouch === attackingTeam) awardGoalKick(state, attackingTeam === "home" ? "away" : "home");
      else awardCorner(state, attackingTeam);
      return;
    }
    // Over the touchline.
    if (b.y < p.y - 4 || b.y > p.y + p.h + 4) {
      awardThrowIn(state, state.lastTouch === "home" ? "away" : "home", b.x, b.y);
    }
  }

  function endMatch(state) {
    state.phase = "fulltime";
    state.phaseTimer = 0;
    var s = state.score;
    state.banner = "FULL TIME";
    state.bannerSub =
      s.home > s.away
        ? "Midnight Owls win the derby " + s.home + " — " + s.away
        : s.away > s.home
          ? "Lantern Rovers win the derby " + s.home + " — " + s.away
          : "Honours even at the derby " + s.home + " — " + s.away;
    state.events.push("fulltime");
    if (MD.audio) MD.audio.playWhistle(3);
  }

  // --- AI: pressing traps, triangles, and when to shoot. --------------
  function aiInputFor(state, pl, dt) {
    var out = { mx: 0, my: 0, sprint: false, pass: false, shoot: false, tackle: false };
    var b = state.ball;
    var hasBall = teamHasBall(state) === pl.team;
    var iAmCarrier = b.owner === pl;
    var gx = goalX(pl.team);
    var p = C.pitch;
    var cy = p.y + p.h / 2;

    if (pl.role === "GK") {
      // Track the ball along the goal line, rush out on a loose ball.
      var tx = ownGoalX(pl.team) + attackSign(pl.team) * 26;
      var ty = clamp(b.y, cy - 70, cy + 70);
      if (!b.owner && dist(b.x, b.y, tx, ty) < 130) {
        tx = b.x;
        ty = b.y;
      }
      return steer(pl, tx, ty, C.gkSpeed);
    }

    if (iAmCarrier) {
      var goalDist = dist(pl.x, pl.y, gx, cy);
      // In range and roughly central: finish, even under pressure.
      if (goalDist < C.shotRange && Math.abs(pl.y - cy) < 190) {
        out.shoot = true;
        return out;
      }
      // Pressed hard? Lay it off to the triangle. Otherwise drive at goal.
      var nearestOpp = nearestOpponent(state, pl);
      if (nearestOpp && dist(pl.x, pl.y, nearestOpp.x, nearestOpp.y) < 52) {
        out.pass = true;
        return out;
      }
      var a = angleTo(pl.x, pl.y, gx, cy + (pl.y > cy ? -40 : 40));
      out.mx = Math.cos(a);
      out.my = Math.sin(a);
      out.sprint = goalDist > 240 && pl.stamina > 40;
      return out;
    }

    if (hasBall) {
      // Off the ball: open a passing triangle ahead of the carrier.
      var carrier = b.owner;
      var tx2 = carrier.x + attackSign(pl.team) * (90 + (pl.num % 3) * 70);
      var ty2 = clamp(carrier.y + (pl.num % 2 === 0 ? -130 : 130), p.y + 30, p.y + p.h - 30);
      // The forward stays high; defenders hold a line behind the ball.
      if (pl.role === "FW") tx2 = carrier.x + attackSign(pl.team) * 200;
      if (pl.role === "DF") tx2 = Math.min(tx2, carrier.x - attackSign(pl.team) * 40);
      return steer(pl, tx2, ty2, C.aiSpeed);
    }

    // Defending: the two nearest press the carrier, the rest cut lanes.
    var carrier2 = b.owner;
    var pressers = state.players
      .filter(function (q) { return q.team === pl.team && q.role !== "GK"; })
      .sort(function (x, y) {
        return dist(x.x, x.y, b.x, b.y) - dist(y.x, y.y, b.x, b.y);
      });
    var rank = pressers.indexOf(pl);
    if (rank === 0) {
      // First presser hunts the ball; second cuts the passing lane.
      var s = steer(pl, b.x, b.y, C.aiSpeed);
      s.sprint = dist(pl.x, pl.y, b.x, b.y) < 200;
      if (dist(pl.x, pl.y, b.x, b.y) < C.tackleRange + 8) s.tackle = true;
      return s;
    }
    if (rank === 1 && carrier2) {
      var laneX = (carrier2.x + gx) / 2;
      var laneY = (carrier2.y + cy) / 2;
      return steer(pl, laneX, laneY, C.aiSpeed);
    }
    // Everyone else: goalside of their man, between ball and own goal.
    var gx2 = ownGoalX(pl.team);
    var tx3 = pl.hx * 0.55 + b.x * 0.45;
    var ty3 = clamp(pl.hy * 0.6 + b.y * 0.4, p.y + 30, p.y + p.h - 30);
    if (Math.abs(tx3 - gx2) < 60) tx3 = gx2 + attackSign(pl.team) * 60;
    return steer(pl, tx3, ty3, C.aiSpeed);
  }

  function steer(pl, tx, ty, speed) {
    var d = dist(pl.x, pl.y, tx, ty);
    if (d < 8) return { mx: 0, my: 0, sprint: false, pass: false, shoot: false, tackle: false };
    return {
      mx: (tx - pl.x) / d,
      my: (ty - pl.y) / d,
      sprint: false,
      pass: false,
      shoot: false,
      tackle: false,
      speed: speed,
    };
  }

  function nearestOpponent(state, pl) {
    var best = null, bestD = 1e9, i, q;
    for (i = 0; i < state.players.length; i++) {
      q = state.players[i];
      if (q.team === pl.team) continue;
      var d = dist(pl.x, pl.y, q.x, q.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best;
  }

  // The sim bot: the same AI brain drives the controlled Owl, so a
  // headless match plays itself end to end.
  MD.simBotInput = function (state, pl) {
    return aiInputFor(state, pl, 1 / 60);
  };
  MD.aiInputFor = aiInputFor;
  MD.teamHasBall = teamHasBall;
  MD.pickControlled = pickControlled;
  MD.resetForKickoff = resetForKickoff;

  // --- The frame step. --------------------------------------------------
  MD.stepMatch = function (state, dt, userInput) {
    dt = Math.min(dt, 1 / 30);
    var p = C.pitch;
    var i, pl;

    // Crowd excitement and confetti always animate.
    state.crowdExcite = Math.max(0.12, state.crowdExcite - dt * 0.12);
    for (i = state.confetti.length - 1; i >= 0; i--) {
      var cf = state.confetti[i];
      cf.life -= dt;
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.vy += 260 * dt;
      if (cf.life <= 0) state.confetti.splice(i, 1);
    }

    if (state.inMenu) {
      // Attract mode: the two sides play a silent demo behind the menu,
      // whatever phase the demo is in; the clock never ticks here.
      for (i = 0; i < state.players.length; i++) {
        applyInput(state, state.players[i], aiInputFor(state, state.players[i], dt), dt);
      }
      stepBall(state, dt);
      checkBallOut(state);
      if (state.phase === "goal") {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          resetForKickoff(state, state.lastTouch === "home" ? "away" : "home");
          state.phase = "menu"; // stay behind the title screen
        }
      } else if (state.phase === "corner" || state.phase === "freekick" ||
                 state.phase === "throwin" || state.phase === "goalkick") {
        takeSetPiece(state);
        state.phase = "menu";
      } else if (state.phase === "play" || state.phase === "kickoff") {
        state.phase = "menu";
      }
      return;
    }

    if (state.phase === "fulltime") return;

    if (state.phase === "goal") {
      state.phaseTimer -= dt;
      stepBall(state, dt);
      if (state.phaseTimer <= 0) {
        resetForKickoff(state, state.score.home + state.score.away > 0 && state.lastTouch === "home" ? "away" : "home");
      }
      return;
    }

    // Set pieces and open play both tick the clock.
    if (state.phase === "play" || state.phase === "kickoff" || state.phase === "corner" ||
        state.phase === "freekick" || state.phase === "throwin" || state.phase === "goalkick") {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        endMatch(state);
        return;
      }
    }

    if (state.phase === "kickoff" || state.phase === "corner" || state.phase === "freekick" ||
        state.phase === "throwin" || state.phase === "goalkick") {
      state.phaseTimer -= dt;
      // Players drift to their set-piece spots; the taker waits.
      for (i = 0; i < state.players.length; i++) {
        pl = state.players[i];
        if (pl.role === "GK") continue;
        applyInput(state, pl, aiInputFor(state, pl, dt), dt, true);
      }
      var taker = state.setPiece ? nearestOutfielder(state, state.setPiece.team, state.setPiece.x, state.setPiece.y) : null;
      if (state.phaseTimer <= 0 || (userInput && userInput.pass && taker && taker.team === "home")) {
        takeSetPiece(state);
      }
      return;
    }

    // Open play.
    for (i = 0; i < state.players.length; i++) {
      pl = state.players[i];
      var input;
      if (pl.team === "home" && i === state.controlled && !state.autoPilot) {
        input = userInput || { mx: 0, my: 0 };
      } else {
        input = aiInputFor(state, pl, dt);
      }
      applyInput(state, pl, input, dt, false);
    }
    stepBall(state, dt);
    checkBallOut(state);
  };

  function applyInput(state, pl, input, dt, holding) {
    if (!input) input = { mx: 0, my: 0 };
    var speed = input.speed || C.walkSpeed;
    var wantSprint = !!input.sprint && pl.stamina > C.tiredBelow;
    if (wantSprint) {
      speed = C.sprintSpeed;
      pl.stamina = Math.max(0, pl.stamina - C.sprintDrain * dt);
      pl.sprinting = true;
    } else {
      pl.stamina = Math.min(C.staminaMax, pl.stamina + C.staminaRegen * dt);
      pl.sprinting = false;
    }
    if (pl.stamina < C.tiredBelow) speed *= 0.85;
    var mx = input.mx || 0, my = input.my || 0;
    var len = Math.sqrt(mx * mx + my * my);
    if (len > 1) { mx /= len; my /= len; }
    pl.vx += mx * C.accel * dt;
    pl.vy += my * C.accel * dt;
    // Friction is a per-second retention, not per frame.
    var ret = Math.pow(C.friction, dt);
    pl.vx *= ret;
    pl.vy *= ret;
    var sp = Math.sqrt(pl.vx * pl.vx + pl.vy * pl.vy);
    if (sp > speed) {
      pl.vx = (pl.vx / sp) * speed;
      pl.vy = (pl.vy / sp) * speed;
    }
    pl.x += pl.vx * dt;
    pl.y += pl.vy * dt;
    if (len > 0.1) pl.facing = Math.atan2(my, mx);
    if (pl.tackleTimer > 0) {
      pl.tackleTimer -= dt;
      pl.x += Math.cos(pl.facing) * C.tackleLunge * dt;
      pl.y += Math.sin(pl.facing) * C.tackleLunge * dt;
    }
    if (pl.tackleCd > 0) pl.tackleCd -= dt;
    if (pl.passCd > 0) pl.passCd -= dt;

    // Keep players on the pitch (goalkeepers stay near their line).
    var p = C.pitch;
    pl.x = clamp(pl.x, p.x - 10, p.x + p.w + 10);
    pl.y = clamp(pl.y, p.y - 10, p.y + p.h + 10);

    if (holding) return;
    if (input.pass && state.ball.owner === pl && pl.passCd <= 0) {
      passBall(state, pl, MD.pickPassTarget(state, pl));
    }
    if (input.shoot && state.ball.owner === pl) {
      shootAtGoal(state, pl);
    }
    if (input.tackle) tryTackle(state, pl);
  }

  function stepBall(state, dt) {
    var b = state.ball;
    var p = C.pitch;
    if (b.owner) {
      // Dribbling: the ball rides just ahead of its carrier.
      b.x = b.owner.x + Math.cos(b.owner.facing) * 16;
      b.y = b.owner.y + Math.sin(b.owner.facing) * 16;
      b.z = 0;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      pushTrail(b);
      return;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.vz -= C.ballGravity * dt;
    if (b.z < 0) {
      b.z = 0;
      b.vz = -b.vz * 0.4;
      if (Math.abs(b.vz) < 40) b.vz = 0;
    }
    var ret = Math.pow(C.ballFriction, dt);
    b.vx *= ret;
    b.vy *= ret;
    pushTrail(b);

    // The ball can be trapped by a nearby player. A keeper can only hold
    // a slower ball: a rising shot at full pace beats him.
    var i, pl;
    for (i = 0; i < state.players.length; i++) {
      pl = state.players[i];
      var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      var trapSpeed = pl.role === "GK" ? 520 : 640;
      if (b.z < 22 && dist(pl.x, pl.y, b.x, b.y) < 20 && speed < trapSpeed) {
        b.owner = pl;
        b.intended = null;
        pl.passCd = Math.max(pl.passCd, 0.5); // first touch before the pass
        state.lastTouch = pl.team;
        if (pl.team === "home") pickControlled(state);
        if (MD.audio && speed > 200) MD.audio.playKick(0.25);
        break;
      }
    }
    // A loose ball that stops dead is trapped by the nearest player.
    if (!b.owner) {
      var bs = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (bs < 26) {
        var near = null, nearD = 1e9;
        for (i = 0; i < state.players.length; i++) {
          pl = state.players[i];
          var d = dist(pl.x, pl.y, b.x, b.y);
          if (d < nearD) { nearD = d; near = pl; }
        }
        if (near && nearD < 34) {
          b.owner = near;
          state.lastTouch = near.team;
          if (near.team === "home") pickControlled(state);
        }
      }
    }
    // Keep the ball inside the arena walls (it only leaves through a goal
    // line or a touchline, which checkBallOut then handles).
    if (b.y < p.y - 30) { b.y = p.y - 30; b.vy = Math.abs(b.vy) * C.ballBounce; }
    if (b.y > p.y + p.h + 30) { b.y = p.y + p.h + 30; b.vy = -Math.abs(b.vy) * C.ballBounce; }
  }

  function pushTrail(b) {
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 14) b.trail.shift();
  }

  // Start a match from the menu.
  MD.startMatch = function (state) {
    state.started = true;
    state.inMenu = false;
    resetForKickoff(state, "home");
    if (MD.audio) MD.audio.playWhistle(1);
  };

  MD.clamp = clamp;
  MD.dist = dist;
})();
