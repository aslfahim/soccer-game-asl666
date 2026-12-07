// Midnight Derby — config.js
// One job: every tunable number, colour and name of the match lives here,
// so the rest of the game reads settings instead of inventing them.

(function () {
  "use strict";
  var MD = (window.MD = window.MD || {});

  MD.config = {
    // Canvas the game draws into (CSS scales it to the window).
    canvasWidth: 1280,
    canvasHeight: 720,

    // Pitch rectangle inside the canvas. Stands and floodlights live outside it.
    pitch: { x: 84, y: 96, w: 1112, h: 528 },
    goalDepth: 30,
    goalMouthHalf: 72, // half the height of the goal mouth, in pixels
    crossbarZ: 36, // ball height (z) under which a crossing counts as a goal

    // A 3:00 derby, as the scoreboard promises.
    matchSeconds: 180,
    goalCelebrationSeconds: 3.0,
    setPieceSeconds: 1.4,

    // Players.
    playerRadius: 13,
    ballRadius: 7,
    walkSpeed: 205,
    sprintSpeed: 305,
    aiSpeed: 218,
    gkSpeed: 185,
    accel: 1500,
    friction: 0.86, // per-second velocity retention for players
    ballFriction: 0.62,
    ballBounce: 0.55,
    ballGravity: 900, // z-axis gravity, px/s^2, for rising shots

    // Stamina: sprinting drains it, standing off refills it.
    staminaMax: 100,
    sprintDrain: 24,
    staminaRegen: 13,
    tiredBelow: 22, // below this, no sprint and the player slows

    // Passing and shooting.
    passSpeed: 620,
    passLead: 0.35, // lead the receiver by this share of their velocity
    shootSpeed: 780,
    shootLift: 260, // upward z velocity of a shot
    shotRange: 330, // inside this, the AI starts shooting
    tackleRange: 34,
    tackleLunge: 420,
    foulChance: 0.32, // a mistimed tackle that hits legs, not ball

    // Teams: original names, original kits.
    home: {
      name: "MIDNIGHT OWLS",
      short: "OWL",
      shirt: "#f7b500",
      trim: "#1b1b22",
      shorts: "#1b1b22",
      socks: "#f7b500",
      attackRight: true,
    },
    away: {
      name: "LANTERN ROVERS",
      short: "LAN",
      shirt: "#19b8e6",
      trim: "#f4f6ff",
      shorts: "#0d2b3d",
      socks: "#19b8e6",
      attackRight: false,
    },

    // 5v5 shape: one keeper and four outfielders (two defenders,
    // one midfielder, one forward), given as pitch fractions.
    formation: [
      { role: "GK", fx: 0.04, fy: 0.5, num: 1 },
      { role: "DF", fx: 0.24, fy: 0.26, num: 2 },
      { role: "DF", fx: 0.24, fy: 0.74, num: 3 },
      { role: "MF", fx: 0.46, fy: 0.5, num: 4 },
      { role: "FW", fx: 0.66, fy: 0.5, num: 5 },
    ],

    // Floodlights: four towers, one past each corner.
    lights: [
      { x: 30, y: 40 },
      { x: 1250, y: 40 },
      { x: 30, y: 680 },
      { x: 1250, y: 680 },
    ],
    shadowOffset: { x: 14, y: 20 }, // long night shadows fall down-right

    // Crowd: dots packed along both touchlines.
    crowdRows: 3,
    crowdCount: 260,

    // Colours.
    grassA: "#2f8f3a",
    grassB: "#2a7f34",
    lineWhite: "rgba(240,244,235,0.92)",
    nightSky: "#0a0e24",
    standBase: "#141a33",
  };
})();
