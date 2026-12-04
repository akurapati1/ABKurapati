/* ============================================================
   main.js — renders data-driven sections and wires interactions:
   typed roles, count-ups, timeline, skill→experience highlighting,
   pipeline explorer, scroll-spy, command palette, contact form.
   ============================================================ */
(function () {
  "use strict";
  var P = AB.profile;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }
  function plain(s) { return s.replace(/\*\*/g, "").toLowerCase(); }
  function rx(term) { return new RegExp("(^|[^a-z0-9])" + term.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&") + "($|[^a-z0-9])"); }

  /* ---------- static bindings ---------- */
  $("#lede").innerHTML = md(P.summary);
  ["linkedin", "github", "hashnode"].forEach(function (k) { var a = $("#s-" + k); if (a) a.href = P.links[k]; });
  var ce = $("#c-email"); ce.textContent = P.email; ce.href = "mailto:" + P.email;
  $("#c-linkedin").href = P.links.linkedin; $("#c-github").href = P.links.github;
  $("#year").textContent = new Date().getFullYear();

  /* ---------- typed role line ---------- */
  (function () {
    var el = $("#typed"), i = 0, j = 0, del = false;
    if (reduce) { el.textContent = P.roles[0]; return; }
    function tick() {
      var full = P.roles[i];
      j += del ? -1 : 1; el.textContent = full.slice(0, j);
      var wait = del ? 22 : 55;
      if (!del && j === full.length) { del = true; wait = 1700; }
      else if (del && j === 0) { del = false; i = (i + 1) % P.roles.length; wait = 350; }
      setTimeout(tick, wait);
    }
    tick();
  })();

  /* ---------- metrics + ticker ---------- */
  var mWrap = $("#metrics");
  mWrap.innerHTML = AB.metrics.map(function (m, i) {
    return '<div class="m-card reveal" style="--d:' + i * 70 + 'ms"><div class="m-num"><span data-to="' + m.to + '" data-dec="' + (m.dec || 0) + '">0</span><em>' + m.suffix + '</em></div><div class="m-lbl">' + m.label + '</div><div class="m-sub">' + m.sub + '</div></div>';
  }).join("");
  (function () {
    var tech = ["PyTorch", "TensorFlow", "XGBoost", "LightGBM", "CatBoost", "Gemma 3", "Llama 3.3", "QLoRA", "Hugging Face", "LangGraph", "LangChain", "Google ADK", "MCP", "RAG", "OpenSearch", "Kafka", "Flink", "Spark", "Airflow", "Databricks", "Delta Lake", "MLflow", "Docker", "Kubernetes", "FastAPI", "SageMaker", "Vertex AI", "OCI", "BigQuery", "Evidently", "SHAP", "Optuna", "FHIR R4", "OMOP"];
    var html = tech.map(function (t) { return "<span>" + t + "</span>"; }).join("");
    $("#ticker").innerHTML = html + html;
  })();
  function countUp(el) {
    var to = +el.dataset.to, dec = +el.dataset.dec, dur = 1500, t0 = null;
    if (reduce) { el.textContent = to.toFixed(dec); return; }
    function f(ts) { if (!t0) t0 = ts; var p = Math.min((ts - t0) / dur, 1), e = 1 - Math.pow(1 - p, 4); el.textContent = (to * e).toFixed(dec); if (p < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  if ("IntersectionObserver" in window) {
    var mo = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { $$("[data-to]", e.target).forEach(countUp); mo.unobserve(e.target); } }); }, { threshold: 0.35 });
    mo.observe(mWrap);
  } else { $$("[data-to]", mWrap).forEach(function (el) { el.textContent = (+el.dataset.to).toFixed(+el.dataset.dec); }); }

  /* ---------- experience timeline ---------- */
  $("#timeline").innerHTML = AB.experience.map(function (e) {
    var techs = {};
    return '<article class="job reveal" id="job-' + e.id + '">' +
      '<div class="job-rail" aria-hidden="true"><i></i></div>' +
      '<div class="job-card panel">' +
      '<header class="job-h"><div><h3>' + esc(e.role) + ' <span class="at">@ ' + esc(e.company) + '</span></h3><p class="muted">' + esc(e.blurb) + '</p></div>' +
      '<div class="job-meta"><span class="pill mono">' + esc(e.dates) + '</span><span class="pill">' + esc(e.place) + '</span>' + (e.badge ? '<span class="pill live-pill"><i></i>' + e.badge + '</span>' : '') + '</div></header>' +
      '<ul class="bullets">' + e.bullets.map(function (b, i) { return '<li data-ref="' + e.id + '-' + i + '" data-text="' + esc(plain(b)) + '">' + md(b) + '</li>'; }).join("") + '</ul></div></article>';
  }).join("");

  var filterBar = $("#exp-filter"), filterName = $("#exp-filter-name"), filterCount = $("#exp-filter-count");
  var activeSkill = null;
  function applyFilter(label, terms, chip) {
    $$(".skill-chip.on").forEach(function (c) { c.classList.remove("on"); });
    var bullets = $$(".bullets li"), jobs = $$(".job");
    if (!terms) { activeSkill = null; filterBar.hidden = true; bullets.forEach(function (b) { b.classList.remove("hit", "dim"); }); jobs.forEach(function (j) { j.classList.remove("dim"); }); return; }
    activeSkill = label; if (chip) chip.classList.add("on");
    var res = terms.map(rx), n = 0;
    bullets.forEach(function (b) { var t = b.dataset.text, hit = res.some(function (r) { return r.test(t); }); b.classList.toggle("hit", hit); b.classList.toggle("dim", !hit); if (hit) n++; });
    jobs.forEach(function (j) { j.classList.toggle("dim", !$(".hit", j)); });
    filterName.textContent = label; filterCount.textContent = n ? "used in " + n + " bullet" + (n > 1 ? "s" : "") + " across the timeline" : "listed under skills (no bullet mentions it directly)";
    filterBar.hidden = false;
  }
  $("#exp-filter-clear").addEventListener("click", function () { applyFilter(); });

  /* ---------- skills ---------- */
  function parseSkill(s) { var p = s.split("::"), label = p[0]; var terms = [label.toLowerCase()].concat(p[1] ? p[1].split(",") : []); return { label: label, terms: terms.map(function (t) { return t.trim().toLowerCase(); }) }; }
  var skillGrid = $("#skill-grid");
  skillGrid.innerHTML = AB.skills.map(function (g, gi) {
    return '<section class="skill-card panel reveal" style="--d:' + gi * 50 + 'ms" data-group="' + esc(g.group) + '"><h3><span class="ic" aria-hidden="true">' + g.icon + '</span>' + esc(g.group) + '</h3><div class="chips">' +
      g.items.map(function (s) { var k = parseSkill(s); return '<button type="button" class="skill-chip" data-label="' + esc(k.label) + '" data-terms="' + esc(k.terms.join("|")) + '">' + esc(k.label) + '</button>'; }).join("") + '</div></section>';
  }).join("");
  skillGrid.addEventListener("click", function (e) {
    var c = e.target.closest(".skill-chip"); if (!c) return;
    if (c.classList.contains("on")) { applyFilter(); return; }
    applyFilter(c.dataset.label, c.dataset.terms.split("|"), c);
    var n = $$(".bullets li.hit").length;
    var first = $(".bullets li.hit"); if (first) first.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  });
  var sq = $("#skill-q"), sn = $("#skill-n");
  function filterSkills() {
    var q = sq.value.trim().toLowerCase(), shown = 0, total = 0;
    $$(".skill-card", skillGrid).forEach(function (card) {
      var any = false;
      $$(".skill-chip", card).forEach(function (c) { total++; var m = !q || c.dataset.terms.indexOf(q) > -1 || c.dataset.label.toLowerCase().indexOf(q) > -1 || card.dataset.group.toLowerCase().indexOf(q) > -1; c.classList.toggle("off", !m); if (m) { any = true; shown++; } });
      card.classList.toggle("empty", !any);
    });
    sn.textContent = q ? shown + " / " + total : total + " skills";
  }
  sq.addEventListener("input", filterSkills); filterSkills();

  /* ---------- education ---------- */
  $("#edu-grid").innerHTML = AB.education.map(function (e, i) {
    return '<article class="edu panel reveal" style="--d:' + i * 90 + 'ms"><span class="pill mono">' + esc(e.dates) + '</span><h3>' + esc(e.school) + '</h3><p>' + esc(e.degree) + '</p><p class="muted">' + esc(e.place) + '</p></article>';
  }).join("");

  /* ---------- pipeline explorer ---------- */
  var pipe = $("#pipe"), pdet = $("#pipe-detail"), pActive = 0, pAuto = !reduce, pTimer;
  pipe.innerHTML = AB.pipeline.map(function (s, i) {
    return '<button type="button" class="p-node" role="listitem" data-i="' + i + '" aria-label="' + esc(s.name) + '"><span class="p-glyph" aria-hidden="true">' + s.glyph + '</span><span class="p-name">' + esc(s.name) + '</span><span class="p-step mono">0' + (i + 1) + '</span></button>' + (i < AB.pipeline.length - 1 ? '<span class="p-link" aria-hidden="true"><i></i></span>' : "");
  }).join("");
  function showStage(i) {
    pActive = i; var s = AB.pipeline[i];
    $$(".p-node", pipe).forEach(function (n, k) { n.classList.toggle("on", k === i); n.classList.toggle("done", k < i); });
    $$(".p-link", pipe).forEach(function (l, k) { l.classList.toggle("on", k < i); });
    pdet.innerHTML = '<div class="pd-main"><span class="kicker">Stage 0' + (i + 1) + ' · ' + esc(s.name) + '</span><p>' + esc(s.text) + '</p><p class="pd-proof mono">' + esc(s.proof) + '</p></div><div class="pd-stack">' + s.stack.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join("") + '</div>';
  }
  pipe.addEventListener("click", function (e) { var n = e.target.closest(".p-node"); if (n) { pAuto = false; showStage(+n.dataset.i); } });
  pipe.addEventListener("mouseover", function (e) { var n = e.target.closest(".p-node"); if (n) { pAuto = false; showStage(+n.dataset.i); } });
  showStage(0);
  pTimer = setInterval(function () { if (pAuto && !document.hidden) showStage((pActive + 1) % AB.pipeline.length); }, 2600);

  /* ---------- reveal on scroll ---------- */
  if ("IntersectionObserver" in window && !reduce) {
    var ro = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } }); }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal").forEach(function (el) { ro.observe(el); });
  } else { $$(".reveal").forEach(function (el) { el.classList.add("in"); }); }

  /* ---------- nav: progress, scroll-spy, burger ---------- */
  var nav = $("#nav"), bar = $("#progress"), burger = $("#burger");
  var spyLinks = $$("[data-spy]"), spyMap = {};
  spyLinks.forEach(function (a) { spyMap[a.dataset.spy] = a; });
  var sections = Object.keys(spyMap).map(function (id) { return document.getElementById(id); }).filter(Boolean);
  function onScroll() {
    var y = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")";
    nav.classList.toggle("solid", y > 40);
    var cur = null; sections.forEach(function (s) { if (s.getBoundingClientRect().top < window.innerHeight * 0.4) cur = s.id; });
    spyLinks.forEach(function (a) { a.classList.toggle("active", a.dataset.spy === cur); });
  }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  burger.addEventListener("click", function () { var o = nav.classList.toggle("open"); burger.setAttribute("aria-expanded", o); });
  $$("#links a").forEach(function (a) { a.addEventListener("click", function () { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }); });

  /* ---------- pointer spotlight ---------- */
  var spot = $("#spot");
  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    window.addEventListener("pointermove", function (e) {
      spot.style.transform = "translate(" + (e.clientX - 300) + "px," + (e.clientY - 300) + "px)"; spot.style.opacity = 1;
      var t = e.target.closest && e.target.closest(".panel, .m-card");
      if (t) { var r = t.getBoundingClientRect(); t.style.setProperty("--mx", (e.clientX - r.left) + "px"); t.style.setProperty("--my", (e.clientY - r.top) + "px"); }
    }, { passive: true });
  }

  /* ---------- copy email ---------- */
  $("#copy-email").addEventListener("click", function () {
    var b = this; (navigator.clipboard ? navigator.clipboard.writeText(P.email) : Promise.reject()).then(function () { b.textContent = "Copied ✓"; }, function () { b.textContent = "Select & copy"; });
    setTimeout(function () { b.textContent = "Copy"; }, 1800);
  });

  /* ---------- contact form (EmailJS, mailto fallback) ---------- */
  var form = $("#contactForm"), fs = $("#form-status"), sendBtn = $("#send-btn"), emailjsReady = false;
  function ensureEmailJS() { if (!emailjsReady && window.emailjs) { try { emailjs.init("oFUVNWFX6nw5EElnu"); emailjsReady = true; } catch (e) { } } return emailjsReady; }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!form.checkValidity()) { fs.className = "tiny err"; fs.textContent = "Please fill in every field with a valid email."; form.reportValidity(); return; }
    sendBtn.disabled = true; fs.className = "tiny"; fs.textContent = "Sending…";
    var fallback = function () {
      fs.className = "tiny err"; fs.textContent = "Couldn't send from here — opening your email app instead.";
      var d = new FormData(form);
      location.href = "mailto:" + P.email + "?subject=" + encodeURIComponent(d.get("subject")) + "&body=" + encodeURIComponent(d.get("message") + "\n\n— " + d.get("name") + " (" + d.get("email") + ")");
      sendBtn.disabled = false;
    };
    if (!ensureEmailJS()) return fallback();
    emailjs.sendForm("service_563hf68", "template_uygct2e", "#contactForm").then(function () {
      fs.className = "tiny ok"; fs.textContent = "Message sent — thank you! I'll reply soon."; form.reset(); sendBtn.disabled = false;
    }, fallback);
  });

  /* ---------- command palette ---------- */
  var pal = $("#palette"), palIn = $("#pal-input"), palList = $("#pal-list"), palSel = 0, palItems = [];
  function go(id) { var t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }
  var cmds = [
    { t: "Go to Live ML Lab", k: "fraud model train demo", a: function () { go("lab"); AB.fraudLab && AB.fraudLab.start(); } },
    { t: "Go to Ask my résumé (RAG agent)", k: "agent rag chat question", a: function () { go("agent"); setTimeout(function () { $("#ask-agent input").focus({ preventScroll: true }); }, 700); } },
    { t: "Go to Experience", k: "work jobs timeline", a: function () { go("experience"); } },
    { t: "Go to Pipeline", k: "architecture mlops system", a: function () { go("pipeline"); } },
    { t: "Go to Skills", k: "stack tools technologies", a: function () { go("skills"); } },
    { t: "Go to Education", k: "degree university", a: function () { go("education"); } },
    { t: "Go to Contact", k: "hire email message", a: function () { go("contact"); } },
    { t: "Download résumé (PDF)", k: "cv pdf download", a: function () { var a = document.createElement("a"); a.href = P.resume; a.download = ""; a.click(); } },
    { t: "Open LinkedIn", k: "social profile", a: function () { window.open(P.links.linkedin, "_blank", "noopener"); } },
    { t: "Open GitHub", k: "code repos", a: function () { window.open(P.links.github, "_blank", "noopener"); } },
    { t: "Copy email address", k: "mail contact", a: function () { navigator.clipboard && navigator.clipboard.writeText(P.email); } },
    { t: "Highlight Kafka across experience", k: "skill filter", a: function () { applyFilter("Apache Kafka", ["kafka"], null); go("experience"); } },
    { t: "Highlight LLM work across experience", k: "skill filter genai", a: function () { applyFilter("LLMs", ["llm", "gemma", "llama"], null); go("experience"); } }
  ].concat(AB.suggested.slice(0, 3).map(function (q) { return { t: "Ask agent: " + q, k: "question rag", a: function () { go("agent"); setTimeout(function () { AB.askAgent.run(q); }, 600); } }; }));
  function renderPal() {
    var q = palIn.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    palItems = cmds.filter(function (c) { var h = (c.t + " " + c.k).toLowerCase(); return q.every(function (w) { return h.indexOf(w) > -1; }); });
    palSel = Math.min(palSel, Math.max(palItems.length - 1, 0));
    palList.innerHTML = palItems.length ? palItems.map(function (c, i) { return '<li role="option" data-i="' + i + '" class="' + (i === palSel ? "sel" : "") + '">' + esc(c.t) + '</li>'; }).join("") : '<li class="none">No matches</li>';
  }
  function openPal() { pal.hidden = false; palIn.value = ""; palSel = 0; renderPal(); setTimeout(function () { palIn.focus(); }, 10); }
  function closePal() { pal.hidden = true; }
  function runPal(i) { var c = palItems[i]; if (c) { closePal(); setTimeout(c.a, 60); } }
  $("#open-palette").addEventListener("click", openPal);
  pal.addEventListener("click", function (e) { if (e.target === pal) closePal(); var li = e.target.closest("li[data-i]"); if (li) runPal(+li.dataset.i); });
  palIn.addEventListener("input", function () { palSel = 0; renderPal(); });
  window.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPal() : closePal(); return; }
    if (pal.hidden) return;
    if (e.key === "Escape") closePal();
    else if (e.key === "ArrowDown") { e.preventDefault(); palSel = (palSel + 1) % Math.max(palItems.length, 1); renderPal(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); palSel = (palSel - 1 + palItems.length) % Math.max(palItems.length, 1); renderPal(); }
    else if (e.key === "Enter") { e.preventDefault(); runPal(palSel); }
  });
})();
