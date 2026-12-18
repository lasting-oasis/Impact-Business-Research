/* The capstone's page script: the readings (checked at once, with a retry), the comparison of each task with the criteria
   (the learner's own report; nothing is marked), the done line, and the one store this page keeps. Loaded with core.js and
   nothing else (no practice.js and no step view): nothing here can write what the practice sections write.

   What is kept, in this browser, under one key of the record's `assessments` store: for each reading, only that a right
   reading was entered (a hash and the day); for each task, only that it was compared (a hash and the day); and the day all
   six tasks were compared. Never a wrong answer, an attempt, or anything typed. The page reads the record again immediately
   before each write, and again when another tab changes it, so a write never puts back an older copy of anything else.
   A stored value of another shape, or of a newer version, is left exactly as it is: the visit then works in memory only.
   Typed text (a task's answer, a reading's field) is emptied when the page is left, when it starts and when it is shown again
   from the browser's history cache, so neither Back nor Forward brings it back.

   Plain JavaScript, a classic script served as a same-site file after core.js. Under Node it exports its pure functions for
   the tests; in a browser it does nothing without the page's own data block. */
(function (root) {
  "use strict";
  var core = typeof module !== "undefined" && module.exports ? require("./core.js") : root.IBR;
  if (!core) return;

  var HASH = /^[0-9a-f]{12}$/;
  function isMap(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // A number as a learner types it: the rule of the practice sections' parseNumber, written out again because that script
  // is not loaded here (a test holds the two equal over shared cases).
  function parseNumber(text) {
    var s = String(text).replace(/−/g, "-").replace(/[$,%\s]/g, "");
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    return Number(s);
  }
  function within(x, answer, tol) { return Math.abs(x - answer) <= 1e-9 + (tol || 0); }

  /* ---- the shape of the store: the same shape records.js checks on import */
  function stampOk(e) {
    return isMap(e) && Object.keys(e).length === 2 && typeof e.h === "string" && HASH.test(e.h) && core.validDate(e.at);
  }
  function stampsOk(o) {
    return isMap(o) && Object.keys(o).every(function (k) { return core.ID.test(k) && stampOk(o[k]); });
  }
  function storeOk(s) {
    return isMap(s) && Object.keys(s).every(function (k) { return k === "v" || k === "readings" || k === "self_checked" || k === "done"; }) &&
      s.v === "1" && own(s, "readings") && stampsOk(s.readings) && own(s, "self_checked") && stampsOk(s.self_checked) &&
      (!own(s, "done") || stampOk(s.done));
  }
  function fresh() { return { v: "1", readings: {}, self_checked: {} }; }

  var api = { parseNumber: parseNumber, within: within, storeOk: storeOk, stampOk: stampOk };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  var holder = document.getElementById("cap-data");
  if (!holder) return;
  var D = JSON.parse(holder.textContent), S = core.store, KEY = "capstone:" + D.name;
  var $ = core.dom.$, $all = core.dom.$all, show = core.dom.show;
  var local = fresh();                 // what a visit holds when the stored value cannot be used
  var HELD = "No se pudo leer su registro anterior de esta página, así que esta visita no se guarda. El registro se conserva sin cambios.";
  var READ_TAIL = " comparó su respuesta con los criterios. Este es su propio informe: no se calificó nada y lo que escribió no se guardó.";

  // The stored value and what this page may do with it: {rec, held}. `rec` is always an object this page can use.
  function look(state) {
    var a = state.assessments, r;
    if (a === undefined) return { rec: fresh(), held: false };
    if (!isMap(a)) return { rec: local, held: true };
    r = a[KEY];
    if (r === undefined) return { rec: fresh(), held: false };
    return storeOk(r) ? { rec: r, held: false } : { rec: local, held: true };
  }
  // Every write: read the record again, change only this page's key, and save. Returns whether the browser kept it.
  function write(change) {
    var st = S.load(), v = look(st), rec = v.rec;
    if (!isMap(rec.readings)) rec.readings = {};
    if (!isMap(rec.self_checked)) rec.self_checked = {};
    change(rec);
    if (v.held) return false;
    if (!isMap(st.assessments)) st.assessments = {};
    st.assessments[KEY] = rec;
    return S.save(st);
  }
  function current(map, id, h) { return !!map && own(map, id) && isMap(map[id]) && map[id].h === h; }

  /* ---- showing what is kept */
  var readings = {}, tasks = {};
  function allCompared(rec) { return Object.keys(D.tasks).every(function (id) { return current(rec.self_checked, id, D.tasks[id]); }); }
  // A line is touched only when it changes, so a status region is not announced again on every refresh.
  function toggle(el, yes) { if (el && el.hidden === yes) el.hidden = !yes; }
  function put(el, text, shown) {
    if (!el) return;
    if (el.textContent !== text) el.textContent = text;
    if (shown !== false) toggle(el, !!text);
  }
  function refresh() {
    var v = look(S.load()), rec = v.rec, done = allCompared(rec) && isMap(rec.done) && rec.done.h === D.done, kept = S.kept();
    Object.keys(readings).forEach(function (id) {
      var yes = current(rec.readings, id, D.reads[id].h);
      put(readings[id].status, yes ? "Checked, " + S.niceDate(rec.readings[id].at) : "Aún sin verificar", false);
    });
    Object.keys(tasks).forEach(function (id) {
      var yes = current(rec.self_checked, id, D.tasks[id]);
      put(tasks[id].status, yes ? "Comparado con los criterios (su propio informe), " + S.niceDate(rec.self_checked[id].at) : "Aún sin comparar", false);
    });
    put($("[data-done]"), done ? "Un negocio completo: las seis tareas comparadas, " + S.niceDate(rec.done.at) + ". This is your own report of what you did." : "");
    put($("[data-held]"), v.held ? HELD : "");
    put($(".p-newer"), kept ? (kept === "newer" ? S.NEWER_LINE : S.UNREADABLE_LINE) : "");
    toggle($(".p-storage"), !S.persistent());
  }
  S.onChange(refresh);
  S.listen(refresh);
  // A page brought back from the browser's history cache (Back or Forward) starts with nothing typed, whatever the browser kept.
  root.addEventListener("pageshow", function (e) { if (e && e.persisted) forget(); refresh(); });

  /* ---- the readings */
  function say(r, strong, lines) {
    var p = document.createElement("p"), b = document.createElement("strong");
    p.className = "p-verdict"; p.setAttribute("tabindex", "-1");
    b.textContent = strong; p.appendChild(b);
    r.fb.replaceChildren(p);
    r.detail.replaceChildren.apply(r.detail, lines.filter(Boolean).map(function (t) {
      var q = document.createElement("p"); q.textContent = t; return q;
    }));
    p.focus();
  }
  function checkReading(id) {
    var r = readings[id], d = D.reads[id], ok, x, said;
    if (d.t === "n") {
      x = parseNumber(r.input.value);
      if (x === null) { say(r, "Type a number, for example 125 or $125.50.", []); return; }
      ok = within(x, d.a, d.e);
      say(r, ok ? "Correcto. Verificado." : "No del todo.", ok ? [d.ok, d.w] : [d.no, "Intente de nuevo."]);
    } else {
      said = $all("input[type=radio]", r.el).filter(function (i) { return i.checked; })[0];
      if (!said) { say(r, "Primero elija una respuesta.", []); return; }
      ok = said.value === d.k;
      say(r, ok ? "Correcto. Verificado." : "No del todo.", ok ? [d.f[said.value], d.w] : [d.f[said.value], "Intente de nuevo."]);
    }
    if (ok) {
      write(function (rec) { if (!current(rec.readings, id, d.h)) rec.readings[id] = { h: d.h, at: S.now() }; });
      refresh();
    }
  }

  /* ---- the comparison of a task with the criteria */
  // Record is possible only once the comparison has been opened in this visit and something is typed.
  function sync(t) { t.record.disabled = !(t.opened && t.text.value.trim()); }
  function recordTask(id) {
    var t = tasks[id], saved;
    sync(t);
    if (t.record.disabled) return;
    saved = write(function (rec) {
      if (!current(rec.self_checked, id, D.tasks[id])) rec.self_checked[id] = { h: D.tasks[id], at: S.now() };
      if (allCompared(rec) && !(isMap(rec.done) && rec.done.h === D.done)) rec.done = { h: D.done, at: S.now() };
    });
    t.note.textContent = (saved ? "Registrado: usted" : "Anotado solo para esta visita: usted") + READ_TAIL;
    refresh();
  }

  $all("[data-reading]").forEach(function (el) {
    var id = el.getAttribute("data-reading"), r = readings[id] = { el: el, status: $("[data-status]", el), fb: $(".p-feedback", el),
      detail: $(".p-detail", el), input: $("[data-numeric]", el) };
    $("form", el).addEventListener("submit", function (e) { e.preventDefault(); checkReading(id); });
  });
  $all("[data-task]").forEach(function (el) {
    var id = el.getAttribute("data-task"), t = tasks[id] = { el: el, status: $("[data-status]", el), text: $("textarea", el),
      record: $("[data-record]", el), note: $("[data-note]", el), cmp: document.getElementById(el.getAttribute("data-compare")), opened: false };
    t.text.addEventListener("input", function () { sync(t); });
    t.cmp.addEventListener("toggle", function () { if (t.cmp.open) t.opened = true; sync(t); });
    $("[data-open]", el).addEventListener("click", function () {
      var h;
      t.cmp.open = true; t.opened = true; sync(t);
      h = $("[data-first]", t.cmp);
      if (h) h.focus();
    });
    t.record.addEventListener("click", function () { recordTask(id); });
  });
  // Typed text is emptied when the page is left, when it starts (a browser may fill fields back in from its history before
  // this script runs) and when it comes back from the history cache, so Back and Forward never show it again.
  function forget() {
    Object.keys(tasks).forEach(function (id) {
      var t = tasks[id];
      t.text.value = ""; t.opened = false; t.cmp.open = false; t.note.textContent = ""; sync(t);
    });
    Object.keys(readings).forEach(function (id) {
      var r = readings[id];
      if (r.input) r.input.value = "";
      $all("input[type=radio]", r.el).forEach(function (i) { i.checked = false; });
    });
  }
  forget();
  root.addEventListener("pagehide", forget);

  /* ---- clearing this page's record */
  var confirmBox = $("[data-confirm]");
  function confirmOpen(open) { show(confirmBox, open); (open ? $("[data-clear-no]") : $("[data-clear]")).focus(); }
  $("[data-clear]").addEventListener("click", function () { confirmOpen(true); });
  $("[data-clear-no]").addEventListener("click", function () { confirmOpen(false); });
  $("[data-clear-yes]").addEventListener("click", function () {
    var st = S.load(), ok;
    if (isMap(st.assessments)) { delete st.assessments[KEY]; if (!Object.keys(st.assessments).length) delete st.assessments; }
    else delete st.assessments;
    ok = S.save(st);
    local = fresh();
    refresh();
    confirmOpen(false);
    $("[data-note-clear]").textContent = ok ? "Se borró el registro de esta página." : "Borrado solo para esta visita. Este navegador no puede conservar nada después de que usted salga.";
  });

  refresh();
  core.ready();
})(typeof window !== "undefined" ? window : this);
