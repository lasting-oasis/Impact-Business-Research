/* A lesson's practice section around practice.js and simview.js. Last of the engine's files: it marks the page ready. */
(function () {
  "use strict";
  var IBR = window.IBR;
  if (!IBR || !IBR.store || !IBR.practice) return;    // core.js or practice.js did not run: the page stays as with scripts off
  var S = IBR.store, $ = IBR.dom.$, $all = IBR.dom.$all, on = IBR.dom.on, show = IBR.dom.show, plural = IBR.plural, now = S.now,
    niceDate = S.niceDate;
  var SELF_NOTE = "Esta es su propia comparación. Es autoinformada, no es evidencia de comprensión y nadie la ha revisado.";
  // set by start()
  var c, ref, meta, data, section, views, panel, sims = {}, transfers = {}, responses = {}, later = [];

  // A record whose question changed is dropped, and the learner told; a new set version with the same hashes keeps all.
  var KIND_WORDS = { items: ["question", "questions"], predictions: ["prediction", "predictions"],
    tasks: ["tarea de simulación", "tareas de simulación"], transfer: ["ejercicio con sus propias cifras", "ejercicios con sus propias cifras"],
    self_checked: ["comparación escrita", "comparaciones escritas"] };
  function dropStale() {
    var st = S.load(), L = st.lessons[ref], res = { ids: {}, n: 0, kinds: {}, kept: 0, old: 0, held: 0, newer: 0, versionChanged: false };
    if (!L || typeof L !== "object") return res;
    var before = L.set;
    L = S.lessonRec(st, ref, data.set);
    ["items", "tasks", "transfer", "self_checked"].forEach(function (k) {
      Object.keys(L[k]).forEach(function (id) {
        var r = L[k][id];
        // one the page cannot count is kept as it is
        if (r && typeof r === "object" && r.h === meta.hashes[id]) {
          if (!IBR.held(L[k], meta, id)) res.kept++;
          else if (IBR.newerRule(r)) res.newer++;
          else res.held++;
          return;
        }
        delete L[k][id];
        // with its review entry when that too is of an earlier form
        if (k === "items" && st.review && st.review[id] && st.review[id].h !== meta.hashes[id]) delete st.review[id];
        // no version: written by an older version of this site
        if (!r || typeof r !== "object" || !("h" in r)) { res.old++; return; }
        res.n++;
        var kind = k === "items" && meta.tracked.predictions.indexOf(id) >= 0 ? "predictions" : k;
        res.kinds[kind] = (res.kinds[kind] || 0) + 1;
        if (meta.hashes[id]) res.ids[id] = true;
      });
    });
    res.versionChanged = before !== undefined && before !== data.set;
    S.save(st);
    return res;
  }
  function dropNotice(res) {
    var el = $(".p-dropped", section);
    if (!el) return;
    var bits = Object.keys(res.kinds).map(function (k) { return plural(res.kinds[k], KIND_WORDS[k][0], KIND_WORDS[k][1]); });
    el.textContent = "";
    var still = " still " + (res.kept === 1 ? "coincide y se conservó" : "coinciden y se conservaron") + " kept.";
    if (bits.length) el.textContent = "Una parte de la práctica de esta lección cambió desde la última vez que la usó, por lo que " +
      (res.n === 1 ? "se eliminó un registro guardado" : "se eliminaron estos registros guardados") + " removed: " + bits.join(", ") + ". " +
      (res.kept ? plural(res.kept, "otro registro") + still : "");
    else if (res.versionChanged && res.kept) el.textContent = "Este conjunto de práctica se actualizó desde la última vez que lo usó. Su " +
      plural(res.kept, "registro guardado") + still;
    if (res.old) el.textContent += (el.textContent ? " " : "") + plural(res.old, "registro guardado") + " de antes de que este sitio registrara qué versión de una pregunta o tarea alcanzó " +
      (res.old === 1 ? "was" : "were") + " se eliminó, porque " + (res.old === 1 ? "it" : "they") + " no se puede asociar con esta práctica.";
    var hn = (res.newer || 0) + (res.held || 0);
    if (hn) el.textContent += (el.textContent ? " " : "") + plural(hn, "registro guardado") + (res.newer ? (res.held ? ", escritos por una versión más reciente de este sitio o no lo que esta página pudo haber escrito," :
      ", escritos por una versión más reciente de este sitio,") : ", no lo que esta página pudo haber escrito,") + " " + (hn === 1 ? "was" : "were") +
      " se conservan tal como " + (hn === 1 ? "it is" : "están") + " but " + (hn === 1 ? "is" : "are") + " no se cuentan aquí. Las respuestas a " + (hn === 1 ? "esa pregunta" : "esas preguntas") + " en esta página no se guardan.";
    show(el, !!el.textContent);
  }

  /* -- the panel and the resume link */
  function row(dl, label, value) {
    var dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value;
    dl.appendChild(dt); dl.appendChild(dd);
  }
  // c.onRender
  function drawPanel(L) {
    var e = IBR.evidenceOf(L, meta), st = S.load();
    if (panel) {
      panel.innerHTML = "";
      row(panel, "Abierta", L.opened ? niceDate(L.opened) : "Now");
      var end = IBR.ended(st, ref);
      row(panel, "Llegó al final de la lección", end ? niceDate(end) : "Aún no");
      IBR.countRows(e, meta, S.memoryOnly()).forEach(function (r) { row(panel, r[0], r[1]); });
      $(".p-panel-live").hidden = false;
      var ps = $(".p-panel-static");
      if (ps) ps.hidden = true;
    }
    updateResume(L);
    cases.forEach(function (f) { f(); });
    // after a second miss, the lessons suggested before this one
    if (data.pre) Object.keys(data.pre).forEach(function (id) {
      var v = views[id], b = v && $(".p-pre", v.el);
      var t = IBR.pre(IBR.live(L.items, meta, id), st.lessons, data.pre[id]).map(function (p) { return "<p>" + p.t; }).join("");
      if (b && v.pt !== t) b.innerHTML = v.pt = t;
    });
  }
  function unitDone(L, el) {
    var id = el.getAttribute("data-item"), type = el.getAttribute("data-type");
    if (el.classList.contains("p-predict")) return true;          // a prediction is never what is left to do
    if (type === "case" || type === "worksheet") return true;
    if (type === "sim") return sims[id].spec.order.every(function (t) { return !!c.liveRec(L.tasks, t); });
    if (type === "transfer") return !!c.liveRec(L.transfer, id);
    var r = c.workRec(L, id);
    return !!(r && r.correct);
  }
  function updateResume(L) {
    var link = $("[data-resume]"), wrap = link && link.parentNode, first = null;
    if (!link) return;
    $all(".p-item", section).some(function (el) {
      if (!unitDone(L, el)) { first = el; return true; }
      return false;
    });
    if (first) {
      link.href = "#" + first.id;
      link.textContent = "Continuar donde lo dejó";
      link.hidden = false;
      link.removeAttribute("aria-disabled");
    } else {
      link.removeAttribute("href");
      link.textContent = "Usted tiene una respuesta correcta, o ha alcanzado la meta, en todo lo que hay aquí.";
    }
    var any = Object.keys(L.items).length || Object.keys(L.tasks).length || Object.keys(L.transfer).length;
    show(wrap, !!any);
  }

  /* -- the written comparison: self-reported, its button disabled until something is typed; the text is never stored */
  function initResponse(el) {
    var id = el.getAttribute("data-item"), hash = el.getAttribute("data-hash");
    var btn = $(".p-compare", el);
    if (!btn) return;
    var body = $(".p-compare-body", el), self = $(".p-selfcheck", el), note = $(".p-selfchecked", el);
    var typed = $all("[data-ws-input],[data-tr],[data-line-label],[data-line-amount]", el);
    function hasText() { return typed.some(function (t) { return t.value.trim() !== ""; }); }
    function enable() { self.disabled = !hasText(); }
    typed.forEach(function (t) { on(t, "input", enable); on(t, "change", enable); });
    responses[id] = { refresh: function () {
      var at = c.liveRec(c.record().self_checked, id);
      body.hidden = !at;
      note.textContent = at ? "Registrado el " + niceDate(at.at) + " como autoverificado: usted comparó su respuesta con los criterios. " + SELF_NOTE : "";
      enable();
    } };
    on(btn, "click", function () { body.hidden = false; $(".p-criteria", el).setAttribute("tabindex", "-1"); $(".p-criteria", el).focus(); });
    on(self, "click", function () {
      if (!hasText()) { self.disabled = true; return; }
      c.mutate(function (L) { c.put(L.self_checked, id, { h: hash, at: now() }); });
      note.textContent = "Registrado como autoverificado: usted comparó su respuesta con los criterios. " + SELF_NOTE;
      c.render();
    });
  }

  /* -- a case's own texts can give its questions away: opening them marks as shown every untried version of each
     question not yet counted. The learner is warned while anything is left to mark. */
  var cases = [];
  function initCase(el) {
    var rv = el.matches("[data-reveals]") ? el : $("[data-reveals]", el), rid = rv ? rv.dataset.reveals.split(" ") : [];
    var ids = $all(".p-item", el).map(function (p) { return p.getAttribute("data-item"); }).concat(rid);
    var warns = $all(".p-case-warn", el), cmp = $(".p-compare", el), why = rv === el ? el : $(".p-why-always", el), hint = $("p.p-case-warn", el);
    ids.forEach(function (id) { views[id].inCase = true; });
    function pending(only) {
      var out = [];
      (only instanceof Array ? only : ids).forEach(function (id) {
        var r = c.itemRec(id);
        if (r && r.counts) return;
        var vids = views[id].spec.versions.map(function (x) { return x.id; }).filter(function (vid) {
          return !(r && r.tries && r.tries[vid]) && !c.isShown(r, vid);
        });
        if (vids.length) out.push([id, vids]);
      });
      return out;
    }
    function expose(only) {
      var todo = pending(only);
      if (!todo.length) return;
      c.mutate(function (L) {
        todo.forEach(function (t) { var r = c.ensureRecord(L, views[t[0]]); t[1].forEach(function (vid) { IBR.markShown(r, vid); }); });
      });
      // a choice selected but not yet checked stays selected
      todo.forEach(function (t) {
        var v = views[t[0]], r = c.itemRec(t[0]);
        if (r && r.correct && t[1].indexOf(c.versionId(v)) < 0) return;
        var picked = c.inputs(v).filter(function (i) { return i.checked; }).map(function (i) { return i.value; });
        c.resetUI(v); c.applyRecord(v, null);
        if (!v.locked) c.inputs(v).forEach(function (i) { if (picked.indexOf(i.value) >= 0) i.checked = true; });
      });
      c.render();
    }
    on(why, "toggle", function () { if (why.open) expose(); });
    on(cmp, "click", expose);
    if (rv && rv !== el) $all(".p-check", el).forEach(function (b) { on(b, "click", function () { expose(rid); }); });
    cases.push(function () {
      var any = pending().length > 0;
      warns.forEach(function (w) { show(w, any); });
      if (cmp && hint) { if (any) cmp.setAttribute("aria-describedby", hint.id); else cmp.removeAttribute("aria-describedby"); }
    });
  }

  /* -- build */
  // built by simview.js
  function modelled(el) {
    var type = el.getAttribute("data-type");
    return type === "sim" || type === "transfer" || (type === "worksheet" && !!data.items[el.getAttribute("data-item")].model);
  }
  function part(el, id, type) {
    if (type === "sim") { sims[id] = IBR.simview.Sim(c, el); return; }
    if (modelled(el)) transfers[id] = IBR.simview.Worksheet(c, el);
    initResponse(el);
    if (type === "case") later.push(el);
  }
  function itemNotices(dropped) {
    $all(".p-item", section).forEach(function (el) {
      var type = el.getAttribute("data-type");
      if (type !== "case" && type !== "worksheet" && type !== "transfer") return;
      var st = $(".p-stale-block", el), id = el.getAttribute("data-item");
      if (!st) {
        st = document.createElement("p"); st.className = "p-stale-block"; st.setAttribute("role", "status"); st.hidden = true;
        st.textContent = "Este ejercicio cambió desde la última vez que lo registró, así que se eliminó el registro.";
        var h = $(".p-h", el); h.parentNode.insertBefore(st, h.nextSibling);
      }
      show(st, !!(dropped && dropped.ids[id]));
    });
  }
  function applyAll(dropped) {
    Object.keys(views).forEach(function (id) { c.resetUI(views[id]); c.applyRecord(views[id], dropped); });
    Object.keys(sims).forEach(function (id) { sims[id].refresh(dropped); });
    Object.keys(transfers).forEach(function (id) { transfers[id].refresh(dropped); });
    Object.keys(responses).forEach(function (id) { responses[id].refresh(); });
    itemNotices(dropped);
    dropNotice(dropped || { kinds: {}, n: 0, kept: 0 });
    c.render();
  }

  /* -- start */
  function start(sec, d) {
    section = sec; data = meta = d; ref = d.lesson;
    c = IBR.practice.setup(section, data, null);
    views = c.views;
    c.onRender = drawPanel;
    panel = $("[data-panel]");
    on($("[data-resume]"), "click", function (ev) {
      if (ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
      var hash = ev.currentTarget.hash, el = hash && document.getElementById(hash.slice(1));
      var h = el && $(".p-h", el);
      if (!h) return;
      // the browser's own jump can clear focus after the click, so address, focus and scroll change here
      if (location.hash !== hash) history.pushState(null, "", hash);
      ev.preventDefault();
      h.setAttribute("tabindex", "-1");
      h.focus({preventScroll: true});
      h.scrollIntoView();
    });

    /* -- clear this lesson (the only thing that removes the mark that a question's reasoning was shown) */
    var clearBox = $(".p-clear", section), clearBtn = $(".p-clear-btn", section), confirmBox = $(".p-clear-confirm", section);
    show(clearBox, true);
    on(clearBtn, "click", function () { show(confirmBox, true); $(".p-clear-yes", section).focus(); });
    on($(".p-clear-no", section), "click", function () { show(confirmBox, false); clearBtn.focus(); });
    on($(".p-clear-yes", section), "click", function () {
      S.forgetLesson(ref);
      c.clearPageOnly();
      c.mutate(function (L) { L.opened = now(); });
      show(confirmBox, false);
      Object.keys(views).forEach(function (id) { views[id].ver = 0; });
      applyAll({ ids: {}, kinds: {}, n: 0, kept: 0 });
      clearBtn.focus();
      var note = $(".p-cleared", section);
      if (!note) {
        note = document.createElement("p"); note.className = "p-cleared"; note.setAttribute("role", "status");
        clearBox.appendChild(note);
      }
      note.textContent = "Su progreso en esta lección se borró de este navegador.";
    });

    c.build(part);
    Object.keys(sims).forEach(function (sid) {
      var sp = sims[sid].spec;
      [sp.predict].concat(sp.questions).forEach(function (pid) { if (views[pid]) views[pid].simOwner = sims[sid]; });
    });
    later.forEach(initCase);      // after the case's own questions have their views
    $all("details[data-reveals]").forEach(function (d) { d.open = false; initCase(d); });
    var dropped = dropStale();
    c.mutate(function (L) { if (!L.opened) L.opened = now(); });
    show($(".p-resume", section), false);
    applyAll(dropped);
    c.syncNotices();

    // another tab changed the record: the questions whose record changed are drawn again
    function lessonIn(raw) {
      try { var x = JSON.parse(raw), L = x && x.lessons && x.lessons[ref]; return L && typeof L === "object" ? L : {}; } catch (e) { return {}; }
    }
    S.onChange(function (e) {
      var a = lessonIn(e.oldValue), b = lessonIn(e.newValue);
      function itemJson(L, id) { return JSON.stringify(L.items && typeof L.items === "object" ? L.items[id] : null); }
      Object.keys(views).forEach(function (id) {
        if (e.key !== null && itemJson(a, id) === itemJson(b, id)) return;
        c.resetUI(views[id]); c.applyRecord(views[id], null);
      });
      Object.keys(responses).forEach(function (id) { responses[id].refresh(); });
      c.syncNotices();
      c.render();
    });

    // a marker hidden by the step view has no box, so it is never at the end
    var end = document.getElementById("lesson-end");
    function markEnd() {
      var L = c.record();
      if (!L.reached_end) { c.mutate(function (L2) { L2.reached_end = now(); }); c.render(); }
    }
    function atEnd() { return end.getClientRects().length > 0 && end.getBoundingClientRect().top < (window.innerHeight || document.documentElement.clientHeight); }
    function onScroll() {
      if (end && atEnd()) { markEnd(); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); }
    }
    function opens() {
      if (document.documentElement.classList.contains("st-on"))
        $all("details[data-reveals]").forEach(function (d) { if (d.getClientRects().length) d.open = true; });
    }
    $all("[data-st-mode]").forEach(function (b) { on(b, "click", function () { setTimeout(opens); }); });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    // for the step view
    IBR.lesson = { data: data, end: function () { opens(); onScroll(); }, state: function (id) {
      var L = c.record(), t = data.tracked, k = ["tasks", "transfer", "self_checked"].filter(function (x) { return t[x].indexOf(id) >= 0; })[0] || "items",
        r = IBR.live(L[k], data, id), ev = (data.evidence[k] || []).indexOf(id) >= 0;
      if (!r) return IBR.held(L[k], data, id) ? "k" : "n";
      if (k === "transfer" || k === "self_checked") return "s";
      if (k === "tasks" || r.counts || !ev && r.correct) return ev ? (r.first_try ? "f" : "c") : "d";
      return r.correct ? "h" : r.attempts ? "t" : "n";
    } };
  }

  var el = document.getElementById("practice-data"), sec = document.getElementById("practice");
  if (el && sec) {
    data = JSON.parse(el.textContent);
    // without simcore.js and simview.js, a set that needs them starts nothing
    if (!IBR.simview && $all(".p-item", sec).some(modelled)) return;
    start(sec, data);
  }
  IBR.ready();
})();
