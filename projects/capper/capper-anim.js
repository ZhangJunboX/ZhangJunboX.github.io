/* Schematic side section of the single-servo capper (not to scale where noted).
   Units: mm. x to the front (tab side), y downward, origin on the tube axis at the top of the sleeve.
   Geometry from the paper: tube radius 8.75, guided length 25, cross-bar pivot 13 mm behind the axis
   and 2.5 mm above the sleeve, tab 11.5 mm in front of the axis; servo poses q = +95 (open),
   -105 (press), -30 (catch). Everything else is drawn for clarity. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  // rotate a point about c by deg (positive = clockwise on screen, as in SVG)
  function rot(p, c, deg) {
    var r = deg * Math.PI / 180, dx = p[0] - c[0], dy = p[1] - c[1];
    return [c[0] + dx * Math.cos(r) - dy * Math.sin(r), c[1] + dx * Math.sin(r) + dy * Math.cos(r)];
  }

  var C = { tube: "#d6e9e2", tubeS: "#5f8a7e", base: "#d3d6db", baseS: "#9aa0a8", bar: "#2f5fa7", rock: "#e98a1d",
            lever: "#d9822b", rubber: "#1d1d1d", ink: "#24292f", muted: "#6b7280", red: "#cf3a2f", green: "#23875a" };

  var OF = [-13, -2.5];     // cross-bar pivot, coaxial with the Rocker
  var OL = [26, 50];        // Eject Lever pivot
  var TIP = [0, 57];        // cone tip

  /* ---------------- main cycle animation ---------------- */
  function buildCycle(root) {
    var svg = el("svg", { viewBox: "-47 -44 106 114", class: "capper-svg", role: "img",
      "aria-label": "Animated side section of the capper going through one cycle" }, null);
    root.querySelector(".ca-stage").appendChild(svg);

    // static base
    var gBase = el("g", {}, svg);
    el("rect", { x: -17, y: 0, width: 8, height: 29, fill: C.base, stroke: C.baseS, "stroke-width": .3 }, gBase);
    el("rect", { x: 9, y: 0, width: 8, height: 29, fill: C.base, stroke: C.baseS, "stroke-width": .3 }, gBase);
    el("rect", { x: -36, y: 25, width: 19.2, height: 4, fill: C.base, stroke: C.baseS, "stroke-width": .3 }, gBase);
    el("rect", { x: 16.8, y: 25, width: 13.2, height: 4, fill: C.base, stroke: C.baseS, "stroke-width": .3 }, gBase);
    el("rect", { x: 24, y: 29, width: 5, height: 34, fill: C.base, stroke: C.baseS, "stroke-width": .3 }, gBase);
    el("path", { d: "M -36 63 H -7 M 7 63 H 30", stroke: C.baseS, "stroke-width": 3.2, fill: "none" }, gBase);
    var rub = el("rect", { x: -9.9, y: 0.6, width: 1.0, height: 8, fill: C.rubber }, gBase);

    // lift arm (behind everything else that moves; it passes beside the seat in 3D)
    var gLift = el("g", { opacity: .55 }, svg);
    el("path", { d: "M -13 -0.4 L 1 0.9 L 1 3.6 L -13 3.0 Z", fill: C.rock }, gLift);

    // cross bar (legs pass beside the tube: drawn translucent; front cross piece solid)
    var gBar = el("g", {}, svg);
    el("path", { d: "M -13 -4.2 L 12 -1.55 L 12 0.15 L -13 -1.0 Z", fill: C.bar, opacity: .35 }, gBar);
    el("path", { d: "M 9.8 -1.79 L 17.5 -0.97 L 17.5 0.3 L 9.8 0.05 Z", fill: C.bar }, gBar);
    el("circle", { cx: OF[0], cy: OF[1], r: 3.3, fill: C.bar }, gBar);

    // tube + lid (the lid rotates about the cross-bar axis; its hinge is within 1.6 mm of it)
    var gTube = el("g", {}, svg);
    var gTubeBody = el("g", {}, gTube);
    el("path", { d: "M -8.75 0 L -8.75 32 L -1.8 56.2 Q 0 58.2 1.8 56.2 L 8.75 32 L 8.75 0 Z",
      fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, gTubeBody);
    el("rect", { x: -10.5, y: -1.4, width: 21, height: 1.4, fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, gTubeBody);
    var gLid = el("g", {}, gTube);
    el("rect", { x: -10.2, y: -4.2, width: 20.2, height: 2.8, rx: .6, fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, gLid);
    el("rect", { x: 9.6, y: -3.0, width: 4.6, height: 1.45, fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, gLid);

    // press bar (side arms to the hub, pad over the lid in the pressed pose)
    var gPress = el("g", {}, svg);
    el("path", { d: "M -15.5 -3.6 L -11.5 -9.6 L -8.5 -9.6 L -10.6 -1.6 Z", fill: C.rock, opacity: .85 }, gPress);
    el("rect", { x: -9.6, y: -9.6, width: 21.2, height: 5.2, rx: .8, fill: C.rock }, gPress);
    el("circle", { cx: OF[0], cy: OF[1], r: 2.4, fill: C.rock }, gPress);
    el("circle", { cx: OF[0], cy: OF[1], r: .8, fill: "#fff" }, svg);

    // eject lever (local coords relative to its pivot)
    var gLever = el("g", {}, svg);
    el("path", { d: "M -26 8.4 L 16 -3.8", stroke: C.lever, "stroke-width": 3.0, "stroke-linecap": "round", fill: "none" }, gLever);
    el("path", { d: "M -29 4.2 L -29 10.2 L -23 10.2 L -23 4.2", stroke: C.lever, "stroke-width": 1.4, fill: "none",
      "stroke-linejoin": "round" }, gLever);
    el("rect", { x: 12.5, y: -6.6, width: 8, height: 3, rx: .6, fill: C.lever }, gLever);
    el("circle", { cx: 0, cy: 0, r: 1.3, fill: "#fff", stroke: C.lever, "stroke-width": .8 }, gLever);

    // robot gripper finger
    var gGrip = el("g", {}, svg);
    el("rect", { x: 38, y: -26, width: 9, height: 26, rx: 1, fill: "#8d939c" }, gGrip);
    el("text", { x: 48.5, y: -2, class: "ca-lbl" }, gGrip).textContent = "robot";

    // labels
    var L = el("g", { class: "ca-labels" }, svg);
    function label(x, y, s, anchor) { var t = el("text", { x: x, y: y, "text-anchor": anchor || "start", class: "ca-lbl" }, L); t.textContent = s; return t; }
    var lbBar = label(19, 1.5, "cross bar");
    var lbPress = label(0, 0, "press bar", "middle");
    var lbLift = label(0, 0, "lift arm", "middle");
    label(-35, 23, "seat");
    var lbRub = label(-35, 6.5, "rubber");
    el("path", { d: "M -26 5.5 L -10.6 4.2", stroke: C.muted, "stroke-width": .25 }, L);
    label(31, 58, "Eject Lever");
    var qTxt = el("text", { x: -45, y: -38, class: "ca-q" }, svg);

    var pressFlash = el("text", { x: -45, y: -33.5, class: "ca-note" }, svg);

    // contact point for the catch: lowest point of the pad's underside above the cap at the catch pose
    function catchLift() {
      var best = null;
      for (var i = 0; i <= 40; i++) {
        var p = rot([-9.6 + 21.2 * i / 40, -4.4], OF, -75);
        if (p[0] > -10.4 && p[0] < 10 && (best === null || p[1] > best)) best = p[1];
      }
      return best === null ? 12 : (-4.2 - best);
    }
    var LIFT_MAX = catchLift();

    // timeline (seconds)
    var K = { open0: 1.0, open1: 3.4, close0: 4.2, close1: 7.2, press1: 7.9, catch1: 9.0, grip1: 9.7, lev1: 11.1,
              jump1: 11.45, hold1: 12.6, take1: 13.4, home1: 14.4, end: 15.0 };
    var STEPS = [
      { t: 0, title: "Home", text: "The tube hangs by its rim in the seat. The cross bar reaches under the tab; the lift arm lies under the cross bar." },
      { t: K.open0, title: "Open", text: "The servo turns to q = +95°. The lift arm lifts the cross bar, the cross bar lifts the tab, and the lid unsnaps. The pull tilts the tube onto the rubber at the back-top, which wedges it in the seat." },
      { t: K.close0, title: "Close and press", text: "The servo turns to q = −105°. The press bar pushes the lid back; the cross bar rides down under the lid and stops on the seat, while the Rocker turns on alone and presses the lid shut until the servo stalls." },
      { t: K.press1, title: "Catch pose", text: "The servo waits at q = −30°, with the press bar above the cap." },
      { t: K.catch1, title: "Eject", text: "The robot presses the lever pad. The slot lifts the tube by its cone and tilts it the other way, off the rubber, onto the smooth wall." },
      { t: K.lev1, title: "Catch", text: "Friction holds the tube until the push breaks it free; the tube jumps and the press bar stops it, ready for the robot to grasp." },
      { t: K.hold1, title: "Back home", text: "The robot takes the tube, and the servo returns home for the next one." }
    ];

    function state(t) {
      var s = { q: 0, bar: 0, lid: 0, lever: 0, lift: 0, tilt: 0, grip: -30, tubeOn: 1, stall: false };
      if (t < K.open0) { /* home */ }
      else if (t < K.open1) { var a = 95 * ease((t - K.open0) / (K.open1 - K.open0)); s.q = a; s.bar = a; s.lid = a; }
      else if (t < K.close0) { s.q = 95; s.bar = 95; s.lid = 95; }
      else if (t < K.close1) {
        s.q = lerp(95, -105, ease((t - K.close0) / (K.close1 - K.close0)));
        s.lid = clamp(s.q + 105, 0, 95); s.bar = s.lid;
      }
      else if (t < K.press1) { s.q = -105; s.stall = true; }
      else if (t < K.catch1) { s.q = lerp(-105, -30, ease((t - K.press1) / (K.catch1 - K.press1))); }
      else {
        s.q = -30;
        var padTop = function (e) { return rot([16.5, -6.6], [0, 0], e)[1] + OL[1]; };
        var tipRise = function (e) { return 7.5 - rot([-26, 7.5], [0, 0], e)[1]; };
        if (t < K.grip1) { s.grip = lerp(-30, padTop(0), ease((t - K.catch1) / (K.grip1 - K.catch1))); }
        else if (t < K.lev1) { s.lever = 8 * ease((t - K.grip1) / (K.lev1 - K.grip1)); s.lift = tipRise(s.lever); s.tilt = s.lever / 8 * 1.2; s.grip = padTop(s.lever); }
        else if (t < K.jump1) { var u = (t - K.lev1) / (K.jump1 - K.lev1); s.lever = lerp(8, 13, u);
          s.lift = lerp(tipRise(8), LIFT_MAX, u * u); s.tilt = 1.2; s.grip = padTop(s.lever); }
        else if (t < K.hold1) { s.lever = lerp(13, 0, ease((t - K.jump1) / (K.hold1 - K.jump1))); s.lift = LIFT_MAX; s.tilt = 1.2;
          s.grip = lerp(padTop(13), -30, ease((t - K.jump1) / (K.hold1 - K.jump1))); }
        else if (t < K.take1) { s.lift = LIFT_MAX + 30 * ease((t - K.hold1) / (K.take1 - K.hold1)); s.tilt = 1.2;
          s.tubeOn = 1 - ease((t - K.hold1) / (K.take1 - K.hold1)); }
        else { s.q = lerp(-30, 0, ease((t - K.take1) / (K.home1 - K.take1))); s.tubeOn = ease((t - K.take1) / (K.home1 - K.take1)); }
      }
      return s;
    }

    function draw(t) {
      var s = state(t);
      gLift.setAttribute("transform", "rotate(" + (-s.q) + " " + OF[0] + " " + OF[1] + ")");
      gBar.setAttribute("transform", "rotate(" + (-s.bar) + " " + OF[0] + " " + OF[1] + ")");
      gPress.setAttribute("transform", "rotate(" + (-(s.q + 105)) + " " + OF[0] + " " + OF[1] + ")");
      gLid.setAttribute("transform", "rotate(" + (-s.lid) + " " + OF[0] + " " + OF[1] + ")");
      gTube.setAttribute("transform", "translate(0 " + (-s.lift) + ") rotate(" + s.tilt + " 0 25)");
      gTube.setAttribute("opacity", s.tubeOn.toFixed(3));
      gLever.setAttribute("transform", "translate(" + OL[0] + " " + OL[1] + ") rotate(" + s.lever + ")");
      gGrip.setAttribute("transform", "translate(0 " + s.grip + ")");
      var pb = rot([1, -12], OF, -(s.q + 105)); lbPress.setAttribute("x", pb[0]); lbPress.setAttribute("y", pb[1]);
      var la = rot([-3, 7], OF, -s.q); lbLift.setAttribute("x", la[0]); lbLift.setAttribute("y", la[1]);
      lbBar.setAttribute("opacity", s.bar < 10 ? 1 : 0);
      lbLift.setAttribute("opacity", s.q > 25 ? 1 : 0);
      qTxt.textContent = "servo q = " + (s.q >= 0.5 ? "+" : "") + Math.round(s.q) + "°";
      pressFlash.textContent = s.stall ? "pressing until the servo stalls (current limit)" : "";
      var hl = (t > K.open0 && t < K.open0 + 1.0) || (t > K.grip1 && t < K.lev1);
      rub.setAttribute("fill", hl && t < K.close0 ? "#0b7a4b" : C.rubber);
      var idx = 0; for (var i = 0; i < STEPS.length; i++) if (t >= STEPS[i].t) idx = i;
      if (idx !== curStep) {
        curStep = idx;
        root.querySelector(".ca-cap-title").textContent = (idx + 1) + ". " + STEPS[idx].title;
        root.querySelector(".ca-cap-text").textContent = STEPS[idx].text;
        chips.forEach(function (c, j) { c.classList.toggle("on", +c.dataset.step === idx); });
      }
      slider.value = (t / K.end * 1000).toFixed(0);
    }

    // controls
    var curStep = -1, playing = true, t = 0, last = null;
    var slider = root.querySelector(".ca-slider");
    var btn = root.querySelector(".ca-play");
    var chips = Array.prototype.slice.call(root.querySelectorAll(".ca-chip"));
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function setPlaying(p) { playing = p; btn.textContent = p ? "Pause" : "Play"; btn.setAttribute("aria-pressed", p ? "true" : "false"); last = null; }
    btn.addEventListener("click", function () { setPlaying(!playing); });
    slider.addEventListener("input", function () { setPlaying(false); t = slider.value / 1000 * K.end; draw(t); });
    chips.forEach(function (c) {
      c.addEventListener("click", function () { t = STEPS[+c.dataset.step].t + 0.01; setPlaying(false); draw(t); });
    });
    function frame(ts) {
      if (playing) {
        if (last !== null) { t += (ts - last) / 1000; if (t > K.end) t = 0; draw(t); }
        last = ts;
      }
      requestAnimationFrame(frame);
    }
    draw(0);
    if (reduce) setPlaying(false);
    // only run while visible
    if ("IntersectionObserver" in window) {
      var wasPlaying = playing;
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) { wasPlaying = playing; if (playing) setPlaying(false); }
          else if (wasPlaying && !playing && !reduce) setPlaying(true);
        });
      }).observe(root);
    }
    requestAnimationFrame(frame);
    window.capperSeek = function (x) { setPlaying(false); t = x; draw(t); };
  }

  /* ---------------- rubber-layout explorer ---------------- */
  var LAYOUTS = {
    none: { name: "No rubber", top: false, bottom: false,
      open: ["ρ = 0.24 < 1: the lid pulls the tube out.", "Measured: the tube lifts with the lid and jams at q = +55.9°; the servo stops at 0.954 N·m."],
      eject: ["Not measured: the tube already fails in opening.", ""], verdict: ["bad", "Fails in opening"] },
    bottom: { name: "Bottom only (W4)", top: false, bottom: true,
      open: ["W1 is bare and W4 is not loaded: ρ = 0.24, as with no rubber.", "Measured: the tube lifts and jams; the servo stops at 0.954 N·m."],
      eject: ["The push loads the rubber at W4.", "Measured: 39.97 ± 4.55 N (n = 30), 4.2 times top rubber."], verdict: ["bad", "Fails in opening"] },
    full: { name: "Full back wall (W1 + W4)", top: true, bottom: true,
      open: ["Rubber at W1: ρ = 1.13 ≥ 1, the seat self-locks.", "Measured peak torque: 0.402 ± 0.063 N·m (n = 30)."],
      eject: ["The push loads the rubber at W4.", "Measured: 54.86 ± 1.85 N (n = 30), 5.7 times top rubber."], verdict: ["warn", "Holds, but ejection needs 5.7× the force"] },
    top: { name: "Top only (W1, proposed)", top: true, bottom: false,
      open: ["Rubber at W1: ρ = 1.13 ≥ 1, the seat self-locks.", "Measured peak torque: 0.302 ± 0.064 N·m (n = 30)."],
      eject: ["W1 is not loaded, so friction is that of the bare wall (model ρ = 2.71, as with no rubber).", "Measured: 9.55 ± 1.18 N (n = 30)."],
      verdict: ["good", "Holds in opening, lets go in ejection"] }
  };

  function arrow(g, x1, y1, x2, y2, color, w) {
    el("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: color, "stroke-width": w, "stroke-linecap": "round" }, g);
    var a = Math.atan2(y2 - y1, x2 - x1), h = 1.6 + w;
    el("path", { d: "M " + x2 + " " + y2 + " L " + (x2 - h * Math.cos(a - .45)) + " " + (y2 - h * Math.sin(a - .45)) +
      " L " + (x2 - h * Math.cos(a + .45)) + " " + (y2 - h * Math.sin(a + .45)) + " Z", fill: color }, g);
  }

  function seatSvg(mode, lay) {
    var svg = el("svg", { viewBox: "-30 -16 60 80", class: "seat-svg", role: "img",
      "aria-label": (mode === "open" ? "Opening" : "Ejection") + " contacts for " + lay.name }, null);
    el("rect", { x: -16, y: 0, width: 6.8, height: 26, fill: C.base, stroke: C.baseS, "stroke-width": .3 }, svg);
    el("rect", { x: 9.2, y: 0, width: 6.8, height: 26, fill: C.base, stroke: C.baseS, "stroke-width": .3 }, svg);
    if (lay.top && lay.bottom) el("rect", { x: -10.1, y: .6, width: .9, height: 24.8, fill: C.rubber }, svg);
    else if (lay.top) el("rect", { x: -10.1, y: .6, width: .9, height: 8, fill: C.rubber }, svg);
    else if (lay.bottom) el("rect", { x: -10.1, y: 17, width: .9, height: 8.4, fill: C.rubber }, svg);
    var tilt = mode === "open" ? -1.6 : 1.6;
    var g = el("g", { transform: "rotate(" + tilt + " 0 12)" }, svg);
    el("path", { d: "M -8.75 0 L -8.75 32 L -1.8 55 Q 0 57 1.8 55 L 8.75 32 L 8.75 0 Z", fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, g);
    el("rect", { x: -10.5, y: -1.4, width: 21, height: 1.4, fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, g);
    el("rect", { x: -10.2, y: -4.2, width: 20.2, height: 2.8, rx: .6, fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, g);
    el("rect", { x: 9.6, y: -3.0, width: 4.6, height: 1.45, fill: C.tube, stroke: C.tubeS, "stroke-width": .35 }, g);
    var f = el("g", {}, svg), t;
    function txt(x, y, s, cls, anchor) { t = el("text", { x: x, y: y, class: cls || "sx-lbl", "text-anchor": anchor || "middle" }, f); t.textContent = s; }
    if (mode === "open") {
      arrow(f, 12, -2, 12, -13, C.ink, .7); txt(15.5, -10, "pull", "sx-lbl", "start");
      // W1 back-top, W3 front-bottom
      arrow(f, -22, 1.4, -10.4, 1.4, C.red, .6); txt(-24, 2.4, "W1", "sx-w", "end");
      arrow(f, 21, 24.4, 9.6, 24.4, C.red, .6); txt(23, 25.4, "W3", "sx-w", "start");
      var w1 = lay.top ? 1.3 : .45;
      arrow(f, -7.3, 1.8, -7.3, lay.top ? 12 : 6.5, C.green, w1);
      arrow(f, 7.4, 22.2, 7.4, 26.2, C.green, .45);
    } else {
      // push at the cone, backward and up (74° from vertical)
      var d = [3.2, 51.5], q = [d[0] - 12 * Math.sin(74 * Math.PI / 180), d[1] - 12 * Math.cos(74 * Math.PI / 180)];
      arrow(f, d[0] + 12 * Math.sin(74 * Math.PI / 180), d[1] + 12 * Math.cos(74 * Math.PI / 180), d[0], d[1], C.ink, .7);
      txt(14, 58, "push", "sx-lbl", "start");
      arrow(f, 21, 1.4, 9.6, 1.4, C.red, .6); txt(23, 2.4, "W2", "sx-w", "start");
      arrow(f, -22, 24.4, -10.4, 24.4, C.red, .6); txt(-24, 25.4, "W4", "sx-w", "end");
      var w4 = lay.bottom ? 1.3 : .45;
      arrow(f, -7.3, 20.4, -7.3, lay.bottom ? 31 : 25, C.green, w4);
      arrow(f, 7.4, 1.8, 7.4, 5.8, C.green, .45);
    }
    return svg;
  }

  function buildSeat(root) {
    var btns = Array.prototype.slice.call(root.querySelectorAll(".sx-btn"));
    function show(key) {
      var lay = LAYOUTS[key];
      btns.forEach(function (b) { var on = b.dataset.lay === key; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      ["open", "eject"].forEach(function (m) {
        var box = root.querySelector(".sx-" + m);
        var fig = box.querySelector(".sx-fig"); fig.innerHTML = ""; fig.appendChild(seatSvg(m, lay));
        box.querySelector(".sx-model").textContent = lay[m][0];
        box.querySelector(".sx-meas").textContent = lay[m][1];
      });
      var v = root.querySelector(".sx-verdict"); v.className = "sx-verdict " + lay.verdict[0]; v.textContent = lay.verdict[1];
    }
    btns.forEach(function (b) { b.addEventListener("click", function () { show(b.dataset.lay); }); });
    show("top");
  }

  document.addEventListener("DOMContentLoaded", function () {
    var a = document.getElementById("capper-anim"); if (a) buildCycle(a);
    var s = document.getElementById("seat-explorer"); if (s) buildSeat(s);
  });
})();
