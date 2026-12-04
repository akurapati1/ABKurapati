/* ============================================================
   neural.js — living neural-network background.
   Nodes drift, link when close, react to the cursor, and
   "signals" (forward-pass pulses) travel along the edges.
   ============================================================ */
(function () {
  "use strict";
  var canvas = document.getElementById("neural-bg");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = 0, H = 0, DPR = 1;
  var nodes = [], pulses = [];
  var mouse = { x: -9999, y: -9999, active: false };
  var running = true;
  var COLORS = ["124,140,255", "177,140,255", "62,224,194"];

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var count = Math.max(28, Math.min(90, Math.round((W * H) / 17000)));
    nodes = [];
    for (var i = 0; i < count; i++) {
      nodes.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.28, vy: (Math.random() - 0.5) * 0.28,
        r: Math.random() * 1.6 + 0.8,
        c: COLORS[(Math.random() * COLORS.length) | 0]
      });
    }
    pulses = [];
  }

  function spawnPulse() {
    if (pulses.length > 14 || nodes.length < 2) return;
    var a = nodes[(Math.random() * nodes.length) | 0];
    var best = null, bd = 1e9;
    for (var i = 0; i < nodes.length; i++) {
      var b = nodes[i]; if (b === a) continue;
      var d = dist2(a, b);
      if (d < 150 * 150 && d < bd && Math.random() < 0.5) { bd = d; best = b; }
    }
    if (best) pulses.push({ a: a, b: best, t: 0, s: 0.012 + Math.random() * 0.015, c: a.c });
  }

  function dist2(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }

  function step() {
    var i, j, n, m, d;
    ctx.clearRect(0, 0, W, H);

    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      if (!reduce) {
        n.x += n.vx; n.y += n.vy;
        if (n.x < -10) n.x = W + 10; else if (n.x > W + 10) n.x = -10;
        if (n.y < -10) n.y = H + 10; else if (n.y > H + 10) n.y = -10;
        if (mouse.active) {
          var dx = n.x - mouse.x, dy = n.y - mouse.y, md = dx * dx + dy * dy;
          if (md < 160 * 160 && md > 1) {
            var f = (1 - Math.sqrt(md) / 160) * 0.35;
            n.x += (dx / Math.sqrt(md)) * f * 3; n.y += (dy / Math.sqrt(md)) * f * 3;
          }
        }
      }
    }

    // edges
    var LINK = 150;
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      for (j = i + 1; j < nodes.length; j++) {
        m = nodes[j]; d = dist2(n, m);
        if (d < LINK * LINK) {
          var a = (1 - Math.sqrt(d) / LINK) * 0.28;
          ctx.strokeStyle = "rgba(" + n.c + "," + a.toFixed(3) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y); ctx.stroke();
        }
      }
      // mouse "attention" edges
      if (mouse.active) {
        var mdx = n.x - mouse.x, mdy = n.y - mouse.y, md2 = mdx * mdx + mdy * mdy;
        if (md2 < 190 * 190) {
          ctx.strokeStyle = "rgba(240,198,116," + ((1 - Math.sqrt(md2) / 190) * 0.45).toFixed(3) + ")";
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
    }

    // nodes
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i];
      ctx.fillStyle = "rgba(" + n.c + ",0.85)";
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 6.2832); ctx.fill();
    }

    // pulses
    if (!reduce && Math.random() < 0.08) spawnPulse();
    for (i = pulses.length - 1; i >= 0; i--) {
      var p = pulses[i]; p.t += p.s;
      if (p.t >= 1) { pulses.splice(i, 1); continue; }
      var px = p.a.x + (p.b.x - p.a.x) * p.t, py = p.a.y + (p.b.y - p.a.y) * p.t;
      var g = ctx.createRadialGradient(px, py, 0, px, py, 9);
      g.addColorStop(0, "rgba(" + p.c + ",0.95)"); g.addColorStop(1, "rgba(" + p.c + ",0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 9, 0, 6.2832); ctx.fill();
    }
  }

  function loop() {
    if (running) step();
    if (!reduce) requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", function (e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    mouse.active = mouse.y >= 0 && mouse.y <= r.height;
  }, { passive: true });
  window.addEventListener("mouseleave", function () { mouse.active = false; });
  document.addEventListener("visibilitychange", function () { running = !document.hidden; });

  // pause when the hero scrolls out of view
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) { running = e[0].isIntersecting && !document.hidden; }).observe(canvas);
  }

  resize();
  if (reduce) step(); else loop();
})();
