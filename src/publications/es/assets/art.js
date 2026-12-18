/* The moving picture in the black head of a division's opening page. Decoration only: it says nothing a learner needs,
   so it is hidden from assistive technology and takes no pointer or keyboard input except its own pause button.

   It is built to stay out of the way:
   - the page asks for it with data-art on the head and data-three on this script's tag; without both, nothing happens
     and the flat dot pattern from the style sheet stays;
   - the 3D library is fetched only after the page has loaded, and not at all when the browser asks to save data;
   - with "reduce motion" set, one still frame is drawn and nothing moves;
   - drawing stops while the head is off screen or the tab is hidden, and runs at about 30 frames a second;
   - a button pauses and resumes the motion. */
(function () {
  "use strict";
  var tag = document.currentScript;
  var head = document.querySelector(".phead[data-art]");
  if (!tag || !head || !tag.getAttribute("data-three")) return;
  var conn = navigator.connection || {};
  if (conn.saveData) return;
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var POP = 0xFFDB1F, PEN = 0x6F8BFF, SHEET = 0xFFFFFF, DIM = 0x596273;

  function rng(seed) {                      // the same picture on every visit
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function start(T) {
    var box = document.createElement("div");
    box.className = "phead-art";
    box.setAttribute("aria-hidden", "true");
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch (e) { return; }
    head.appendChild(box);
    box.appendChild(renderer.domElement);
    renderer.setClearColor(0x000000, 0);

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.9, 6);
    camera.lookAt(0, 0, 0);
    var root = new T.Group();
    scene.add(root);

    // One round dot, drawn once and used by every point.
    var dotCanvas = document.createElement("canvas");
    dotCanvas.width = dotCanvas.height = 64;
    var g = dotCanvas.getContext("2d");
    g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
    var dotMap = new T.CanvasTexture(dotCanvas);

    function points(positions, color, size, opacity) {
      var geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(positions), 3));
      var mat = new T.PointsMaterial({ color: color, size: size * 1.7, map: dotMap, transparent: true, alphaTest: 0.3,
        opacity: opacity == null ? 1 : opacity, sizeAttenuation: true, depthWrite: false });
      return new T.Points(geo, mat);
    }
    function lines(positions, color, opacity) {
      var geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(positions), 3));
      return new T.LineSegments(geo, new T.LineBasicMaterial({ color: color, transparent: true, opacity: opacity == null ? 1 : opacity }));
    }
    function chain(pts) {                    // a polyline as line segments
      var out = [];
      for (var i = 0; i + 1 < pts.length; i++) out.push(pts[i][0], pts[i][1], pts[i][2], pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]);
      return out;
    }
    function flat(pts) { var out = []; pts.forEach(function (p) { out.push(p[0], p[1], p[2]); }); return out; }

    var scenes = {
      // Academy: a field of dots that rises and falls, and a marked route climbing across it.
      academy: function () {
        var NX = 30, NZ = 16, W = 6.4, D = 3.4, pos = [], i, j;
        function h(x, z, t) { return 0.34 * Math.sin(x * 1.25 + t * 0.6) * Math.cos(z * 1.1 - t * 0.4) + 0.16 * Math.sin(x * 0.5 + z * 1.7 + t * 0.3) + 0.11 * x; }
        for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++) pos.push(-W / 2 + W * i / (NX - 1), 0, -D / 2 + D * j / (NZ - 1));
        var field = points(pos, SHEET, 0.05, 0.8);
        var stops = [[-2.9, 1.2], [-2.0, 0.3], [-1.1, 0.7], [-0.1, -0.3], [0.9, 0.2], [1.9, -0.7], [2.9, -0.1]];
        var route = lines(new Array((stops.length - 1) * 6).fill(0), POP, 0.9);
        var marks = points(new Array(stops.length * 3).fill(0), POP, 0.15);
        var walker = points([0, 0, 0], SHEET, 0.2);
        root.add(field, route, marks, walker);
        root.rotation.x = 0.2; root.scale.setScalar(0.85);
        return function (t) {
          var a = field.geometry.attributes.position, k, p = [];
          for (k = 0; k < a.count; k++) a.setY(k, h(a.getX(k), a.getZ(k), t));
          a.needsUpdate = true;
          for (k = 0; k < stops.length; k++) p.push([stops[k][0], h(stops[k][0], stops[k][1], t) + 0.06, stops[k][1]]);
          route.geometry.attributes.position.set(chain(p)); route.geometry.attributes.position.needsUpdate = true;
          marks.geometry.attributes.position.set(flat(p)); marks.geometry.attributes.position.needsUpdate = true;
          var u = (t * 0.22) % 1 * (p.length - 1), n = Math.floor(u), f = u - n, q = p[n], r = p[Math.min(n + 1, p.length - 1)];
          walker.geometry.attributes.position.setXYZ(0, q[0] + (r[0] - q[0]) * f, q[1] + (r[1] - q[1]) * f + 0.03, q[2] + (r[2] - q[2]) * f);
          walker.geometry.attributes.position.needsUpdate = true;
          root.rotation.y = -0.35 + 0.12 * Math.sin(t * 0.15);
        };
      },
      // Research: a cloud of observations inside three axes, and the line drawn through them.
      research: function () {
        var R = rng(7), pos = [], i, x, y, z;
        for (i = 0; i < 240; i++) {
          x = (R() * 2 - 1) * 1.9;
          y = 0.55 * x + (R() + R() + R() - 1.5) * 0.75;
          z = (R() + R() - 1) * 1.3;
          pos.push(x, y, z);
        }
        var cloud = points(pos, PEN, 0.085, 0.95);
        var axes = lines([-2.2, -1.7, -1.5, 2.2, -1.7, -1.5, -2.2, -1.7, -1.5, -2.2, 1.7, -1.5, -2.2, -1.7, -1.5, -2.2, -1.7, 1.5], SHEET, 0.5);
        var ticks = [];
        for (i = 1; i <= 8; i++) ticks.push(-2.2 + i * 0.55, -1.7, -1.5);
        for (i = 1; i <= 6; i++) ticks.push(-2.2, -1.7 + i * 0.55, -1.5);
        for (i = 1; i <= 5; i++) ticks.push(-2.2, -1.7, -1.5 + i * 0.55);
        var fit = lines([-2.05, -1.13, 0, 2.05, 1.13, 0], POP, 1);
        var ends = points([-2.05, -1.13, 0, 2.05, 1.13, 0], POP, 0.15);
        root.add(cloud, axes, points(ticks, SHEET, 0.05, 0.6), fit, ends);
        var base = pos.slice();
        root.scale.setScalar(0.9);
        return function (t) {
          var a = cloud.geometry.attributes.position, k;
          for (k = 0; k < a.count; k++) a.setY(k, base[k * 3 + 1] + 0.05 * Math.sin(t * 0.9 + k));
          a.needsUpdate = true;
          root.rotation.y = 0.45 + 0.5 * Math.sin(t * 0.12);
        };
      },
      // Blueprints: the outline of a system as joined blocks on a floor grid, one block picked out at a time.
      blueprints: function () {
        var blocks = [[-1.5, 0, 0.4, 1.0, 0.7, 1.0], [-0.3, 0, 0.4, 1.0, 1.2, 1.0], [0.9, 0, 0.4, 1.0, 0.9, 1.0],
          [-0.3, 1.2, 0.4, 1.0, 0.6, 1.0], [0.3, 0, -0.9, 2.2, 0.5, 1.0], [-1.5, 0, -0.9, 1.0, 1.0, 1.0]];
        var made = blocks.map(function (b) {
          var e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(b[3], b[4], b[5])), new T.LineBasicMaterial({ color: PEN, transparent: true }));
          e.position.set(b[0], b[1] + b[4] / 2 - 0.9, b[2]);
          root.add(e);
          return e;
        });
        var floor = [], i, j;
        for (i = -6; i <= 6; i++) for (j = -4; j <= 4; j++) floor.push(i * 0.5, -0.9, j * 0.5);
        var joins = [[-1.5, -0.2, 0.4], [-0.3, 0.3, 0.4], [0.9, 0, 0.4], [0.3, -0.4, -0.9], [-1.5, 0.1, -0.9]];
        var flow = lines(chain([joins[0], joins[1], joins[2], joins[3], joins[4]]), SHEET, 0.45);
        var signal = points([0, 0, 0], POP, 0.17);
        root.add(points(floor, DIM, 0.05, 0.9), flow, points(flat(joins), SHEET, 0.09), signal);
        root.rotation.x = 0.12;
        return function (t) {
          var pick = Math.floor(t / 2.4) % made.length;
          made.forEach(function (m, k) { m.material.color.setHex(k === pick ? POP : PEN); m.material.opacity = k === pick ? 1 : 0.8; });
          var u = (t * 0.3) % 1 * (joins.length - 1), n = Math.floor(u), f = u - n, q = joins[n], r = joins[Math.min(n + 1, joins.length - 1)];
          signal.geometry.attributes.position.setXYZ(0, q[0] + (r[0] - q[0]) * f, q[1] + (r[1] - q[1]) * f, q[2] + (r[2] - q[2]) * f);
          signal.geometry.attributes.position.needsUpdate = true;
          root.rotation.y = 0.6 + 0.35 * Math.sin(t * 0.14);
        };
      },
      // Library: sheets stacked like shelves; one is drawn out, then put back.
      library: function () {
        var sheets = [], s, i, j;
        for (s = 0; s < 6; s++) {
          var pos = [];
          for (i = 0; i < 15; i++) for (j = 0; j < 8; j++) pos.push(-1.75 + i * 0.25, 0, -0.875 + j * 0.25);
          var sheet = new T.Group();
          sheet.add(points(pos, s === 2 ? POP : (s % 2 ? PEN : SHEET), 0.06, s === 2 ? 1 : 0.7));
          sheet.add(lines([-1.9, 0, -1, 1.9, 0, -1, 1.9, 0, -1, 1.9, 0, 1, 1.9, 0, 1, -1.9, 0, 1, -1.9, 0, 1, -1.9, 0, -1], s === 2 ? POP : DIM, 0.9));
          sheet.position.y = -1.25 + s * 0.5;
          root.add(sheet);
          sheets.push(sheet);
        }
        root.rotation.x = 0.28; root.scale.setScalar(0.88);
        return function (t) {
          var cycle = t * 0.35, which = Math.floor(cycle / Math.PI) % sheets.length, out = Math.pow(Math.abs(Math.sin(cycle)), 1.5);
          sheets.forEach(function (sh, k) { sh.position.z = k === which ? out * 1.5 : 0; });
          root.rotation.y = -0.55 + 0.25 * Math.sin(t * 0.13);
        };
      },
      // Build Log: decisions in order along a rising spiral, the dated ones marked.
      "build-log": function () {
        var pos = [], marks = [], path = [], i, a, y, r, N = 150;
        for (i = 0; i < N; i++) {
          a = i * 0.21; y = -1.6 + 3.2 * i / (N - 1); r = 1.75 - 0.55 * i / (N - 1);
          var p = [Math.cos(a) * r, y, Math.sin(a) * r];
          path.push(p);
          if (i % 15 === 7) marks.push(p[0], p[1], p[2]); else pos.push(p[0], p[1], p[2]);
        }
        var spine = lines([0, -1.8, 0, 0, 1.8, 0], DIM, 0.9);
        var spokes = [];
        for (i = 0; i < marks.length; i += 3) spokes.push(0, marks[i + 1], 0, marks[i], marks[i + 1], marks[i + 2]);
        var now = points([0, 0, 0], SHEET, 0.2);
        root.add(points(pos, PEN, 0.07), lines(chain(path), PEN, 0.35), spine, lines(spokes, POP, 0.6), points(marks, POP, 0.16), now);
        root.rotation.x = 0.18; root.scale.setScalar(0.82);
        return function (t) {
          var u = (t * 0.06) % 1 * (N - 1), n = Math.floor(u), f = u - n, q = path[n], r2 = path[Math.min(n + 1, N - 1)];
          now.geometry.attributes.position.setXYZ(0, q[0] + (r2[0] - q[0]) * f, q[1] + (r2[1] - q[1]) * f, q[2] + (r2[2] - q[2]) * f);
          now.geometry.attributes.position.needsUpdate = true;
          root.rotation.y = t * 0.16;
        };
      },
      // Certification (a concept): rings turning inside one another around a still centre.
      certification: function () {
        var rings = [], k, i;
        [[2.0, 72, PEN, 0.08], [1.55, 56, SHEET, 0.07], [1.1, 40, POP, 0.1], [0.65, 24, PEN, 0.08]].forEach(function (d) {
          var pos = [];
          for (i = 0; i < d[1]; i++) pos.push(Math.cos(i / d[1] * Math.PI * 2) * d[0], Math.sin(i / d[1] * Math.PI * 2) * d[0], 0);
          var ring = points(pos, d[2], d[3], d[2] === SHEET ? 0.7 : 1);
          root.add(ring);
          rings.push(ring);
        });
        root.add(points([0, 0, 0], POP, 0.26));
        root.scale.setScalar(0.78);
        return function (t) {
          for (k = 0; k < rings.length; k++) {
            rings[k].rotation.x = t * (0.14 + 0.05 * k) * (k % 2 ? -1 : 1) + k * 0.8;
            rings[k].rotation.y = t * (0.1 + 0.04 * k) + k * 0.5;
          }
          root.rotation.y = 0.2 * Math.sin(t * 0.2);
        };
      }
    };

    var make = scenes[head.getAttribute("data-art")];
    if (!make) { head.removeChild(box); renderer.dispose(); return; }
    var step = make();

    var tiltX = 0, tiltY = 0, aimX = 0, aimY = 0;
    function size() {
      var w = box.clientWidth, h = box.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 480 ? 1.5 : 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // A wide, short strip (a phone) frames the picture by its height; a tall panel by its width.
      camera.position.z = camera.aspect < 1.35 ? 6 * 1.35 / camera.aspect : (camera.aspect > 2.4 ? 5.2 : 6);
      camera.updateProjectionMatrix();
    }
    function draw(t) {
      step(t);
      tiltX += (aimX - tiltX) * 0.06; tiltY += (aimY - tiltY) * 0.06;
      scene.rotation.set(tiltY * 0.12, tiltX * 0.2, 0);
      renderer.render(scene, camera);
    }

    size();
    draw(4);
    box.className += " on";
    head.className += " art-live";
    window.addEventListener("resize", function () { size(); if (!running) draw(clock); });

    var running = false, clock = 4, last = 0, seen = true, paused = still, raf = 0;
    function frame(now) {
      raf = 0;
      if (!running) return;
      if (now - last >= 32) {
        clock += Math.min(now - last, 100) / 1000;
        last = now;
        draw(clock);
      }
      raf = window.requestAnimationFrame(frame);
    }
    function sync() {
      var want = !paused && seen && !document.hidden;
      if (want && !running) { running = true; last = performance.now(); if (!raf) raf = window.requestAnimationFrame(frame); }
      else if (!want) running = false;
    }
    renderer.domElement.addEventListener("webglcontextlost", function (e) { e.preventDefault(); paused = true; sync(); box.className = "phead-art"; });
    if (still) return;                      // reduced motion: the still frame is all there is

    var button = document.createElement("button");
    button.type = "button";
    button.className = "art-toggle";
    button.setAttribute("aria-pressed", "false");
    button.textContent = "Pausar el movimiento";
    button.addEventListener("click", function () {
      paused = !paused;
      button.setAttribute("aria-pressed", paused ? "true" : "false");
      button.textContent = paused ? "Activar el movimiento" : "Pausar el movimiento";
      sync();
    });
    head.appendChild(button);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { seen = entries[entries.length - 1].isIntersecting; sync(); }).observe(head);
    }
    document.addEventListener("visibilitychange", sync);
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      head.addEventListener("pointermove", function (e) {
        var r = head.getBoundingClientRect();
        aimX = (e.clientX - r.left) / r.width * 2 - 1;
        aimY = (e.clientY - r.top) / r.height * 2 - 1;
      }, { passive: true });
      head.addEventListener("pointerleave", function () { aimX = aimY = 0; });
    }
    sync();
  }

  function load() {
    if (window.THREE) { start(window.THREE); return; }
    var s = document.createElement("script");
    s.src = tag.getAttribute("data-three");
    s.onload = function () { if (window.THREE) start(window.THREE); };
    document.head.appendChild(s);
  }
  function idle() { if ("requestIdleCallback" in window) window.requestIdleCallback(load, { timeout: 2000 }); else window.setTimeout(load, 300); }
  if (document.readyState === "complete") idle(); else window.addEventListener("load", idle);
})();
