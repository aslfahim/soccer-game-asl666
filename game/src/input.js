// Midnight Derby — input.js
// One job: turn keyboard and mouse into a single input object the
// world step understands. No game logic lives here.

(function () {
  "use strict";
  var MD = (window.MD = window.MD || {});

  MD.createInput = function (canvas) {
    var keys = {};
    var mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    var input = { mx: 0, my: 0, sprint: false, pass: false, shoot: false, tackle: false };

    function keyDown(e) {
      keys[e.code] = true;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
      if (e.code === "KeyR") input.restart = true;
      if (e.code === "Enter") input.confirm = true;
    }
    function keyUp(e) {
      keys[e.code] = false;
    }
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", function () {
      keys = {};
    });

    canvas.addEventListener("mousemove", function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * MD.config.canvasWidth;
      mouse.y = ((e.clientY - r.top) / r.height) * MD.config.canvasHeight;
    });
    canvas.addEventListener("mousedown", function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.clickX = ((e.clientX - r.left) / r.width) * MD.config.canvasWidth;
      mouse.clickY = ((e.clientY - r.top) / r.height) * MD.config.canvasHeight;
      mouse.clicked = true;
      input.confirm = true;
    });

    // Read once per frame. Edge-triggered actions (pass, shoot, tackle)
    // are consumed here so holding a key never fires them twice.
    input.poll = function () {
      var mx = 0, my = 0;
      if (keys["ArrowLeft"] || keys["KeyA"]) mx -= 1;
      if (keys["ArrowRight"] || keys["KeyD"]) mx += 1;
      if (keys["ArrowUp"] || keys["KeyW"]) my -= 1;
      if (keys["ArrowDown"] || keys["KeyS"]) my += 1;
      input.mx = mx;
      input.my = my;
      input.sprint = !!(keys["ShiftLeft"] || keys["ShiftRight"]);
      input.pass = !!(keys["KeyX"] || keys["KeyJ"]);
      input.shoot = !!(keys["KeyC"] || keys["KeyK"]);
      input.tackle = !!(keys["KeyZ"] || keys["KeyL"]);
      // A mouse click passes toward the click point; a click close to the
      // opponent's goal shoots instead.
      if (mouse.clicked) {
        mouse.clicked = false;
        input.mousePass = { x: mouse.clickX, y: mouse.clickY };
      } else {
        input.mousePass = null;
      }
      keys["KeyX"] = keys["KeyJ"] = false;
      keys["KeyC"] = keys["KeyK"] = false;
      keys["KeyZ"] = keys["KeyL"] = false;
      return input;
    };

    input.consume = function (name) {
      var v = !!input[name];
      input[name] = false;
      return v;
    };

    return input;
  };
})();
