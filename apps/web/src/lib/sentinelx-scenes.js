/*!
 * SentinelX Atmospheric Background Engine
 * Official Brand Palette: Midnight Charcoal / Warm Ivory / Deep Crimson Burgundy
 * Modes:
 *   - 'soc'   : Command-centre ambient atmosphere with subtle perimeter radar,
 *               hex-shield matrix, circuit bus traces, and telemetry waveforms.
 *   - 'login' : Cinematic security environment featuring a 3D wireframe globe,
 *               monumental shield arcs, circuit wings, radar sweep, and depth floor.
 * Supports smooth theme-transition wipe, prefers-reduced-motion, and visibilitychange pausing.
 */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  /* Official SentinelX Strict 6-Colour Palette:
     #790B13 | #FFF0DC | #0B090A | #171416 | #2B090E | #4A111A */
  var THEMES = {
    dark: {
      name: 'dark',
      bgPrimary: '#0B090A',
      bgSecondary: '#171416',
      bgCard: '#2B090E',
      brand: '121,11,19',       // #790B13 Deep Crimson Burgundy
      highlight: '74,17,26',    // #4A111A Muted Burgundy
      rose: '74,17,26',         // #4A111A Muted Burgundy
      ivory: '255,240,220',     // #FFF0DC Warm Ivory Cream
      secondary: '255,240,220', // #FFF0DC Warm Ivory Cream
      muted: '74,17,26',        // #4A111A Muted Burgundy
      border: '74,17,26',       // #4A111A Muted Burgundy
      vignette: '11,9,10',      // #0B090A Deep Black
      isLight: false
    },
    light: {
      name: 'light',
      bgPrimary: '#FFF0DC',
      bgSecondary: '#FFF0DC',
      bgCard: '#FFF0DC',
      brand: '121,11,19',       // #790B13 Deep Crimson Burgundy
      highlight: '74,17,26',    // #4A111A Muted Burgundy
      rose: '74,17,26',         // #4A111A Muted Burgundy
      ivory: '255,240,220',     // #FFF0DC Warm Ivory Cream
      secondary: '23,20,22',    // #171416 Charcoal
      muted: '23,20,22',        // #171416 Charcoal
      border: '74,17,26',       // #4A111A Muted Burgundy
      vignette: '43,9,14',      // #2B090E Dark Burgundy
      isLight: true
    }
  };

  var DEFAULTS = {
    theme: null,          // 'dark' | 'light'; if empty, read from <html data-theme>
    mode: 'soc',          // 'soc' | 'login'
    scrollTheme: false,
    intensity: 0.75,
    speed: 1,
    scroller: null        // CSS selector for inner scroll container
  };

  function seeded(seed) {
    var s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function clamp(v, lo, hi) {
    return Math.max(lo === undefined ? 0 : lo, Math.min(hi === undefined ? 1 : hi, v));
  }

  function rgba(rgb, alpha) {
    return 'rgba(' + rgb + ',' + clamp(alpha, 0, 1).toFixed(4) + ')';
  }

  function create(options) {
    var o = {};
    var k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    for (k in options) o[k] = options[k];

    var name = o.theme && THEMES[o.theme]
      ? o.theme
      : (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
    if (o.scrollTheme) name = 'dark';

    var mode = o.mode === 'login' ? 'login' : 'soc';
    var intensity = clamp(typeof o.intensity === 'number' ? o.intensity : 0.75, 0.1, 1.5);

    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-sx-bg-mode', mode);
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;display:block;';
    document.body.appendChild(canvas);

    var main = canvas.getContext('2d');
    var buffer = document.createElement('canvas');
    var bctx = buffer.getContext('2d');

    var scrollEl = o.scroller ? document.querySelector(o.scroller) : null;
    var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var W = 1, H = 1, dpr = 1, U = 1;
    var time = 0, scrollPx = 0, progress = 0, last = 0, raf = 0, alive = true, pageHidden = document.hidden;
    var wipe = null; // { to: 'light'|'dark', t: 0..1 }

    /* ---------- deterministic geometry (allocated once) ---------- */
    var rnd = seeded(mode === 'login' ? 419 : 733);

    // Constellation nodes & edges
    var nodeCount = mode === 'login' ? 40 : 28;
    var nodes = [];
    var edges = [];
    var i, j;

    for (i = 0; i < nodeCount; i++) {
      var nx = rnd();
      var ny = rnd();
      if (mode === 'soc' && nx > 0.24 && nx < 0.76 && ny > 0.22 && ny < 0.78 && rnd() > 0.22) {
        nx = nx < 0.5 ? nx * 0.45 : 0.76 + (nx - 0.5) * 0.45;
      }
      nodes.push({
        x: nx,
        y: ny,
        z: 0.35 + rnd() * 0.65,
        vx: (rnd() - 0.5) * 0.006,
        vy: (rnd() - 0.5) * 0.005,
        r: mode === 'login' ? (1.2 + rnd() * 1.6) : (1.0 + rnd() * 1.2),
        accent: rnd() > 0.68
      });
    }

    var maxEdgeDist = mode === 'login' ? 0.21 : 0.22;
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        var dx = nodes[i].x - nodes[j].x;
        var dy = nodes[i].y - nodes[j].y;
        var dist = Math.hypot(dx, dy);
        if (dist < maxEdgeDist) {
          edges.push({ a: i, b: j, d: dist, pulse: rnd() < 0.35, phase: rnd(), speed: 0.09 + rnd() * 0.11 });
        }
      }
    }

    // Floating dust / telemetry particles
    var particleCount = mode === 'login' ? 46 : 26;
    var particles = [];
    for (i = 0; i < particleCount; i++) {
      particles.push({
        x: rnd(),
        y: rnd(),
        r: 0.65 + rnd() * (mode === 'login' ? 1.6 : 1.15),
        speed: 0.004 + rnd() * (mode === 'login' ? 0.012 : 0.006),
        drift: (rnd() - 0.5) * 0.004,
        phase: rnd() * TAU,
        alpha: 0.25 + rnd() * 0.55,
        warm: rnd() > 0.66
      });
    }

    // 3D wireframe globe points (Fibonacci sphere) for login mode
    var globePts = [];
    var globeEdges = [];
    if (mode === 'login') {
      var gCount = 58;
      for (i = 0; i < gCount; i++) {
        var gy = 1 - (2 * (i + 0.5)) / gCount;
        var gr = Math.sqrt(Math.max(0, 1 - gy * gy));
        var ga = i * 2.3999632;
        globePts.push([Math.cos(ga) * gr, gy, Math.sin(ga) * gr, rnd() > 0.72]);
      }
      for (i = 0; i < gCount; i++) {
        for (j = i + 1; j < gCount; j++) {
          var gd = Math.hypot(
            globePts[i][0] - globePts[j][0],
            globePts[i][1] - globePts[j][1],
            globePts[i][2] - globePts[j][2]
          );
          if (gd < 0.64) globeEdges.push([i, j]);
        }
      }
    }

    // Radar target blips (relative polar coords)
    var radarBlips = [];
    for (i = 0; i < 6; i++) {
      radarBlips.push({
        angle: rnd() * TAU,
        radius: 0.24 + rnd() * 0.66,
        size: 1.6 + rnd() * 1.4
      });
    }

    // Orthogonal circuit traces (normalized offsets from edge anchor)
    var circuitDefs = [
      [[0, -110], [44, -110], [72, -82], [136, -82]],
      [[0, -76], [32, -76], [56, -52], [96, -52], [116, -32]],
      [[0, -24], [62, -24], [84, -2], [156, -2]],
      [[0, 28], [46, 28], [70, 52], [122, 52]],
      [[0, 74], [30, 74], [52, 96], [108, 96], [128, 76]],
      [[0, 118], [58, 118], [86, 146], [148, 146]]
    ];

    // Telemetry data bars (subtle decorative columns)
    var barSeeds = [];
    for (i = 0; i < 16; i++) barSeeds.push(0.2 + rnd() * 0.8);

    /* ---------- reusable drawing helpers ---------- */
    function drawHexagon(ctx, cx, cy, r, rot) {
      ctx.beginPath();
      for (var n = 0; n < 6; n++) {
        var a = rot + (n * Math.PI) / 3;
        var px = cx + Math.cos(a) * r;
        var py = cy + Math.sin(a) * r;
        if (n === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    function drawShieldPath(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.12);
      ctx.lineTo(r * 0.88, -r * 0.78);
      ctx.quadraticCurveTo(r * 0.86, r * 0.56, 0, r * 1.14);
      ctx.quadraticCurveTo(-r * 0.86, r * 0.56, -r * 0.88, -r * 0.78);
      ctx.closePath();
    }

    function drawAmbientBlob(ctx, cx, cy, radius, rgb, alpha) {
      if (alpha <= 0.001 || radius <= 1) return;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      g.addColorStop(0, rgba(rgb, alpha));
      g.addColorStop(0.45, rgba(rgb, alpha * 0.36));
      g.addColorStop(1, rgba(rgb, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.fill();
    }

    /* ---------- graphic: subtle architectural grid ---------- */
    function drawSubtleGrid(ctx, T, cellSize, lineAlpha, dotAlpha, offsetY) {
      var step = Math.max(44, Math.round(cellSize));
      var oy = ((offsetY % step) + step) % step;
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(T.border, lineAlpha);
      ctx.beginPath();
      var x, y;
      for (x = step * 0.5; x < W; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (y = oy; y < H; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();

      if (dotAlpha > 0.001) {
        ctx.fillStyle = rgba(T.isLight ? T.muted : T.secondary, dotAlpha);
        for (x = step * 0.5; x < W; x += step) {
          for (y = oy; y < H; y += step) {
            ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
          }
        }
      }
      ctx.restore();
    }

    /* ---------- graphic: perimeter radar sweep ---------- */
    function drawRadar(ctx, T, cx, cy, radius, alphaScale) {
      if (alphaScale <= 0.001) return;
      var sweep = (time * 0.38) % TAU;
      var isLight = T.isLight;

      ctx.save();
      ctx.translate(cx, cy);

      // Concentric range rings
      ctx.lineWidth = 1;
      var rings = [0.28, 0.52, 0.76, 1.0];
      for (var n = 0; n < rings.length; n++) {
        ctx.strokeStyle = rgba(n === rings.length - 1 ? T.border : (isLight ? T.muted : T.secondary), (n === rings.length - 1 ? 0.50 : 0.22) * alphaScale);
        ctx.beginPath();
        ctx.arc(0, 0, radius * rings[n], 0, TAU);
        ctx.stroke();
      }

      // Cardinal crosshairs
      ctx.strokeStyle = rgba(isLight ? T.muted : T.secondary, 0.16 * alphaScale);
      ctx.beginPath();
      ctx.moveTo(-radius * 1.08, 0);
      ctx.lineTo(radius * 1.08, 0);
      ctx.moveTo(0, -radius * 1.08);
      ctx.lineTo(0, radius * 1.08);
      ctx.stroke();

      // Perimeter tick marks
      ctx.beginPath();
      for (var t = 0; t < 36; t++) {
        var a = (t / 36) * TAU;
        var r0 = radius * (t % 3 === 0 ? 0.94 : 0.97);
        var r1 = radius * 1.02;
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      ctx.strokeStyle = rgba(T.highlight, 0.28 * alphaScale);
      ctx.stroke();

      // Soft sweeping burgundy wedge
      var slices = 14;
      for (var s = 0; s < slices; s++) {
        var f = 1 - s / slices;
        ctx.fillStyle = rgba(T.highlight, f * f * (isLight ? 0.14 : 0.20) * alphaScale);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius * 0.99, sweep - (s + 1) * 0.055, sweep - s * 0.055);
        ctx.closePath();
        ctx.fill();
      }

      // Leading sweep arm
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = rgba(T.highlight, (isLight ? 0.45 : 0.58) * alphaScale);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sweep) * radius, Math.sin(sweep) * radius);
      ctx.stroke();

      // Target blips that brighten briefly as the sweep passes
      for (var b = 0; b < radarBlips.length; b++) {
        var blip = radarBlips[b];
        var diff = ((sweep - blip.angle) % TAU + TAU) % TAU;
        var glow = Math.max(0.18, 1 - diff / 2.2);
        var bx = Math.cos(blip.angle) * radius * blip.radius;
        var by = Math.sin(blip.angle) * radius * blip.radius;
        ctx.fillStyle = rgba(T.highlight, glow * (isLight ? 0.58 : 0.72) * alphaScale);
        ctx.beginPath();
        ctx.arc(bx, by, blip.size, 0, TAU);
        ctx.fill();
        if (glow > 0.55) {
          ctx.strokeStyle = rgba(T.highlight, (glow - 0.4) * 0.55 * alphaScale);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bx, by, blip.size + (1 - glow) * 14 + 3, 0, TAU);
          ctx.stroke();
        }
      }

      // Center anchor dot
      ctx.fillStyle = rgba(T.highlight, 0.75 * alphaScale);
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, TAU);
      ctx.fill();

      ctx.restore();
    }

    /* ---------- graphic: hexagonal shield-cell cluster ---------- */
    function drawHexCluster(ctx, T, cx, cy, cellR, cols, rows, alphaScale) {
      var isLight = T.isLight;
      ctx.save();
      ctx.translate(cx, cy);
      for (var c = -cols; c <= cols; c++) {
        for (var r = -rows; r <= rows; r++) {
          var hx = c * cellR * 1.56;
          var hy = r * cellR * 1.78 + (c & 1 ? cellR * 0.89 : 0);
          var dist = Math.hypot(hx, hy * 1.15);
          var maxDist = cellR * Math.max(cols, rows) * 1.75;
          if (dist > maxDist) continue;

          var edgeFade = 1 - dist / maxDist;
          var wave = Math.pow(Math.max(0, Math.sin(dist * 0.035 - time * 0.95)), 6);
          var flagged = ((c * 19 + r * 31 + 100) % 13) === 0;

          drawHexagon(ctx, hx, hy, cellR - 3, 0);
          if (flagged || wave > 0.25) {
            ctx.fillStyle = rgba(T.highlight, (flagged ? 0.14 : wave * 0.16) * edgeFade * alphaScale);
            ctx.fill();
          }
          ctx.lineWidth = flagged ? 1.1 : 0.8;
          ctx.strokeStyle = rgba(
            flagged || wave > 0.35 ? T.highlight : (isLight ? T.muted : T.secondary),
            (flagged ? 0.42 : (0.18 + wave * 0.28)) * edgeFade * alphaScale
          );
          ctx.stroke();

          if (flagged) {
            ctx.fillStyle = rgba(T.highlight, 0.55 * edgeFade * alphaScale);
            ctx.beginPath();
            ctx.arc(hx, hy, 1.8, 0, TAU);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    /* ---------- graphic: orthogonal circuit bus traces ---------- */
    function drawCircuitTraces(ctx, T, xAnchor, yAnchor, dir, scale, alphaScale) {
      var isLight = T.isLight;
      ctx.save();
      ctx.translate(xAnchor, yAnchor);
      ctx.scale(dir * scale, scale);

      for (var t = 0; t < circuitDefs.length; t++) {
        var pts = circuitDefs[t];
        ctx.lineWidth = t % 2 === 0 ? 1.05 : 0.8;
        ctx.strokeStyle = rgba(isLight ? T.muted : T.secondary, (isLight ? 0.28 : 0.24) * alphaScale);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (var p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
        ctx.stroke();

        // Terminal node ring
        var end = pts[pts.length - 1];
        ctx.fillStyle = rgba(T.highlight, (isLight ? 0.42 : 0.52) * alphaScale);
        ctx.beginPath();
        ctx.arc(end[0], end[1], 2.2, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = rgba(T.highlight, 0.26 * alphaScale);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(end[0], end[1], 5, 0, TAU);
        ctx.stroke();

        // Traveling signal pulse
        if (!isStaticMode()) {
          var u = (time * (0.24 + (t % 3) * 0.06) + t * 0.37) % 1;
          var segFloat = u * (pts.length - 1);
          var segIdx = Math.floor(segFloat);
          var frac = segFloat - segIdx;
          var a = pts[segIdx];
          var b = pts[Math.min(pts.length - 1, segIdx + 1)];
          var px = a[0] + (b[0] - a[0]) * frac;
          var py = a[1] + (b[1] - a[1]) * frac;
          var pulseAlpha = Math.sin(u * Math.PI) * (isLight ? 0.62 : 0.78) * alphaScale;
          ctx.fillStyle = rgba(T.highlight, pulseAlpha);
          ctx.beginPath();
          ctx.arc(px, py, 2.3, 0, TAU);
          ctx.fill();
          drawAmbientBlob(ctx, px, py, 12, T.highlight, pulseAlpha * 0.35);
        }
      }
      ctx.restore();
    }

    /* ---------- graphic: calm telemetry waveform & bars ---------- */
    function drawTelemetryWave(ctx, T, x, y, width, height, alphaScale) {
      var isLight = T.isLight;
      ctx.save();
      ctx.translate(x, y);

      // Subtle baseline grid lines
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = rgba(T.border, 0.32 * alphaScale);
      for (var l = -1; l <= 1; l++) {
        ctx.beginPath();
        ctx.moveTo(0, l * height * 0.38);
        ctx.lineTo(width, l * height * 0.38);
        ctx.stroke();
      }

      // Secondary smooth harmonic line
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(isLight ? T.muted : T.secondary, 0.28 * alphaScale);
      ctx.beginPath();
      for (var sx = 0; sx <= width; sx += 4) {
        var u1 = sx * 0.032 + time * 0.65;
        var wy1 = Math.sin(u1) * height * 0.22 + Math.cos(u1 * 0.5) * height * 0.1;
        if (sx === 0) ctx.moveTo(sx, wy1);
        else ctx.lineTo(sx, wy1);
      }
      ctx.stroke();

      // Primary burgundy signal line with gentle spikes
      ctx.lineWidth = 1.35;
      ctx.strokeStyle = rgba(T.highlight, (isLight ? 0.42 : 0.54) * alphaScale);
      ctx.beginPath();
      for (var sx2 = 0; sx2 <= width; sx2 += 3) {
        var u2 = sx2 * 0.042 + time * 0.95;
        var spike = Math.pow(Math.max(0, Math.sin(u2 * 0.45)), 12);
        var wy2 = Math.sin(u2 * 5.2) * spike * height * 0.58 + Math.sin(u2 * 1.4) * height * 0.1;
        if (sx2 === 0) ctx.moveTo(sx2, wy2);
        else ctx.lineTo(sx2, wy2);
      }
      ctx.stroke();

      ctx.restore();
    }

    function drawTelemetryBars(ctx, T, x, y, barW, gap, maxH, alphaScale) {
      ctx.save();
      ctx.translate(x, y);
      for (var n = 0; n < barSeeds.length; n++) {
        var wave = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.55 + n * 0.62));
        var h = Math.max(4, maxH * barSeeds[n] * wave);
        var isAccent = n % 5 === 2;
        ctx.fillStyle = rgba(
          isAccent ? T.highlight : (T.isLight ? T.muted : T.secondary),
          (isAccent ? 0.42 : 0.18) * alphaScale
        );
        ctx.fillRect(n * (barW + gap), -h, barW, h);
        if (isAccent) {
          ctx.fillStyle = rgba(T.highlight, 0.72 * alphaScale);
          ctx.fillRect(n * (barW + gap), -h - 3, barW, 1.5);
        }
      }
      ctx.restore();
    }

    /* ---------- graphic: 3D projected wireframe globe (login mode) ---------- */
    function drawWireframeGlobe(ctx, T, cx, cy, R, alphaScale) {
      var isLight = T.isLight;
      var rot = time * 0.14;
      var tilt = 0.30;
      var cr = Math.cos(rot), sr = Math.sin(rot);
      var ct = Math.cos(tilt), st = Math.sin(tilt);

      function project(p) {
        var x = p[0] * cr + p[2] * sr;
        var z = -p[0] * sr + p[2] * cr;
        return [x * R, (p[1] * ct - z * st) * R, p[1] * st + z * ct];
      }

      ctx.save();
      ctx.translate(cx, cy);

      // Soft core halo
      drawAmbientBlob(ctx, 0, 0, R * 1.35, T.brand, (isLight ? 0.08 : 0.22) * alphaScale);

      // Outer limb circle
      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(T.border, (isLight ? 0.55 : 0.48) * alphaScale);
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.stroke();

      // Tilted equatorial orbit rings
      ctx.strokeStyle = rgba(T.highlight, (isLight ? 0.24 : 0.34) * alphaScale);
      ctx.beginPath();
      ctx.ellipse(0, 6, R * 1.30, R * 0.28, -0.22, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = rgba(isLight ? T.muted : T.secondary, (isLight ? 0.20 : 0.20) * alphaScale);
      ctx.beginPath();
      ctx.ellipse(0, -4, R * 1.16, R * 0.38, 0.18, 0, TAU);
      ctx.stroke();

      // Project sphere nodes
      var proj = new Array(globePts.length);
      for (i = 0; i < globePts.length; i++) proj[i] = project(globePts[i]);

      // Front-facing geodesic links
      ctx.lineWidth = 0.75;
      for (i = 0; i < globeEdges.length; i++) {
        var e = globeEdges[i];
        var a = proj[e[0]], b = proj[e[1]];
        var zMid = (a[2] + b[2]) * 0.5;
        if (zMid < -0.1 * R) continue;
        var vis = clamp((zMid / R + 0.1) / 1.1, 0, 1);
        ctx.strokeStyle = rgba(isLight ? T.secondary : T.secondary, (0.06 + vis * 0.24) * alphaScale);
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }

      // Nodes on globe
      for (i = 0; i < proj.length; i++) {
        var q = proj[i];
        if (q[2] < 0) continue;
        var nv = q[2] / R;
        var isHot = globePts[i][3];
        ctx.fillStyle = rgba(isHot ? T.highlight : (isLight ? T.secondary : T.ivory), (0.22 + nv * 0.56) * alphaScale);
        ctx.beginPath();
        ctx.arc(q[0], q[1], isHot ? 2.1 : 1.35, 0, TAU);
        ctx.fill();
      }

      // Orbiting satellite beacon on tilted ellipse
      var sa = time * 0.55;
      var ex = Math.cos(sa) * R * 1.30;
      var ey = Math.sin(sa) * R * 0.28;
      var ca = Math.cos(-0.22), sa2 = Math.sin(-0.22);
      var bx = ex * ca - ey * sa2;
      var by = 6 + ex * sa2 + ey * ca;
      drawAmbientBlob(ctx, bx, by, 14, T.highlight, 0.45 * alphaScale);
      ctx.fillStyle = rgba(T.highlight, 0.92 * alphaScale);
      ctx.beginPath();
      ctx.arc(bx, by, 2.5, 0, TAU);
      ctx.fill();

      ctx.restore();
    }

    /* ---------- graphic: corner HUD framing marks ---------- */
    function drawCornerBrackets(ctx, T, pad, len, labelTopLeft, labelBottomRight, alphaScale) {
      ctx.save();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(T.border, (T.isLight ? 0.65 : 0.55) * alphaScale);

      // Top-left
      ctx.beginPath();
      ctx.moveTo(pad, pad + len);
      ctx.lineTo(pad, pad);
      ctx.lineTo(pad + len, pad);
      // Top-right
      ctx.moveTo(W - pad - len, pad);
      ctx.lineTo(W - pad, pad);
      ctx.lineTo(W - pad, pad + len);
      // Bottom-left
      ctx.moveTo(pad, H - pad - len);
      ctx.lineTo(pad, H - pad);
      ctx.lineTo(pad + len, H - pad);
      // Bottom-right
      ctx.moveTo(W - pad - len, H - pad);
      ctx.lineTo(W - pad, H - pad);
      ctx.lineTo(W - pad, H - pad - len);
      ctx.stroke();

      // Tiny burgundy accent ticks on corners
      ctx.strokeStyle = rgba(T.highlight, 0.45 * alphaScale);
      ctx.beginPath();
      ctx.moveTo(pad, pad);
      ctx.lineTo(pad + 6, pad);
      ctx.moveTo(W - pad, H - pad);
      ctx.lineTo(W - pad - 6, H - pad);
      ctx.stroke();

      if (W >= 768) {
        ctx.font = '600 9px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = rgba(T.isLight ? T.muted : T.muted, 0.42 * alphaScale);
        if (labelTopLeft) {
          ctx.textAlign = 'left';
          ctx.fillText(labelTopLeft, pad + 10, pad + 14);
        }
        if (labelBottomRight) {
          ctx.textAlign = 'right';
          ctx.fillText(labelBottomRight, W - pad - 10, H - pad - 8);
        }
      }
      ctx.restore();
    }

    /* ---------- shared: network constellation ---------- */
    function drawNetwork(ctx, T, alphaScale, scrollShiftY) {
      var margin = 40;
      var spanW = W + margin * 2;
      var spanH = H + margin * 2;
      var px = new Array(nodes.length);
      var py = new Array(nodes.length);

      for (i = 0; i < nodes.length; i++) {
        var nd = nodes[i];
        var nx = ((nd.x + Math.sin(time * 0.12 + i * 1.7) * 0.006 + nd.vx * Math.sin(time * 0.08)) % 1 + 1) % 1;
        var ny = ((nd.y + Math.cos(time * 0.11 + i * 1.3) * 0.005 + nd.vy * Math.cos(time * 0.07)) % 1 + 1) % 1;
        px[i] = nx * spanW - margin;
        py[i] = ny * spanH - margin - scrollShiftY * nd.z;
      }

      ctx.save();
      ctx.lineWidth = mode === 'login' ? 0.9 : 0.75;

      for (i = 0; i < edges.length; i++) {
        var e = edges[i];
        var ax = px[e.a], ay = py[e.a];
        var bx = px[e.b], by = py[e.b];
        if (Math.abs(ay - by) > H * 0.65 || Math.abs(ax - bx) > W * 0.65) continue;

        var fade = (1 - e.d / maxEdgeDist);
        var lineColor = (nodes[e.a].accent || nodes[e.b].accent) ? T.highlight : (T.isLight ? T.muted : T.secondary);
        var la = (T.isLight ? 0.14 : 0.15) * fade * alphaScale;
        ctx.strokeStyle = rgba(lineColor, la);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        if (e.pulse && !isStaticMode()) {
          var u = (time * e.speed + e.phase) % 1;
          var qx = ax + (bx - ax) * u;
          var qy = ay + (by - ay) * u;
          var pa = Math.sin(u * Math.PI) * (T.isLight ? 0.44 : 0.54) * alphaScale;
          ctx.fillStyle = rgba(T.highlight, pa);
          ctx.beginPath();
          ctx.arc(qx, qy, mode === 'login' ? 1.9 : 1.4, 0, TAU);
          ctx.fill();
        }
      }

      for (i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        var x = px[i], y = py[i];
        if (x < -12 || x > W + 12 || y < -12 || y > H + 12) continue;
        var na = (node.accent ? (T.isLight ? 0.44 : 0.50) : (T.isLight ? 0.28 : 0.30)) * node.z * alphaScale;
        ctx.fillStyle = rgba(node.accent ? T.highlight : (T.isLight ? T.secondary : T.ivory), na);
        ctx.beginPath();
        ctx.arc(x, y, node.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    /* ---------- shared: fine drifting particles ---------- */
    function drawParticles(ctx, T, alphaScale, scrollShiftY) {
      ctx.save();
      for (i = 0; i < particles.length; i++) {
        var p = particles[i];
        var pyRaw = ((p.y - time * p.speed) % 1 + 1) % 1;
        var pxRaw = ((p.x + Math.sin(time * 0.16 + p.phase) * 0.012 + time * p.drift) % 1 + 1) % 1;
        var x = pxRaw * W;
        var y = pyRaw * H - scrollShiftY * 0.18;
        if (y < -10) y += H + 20;
        if (y > H + 10) y -= H + 20;
        var twinkle = 0.72 + 0.28 * Math.sin(time * 0.9 + p.phase);
        var pa = p.alpha * twinkle * alphaScale * (T.isLight ? 0.36 : 0.44);
        var rgb = p.warm ? (T.isLight ? T.highlight : T.ivory) : (T.isLight ? T.muted : T.rose);
        ctx.fillStyle = rgba(rgb, pa);
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    /* ---------- mode 1: SOC platform background ---------- */
    function renderSocScene(ctx, T) {
      var isLight = T.isLight;
      var k = intensity;
      var drift = scrollPx * 0.035;
      var maxR = Math.max(W, H);

      // 1. Base gradient
      var base = ctx.createLinearGradient(0, 0, W, H);
      if (isLight) {
        base.addColorStop(0, '#FFF0DC');
        base.addColorStop(1, '#FFF0DC');
      } else {
        base.addColorStop(0, '#2B090E');
        base.addColorStop(0.45, '#171416');
        base.addColorStop(1, '#0B090A');
      }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);

      // 2. Soft burgundy & warm ambient light diffusion
      drawAmbientBlob(ctx, W * 0.85, H * 0.18 - drift * 0.6, maxR * 0.54, isLight ? T.rose : T.brand, (isLight ? 0.10 : 0.28) * k);
      drawAmbientBlob(ctx, W * 0.16, H * 0.84 - drift * 0.3, maxR * 0.48, isLight ? T.brand : T.highlight, (isLight ? 0.07 : 0.17) * k);
      drawAmbientBlob(ctx, W * 0.52, H * 0.44, maxR * 0.42, isLight ? T.ivory : T.border, (isLight ? 0.30 : 0.10) * k);

      // 3. Subtle architectural grid
      drawSubtleGrid(ctx, T, 64 * Math.max(0.85, Math.min(1.2, U)), (isLight ? 0.26 : 0.18) * k, (isLight ? 0.18 : 0.16) * k, -drift * 0.8);

      // 4. Perimeter radar sweep (upper-right background)
      var radarR = Math.min(W, H) * (W < 768 ? 0.30 : 0.26);
      drawRadar(ctx, T, W * 0.86, H * 0.24 - drift * 0.4, radarR, (isLight ? 0.55 : 0.62) * k);

      // 5. Hexagonal shield-cell cluster (lower-left background)
      drawHexCluster(ctx, T, W * 0.14, H * 0.80 - drift * 0.25, Math.max(18, 25 * U), 4, 3, (isLight ? 0.58 : 0.68) * k);

      // 6. Circuit bus traces flanking viewport margins
      if (W >= 640) {
        drawCircuitTraces(ctx, T, 0, H * 0.42 - drift * 0.3, 1, Math.max(0.75, U), (isLight ? 0.48 : 0.55) * k);
        drawCircuitTraces(ctx, T, W, H * 0.66 - drift * 0.2, -1, Math.max(0.75, U), (isLight ? 0.45 : 0.52) * k);
      }

      // 7. Calm telemetry waveform & mini signal bars (lower-right corner)
      if (W >= 768) {
        drawTelemetryWave(ctx, T, W - 260 * U, H - 72, 220 * U, 42, (isLight ? 0.52 : 0.58) * k);
        drawTelemetryBars(ctx, T, W - 260 * U, H - 24, 6, 4, 24, (isLight ? 0.48 : 0.52) * k);
      }

      // 8. Faint network constellation & particles
      drawNetwork(ctx, T, (isLight ? 0.72 : 0.70) * k, drift);
      drawParticles(ctx, T, (isLight ? 0.68 : 0.66) * k, drift);

      // 9. Subtle corner reticle framing
      drawCornerBrackets(ctx, T, 14, 22, '', 'SX-SOC // LOCAL-FIRST TELEMETRY', (isLight ? 0.55 : 0.50) * k);

      // 10. Gentle edge vignette
      var vig = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.30, W * 0.5, H * 0.5, maxR * 0.78);
      vig.addColorStop(0, rgba(T.vignette, 0));
      vig.addColorStop(1, rgba(T.vignette, isLight ? 0.28 : 0.42));
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    /* ---------- mode 2: Login page cinematic background ---------- */
    function renderLoginScene(ctx, T) {
      var isLight = T.isLight;
      var k = intensity;
      var maxR = Math.max(W, H);

      // 1. Cinematic base gradient
      var base = ctx.createRadialGradient(W * 0.36, H * 0.46, 0, W * 0.50, H * 0.50, maxR * 0.85);
      if (isLight) {
        base.addColorStop(0, '#FFF0DC');
        base.addColorStop(1, '#FFF0DC');
      } else {
        base.addColorStop(0, '#2B090E');
        base.addColorStop(0.46, '#171416');
        base.addColorStop(1, '#0B090A');
      }
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);

      // 2. Volumetric-style burgundy ambient lighting complementing Guardian Fox
      var foxGlowX = W * 0.26 + Math.sin(time * 0.22) * W * 0.014;
      var foxGlowY = H * 0.48 + Math.cos(time * 0.18) * H * 0.012;
      drawAmbientBlob(ctx, foxGlowX, foxGlowY, maxR * 0.52, isLight ? T.highlight : T.brand, (isLight ? 0.13 : 0.36) * k);
      drawAmbientBlob(ctx, W * 0.80, H * 0.24, maxR * 0.44, isLight ? T.rose : T.highlight, (isLight ? 0.08 : 0.20) * k);
      drawAmbientBlob(ctx, W * 0.50, H * 0.50, maxR * 0.38, T.ivory, (isLight ? 0.36 : 0.05) * k);

      // 3. Soft diagonal volumetric light beam
      ctx.save();
      var beamGrad = ctx.createLinearGradient(W * 0.08, 0, W * 0.62, H);
      beamGrad.addColorStop(0, rgba(T.highlight, 0));
      beamGrad.addColorStop(0.42, rgba(isLight ? T.rose : T.brand, (isLight ? 0.055 : 0.11) * k));
      beamGrad.addColorStop(0.60, rgba(T.ivory, (isLight ? 0.10 : 0.03) * k));
      beamGrad.addColorStop(1, rgba(T.brand, 0));
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(W * 0.0, 0);
      ctx.lineTo(W * 0.40, 0);
      ctx.lineTo(W * 0.88, H);
      ctx.lineTo(W * 0.32, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Perspective command-centre floor grid
      var horizonY = H * 0.59;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, W, H - horizonY);
      ctx.clip();

      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(T.border, (isLight ? 0.24 : 0.18) * k);
      ctx.beginPath();
      var rays = 16;
      for (i = -rays / 2; i <= rays / 2; i++) {
        var bottomX = W * 0.5 + (i / (rays / 2)) * W * 1.15;
        var topX = W * 0.5 + (i / (rays / 2)) * W * 0.08;
        ctx.moveTo(topX, horizonY);
        ctx.lineTo(bottomX, H + 40);
      }
      ctx.stroke();

      var rows = 10;
      var flowOffset = isStaticMode() ? 0 : (time * 0.075) % 1;
      for (i = 0; i < rows; i++) {
        var t = (i + flowOffset) / rows;
        var depth = t * t;
        var y = horizonY + depth * (H - horizonY);
        ctx.strokeStyle = rgba(
          i % 3 === 0 ? T.highlight : T.border,
          depth * (i % 3 === 0 ? (isLight ? 0.20 : 0.25) : (isLight ? 0.26 : 0.22)) * k
        );
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.restore();

      // Soft horizon glow seam
      var seamGrad = ctx.createLinearGradient(0, horizonY - 28, 0, horizonY + 86);
      seamGrad.addColorStop(0, rgba(isLight ? '247,242,234' : '23,20,22', 0));
      seamGrad.addColorStop(0.32, rgba(isLight ? '247,242,234' : '23,20,22', isLight ? 0.50 : 0.58));
      seamGrad.addColorStop(1, rgba(isLight ? '247,242,234' : '23,20,22', 0));
      ctx.fillStyle = seamGrad;
      ctx.fillRect(0, horizonY - 28, W, 114);

      // 5. Large cinematic security orbital shield & rings behind center card
      var ocx = W * 0.5;
      var ocy = H * 0.5;
      var orad = Math.min(W, H) * 0.45;
      ctx.save();
      ctx.translate(ocx, ocy);

      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(T.border, (isLight ? 0.55 : 0.46) * k);
      ctx.beginPath();
      ctx.arc(0, 0, orad, 0, TAU);
      ctx.stroke();

      ctx.save();
      ctx.rotate(time * 0.036);
      ctx.setLineDash([20, 18]);
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = rgba(T.highlight, (isLight ? 0.28 : 0.36) * k);
      ctx.beginPath();
      ctx.arc(0, 0, orad * 0.87, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Precision degree ticks
      ctx.strokeStyle = rgba(isLight ? T.muted : T.secondary, (isLight ? 0.26 : 0.20) * k);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (i = 0; i < 48; i++) {
        var ang = (i / 48) * TAU - time * 0.012;
        var r0 = orad * (i % 6 === 0 ? 0.96 : 0.988);
        var r1 = orad * 1.03;
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
        ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      }
      ctx.stroke();

      // Monumental geometric security shield wireframe behind stage
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = rgba(T.brand, (isLight ? 0.16 : 0.26) * k);
      drawShieldPath(ctx, orad * 0.72);
      ctx.stroke();
      ctx.lineWidth = 0.75;
      ctx.strokeStyle = rgba(T.highlight, (isLight ? 0.12 : 0.18) * k);
      drawShieldPath(ctx, orad * 0.58);
      ctx.stroke();

      ctx.restore();

      // 6. 3D Wireframe Globe (upper-right background) & Radar (left-upper background)
      if (W >= 640) {
        drawWireframeGlobe(ctx, T, W * 0.84, H * 0.26, Math.min(130, Math.max(76, 118 * U)), (isLight ? 0.78 : 0.85) * k);
        drawRadar(ctx, T, W * 0.13, H * 0.24, Math.min(108, Math.max(66, 98 * U)), (isLight ? 0.65 : 0.72) * k);
      }

      // 7. Circuit bus wings extending from left & right edges
      if (W >= 540) {
        drawCircuitTraces(ctx, T, 0, H * 0.54, 1, Math.max(0.8, U * 1.1), (isLight ? 0.70 : 0.80) * k);
        drawCircuitTraces(ctx, T, W, H * 0.54, -1, Math.max(0.8, U * 1.1), (isLight ? 0.70 : 0.80) * k);
      }

      // 8. Hex cluster (bottom-right) & waveform readout (bottom-left)
      if (W >= 768) {
        drawHexCluster(ctx, T, W * 0.88, H * 0.82, Math.max(18, 24 * U), 3, 2, (isLight ? 0.62 : 0.74) * k);
        drawTelemetryWave(ctx, T, 28, H - 96, 210 * U, 40, (isLight ? 0.66 : 0.74) * k);
        drawTelemetryBars(ctx, T, 28, H - 46, 6, 4, 24, (isLight ? 0.58 : 0.64) * k);
      }

      // 9. Interconnected network constellation & depth particles
      drawNetwork(ctx, T, (isLight ? 0.85 : 0.92) * k, 0);
      drawParticles(ctx, T, (isLight ? 0.85 : 0.92) * k, 0);

      // 10. Corner reticle brackets
      drawCornerBrackets(ctx, T, 18, 26, 'SENTINELX // SOVEREIGN IAM GATE', 'ZERO-TRUST ENCLAVE', (isLight ? 0.68 : 0.62) * k);

      // 11. Soft cinema vignette
      var vig = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.28, W * 0.5, H * 0.5, maxR * 0.76);
      vig.addColorStop(0, rgba(T.vignette, 0));
      vig.addColorStop(1, rgba(T.vignette, isLight ? 0.34 : 0.50));
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    function renderScene(ctx, themeName) {
      var T = THEMES[themeName] || THEMES.dark;
      if (mode === 'login') renderLoginScene(ctx, T);
      else renderSocScene(ctx, T);
    }

    /* ---------- smooth atmospheric theme transition wipe ---------- */
    function drawTransitionEdge(q, targetTheme) {
      var T = THEMES[targetTheme] || THEMES.dark;
      var front = (q * 1.55 - 0.25) * W;
      var band = Math.max(80, W * 0.16);
      main.save();
      var g = main.createLinearGradient(front - band, 0, front + band, H * 0.18);
      g.addColorStop(0, rgba(T.brand, 0));
      g.addColorStop(0.5, rgba(T.highlight, (T.isLight ? 0.18 : 0.28) * Math.sin(q * Math.PI)));
      g.addColorStop(1, rgba(T.ivory, 0));
      main.fillStyle = g;
      main.fillRect(0, 0, W, H);
      main.restore();
    }

    function draw() {
      renderScene(main, name);
      if (!wipe) return;

      var q = wipe.t;
      var eased = q * q * (3 - 2 * q);
      var front = (eased * 1.65 - 0.32) * W;
      var softEdge = Math.max(120, W * 0.28);

      renderScene(bctx, wipe.to);
      bctx.save();
      bctx.globalCompositeOperation = 'destination-in';
      var mask = bctx.createLinearGradient(front - softEdge, 0, front + softEdge, H * 0.22);
      mask.addColorStop(0, 'rgba(0,0,0,1)');
      mask.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.fillStyle = mask;
      bctx.fillRect(0, 0, W, H);
      bctx.restore();

      main.drawImage(buffer, 0, 0, W, H);
      drawTransitionEdge(eased, wipe.to);
    }

    /* ---------- loop, scroll, visibility & lifecycle ---------- */
    function isStaticMode() {
      return motion.matches || o.speed === 0;
    }

    function readScroll() {
      var el = scrollEl || document.scrollingElement || document.documentElement;
      if (!el) return { px: 0, p: 0 };
      var viewH = scrollEl ? el.clientHeight : window.innerHeight;
      var maxScroll = Math.max(1, el.scrollHeight - viewH);
      var px = scrollEl ? el.scrollTop : (window.pageYOffset || el.scrollTop || 0);
      return { px: px, p: clamp(px / maxScroll, 0, 1) };
    }

    function announce(themeName) {
      window.dispatchEvent(new CustomEvent('sentinelx:theme', { detail: { theme: themeName } }));
    }

    function setTheme(to) {
      if (!THEMES[to] || to === (wipe ? wipe.to : name)) return;
      if (isStaticMode() || pageHidden) {
        name = to;
        wipe = null;
        announce(to);
        still();
        return;
      }
      if (wipe) name = wipe.to;
      wipe = { to: to, t: 0 };
      announce(to);
      if (!raf) startLoop();
    }

    function resize() {
      W = Math.max(1, canvas.clientWidth || window.innerWidth);
      H = Math.max(1, canvas.clientHeight || window.innerHeight);
      var isMobile = W < 768;
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
      U = Math.max(0.65, Math.min(W / 1440, H / 900));

      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      main.setTransform(dpr, 0, 0, dpr, 0, 0);

      buffer.width = canvas.width;
      buffer.height = canvas.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (isStaticMode() || pageHidden) still();
    }

    function still() {
      var s = readScroll();
      scrollPx = s.px;
      progress = s.p;
      if (!time) time = 4;
      draw();
    }

    function tick(now) {
      if (!alive || pageHidden) {
        raf = 0;
        return;
      }
      var dt = Math.min(0.05, last ? Math.max(0.001, (now - last) / 1000) : 0.016);
      last = now;

      var s = readScroll();
      var ease = 1 - Math.exp(-dt * 6.5);
      scrollPx += (s.px - scrollPx) * ease;
      progress += (s.p - progress) * ease;
      time += dt * o.speed;

      if (wipe) {
        wipe.t += dt / 1.15;
        if (wipe.t >= 1) {
          name = wipe.to;
          wipe = null;
        }
      }

      draw();
      raf = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (!alive || pageHidden || isStaticMode()) return;
      cancelAnimationFrame(raf);
      last = 0;
      raf = requestAnimationFrame(tick);
    }

    function stopLoop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }

    function onVisibilityChange() {
      pageHidden = Boolean(document.hidden);
      if (pageHidden) {
        stopLoop();
      } else if (isStaticMode()) {
        still();
      } else {
        startLoop();
      }
    }

    function onScroll() {
      if (isStaticMode()) still();
    }

    function start() {
      stopLoop();
      var s = readScroll();
      scrollPx = s.px;
      progress = s.p;
      if (isStaticMode() || pageHidden) still();
      else startLoop();
    }

    var target = scrollEl || window;
    var ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(function () { if (isStaticMode()) still(); })
      : null;
    if (ro) ro.observe(scrollEl || document.body);

    window.addEventListener('resize', resize);
    target.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (motion.addEventListener) motion.addEventListener('change', start);

    resize();
    announce(name);
    start();

    return {
      setTheme: setTheme,
      destroy: function () {
        alive = false;
        stopLoop();
        if (ro) ro.disconnect();
        window.removeEventListener('resize', resize);
        target.removeEventListener('scroll', onScroll);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (motion.removeEventListener) motion.removeEventListener('change', start);
        canvas.remove();
      }
    };
  }

  var current = null;
  var manual = false;
  window.SentinelXHUD = {
    init: function (options) {
      manual = true;
      if (current) current.destroy();
      current = create(options || {});
      return current;
    },
    setTheme: function (t) {
      if (current) current.setTheme(t);
    },
    destroy: function () {
      manual = true;
      if (current) current.destroy();
      current = null;
    }
  };

  function auto() {
    if (!manual && !current) current = create({});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else setTimeout(auto, 0);
})();
