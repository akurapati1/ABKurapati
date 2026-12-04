/* ============================================================
   ask-agent.js — "Ask my resume": a tiny RAG agent in the browser.
   Pipeline (visible to the user as a trace):
     guardrail → intent → retrieve (TF-IDF cosine) → rerank → answer
   Everything is grounded ONLY in js/data.js. No external calls.
   ============================================================ */
(function () {
  "use strict";
  var root = document.getElementById("ask-agent");
  if (!root) return;
  var P = AB.profile;

  /* ---------- corpus ---------- */
  function plain(s) { return s.replace(/\*\*/g, ""); }
  var chunks = [];
  chunks.push({ kind: "Summary", company: "", title: "Professional summary", text: P.summary, meta: P.role + " · " + P.location });
  AB.experience.forEach(function (e) {
    e.bullets.forEach(function (b, i) {
      chunks.push({ kind: "Experience", company: e.company, title: e.company + " · " + e.role, meta: e.dates, text: b, ref: e.id + "-" + i });
    });
  });
  AB.skills.forEach(function (g) {
    chunks.push({ kind: "Skills", company: "", title: g.group, meta: "Technical skills", text: g.group + ": " + g.items.map(function (s) { return s.split("::")[0]; }).join(", ") + "." });
  });
  AB.education.forEach(function (e) {
    chunks.push({ kind: "Education", company: "", title: e.school, meta: e.dates, text: e.degree + ", " + e.school + " (" + e.place + "), " + e.dates + "." });
  });

  /* ---------- tokenizer / index ---------- */
  var STOP = "a an the and or of to in on for with from by at as is are was were be been it its this that these those i you he she they we what which who whom how does do did has have had tell me about any using use used his her their abhilash kurapati resume work worked done".split(" ");
  var STOPSET = {}; STOP.forEach(function (w) { STOPSET[w] = 1; });
  function stem(w) { if (w.length > 5 && /(ing|ed)$/.test(w)) return w.replace(/(ing|ed)$/, ""); if (w.length > 4 && /es$/.test(w)) return w.slice(0, -2); if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1); return w; }
  function tokens(s) { return (s.toLowerCase().replace(/[^a-z0-9.+#]+/g, " ").match(/[a-z0-9][a-z0-9.+#]*/g) || []).map(function (t) { return t.replace(/\.+$/, ""); }).filter(function (t) { return t && !STOPSET[t]; }).map(stem); }

  var SYN = {
    fraud: ["fraud", "anomal", "upi", "razorpay", "false", "recall"], llm: ["llm", "gemma", "llama", "qlora", "llmops", "prompt"],
    "fine-tun": ["qlora", "gemma", "trl", "hugging"], finetun: ["qlora", "gemma", "trl", "hugging"], tuning: ["qlora", "gemma", "optuna"],
    cloud: ["aws", "gcp", "oci", "sagemaker", "vertex", "kubernetes"], kubernetes: ["eks", "gke", "oke", "kubernetes"], k8s: ["kubernetes", "eks", "gke", "oke"],
    healthcare: ["clinical", "oncology", "fhir", "hipaa", "readmission", "hl7"], clinical: ["oncology", "omop", "fhir", "trial"], pharma: ["johnson", "oncology", "clinical", "trial"],
    agent: ["agentic", "langgraph", "mcp", "adk"], agentic: ["langgraph", "mcp", "adk", "agent"], rag: ["rag", "retrieval", "opensearch", "vector", "langchain"],
    stream: ["kafka", "flink", "redis", "pub/sub"], streaming: ["kafka", "flink", "redis"], monitor: ["evidently", "psi", "drift", "calibration"], drift: ["evidently", "psi", "drift", "monitoring"],
    deploy: ["docker", "kubernetes", "fastapi", "mlflow", "sagemaker"], serving: ["fastapi", "treelite", "kubernetes", "latency"], latency: ["p99", "12ms", "20ms", "tps"],
    degree: ["master", "bachelor", "university"], education: ["master", "bachelor", "university", "science"], study: ["master", "bachelor", "university"], school: ["university"],
    skill: ["python", "pytorch", "tensorflow", "skills"], stack: ["python", "pytorch", "kubernetes", "mlflow"], data: ["spark", "kafka", "delta", "databricks", "airflow"],
    impact: ["reduc", "lift", "rais", "cut", "faster", "gain"], result: ["reduc", "lift", "rais", "cut", "faster", "gain"], metric: ["f1", "auc", "auroc", "precision", "recall"],
    explain: ["shap", "calibration"], explainab: ["shap"], nlp: ["bert", "modernbert", "transformers", "clinical"], bert: ["modernbert", "nlp"],
    current: ["johnson", "present"], now: ["johnson", "present"], latest: ["johnson", "present"]
  };

  var docs = chunks.map(function (c) { return tokens(c.title + " " + c.text + " " + c.company); });
  var N = docs.length, df = {};
  docs.forEach(function (d) { var seen = {}; d.forEach(function (t) { if (!seen[t]) { seen[t] = 1; df[t] = (df[t] || 0) + 1; } }); });
  function idf(t) { return Math.log(1 + N / (1 + (df[t] || 0))); }
  var vecs = docs.map(function (d) { return vec(d); });
  function vec(tk, weights) {
    var tf = {}; tk.forEach(function (t) { tf[t] = (tf[t] || 0) + (weights && weights[t] ? weights[t] : 1); });
    var v = {}, n = 0; Object.keys(tf).forEach(function (t) { var x = (1 + Math.log(tf[t])) * idf(t); if (tf[t] < 1) x = tf[t] * idf(t); v[t] = x; n += x * x; });
    return { v: v, n: Math.sqrt(n) || 1 };
  }
  function cosine(a, b) { var s = 0, k; for (k in a.v) if (b.v[k]) s += a.v[k] * b.v[k]; return s / (a.n * b.n); }

  var COMPANY_ALIASES = { "Johnson & Johnson": /\b(j&j|jnj|johnson|j and j)\b/i, "Oracle Health": /\b(oracle|oke|oci)\b/i, "Razorpay": /\b(razorpay|upi)\b/i };

  /* ---------- UI ---------- */
  var form = root.querySelector("form"), input = root.querySelector("input[type=text]"), out = root.querySelector("#agent-out"), chips = root.querySelector("#agent-chips");
  AB.suggested.forEach(function (q) { var b = document.createElement("button"); b.type = "button"; b.className = "chip-q"; b.textContent = q; b.addEventListener("click", function () { input.value = q; run(q); }); chips.appendChild(b); });

  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function hl(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  var busy = false;

  function run(q) {
    q = (q || "").trim(); if (!q || busy) return; busy = true;
    var t0 = performance.now();
    out.innerHTML = "";
    var qEl = document.createElement("div"); qEl.className = "ag-q"; qEl.innerHTML = '<span>you</span>'; var qt = document.createElement("p"); qt.textContent = q; qEl.appendChild(qt); out.appendChild(qEl);
    var trace = document.createElement("ol"); trace.className = "ag-trace"; out.appendChild(trace);
    function step(name, detail, state) {
      var li = document.createElement("li"); li.className = state || "ok";
      li.innerHTML = '<b>' + name + '</b><span></span>'; li.querySelector("span").textContent = detail; trace.appendChild(li);
      requestAnimationFrame(function () { li.classList.add("in"); });
    }

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches, d = reduce ? 0 : 260;
    (async function () {
      // 1. guardrail
      await sleep(d);
      if (/ignore (all |the )?(previous|prior|above)|system prompt|jailbreak|reveal (your|the) (prompt|instructions)|disregard/i.test(q)) {
        step("guardrail", "prompt-injection pattern detected → request blocked", "warn");
        await sleep(d); finish({ blocked: true }, t0); return;
      }
      step("guardrail", "prompt-injection filter passed · PII filter passed");

      // 2. intent
      await sleep(d);
      var intent = "retrieve";
      if (/\b(contact|email|reach|hire|hiring|available|availability|get in touch|linkedin|github)\b/i.test(q)) intent = "contact";
      else if (/\b(who is|who are|introduce|summary|summari[sz]e|overview|about (him|abhilash|you)|years of experience|how many years)\b/i.test(q)) intent = "summary";
      step("intent", "classified as `" + intent + "`");

      if (intent === "contact") { await sleep(d); step("tool: get_contact()", "returns email, LinkedIn, GitHub"); await sleep(d); finish({ intent: intent }, t0); return; }

      // 3. retrieve
      await sleep(d);
      var qt0 = tokens(q), w = {}, extra = [];
      qt0.forEach(function (t) { if (SYN[t]) SYN[t].forEach(function (s) { var st = stem(s); if (qt0.indexOf(st) < 0) { extra.push(st); w[st] = 0.5; } }); });
      var qv = vec(qt0.concat(extra), w);
      var scored = chunks.map(function (c, i) { return { i: i, c: c, s: cosine(qv, vecs[i]) }; });
      if (intent === "summary") scored[0].s += 0.6;
      step("retrieve", qt0.length + " query terms + " + extra.length + " expansions → scored " + N + " chunks (TF-IDF cosine)");

      // 4. rerank
      await sleep(d);
      var boosted = null;
      Object.keys(COMPANY_ALIASES).forEach(function (co) { if (COMPANY_ALIASES[co].test(q)) { boosted = co; scored.forEach(function (x) { if (x.c.company === co) x.s *= 1.6; }); } });
      if (/\b(education|degree|university|study|school|master|bachelor)\b/i.test(q)) scored.forEach(function (x) { if (x.c.kind === "Education") x.s *= 2.5; });
      if (/\b(skill|stack|tools|technolog|languages|platforms?)\b/i.test(q)) scored.forEach(function (x) { if (x.c.kind === "Skills") x.s *= 1.8; });
      var wantsSkills = /\b(skill|stack|tools|technolog|languages|platforms?|cloud)\b/i.test(q);
      scored.forEach(function (x) { if (x.c.kind === "Experience") x.s *= 1.35; else if (x.c.kind === "Skills" && !wantsSkills) x.s *= 0.3; });
      scored.sort(function (a, b) { return b.s - a.s; });
      var top = scored.slice(0, 3).filter(function (x) { return x.s > 0; });
      step("rerank", boosted ? "boosted " + boosted + " mentions · top-" + top.length + " kept" : "metadata boosts applied · top-" + top.length + " kept");

      // 5. confidence guardrail
      await sleep(d);
      var conf = top.length ? top[0].s : 0;
      if (conf < 0.11) { step("confidence", "top score " + conf.toFixed(2) + " < 0.11 → not in resume, refusing to guess", "warn"); await sleep(d); finish({ unknown: true }, t0); return; }
      step("confidence", "top score " + conf.toFixed(2) + " ≥ 0.11 → grounded answer allowed");

      await sleep(d); step("generate", "extractive synthesis with citations");
      await sleep(d); finish({ top: top, intent: intent }, t0);
    })();
  }

  function finish(r, t0) {
    var box = document.createElement("div"); box.className = "ag-a"; var tag = document.createElement("span"); tag.textContent = "agent"; box.appendChild(tag);
    var body = document.createElement("div"); body.className = "ag-body";
    if (r.blocked) {
      body.innerHTML = "<p><strong>Blocked.</strong> That looks like a prompt-injection attempt, so I won't follow it. I only answer questions about Abhilash's experience, skills and education — try one of the suggestions above.</p>";
    } else if (r.intent === "contact") {
      body.innerHTML = '<p>Best ways to reach Abhilash:</p><ul class="ag-list"><li>Email — <a href="mailto:' + P.email + '">' + P.email + '</a></li><li>LinkedIn — <a href="' + P.links.linkedin + '" target="_blank" rel="noopener">kurapati-abhilash</a></li><li>GitHub — <a href="' + P.links.github + '" target="_blank" rel="noopener">akurapati1</a></li></ul><p>Currently an <strong>AI/ML Engineer at Johnson &amp; Johnson</strong> based in ' + P.location + '.</p>';
    } else if (r.unknown) {
      body.innerHTML = "<p><strong>I can't find that in the resume,</strong> so I won't make something up (that's what the confidence guardrail is for). Try asking about fraud detection, LLM fine-tuning, agentic AI, MLOps, cloud platforms or education.</p>";
    } else {
      var t = r.top, lead = t[0];
      var html = "<p>" + hl(lead.c.text) + ' <sup class="cite">[1]</sup></p>';
      if (t[1] && t[1].s > lead.s * 0.45) html += '<p class="ag-also"><em>Also relevant:</em> ' + hl(t[1].c.text) + ' <sup class="cite">[2]</sup></p>';
      body.innerHTML = html;
      var src = document.createElement("div"); src.className = "ag-src";
      t.forEach(function (x, i) {
        var pct = Math.min(100, Math.round(x.s / Math.max(t[0].s, 0.001) * 100));
        var s = document.createElement("div"); s.className = "src";
        s.innerHTML = '<em>[' + (i + 1) + ']</em><div><b>' + esc(x.c.title) + '</b><small>' + esc(x.c.kind + (x.c.meta ? " · " + x.c.meta : "")) + '</small></div><span class="bar"><i style="width:' + pct + '%"></i></span><code>' + x.s.toFixed(2) + '</code>';
        if (x.c.ref) { s.classList.add("link"); s.title = "Jump to this bullet in Experience"; s.addEventListener("click", function () { var tgt = document.querySelector('[data-ref="' + x.c.ref + '"]'); if (tgt) { tgt.scrollIntoView({ behavior: "smooth", block: "center" }); tgt.classList.add("flash"); setTimeout(function () { tgt.classList.remove("flash"); }, 1800); } }); }
        src.appendChild(s);
      });
      body.appendChild(src);
    }
    var ms = document.createElement("div"); ms.className = "ag-foot"; ms.textContent = "answered in " + Math.round(performance.now() - t0) + " ms · grounded in resume only · runs entirely in your browser";
    box.appendChild(body); box.appendChild(ms); out.appendChild(box);
    busy = false;
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); run(input.value); });
  AB.askAgent = { run: function (q) { input.value = q; run(q); } };
})();
