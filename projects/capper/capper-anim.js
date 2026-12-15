/* Capper: 3D model and animation (three.js r147, no modules so the page also works from file://).
   The parts are simplified, built from the paper's figures. Units: mm. x points to the front (tab side),
   y up, z to the servo side; origin on the tube axis at the top of the seat.
   From the paper: tube radius 8.75 mm, seat bore 18 mm, guided length 25 mm, cross-bar pivot 13 mm behind the
   axis and 2.5 mm above the seat, tab 11.5 mm in front of the axis; servo poses q = +95 (open), -105 (press),
   -30 (catch). Everything else is estimated. */
(function () {
  "use strict";
  var T = window.THREE;
  var D2R = Math.PI / 180;
  var OF = [-13, 2.5], OL = [26, -50];
  var COL = { pla: 0xd0d5db, plaCut: 0xaab2bc, bar: 0x3f68b6, barCut: 0x2c4d8c, rock: 0xe8892b, rockCut: 0xbd6c1c,
              tube: 0xdcebe5, tubeCut: 0xb7d2c7, servo: 0x2d3138, metal: 0x9aa1ab, rubber: 0x161616 };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------- geometry helpers ---------- */
  function boxGeo(x0, x1, y0, y1, z0, z1) {
    var g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g;
  }
  function shape(pts, holes) {
    var s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    (holes || []).forEach(function (h) { var p = new T.Path(); p.absarc(h[0], h[1], h[2], 0, Math.PI * 2, true); s.holes.push(p); });
    return s;
  }
  function extrudeXY(pts, z0, z1, holes) {   // profile in the x-y plane, thickness along z
    var g = new T.ExtrudeGeometry(shape(pts, holes), { depth: z1 - z0, bevelEnabled: false, curveSegments: 40 });
    g.translate(0, 0, z0); return g;
  }
  function extrudeXZ(pts, y0, y1, holes) {   // profile given as [x, z], thickness along y
    var g = new T.ExtrudeGeometry(shape(pts.map(function (p) { return [p[0], -p[1]]; }),
      (holes || []).map(function (h) { return [h[0], -h[1], h[2]]; })), { depth: y1 - y0, bevelEnabled: false, curveSegments: 48 });
    g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
  }
  function cylZ(cx, cy, r, z0, z1, seg) {
    var g = new T.CylinderGeometry(r, r, z1 - z0, seg || 40); g.rotateX(Math.PI / 2); g.translate(cx, cy, (z0 + z1) / 2); return g;
  }
  function lathe(pts, seg) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 72); }

  /* ---------- scene kit: materials, edges, section caps ---------- */
  function Kit(nz) {
    this.plane = new T.Plane(new T.Vector3(0, 0, nz || 1), 0);   // nz = 1 keeps z >= 0, nz = -1 keeps z <= 0
    this.clipMats = []; this.caps = []; this.section = false; this.order = 1;
    this.edgeMat = new T.LineBasicMaterial({ color: 0x1b1f25, transparent: true, opacity: 0.55 });
    this.clipMats.push(this.edgeMat);
  }
  Kit.prototype.mat = function (color, o) {
    var m = new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.58, metalness: 0.04, clipShadows: true }, o || {}));
    this.clipMats.push(m); return m;
  };
  Kit.prototype.part = function (geo, color, capColor, opts) {
    opts = opts || {};
    var mesh = new T.Mesh(geo, opts.material || this.mat(color, opts.matOpts));
    mesh.castShadow = opts.shadow !== false; mesh.receiveShadow = true;
    if (opts.edges !== false) mesh.add(new T.LineSegments(new T.EdgesGeometry(geo, opts.edgeAngle || 28), this.edgeMat));
    if (capColor !== null && capColor !== undefined) this.addCap(mesh, capColor);
    return mesh;
  };
  Kit.prototype.addCap = function (mesh, capColor) {
    var self = this, order = this.order++;
    function stencilMat(side, op) {
      var m = new T.MeshBasicMaterial({ depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true,
        stencilFunc: T.AlwaysStencilFunc, side: side, clippingPlanes: [self.plane] });
      m.stencilFail = op; m.stencilZFail = op; m.stencilZPass = op; return m;
    }
    var back = new T.Mesh(mesh.geometry, stencilMat(T.BackSide, T.IncrementWrapStencilOp));
    var front = new T.Mesh(mesh.geometry, stencilMat(T.FrontSide, T.DecrementWrapStencilOp));
    back.renderOrder = front.renderOrder = order; back.visible = front.visible = false;
    mesh.add(back); mesh.add(front);
    var pm = new T.MeshStandardMaterial({ color: capColor, roughness: 0.8, metalness: 0, stencilWrite: true, stencilRef: 0,
      stencilFunc: T.NotEqualStencilFunc, stencilFail: T.ReplaceStencilOp, stencilZFail: T.ReplaceStencilOp, stencilZPass: T.ReplaceStencilOp,
      side: T.DoubleSide });
    var cap = new T.Mesh(new T.PlaneGeometry(400, 400), pm);
    cap.renderOrder = order + 0.1; cap.visible = false;
    cap.onAfterRender = function (r) { r.clearStencil(); };
    this.caps.push({ stencil: [back, front], cap: cap });
  };
  Kit.prototype.addCapsTo = function (scene) { this.caps.forEach(function (c) { scene.add(c.cap); }); };
  Kit.prototype.setSection = function (on) {
    var self = this; this.section = on;
    this.clipMats.forEach(function (m) { m.clippingPlanes = on ? [self.plane] : []; m.needsUpdate = true; });
    this.caps.forEach(function (c) { c.cap.visible = on; c.stencil[0].visible = c.stencil[1].visible = on; });
  };

  function lights(scene, shadowSize) {
    scene.add(new T.HemisphereLight(0xffffff, 0x9aa3ad, 0.62));
    var key = new T.DirectionalLight(0xffffff, 0.82);
    key.position.set(-70, 150, -110); key.target.position.set(0, -20, 0);
    if (shadowSize) {
      key.castShadow = true; key.shadow.mapSize.set(shadowSize, shadowSize);
      var c = key.shadow.camera; c.left = -110; c.right = 110; c.top = 110; c.bottom = -110; c.near = 10; c.far = 420;
      key.shadow.bias = -0.0004; key.shadow.normalBias = 0.35;
    }
    scene.add(key); scene.add(key.target);
    var fill = new T.DirectionalLight(0xffffff, 0.36); fill.position.set(140, 50, 90); scene.add(fill);
  }

  /* ---------- the parts ---------- */
  function seatSleeve(kit) { return kit.part(lathe([[9, -25], [12.5, -25], [12.5, 0], [9, 0], [9, -25]]), COL.pla, COL.plaCut, { edgeAngle: 40 }); }
  function tubeBody(kit) {
    return kit.part(lathe([[0, -57.8], [0.9, -57.6], [1.6, -57.0], [1.95, -56.2], [8.75, -32], [8.75, 0], [10.5, 0], [10.5, 1.4], [0, 1.4]], 64),
      COL.tube, COL.tubeCut, { edgeAngle: 40, matOpts: { roughness: 0.35 } });
  }
  function lidParts(kit) {   // closed lid, in world coordinates
    var g = new T.Group();
    var d = new T.CylinderGeometry(10.1, 10.1, 2.8, 56); d.translate(0, 2.8, 0);
    g.add(kit.part(d, COL.tube, COL.tubeCut, { edgeAngle: 40, matOpts: { roughness: 0.35 } }));
    g.add(kit.part(boxGeo(9.6, 14.2, 1.6, 3.0, -3, 3), COL.tube, COL.tubeCut, { matOpts: { roughness: 0.35 } }));
    g.add(kit.part(boxGeo(-12.6, -10, 0.4, 2.6, -2.5, 2.5), COL.tube, COL.tubeCut, { matOpts: { roughness: 0.35 } }));
    return g;
  }
  function rubberPatch(kit, y0, y1) {
    var g = new T.CylinderGeometry(8.95, 8.95, y1 - y0, 24, 1, true, 1.5 * Math.PI - 0.7, 1.4);
    g.translate(0, (y0 + y1) / 2, 0);
    return kit.part(g, COL.rubber, null, { edges: false, shadow: false, matOpts: { side: T.DoubleSide, roughness: 0.95 } });
  }
  function rubberCut(y0, y1, z) {
    var m = new T.Mesh(new T.PlaneGeometry(0.95, y1 - y0), new T.MeshBasicMaterial({ color: COL.rubber, side: T.DoubleSide }));
    m.position.set(-9.45, (y0 + y1) / 2, z); return m;
  }
  function pivotGroup(px, py, children) {   // children built in world coordinates
    var g = new T.Group(); g.position.set(px, py, 0);
    var inner = new T.Group(); inner.position.set(-px, -py, 0); g.add(inner);
    children.forEach(function (c) { inner.add(c); });
    return g;
  }

  function buildMachine(kit) {
    var M = {}, scene = new T.Scene();
    lights(scene, 2048);
    var ground = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShadowMaterial({ opacity: 0.16 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -66.05; ground.receiveShadow = true; scene.add(ground);

    // base
    var base = new T.Group(); scene.add(base);
    base.add(seatSleeve(kit));
    base.add(kit.part(extrudeXZ([[-36, -21], [31, -21], [31, 21], [-36, 21]], -29, -25, [[0, 0, 9]]), COL.pla, COL.plaCut));
    base.add(kit.part(extrudeXZ([[-36, -21], [31, -21], [31, 21], [-36, 21]], -66, -62, [[0, 0, 7]]), COL.pla, COL.plaCut));
    [[-36, -32, -21, -17], [-36, -32, 17, 21], [27, 31, -21, -17], [27, 31, 17, 21]].forEach(function (p) {
      base.add(kit.part(boxGeo(p[0], p[1], -62, -29, p[2], p[3]), COL.pla, COL.plaCut));
    });
    base.add(kit.part(boxGeo(21, 30, -62, -44, 4.5, 7), COL.pla, COL.plaCut));
    base.add(kit.part(boxGeo(21, 30, -62, -44, -7, -4.5), COL.pla, COL.plaCut));
    base.add(kit.part(cylZ(OL[0], OL[1], 1.2, -7, 7, 20), COL.metal, null, { matOpts: { metalness: 0.5, roughness: 0.35 } }));
    // bracket and pin for the cross bar on the near side
    var bs = new T.Shape(); bs.moveTo(-18, -25); bs.lineTo(-8, -25); bs.lineTo(-8, 2.5); bs.absarc(OF[0], OF[1], 5, 0, Math.PI, false); bs.lineTo(-18, -25);
    var bg = new T.ExtrudeGeometry(bs, { depth: 3, bevelEnabled: false, curveSegments: 32 }); bg.translate(0, 0, -23);
    base.add(kit.part(bg, COL.pla, COL.plaCut));
    base.add(kit.part(cylZ(OF[0], OF[1], 1.5, -20, -16, 20), COL.metal, null, { matOpts: { metalness: 0.5, roughness: 0.35 } }));
    // servo on the far side
    base.add(kit.part(boxGeo(-36, 4, -29, -25, 21, 52), COL.pla, COL.plaCut));
    base.add(kit.part(boxGeo(-28, 2, -25, -14.5, 21, 52), COL.pla, COL.plaCut));
    base.add(kit.part(boxGeo(-27, 1, -14.5, 19.5, 23, 51), COL.servo, null, { matOpts: { roughness: 0.45 } }));
    base.add(kit.part(cylZ(OF[0], OF[1], 6.5, 21, 23, 40), COL.metal, null, { matOpts: { metalness: 0.5, roughness: 0.35 } }));
    M.rubber = rubberPatch(kit, -8.6, -0.6); base.add(M.rubber);
    M.rubberCut = rubberCut(-8.6, -0.6, -0.06); M.rubberCut.visible = false; base.add(M.rubberCut);

    // cross bar (U-shaped plate, free on the pivot)
    var crossParts = [
      kit.part(extrudeXZ([[-13, -14], [17.5, -14], [17.5, 14], [-13, 14], [-13, 11], [10.8, 11], [10.8, -11], [-13, -11]], 0.05, 1.6), COL.bar, COL.barCut),
      kit.part(cylZ(OF[0], OF[1], 4.5, 11, 16), COL.bar, COL.barCut),
      kit.part(cylZ(OF[0], OF[1], 4.5, -17, -11), COL.bar, COL.barCut),
      kit.part(boxGeo(-5, -1, 0.05, 1.6, 14, 19.5), COL.bar, COL.barCut)
    ];
    M.cross = pivotGroup(OF[0], OF[1], crossParts); scene.add(M.cross);

    // Rocker: hub and lift arm (home pose) + press bar (built in the pressing pose, turned 105 degrees back)
    var pressSide = extrudeXY([[-18, -1], [-18, 6], [-12, 9.6], [11.6, 9.6], [11.6, 4.4], [-8, 4.4], [-8, -1]], 16.5, 19.5);
    var pressBlock = boxGeo(-8, 11.6, 4.45, 9.6, -12, 16.5);
    [pressSide, pressBlock].forEach(function (g) { g.translate(-OF[0], -OF[1], 0); g.rotateZ(105 * D2R); g.translate(OF[0], OF[1], 0); });
    var rockParts = [
      kit.part(cylZ(OF[0], OF[1], 6, 16.5, 21), COL.rock, COL.rockCut),
      kit.part(extrudeXY([[-13, -4.6], [3, -4.6], [3, -0.25], [-13, -0.25]], 16.5, 19.5), COL.rock, COL.rockCut),
      kit.part(pressSide, COL.rock, COL.rockCut),
      kit.part(pressBlock, COL.rock, COL.rockCut)
    ];
    M.rocker = pivotGroup(OF[0], OF[1], rockParts); scene.add(M.rocker);
    M.pressAnchor = new T.Vector3(11.6, 9.6, -12).sub(new T.Vector3(OF[0], OF[1], 0)).applyAxisAngle(new T.Vector3(0, 0, 1), 105 * D2R);

    // tube with its lid
    M.tube = new T.Group(); scene.add(M.tube);
    M.tube.add(tubeBody(kit));
    M.lid = pivotGroup(OF[0], OF[1], [lidParts(kit)]); M.tube.add(M.lid);

    // eject lever
    var p0 = [4.6, -53.2], p1 = [44, -47.6], dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy), nx = -dy / L * 1.6, ny = dx / L * 1.6;
    var leverParts = [
      kit.part(extrudeXY([[p0[0] + nx, p0[1] + ny], [p1[0] + nx, p1[1] + ny], [p1[0] - nx, p1[1] - ny], [p0[0] - nx, p0[1] - ny]], -2.5, 2.5), COL.rock, COL.rockCut),
      kit.part(boxGeo(2.9, 4.6, -54.8, -51.8, -4.6, 4.6), COL.rock, COL.rockCut),
      kit.part(boxGeo(-4.2, 4.6, -55.6, -54.1, 2.9, 4.6), COL.rock, COL.rockCut),
      kit.part(boxGeo(-4.2, 4.6, -55.6, -54.1, -4.6, -2.9), COL.rock, COL.rockCut),
      kit.part(boxGeo(39.5, 46.5, -48.6, -45.6, -5, 5), COL.rock, COL.rockCut),
      kit.part(cylZ(OL[0], OL[1], 2.6, -4.5, 4.5), COL.rock, COL.rockCut)
    ];
    M.lever = pivotGroup(OL[0], OL[1], leverParts); scene.add(M.lever);

    // robot finger (only the tip of the gripper)
    M.robot = new T.Group(); scene.add(M.robot);
    M.robot.add(kit.part(boxGeo(39, 46, 0, 30, -6, 6), COL.metal, null, { matOpts: { metalness: 0.35, roughness: 0.4 } }));
    M.robot.add(kit.part(boxGeo(36, 49, 30, 40, -12, 12), 0x6f7782, null, { matOpts: { metalness: 0.3, roughness: 0.45 } }));

    kit.addCapsTo(scene);
    M.scene = scene;
    return M;
  }

  /* ---------- kinematics over time ---------- */
  var K = { open0: 1.0, open1: 3.4, close0: 4.2, close1: 7.2, press1: 7.9, catch1: 9.0, grip1: 9.8, lev1: 11.2,
            jump1: 11.5, hold1: 12.6, back1: 13.3, take1: 14.2, home1: 15.4, end: 16.0 };
  var STEPS = [
    { t: 0, title: "Home", text: "The tube hangs by its rim in the seat. The cross bar reaches under the tab; the Rocker’s lift arm lies under the cross bar." },
    { t: K.open0, title: "Open", text: "The servo turns to q = +95°. The lift arm lifts the cross bar, the cross bar lifts the tab, and the lid unsnaps. The pull tilts the tube onto the rubber at the back-top of the seat, which wedges it." },
    { t: K.close0, title: "Close and press", text: "The servo turns to q = −105°. The press bar pushes the lid back; the cross bar rides down under the lid and stops on the seat, while the Rocker turns on alone and presses the lid shut until the servo stalls." },
    { t: K.press1, title: "Catch pose", text: "The servo waits at q = −30°, with the press bar above the cap." },
    { t: K.catch1, title: "Eject", text: "The robot presses the lever pad. The slot lifts the tube by its cone and tilts it the other way, off the rubber, onto the smooth wall." },
    { t: K.lev1, title: "Catch", text: "Friction holds the tube until the push breaks it free; the tube jumps and the press bar stops it, ready for the robot to grasp." },
    { t: K.hold1, title: "Next tube", text: "The robot takes the tube and places the next one; the servo returns home." }
  ];
  function leverPadTop(e) { var a = -e * D2R; return OL[1] + 17 * Math.sin(a) + 4.4 * Math.cos(a); }
  function leverLift(e) { var a = e * D2R; return 23.1 * Math.sin(a) + 2.5 * (1 - Math.cos(a)); }
  function catchLift() {   // lift at which the lid's back edge meets the press bar's underside at q = -30
    var best = null, a = 75 * D2R;
    for (var i = 0; i <= 60; i++) {
      var x = -8 + 19.6 * i / 60, rx = x - OF[0], ry = 4.45 - OF[1];
      var px = OF[0] + rx * Math.cos(a) - ry * Math.sin(a), py = OF[1] + rx * Math.sin(a) + ry * Math.cos(a);
      if (px > -10.1 && px < 10.1 && (best === null || py < best)) best = py;
    }
    return best === null ? 12 : best - 4.2;
  }
  var LIFT_MAX = catchLift();

  function state(t) {
    var s = { q: 0, bar: 0, lid: 0, lever: 0, lift: 0, tilt: 0, robot: 62, tube: true, stall: false };
    if (t < K.open0) { }
    else if (t < K.open1) { s.q = s.bar = s.lid = 95 * ease((t - K.open0) / (K.open1 - K.open0)); }
    else if (t < K.close0) { s.q = s.bar = s.lid = 95; }
    else if (t < K.close1) { s.q = lerp(95, -105, ease((t - K.close0) / (K.close1 - K.close0))); s.lid = s.bar = clamp(s.q + 105, 0, 95); }
    else if (t < K.press1) { s.q = -105; s.stall = true; }
    else if (t < K.catch1) { s.q = lerp(-105, -30, ease((t - K.press1) / (K.catch1 - K.press1))); }
    else {
      s.q = -30;
      if (t < K.grip1) { s.robot = lerp(62, leverPadTop(0), ease((t - K.catch1) / (K.grip1 - K.catch1))); }
      else if (t < K.lev1) { s.lever = 8 * ease((t - K.grip1) / (K.lev1 - K.grip1)); s.lift = leverLift(s.lever); s.tilt = s.lever / 8 * 1.2; s.robot = leverPadTop(s.lever); }
      else if (t < K.jump1) { var u = (t - K.lev1) / (K.jump1 - K.lev1); s.lever = lerp(8, 13, u); s.lift = lerp(leverLift(8), LIFT_MAX, u * u); s.tilt = 1.2; s.robot = leverPadTop(s.lever); }
      else if (t < K.hold1) { var v = ease((t - K.jump1) / (K.hold1 - K.jump1)); s.lever = lerp(13, 0, v); s.lift = LIFT_MAX; s.tilt = 1.2; s.robot = lerp(leverPadTop(13), 62, v); }
      else if (t < K.back1) { s.q = lerp(-30, 0, ease((t - K.hold1) / (K.back1 - K.hold1))); s.lift = LIFT_MAX; s.tilt = 1.2; }
      else if (t < K.take1) { var w0 = ease((t - K.back1) / (K.take1 - K.back1)); s.q = 0; s.lift = lerp(LIFT_MAX, 80, w0); s.tilt = 1.2 * (1 - w0); }
      else { s.q = 0; s.lift = 80 * (1 - ease((t - K.take1) / (K.home1 - K.take1))); }
    }
    return s;
  }

  function apply(M, s) {
    M.rocker.rotation.z = s.q * D2R;
    M.cross.rotation.z = s.bar * D2R;
    M.lid.rotation.z = s.lid * D2R;
    M.lever.rotation.z = -s.lever * D2R;
    M.tube.position.y = s.lift;
    M.tube.rotation.z = -s.tilt * D2R;
    M.robot.position.y = s.robot;
  }

  /* ---------- main viewer ---------- */
  function buildViewer(root) {
    var stage = root.querySelector(".ca-stage"), canvas = stage.querySelector("canvas");
    var renderer;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, stencil: true }); }
    catch (e) { return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    var kit = new Kit(1), M = buildMachine(kit);
    var camera = new T.PerspectiveCamera(24, 1, 5, 2000);
    var HOME_POS = new T.Vector3(150, 78, -205), HOME_TGT = new T.Vector3(4, -18, 4);
    camera.position.copy(HOME_POS);
    var controls = new T.OrbitControls(camera, canvas);
    controls.target.copy(HOME_TGT); controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true; controls.update();

    var labels = root.querySelector(".ca-labels"), lab = {};
    [["cross", "cross bar"], ["press", "press bar"], ["seat", "seat"], ["lever", "Eject Lever"], ["servo", "servo"], ["robot", "robot"], ["rubber", "rubber"]]
      .forEach(function (p) { var d = document.createElement("span"); d.textContent = p[1]; labels.appendChild(d); lab[p[0]] = d; });
    var anchors = {
      cross: [M.cross.children[0], new T.Vector3(17.5, 1.6, -14)], press: [M.rocker.children[0], M.pressAnchor.clone().add(new T.Vector3(OF[0], OF[1], 0))],
      seat: [null, new T.Vector3(10, -12, -12.5)], lever: [M.lever.children[0], new T.Vector3(46.5, -45.6, -5)],
      servo: [null, new T.Vector3(-14, 19.5, 37)], robot: [M.robot, new T.Vector3(46, 20, -6)], rubber: [null, new T.Vector3(-9, -4.6, 0)]
    };
    var tmp = new T.Vector3();
    function placeLabels() {
      var on = root.querySelector(".ca-lab").checked, w = canvas.clientWidth, h = canvas.clientHeight;
      labels.style.display = on ? "" : "none"; if (!on) return;
      Object.keys(anchors).forEach(function (k) {
        var a = anchors[k]; tmp.copy(a[1]); if (a[0]) a[0].localToWorld(tmp);
        tmp.project(camera);
        lab[k].style.left = ((tmp.x + 1) / 2 * w) + "px"; lab[k].style.top = ((1 - tmp.y) / 2 * h) + "px";
      });
      lab.rubber.style.display = kit.section ? "" : "none";
      lab.robot.style.display = M.robot.position.y < 55 ? "" : "none";
    }

    function size() {
      var w = stage.clientWidth, h = Math.round(w * 0.92);
      renderer.setSize(w, h, false); canvas.style.height = h + "px"; camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    size(); window.addEventListener("resize", function () { size(); dirty = true; });

    var qEl = root.querySelector(".ca-q"), noteEl = root.querySelector(".ca-note");
    var curStep = -1, playing = true, t = 0, last = null, dirty = true, visible = true;
    var slider = root.querySelector(".ca-slider"), btn = root.querySelector(".ca-play");
    var chips = Array.prototype.slice.call(root.querySelectorAll(".ca-chip"));
    function show(tt) {
      var s = state(tt); apply(M, s);
      qEl.textContent = "servo q = " + (s.q >= 0.5 ? "+" : "") + Math.round(s.q) + "°";
      noteEl.textContent = s.stall ? "pressing until the servo stalls at its current limit" : "";
      var idx = 0; for (var i = 0; i < STEPS.length; i++) if (tt >= STEPS[i].t) idx = i;
      if (idx !== curStep) {
        curStep = idx;
        root.querySelector(".ca-cap-title").textContent = (idx + 1) + ". " + STEPS[idx].title;
        root.querySelector(".ca-cap-text").textContent = STEPS[idx].text;
        chips.forEach(function (c) { c.classList.toggle("on", +c.dataset.step === idx); });
      }
      slider.value = Math.round(tt / K.end * 1000);
      dirty = true;
    }
    function setPlaying(p) { playing = p; btn.textContent = p ? "Pause" : "Play"; btn.setAttribute("aria-pressed", p ? "true" : "false"); last = null; }
    btn.addEventListener("click", function () { setPlaying(!playing); });
    slider.addEventListener("input", function () { setPlaying(false); t = slider.value / 1000 * K.end; show(t); });
    chips.forEach(function (c) { c.addEventListener("click", function () { t = STEPS[+c.dataset.step].t + 0.02; setPlaying(false); show(t); }); });
    root.querySelector(".ca-sec").addEventListener("change", function (e) { kit.setSection(e.target.checked); M.rubberCut.visible = e.target.checked; dirty = true; });
    root.querySelector(".ca-lab").addEventListener("change", function () { dirty = true; });
    root.querySelector(".ca-reset").addEventListener("click", function () { camera.position.copy(HOME_POS); controls.target.copy(HOME_TGT); controls.update(); dirty = true; });
    controls.addEventListener("change", function () { dirty = true; });

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(root);
    function frame(ts) {
      if (playing && visible) { if (last !== null) { t += (ts - last) / 1000; if (t > K.end) t = 0; show(t); } last = ts; }
      else last = null;
      if (controls.update()) dirty = true;
      if (dirty && visible) { renderer.render(M.scene, camera); placeLabels(); dirty = false; }
      requestAnimationFrame(frame);
    }
    show(0); if (reduce) setPlaying(false);
    requestAnimationFrame(frame);
    window.capperSeek = function (x, section) {
      setPlaying(false); t = x; if (section !== undefined) { root.querySelector(".ca-sec").checked = section; kit.setSection(section); M.rubberCut.visible = section; }
      show(t); renderer.render(M.scene, camera); placeLabels();
    };
    return true;
  }

  /* ---------- seat explorer: two section renders of the seat ---------- */
  var LAYOUTS = {
    none: { name: "No rubber", top: false, bottom: false,
      open: ["ρ = 0.24 < 1: the lid pulls the tube out.", "Measured: the tube lifts with the lid and jams at q = +55.9°; the servo stops at 0.954 N·m."],
      eject: ["Not measured: the tube already fails in opening.", ""], verdict: ["bad", "Fails in opening"] },
    bottom: { name: "Bottom only", top: false, bottom: true,
      open: ["W1 is bare and W4 is not loaded: ρ = 0.24, as with no rubber.", "Measured: the tube lifts and jams; the servo stops at 0.954 N·m."],
      eject: ["The push loads the rubber at W4.", "Measured: 39.97 ± 4.55 N (n = 30), 4.2 times top rubber."], verdict: ["bad", "Fails in opening"] },
    full: { name: "Full back wall", top: true, bottom: true,
      open: ["Rubber at W1: ρ = 1.13 ≥ 1, the seat self-locks.", "Measured peak torque: 0.402 ± 0.063 N·m (n = 30)."],
      eject: ["The push loads the rubber at W4.", "Measured: 54.86 ± 1.85 N (n = 30), 5.7 times top rubber."], verdict: ["warn", "Holds, but ejection needs 5.7 times the force"] },
    top: { name: "Top only", top: true, bottom: false,
      open: ["Rubber at W1: ρ = 1.13 ≥ 1, the seat self-locks.", "Measured peak torque: 0.302 ± 0.064 N·m (n = 30)."],
      eject: ["W1 is not loaded, so friction is that of the bare wall (model ρ = 2.71, as with no rubber).", "Measured: 9.55 ± 1.18 N (n = 30)."],
      verdict: ["good", "Holds in opening, lets go in ejection"] }
  };

  function arrow3(from, to, color, r) {
    var g = new T.Group(), a = new T.Vector3().fromArray(from), b = new T.Vector3().fromArray(to);
    var dir = b.clone().sub(a), len = dir.length(); dir.normalize();
    var head = Math.min(len * 0.45, 2.4 + r * 2.2);
    var m = new T.MeshStandardMaterial({ color: color, roughness: 0.45, emissive: color, emissiveIntensity: 0.18 });
    var shaft = new T.Mesh(new T.CylinderGeometry(r, r, len - head, 16), m);
    shaft.position.copy(a).addScaledVector(dir, (len - head) / 2);
    shaft.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); g.add(shaft);
    var cone = new T.Mesh(new T.ConeGeometry(r * 2.3, head, 20), m);
    cone.position.copy(a).addScaledVector(dir, len - head / 2);
    cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); g.add(cone);
    return g;
  }

  function buildSeat(root) {
    var canvas = document.createElement("canvas"), renderer;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, stencil: true, preserveDrawingBuffer: true }); }
    catch (e) { return false; }
    renderer.localClippingEnabled = true;
    var camera = new T.PerspectiveCamera(22, 0.78, 10, 1000);
    camera.position.set(44, 26, 170); camera.lookAt(1, -24, 0);
    var RED = 0xd23b30, GREEN = 0x1f8a55, INK = 0x2a2f36;

    function scene(mode, lay) {
      var kit = new Kit(-1), sc = new T.Scene();
      lights(sc, 0);
      sc.add(seatSleeve(kit));
      sc.add(kit.part(extrudeXZ([[-22, -15], [22, -15], [22, 15], [-22, 15]], -29, -25, [[0, 0, 9]]), COL.pla, COL.plaCut));
      var rz = [];
      if (lay.top && lay.bottom) rz = [[-24.4, -0.6]]; else if (lay.top) rz = [[-8.6, -0.6]]; else if (lay.bottom) rz = [[-24.4, -16.4]];
      rz.forEach(function (r) { sc.add(rubberPatch(kit, r[0], r[1])); sc.add(rubberCut(r[0], r[1], 0.06)); });
      var tube = new T.Group(); tube.add(tubeBody(kit)); tube.add(lidParts(kit));
      var piv = new T.Group(); piv.position.set(0, -12.5, 0); tube.position.set(0, 12.5, 0); piv.add(tube);
      piv.rotation.z = (mode === "open" ? 2.2 : -2.2) * D2R; sc.add(piv);
      kit.addCapsTo(sc); kit.setSection(true);
      var z = 1.5, w;
      if (mode === "open") {
        sc.add(arrow3([12, 3.6, z], [12, 16, z], INK, 0.55));
        sc.add(arrow3([-19, -0.9, z], [-9.4, -0.9, z], RED, 0.5));
        sc.add(arrow3([19, -24.1, z], [9.4, -24.1, z], RED, 0.5));
        w = lay.top; sc.add(arrow3([-7.2, -1.4, z], [-7.2, w ? -13 : -6.2, z], GREEN, w ? 0.85 : 0.4));
        sc.add(arrow3([7.2, -20.5, z], [7.2, -25.3, z], GREEN, 0.4));
      } else {
        var d = [2.9, -52.5], s74 = Math.sin(74 * D2R), c74 = Math.cos(74 * D2R);
        sc.add(arrow3([d[0] + 13 * s74, d[1] - 13 * c74, z], [d[0], d[1], z], INK, 0.55));
        sc.add(arrow3([19, -0.9, z], [9.4, -0.9, z], RED, 0.5));
        sc.add(arrow3([-19, -24.1, z], [-9.4, -24.1, z], RED, 0.5));
        w = lay.bottom; sc.add(arrow3([-7.2, -20.5, z], [-7.2, w ? -32 : -25.3, z], GREEN, w ? 0.85 : 0.4));
        sc.add(arrow3([7.2, -1.4, z], [7.2, -6.2, z], GREEN, 0.4));
      }
      return sc;
    }
    var LBL = { open: [["W1", -21, -0.9], ["W3", 21, -24.1], ["pull", 13.5, 13]], eject: [["W2", 21, -0.9], ["W4", -21, -24.1], ["push", 15, -57]] };
    var v = new T.Vector3();
    function draw(key) {
      var lay = LAYOUTS[key];
      ["open", "eject"].forEach(function (mode) {
        var box = root.querySelector(".sx-" + mode), out = box.querySelector("canvas"), lw = box.querySelector(".sx-lbls");
        var w = out.clientWidth || 300, h = Math.round(w / 0.78), pr = Math.min(window.devicePixelRatio || 1, 2);
        out.width = w * pr; out.height = h * pr; out.style.height = h + "px";
        renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
        renderer.render(scene(mode, lay), camera);
        out.getContext("2d").clearRect(0, 0, out.width, out.height);
        out.getContext("2d").drawImage(canvas, 0, 0, out.width, out.height);
        lw.innerHTML = "";
        LBL[mode].forEach(function (l) {
          v.set(l[1], l[2], 1.5).project(camera);
          var s = document.createElement("span"); s.textContent = l[0];
          s.style.left = ((v.x + 1) / 2 * w) + "px"; s.style.top = ((1 - v.y) / 2 * h) + "px"; lw.appendChild(s);
        });
        box.querySelector(".sx-model").textContent = lay[mode][0];
        box.querySelector(".sx-meas").textContent = lay[mode][1];
      });
      var vd = root.querySelector(".sx-verdict"); vd.className = "sx-verdict " + lay.verdict[0]; vd.textContent = lay.verdict[1];
    }
    var btns = Array.prototype.slice.call(root.querySelectorAll(".sx-btn")), cur = "top";
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        cur = b.dataset.lay;
        btns.forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
        draw(cur);
      });
    });
    btns.forEach(function (x) { var on = x.dataset.lay === cur; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    draw(cur);
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { draw(cur); }, 150); });
    return true;
  }

  function fallback(el) { el.classList.add("no-webgl"); }
  document.addEventListener("DOMContentLoaded", function () {
    var a = document.getElementById("capper-anim"), s = document.getElementById("seat-explorer");
    if (!T) { if (a) fallback(a); if (s) fallback(s); return; }
    if (a && !buildViewer(a)) fallback(a);
    if (s && !buildSeat(s)) fallback(s);
  });
})();
