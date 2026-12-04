/* ============================================================
   fraud-lab.js — a real ML model, trained live in the browser.

   • Generates a seeded synthetic card-payment dataset
   • Trains cost-sensitive logistic regression with gradient descent
     (you watch the loss fall and the ROC curve bend in real time)
   • Scores a transaction you configure, with exact SHAP-style
     attributions (for a linear model: w_i * (x_i - mean_i))
   • Decision-surface heatmap you can drag to re-score instantly
   • Threshold slider -> live precision / recall / F1 / confusion matrix
   ============================================================ */
(function () {
  "use strict";
  var root = document.getElementById("fraud-lab");
  if (!root) return;

  /* ---------- helpers ---------- */
  function $(s) { return root.querySelector(s); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(r) { var u = 0, v = r(); while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }
  function fit(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    var c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, w: w, h: h };
  }

  /* ---------- feature definitions ---------- */
  var FEATS = [
    { key: "amount",   label: "Amount",         unit: "$",    min: 1, max: 5000, log: true,  dec: 0, tf: function (v) { return Math.log(1 + v); } },
    { key: "velocity", label: "Txns in last hr", unit: "",    min: 0, max: 20,   log: false, dec: 0, tf: function (v) { return v; } },
    { key: "device",   label: "Device risk",    unit: "",     min: 0, max: 1,    log: false, dec: 2, tf: function (v) { return v; } },
    { key: "geo",      label: "Geo distance",   unit: " km",  min: 1, max: 8000, log: true,  dec: 0, tf: function (v) { return Math.log(1 + v); } },
    { key: "age",      label: "Account age",    unit: " d",   min: 1, max: 2000, log: true,  dec: 0, tf: function (v) { return Math.log(1 + v); } }
  ];
  var D = FEATS.length;
  function toRaw(f, pos) { var t = pos / 100; return f.log ? f.min * Math.pow(f.max / f.min, t) : f.min + (f.max - f.min) * t; }
  function toPos(f, v) { v = clamp(v, f.min, f.max); return 100 * (f.log ? Math.log(v / f.min) / Math.log(f.max / f.min) : (v - f.min) / (f.max - f.min)); }
  function fmt(f, v) { return (f.unit === "$" ? "$" : "") + (f.dec ? v.toFixed(f.dec) : Math.round(v).toLocaleString()) + (f.unit === "$" ? "" : f.unit); }

  /* ---------- synthetic data ---------- */
  function makeSample(r, fraud) {
    var hard = fraud && r() < 0.14;               // some fraud looks legitimate (keeps the problem honest)
    var f = fraud && !hard;
    return {
      y: fraud ? 1 : 0,
      raw: [
        clamp(Math.exp(randn(r) * (f ? 1.2 : 1.0) + (f ? 4.9 : 3.7)), 1, 5000),
        clamp(Math.round(randn(r) * (f ? 2.5 : 1.0) + (f ? 5 : 1.2)), 0, 20),
        clamp(randn(r) * (f ? 0.22 : 0.14) + (f ? 0.62 : 0.2), 0, 1),
        clamp(Math.exp(randn(r) * (f ? 1.6 : 1.5) + (f ? 5.2 : 2.6)), 1, 8000),
        clamp(Math.exp(randn(r) * (f ? 1.4 : 1.1) + (f ? 3.8 : 6.0)), 1, 2000)
      ]
    };
  }
  function buildData(seed, n, rate) {
    var r = mulberry32(seed), out = [];
    for (var i = 0; i < n; i++) out.push(makeSample(r, r() < rate));
    return out;
  }
  function transform(raw) { var x = new Array(D); for (var j = 0; j < D; j++) x[j] = FEATS[j].tf(raw[j]); return x; }

  var train = buildData(7, 2600, 0.07), test = buildData(99, 1000, 0.07);
  var mu = new Array(D).fill(0), sd = new Array(D).fill(1);
  (function () {
    var X = train.map(function (s) { return transform(s.raw); });
    for (var j = 0; j < D; j++) {
      var m = 0, v = 0; X.forEach(function (x) { m += x[j]; }); m /= X.length;
      X.forEach(function (x) { v += (x[j] - m) * (x[j] - m); });
      mu[j] = m; sd[j] = Math.sqrt(v / X.length) || 1;
    }
    train.forEach(function (s, i) { s.z = standardize(X[i]); });
    test.forEach(function (s) { s.z = standardize(transform(s.raw)); });
  })();
  function standardize(x) { var z = new Array(D); for (var j = 0; j < D; j++) z[j] = (x[j] - mu[j]) / sd[j]; return z; }

  /* ---------- model ---------- */
  var model = { w: new Array(D).fill(0), b: 0 };
  var state = { epoch: 0, loss: [], training: false, lr: 0.1, costSensitive: true, maxEpochs: 300, thr: 0.5, raf: 0 };
  var cur = { amount: 60, velocity: 1, device: 0.12, geo: 3, age: 900 };

  function resetModel() {
    var r = mulberry32(Date.now() % 100000);
    model.w = FEATS.map(function () { return (r() - 0.5) * 1.2; });
    model.b = (r() - 0.5);
    state.epoch = 0; state.loss = [];
  }
  function predictZ(z) { var s = model.b; for (var j = 0; j < D; j++) s += model.w[j] * z[j]; return sigmoid(s); }
  function predictRaw(raw) { return predictZ(standardize(transform(raw))); }
  function posWeight() { return state.costSensitive ? 6 : 1; }

  function gradStep() {
    var gw = new Array(D).fill(0), gb = 0, loss = 0, sw = 0, pw = posWeight();
    for (var i = 0; i < train.length; i++) {
      var s = train[i], p = predictZ(s.z), w = s.y ? pw : 1;
      var e = (p - s.y) * w;
      for (var j = 0; j < D; j++) gw[j] += e * s.z[j];
      gb += e; sw += w;
      loss += -w * (s.y ? Math.log(p + 1e-9) : Math.log(1 - p + 1e-9));
    }
    for (var k = 0; k < D; k++) model.w[k] -= state.lr * (gw[k] / sw + 0.001 * model.w[k]);
    model.b -= state.lr * gb / sw;
    state.loss.push(loss / sw); state.epoch++;
  }

  /* ---------- metrics ---------- */
  function evaluate() {
    var scored = test.map(function (s) { return { p: predictZ(s.z), y: s.y }; });
    var P = scored.filter(function (s) { return s.y; }).length, N = scored.length - P;
    scored.sort(function (a, b) { return b.p - a.p; });
    var tp = 0, fp = 0, roc = [[0, 0]], auc = 0, px = 0, py = 0;
    for (var i = 0; i < scored.length; i++) {
      if (scored[i].y) tp++; else fp++;
      if (i === scored.length - 1 || scored[i + 1].p !== scored[i].p) {
        var x = fp / N, y = tp / P; auc += (x - px) * (y + py) / 2; px = x; py = y; roc.push([x, y]);
      }
    }
    var t = state.thr, TP = 0, FP = 0, FN = 0, TN = 0;
    scored.forEach(function (s) { var pos = s.p >= t; if (pos && s.y) TP++; else if (pos) FP++; else if (s.y) FN++; else TN++; });
    var prec = TP + FP ? TP / (TP + FP) : 0, rec = TP + FN ? TP / (TP + FN) : 0;
    return { auc: auc, roc: roc, TP: TP, FP: FP, FN: FN, TN: TN, prec: prec, rec: rec, f1: prec + rec ? 2 * prec * rec / (prec + rec) : 0, fpr: FP + TN ? FP / (FP + TN) : 0 };
  }

  /* ---------- UI refs ---------- */
  var el = {
    slidersWrap: $("#lab-sliders"), gauge: $("#gauge-arc"), gaugeVal: $("#gauge-val"), verdict: $("#verdict"),
    verdictNote: $("#verdict-note"), attrib: $("#attrib"), logit: $("#logit-line"), latency: $("#latency"),
    loss: $("#c-loss"), roc: $("#c-roc"), heat: $("#c-heat"),
    epoch: $("#m-epoch"), mloss: $("#m-loss"), auc: $("#m-auc"), prec: $("#m-prec"), rec: $("#m-rec"), f1: $("#m-f1"),
    cm: { tp: $("#cm-tp"), fp: $("#cm-fp"), fn: $("#cm-fn"), tn: $("#cm-tn") },
    thr: $("#thr"), thrVal: $("#thr-val"), btnTrain: $("#btn-train"), btnReset: $("#btn-reset"),
    cost: $("#opt-cost"), lr: $("#opt-lr"), status: $("#train-status"), bar: $("#train-bar")
  };

  /* ---------- sliders ---------- */
  var sliderEls = {};
  FEATS.forEach(function (f) {
    var row = document.createElement("div"); row.className = "sl-row";
    row.innerHTML = '<label for="sl-' + f.key + '"><span>' + f.label + '</span><output id="out-' + f.key + '"></output></label>' +
      '<input type="range" id="sl-' + f.key + '" min="0" max="100" step="0.5" aria-label="' + f.label + '">';
    el.slidersWrap.appendChild(row);
    var inp = row.querySelector("input"), out = row.querySelector("output");
    sliderEls[f.key] = { inp: inp, out: out };
    inp.addEventListener("input", function () { cur[f.key] = toRaw(f, +inp.value); if (f.key === "velocity" || f.key === "device") cur[f.key] = f.dec ? +cur[f.key].toFixed(f.dec) : Math.round(cur[f.key]); refreshScore(); });
  });
  function syncSliders() {
    FEATS.forEach(function (f) { sliderEls[f.key].inp.value = toPos(f, cur[f.key]); sliderEls[f.key].inp.style.setProperty("--p", toPos(f, cur[f.key]) + "%"); sliderEls[f.key].out.textContent = fmt(f, cur[f.key]); });
  }

  /* ---------- scoring panel ---------- */
  var GAUGE_LEN = 251.3;
  function curRaw() { return FEATS.map(function (f) { return cur[f.key]; }); }
  function refreshScore() {
    syncSliders();
    var raw = curRaw(), z = standardize(transform(raw));
    var t0 = performance.now(), p = predictZ(z), dt = performance.now() - t0;
    var logit = model.b; for (var j = 0; j < D; j++) logit += model.w[j] * z[j];

    el.gauge.style.strokeDashoffset = (GAUGE_LEN * (1 - p)).toFixed(1);
    el.gaugeVal.textContent = p > 0.999 ? ">99.9%" : p < 0.001 ? "<0.1%" : (p * 100).toFixed(1) + "%";
    var thr = state.thr, level = p >= thr ? "block" : p >= thr * 0.5 ? "review" : "approve";
    var color = { block: "var(--rose)", review: "var(--gold)", approve: "var(--teal)" }[level];
    el.gauge.style.stroke = color;
    el.verdict.textContent = { block: "BLOCK", review: "STEP-UP (3-D Secure)", approve: "APPROVE" }[level];
    el.verdict.className = "verdict v-" + level;
    el.verdictNote.textContent = { block: "Score ≥ block threshold — decline and alert risk ops.", review: "Grey zone — challenge the cardholder before approving.", approve: "Looks like normal behaviour for this profile." }[level];
    el.latency.textContent = (dt < 0.01 ? "<0.01" : dt.toFixed(2)) + " ms in-browser";

    // attributions (exact for linear model, in log-odds relative to the average transaction)
    var rows = FEATS.map(function (f, i) { return { f: f, c: model.w[i] * z[i] }; }).sort(function (a, b) { return Math.abs(b.c) - Math.abs(a.c); });
    var mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.c); }).concat([0.5]));
    el.attrib.innerHTML = rows.map(function (r) {
      var pct = Math.min(50, Math.abs(r.c) / mx * 50), pos = r.c >= 0;
      return '<div class="at-row"><span class="at-name">' + r.f.label + '</span><span class="at-bar"><i class="' + (pos ? "pos" : "neg") + '" style="' + (pos ? "left:50%" : "right:50%") + ';width:' + pct.toFixed(1) + '%"></i></span><span class="at-val ' + (pos ? "pos" : "neg") + '">' + (pos ? "+" : "−") + Math.abs(r.c).toFixed(2) + '</span></div>';
    }).join("");
    el.logit.textContent = "log-odds = bias " + model.b.toFixed(2) + " + Σ contributions = " + logit.toFixed(2) + "  →  p = " + p.toFixed(3);
    drawHeat();
  }

  /* ---------- metrics panel ---------- */
  var lastEval = null;
  function refreshMetrics() {
    var m = lastEval = evaluate();
    el.epoch.textContent = state.epoch;
    el.mloss.textContent = state.loss.length ? state.loss[state.loss.length - 1].toFixed(3) : "—";
    el.auc.textContent = m.auc.toFixed(3);
    el.prec.textContent = (m.prec * 100).toFixed(1) + "%";
    el.rec.textContent = (m.rec * 100).toFixed(1) + "%";
    el.f1.textContent = m.f1.toFixed(3);
    el.cm.tp.textContent = m.TP; el.cm.fp.textContent = m.FP; el.cm.fn.textContent = m.FN; el.cm.tn.textContent = m.TN;
    el.bar.style.width = Math.min(100, state.epoch / state.maxEpochs * 100) + "%";
    drawLoss(); drawROC();
  }

  /* ---------- charts ---------- */
  var COL = { grid: "rgba(160,175,230,.14)", axis: "rgba(160,175,230,.45)", teal: "#3EE0C2", indigo: "#7C8CFF", violet: "#B18CFF", gold: "#F0C674", rose: "#FF6B9A", text: "#8D97B5" };

  function drawLoss() {
    var o = fit(el.loss), c = o.c, w = o.w, h = o.h, pad = { l: 34, r: 10, t: 10, b: 20 };
    c.clearRect(0, 0, w, h);
    var L = state.loss, n = Math.max(state.maxEpochs, 2);
    var mx = L.length ? Math.max(L[0], 0.8) : 1, mn = 0;
    c.strokeStyle = COL.grid; c.lineWidth = 1; c.fillStyle = COL.text; c.font = "10px 'JetBrains Mono', monospace";
    for (var g = 0; g <= 3; g++) {
      var yy = pad.t + (h - pad.t - pad.b) * g / 3; c.beginPath(); c.moveTo(pad.l, yy); c.lineTo(w - pad.r, yy); c.stroke();
      c.fillText(Math.abs(mx - (mx - mn) * g / 3).toFixed(2), 2, yy + 3);
    }
    c.fillText("epoch →", w - 52, h - 4);
    if (L.length < 2) return;
    var X = function (i) { return pad.l + (w - pad.l - pad.r) * i / (n - 1); }, Y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - (v - mn) / (mx - mn)); };
    var grad = c.createLinearGradient(0, pad.t, 0, h - pad.b); grad.addColorStop(0, "rgba(124,140,255,.35)"); grad.addColorStop(1, "rgba(124,140,255,0)");
    c.beginPath(); c.moveTo(X(0), Y(L[0])); for (var i = 1; i < L.length; i++) c.lineTo(X(i), Y(L[i]));
    c.lineTo(X(L.length - 1), h - pad.b); c.lineTo(X(0), h - pad.b); c.closePath(); c.fillStyle = grad; c.fill();
    c.beginPath(); c.moveTo(X(0), Y(L[0])); for (i = 1; i < L.length; i++) c.lineTo(X(i), Y(L[i]));
    c.strokeStyle = COL.indigo; c.lineWidth = 2; c.stroke();
    c.fillStyle = COL.teal; c.beginPath(); c.arc(X(L.length - 1), Y(L[L.length - 1]), 3.5, 0, 6.3); c.fill();
  }

  function drawROC() {
    var o = fit(el.roc), c = o.c, w = o.w, h = o.h, pad = { l: 30, r: 10, t: 10, b: 20 };
    c.clearRect(0, 0, w, h);
    var X = function (v) { return pad.l + (w - pad.l - pad.r) * v; }, Y = function (v) { return pad.t + (h - pad.t - pad.b) * (1 - v); };
    c.strokeStyle = COL.grid; c.lineWidth = 1;
    for (var g = 0; g <= 4; g++) { c.beginPath(); c.moveTo(X(g / 4), Y(0)); c.lineTo(X(g / 4), Y(1)); c.stroke(); c.beginPath(); c.moveTo(X(0), Y(g / 4)); c.lineTo(X(1), Y(g / 4)); c.stroke(); }
    c.setLineDash([4, 4]); c.strokeStyle = COL.axis; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(1), Y(1)); c.stroke(); c.setLineDash([]);
    c.fillStyle = COL.text; c.font = "10px 'JetBrains Mono', monospace"; c.fillText("TPR", 2, 14); c.fillText("FPR →", w - 40, h - 4);
    if (!lastEval) return;
    var pts = lastEval.roc;
    c.beginPath(); c.moveTo(X(pts[0][0]), Y(pts[0][1])); pts.forEach(function (p) { c.lineTo(X(p[0]), Y(p[1])); });
    c.lineTo(X(1), Y(0)); c.closePath(); var gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(62,224,194,.28)"); gr.addColorStop(1, "rgba(62,224,194,0)"); c.fillStyle = gr; c.fill();
    c.beginPath(); c.moveTo(X(pts[0][0]), Y(pts[0][1])); pts.forEach(function (p) { c.lineTo(X(p[0]), Y(p[1])); }); c.strokeStyle = COL.teal; c.lineWidth = 2; c.stroke();
    // operating point at current threshold
    c.fillStyle = COL.gold; c.beginPath(); c.arc(X(lastEval.fpr), Y(lastEval.rec), 5, 0, 6.3); c.fill();
    c.strokeStyle = "rgba(240,198,116,.5)"; c.lineWidth = 6; c.beginPath(); c.arc(X(lastEval.fpr), Y(lastEval.rec), 7, 0, 6.3); c.stroke();
  }

  // decision-surface heatmap: x = velocity, y = amount (log); other features come from the sliders
  var heatBuf = document.createElement("canvas"); heatBuf.width = 64; heatBuf.height = 44;
  var HF = FEATS[1], HY = FEATS[0];
  function ramp(p) { // navy -> indigo -> violet -> rose
    var stops = [[0, [10, 18, 48]], [0.25, [38, 52, 140]], [0.55, [110, 84, 220]], [0.8, [220, 90, 170]], [1, [255, 107, 154]]];
    for (var i = 1; i < stops.length; i++) if (p <= stops[i][0]) {
      var a = stops[i - 1], b = stops[i], t = (p - a[0]) / (b[0] - a[0]);
      return [a[1][0] + (b[1][0] - a[1][0]) * t, a[1][1] + (b[1][1] - a[1][1]) * t, a[1][2] + (b[1][2] - a[1][2]) * t];
    }
    return stops[4][1];
  }
  var heatSamples = test.filter(function (s) { return s.y; }).slice(0, 55).concat(test.filter(function (s) { return !s.y; }).slice(0, 110));
  function drawHeat() {
    var o = fit(el.heat), c = o.c, w = o.w, h = o.h, bc = heatBuf.getContext("2d");
    var img = bc.createImageData(heatBuf.width, heatBuf.height), raw = curRaw();
    for (var yi = 0; yi < heatBuf.height; yi++) for (var xi = 0; xi < heatBuf.width; xi++) {
      var r2 = raw.slice();
      r2[1] = HF.min + (HF.max - HF.min) * xi / (heatBuf.width - 1);
      r2[0] = HY.min * Math.pow(HY.max / HY.min, 1 - yi / (heatBuf.height - 1));
      var p = predictRaw(r2), col = ramp(p), idx = (yi * heatBuf.width + xi) * 4;
      var edge = Math.abs(p - state.thr) < 0.018;
      img.data[idx] = edge ? 255 : col[0]; img.data[idx + 1] = edge ? 255 : col[1]; img.data[idx + 2] = edge ? 255 : col[2]; img.data[idx + 3] = edge ? 235 : 255;
    }
    bc.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.clearRect(0, 0, w, h); c.drawImage(heatBuf, 0, 0, w, h);
    var px = function (v) { return (v - HF.min) / (HF.max - HF.min) * w; };
    var py = function (v) { return (1 - Math.log(v / HY.min) / Math.log(HY.max / HY.min)) * h; };
    heatSamples.forEach(function (s) {
      c.beginPath(); c.arc(px(s.raw[1]), py(s.raw[0]), s.y ? 2.8 : 2, 0, 6.3);
      if (s.y) { c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 1.2; c.stroke(); } else { c.fillStyle = "rgba(62,224,194,.55)"; c.fill(); }
    });
    // current transaction crosshair
    var cx = px(cur.velocity), cy = py(cur.amount);
    c.strokeStyle = "rgba(240,198,116,.8)"; c.lineWidth = 1; c.setLineDash([3, 4]);
    c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, h); c.moveTo(0, cy); c.lineTo(w, cy); c.stroke(); c.setLineDash([]);
    c.fillStyle = COL.gold; c.beginPath(); c.arc(cx, cy, 6, 0, 6.3); c.fill();
    c.strokeStyle = "#07091a"; c.lineWidth = 2; c.stroke();
  }

  // drag on the heatmap to move the transaction
  (function () {
    var dragging = false;
    function setFromEvent(e) {
      var r = el.heat.getBoundingClientRect(), t = e.touches ? e.touches[0] : e;
      var fx = clamp((t.clientX - r.left) / r.width, 0, 1), fy = clamp((t.clientY - r.top) / r.height, 0, 1);
      cur.velocity = Math.round(HF.min + (HF.max - HF.min) * fx);
      cur.amount = HY.min * Math.pow(HY.max / HY.min, 1 - fy);
      refreshScore();
    }
    el.heat.addEventListener("pointerdown", function (e) { dragging = true; el.heat.setPointerCapture(e.pointerId); setFromEvent(e); });
    el.heat.addEventListener("pointermove", function (e) { if (dragging) setFromEvent(e); });
    el.heat.addEventListener("pointerup", function () { dragging = false; });
    el.heat.addEventListener("pointercancel", function () { dragging = false; });
  })();

  /* ---------- training loop ---------- */
  function setStatus(t) { el.status.textContent = t; }
  function frame() {
    if (!state.training) return;
    for (var k = 0; k < 1 && state.epoch < state.maxEpochs; k++) gradStep();
    refreshMetrics(); refreshScore();
    if (state.epoch >= state.maxEpochs) { stopTraining(true); return; }
    state.raf = requestAnimationFrame(frame);
  }
  function startTraining() {
    if (state.epoch >= state.maxEpochs) resetModel();
    state.training = true; el.btnTrain.textContent = "❚❚ Pause"; el.btnTrain.classList.add("running");
    setStatus("Training — gradient descent on " + train.length.toLocaleString() + " synthetic transactions…");
    cancelAnimationFrame(state.raf); state.raf = requestAnimationFrame(frame);
  }
  function stopTraining(done) {
    state.training = false; cancelAnimationFrame(state.raf);
    el.btnTrain.textContent = done ? "↻ Train again" : "▶ Resume"; el.btnTrain.classList.remove("running");
    setStatus(done ? "Converged · AUC " + lastEval.auc.toFixed(3) + " on " + test.length.toLocaleString() + " held-out transactions" : "Paused");
  }
  el.btnTrain.addEventListener("click", function () { state.training ? stopTraining(false) : startTraining(); });
  el.btnReset.addEventListener("click", function () {
    stopTraining(false); resetModel(); lastEval = null; refreshMetrics(); refreshScore(); setStatus("Model re-initialised with random weights — press Train.");
    el.btnTrain.textContent = "▶ Train model";
  });
  el.cost.addEventListener("change", function () { state.costSensitive = el.cost.checked; el.btnReset.click(); startTraining(); });
  el.lr.addEventListener("change", function () { state.lr = +el.lr.value; el.btnReset.click(); startTraining(); });
  el.thr.addEventListener("input", function () { state.thr = +el.thr.value; el.thrVal.textContent = state.thr.toFixed(2); el.thr.style.setProperty("--p", state.thr * 100 + "%"); refreshMetrics(); refreshScore(); });

  /* ---------- presets ---------- */
  var PRESETS = {
    grocery:  { amount: 42,   velocity: 1,  device: 0.12, geo: 3,    age: 900 },
    testing:  { amount: 9,    velocity: 14, device: 0.7,  geo: 400,  age: 12 },
    takeover: { amount: 1800, velocity: 4,  device: 0.85, geo: 5200, age: 600 },
    travel:   { amount: 320,  velocity: 2,  device: 0.35, geo: 2400, age: 200 }
  };
  root.querySelectorAll("[data-preset]").forEach(function (b) {
    b.addEventListener("click", function () {
      root.querySelectorAll("[data-preset]").forEach(function (x) { x.classList.remove("on"); }); b.classList.add("on");
      var p = PRESETS[b.dataset.preset]; Object.keys(p).forEach(function (k) { cur[k] = p[k]; }); refreshScore();
    });
  });

  /* ---------- boot ---------- */
  el.thr.style.setProperty("--p", "50%");
  resetModel(); syncSliders(); refreshMetrics(); refreshScore();
  setStatus("Untrained model (random weights). Scroll here or press Train.");
  var started = false;
  function autostart() { if (!started) { started = true; resetModel(); startTraining(); } }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es, ob) { if (es[0].isIntersecting) { setTimeout(autostart, 450); ob.disconnect(); } }, { threshold: 0.25 }).observe(root);
  } else { autostart(); }
  window.addEventListener("resize", function () { refreshMetrics(); drawHeat(); });
  AB.fraudLab = { start: autostart };
})();
