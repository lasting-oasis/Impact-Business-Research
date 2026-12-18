/* The page script of the check in six new businesses: a business's page (choosing answers, "Terminar este negocio", the
   answers and reasoning after it, practice after it, the written answer's comparison) and the check's index (where the
   learner stands on each question). A private preview build writes these pages and this file; a release build writes neither.

   What is kept, in this browser, under one key of the record's `assessments` store, and nowhere else: for each question
   answered before "Terminar", its answer record (the lessons' own record, written by the lessons' own rule); the day a
   business was finished and which questions were answered before it; and that a written answer was compared, with the day.
   Nothing is kept before "Terminar": a chosen answer lives in the page and is gone if the page is left. What the learner
   types in the written answer is never kept. The page reads the store again immediately before every write, and again when
   another tab changes it, so a write never puts back an older copy of anything. A stored value of another shape, or of a
   newer version, is left exactly as it is: the visit then works in memory only. No lesson record, review entry or other
   store is read or written. No network request is made.

   Loaded after core.js and nothing else; the answer rule is core.js's (applyAnswer and markShown), and the functions that
   decide what is written and what a line may say are the Python reference's for the check's record, written again here. The
   fixtures of tests/fixtures/check give the same results from both. Under Node it exports those functions for the tests. */
(function (root) {
  "use strict";
  var core = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./core.js") : root.IBR;
  if (!core) return;

  var STORE_VERSION = "1";
  function isMap(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function own(o, k) { return isMap(o) && Object.prototype.hasOwnProperty.call(o, k); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function fail(name, msg) { var e = new Error(msg); e.name = name; throw e; }
  function strings(x) { return Array.isArray(x) && x.every(function (i) { return typeof i === "string"; }); }

  function emptyStore() { return { v: STORE_VERSION, items: {}, self_checked: {}, done: {} }; }
  function orEmpty(store) { return store === null || store === undefined ? emptyStore() : store; }
  // The store in the outline this page reads: its version, three mappings, and each `done` entry with a hash, a day and its
  // `before` list (and `earlier`, when present, a list of hashes). No store yet is an empty store.
  function storeOk(store) {
    if (store === null || store === undefined) return true;
    if (!isMap(store) || store.v !== STORE_VERSION) return false;
    if (!["items", "self_checked", "done"].every(function (k) { return isMap(store[k]); })) return false;
    var ok = Object.keys(store.done).every(function (k) {
      var d = store.done[k];
      return isMap(d) && typeof d.h === "string" && typeof d.at === "string" && strings(d.before) && (!own(d, "earlier") || strings(d.earlier));
    });
    return ok && Object.keys(store.self_checked).every(function (k) { return isMap(store.self_checked[k]) && typeof store.self_checked[k].h === "string"; });
  }

  /* ---- what a stored value is, for a question of hash h */
  // A check record is read only when it has every field the rule writes (a count of attempts, `counts` and `first_try` as
  // true or false, and `versions`, `tries`, `missed` and `shown`), whatever the lessons would accept; otherwise it is held.
  function whole(r) {
    return typeof r.attempts === "number" && r.attempts >= 0 && r.attempts % 1 === 0 && typeof r.counts === "boolean" &&
      typeof r.first_try === "boolean" && ["versions", "tries", "missed", "shown"].every(function (k) { return own(r, k); });
  }
  function liveRec(r, h) { return isMap(r) && r.h === h && whole(r) && core.shapeOk(r) && core.consistent(r); }
  // "live" (counted by the rule), "held" (a record of this hash that is not live: kept, never read), "stale" (a record of
  // another hash: the question has changed) or null (nothing stored, or a value that is not a record).
  function stateOf(r, h) {
    if (!(isMap(r) && typeof r.h === "string")) return null;
    if (r.h !== h) return "stale";
    return liveRec(r, h) ? "live" : "held";
  }
  function newRec(h, today) {
    var r = core.newRecord(h);
    r.hinted = [];
    r.at = today;
    return r;
  }
  function markAll(r, part) { part.versions.forEach(function (v) { core.markShown(r, v); }); }

  /* ---- "Terminar este negocio": the answers recorded once, in one write */
  function finish(store, bid, bh, parts, answers, today) {
    store = orEmpty(store);
    if (!storeOk(store)) fail("Unreadable", "the check's record cannot be read, so this visit is not saved");
    var done = own(store.done, bid) ? store.done[bid] : null;
    if (done && done.h === bh) fail("Refused", bid + " is already finished for this card");
    var out = clone(store), items = out.items, before = [], touched = [], entry, earlier;
    parts.forEach(function (part) {
      var pid = part.id, h = part.h, r = own(items, pid) ? items[pid] : undefined;
      if (isMap(r) && r.h === h) {
        if (!liveRec(r, h)) return;                              // held: kept exactly as it is
        if (own(answers, pid)) {
          if (!r.counts) markAll(r, part);                       // practice by construction: it can never newly count
          core.applyAnswer(r, "base", !!answers[pid], part.type, false);
          r.at = today;
        }
        touched.push(part);
        return;
      }
      r = items[pid] = newRec(h, today);
      if (own(answers, pid)) { core.applyAnswer(r, "base", !!answers[pid], part.type, false); before.push(pid); }
      touched.push(part);
    });
    touched.forEach(function (part) {
      var r = items[part.id];
      if (!r.counts) markAll(r, part);
    });
    entry = { h: bh, at: today, before: before };
    if (done) {
      earlier = [done.h].concat((done.earlier || []).filter(function (x) { return x !== done.h; }));
      entry.earlier = earlier.filter(function (x) { return x !== bh; });
    }
    out.done[bid] = entry;
    return out;
  }

  // An answer given after "Terminar": recorded as practice. A question whose own text changed since (its record has another
  // hash, or none is there) gets a new record with every version shown and leaves `before`.
  function answerAfterFinish(store, bid, bh, part, version, ok, today) {
    store = orEmpty(store);
    if (!storeOk(store)) fail("Unreadable", "the check's record cannot be read, so this visit is not saved");
    var done = own(store.done, bid) ? store.done[bid] : null;
    if (!done || done.h !== bh) fail("Refused", "nothing is stored before Finish: the page keeps a chosen answer in its memory");
    if (part.versions.indexOf(version) < 0) fail("Refused", part.id + " has no version " + JSON.stringify(version));
    var out = clone(store), pid = part.id, r = own(out.items, pid) ? out.items[pid] : undefined, s = stateOf(r, part.h);
    if (s === "held") fail("Refused", pid + ": the record is not one this page counts, so it is kept as it is");
    if (s !== "live") {
      r = out.items[pid] = newRec(part.h, today);
      markAll(r, part);
      out.done[bid].before = out.done[bid].before.filter(function (x) { return x !== pid; });
    }
    core.applyAnswer(r, version, !!ok, part.type, version !== "base");
    r.at = today;
    return out;
  }

  // What the page may say about one question: {line, at | then}, or null when the store cannot be read. The reference's
  // part_line says when each line is used (held and changed before earlier; unread for a question in `before` with no
  // readable record).
  function partLine(store, bid, bh, part) {
    store = orEmpty(store);
    if (!storeOk(store)) return null;
    var done = own(store.done, bid) ? store.done[bid] : null, raw, s, r, then = null;
    if (done && done.h !== bh) done = null;
    raw = own(store.items, part.id) ? store.items[part.id] : undefined;
    s = stateOf(raw, part.h);
    r = s === "live" ? raw : null;
    if (done && done.before.indexOf(part.id) >= 0) {
      if (s === "held") return { line: "held" };                 // before `earlier`: an answer to it is refused, and the line says why
      if (s === "stale") return { line: "changed" };
      if (done.earlier && done.earlier.length) return { line: "earlier" };
      if (r === null) return { line: "unread" };                // in `before`, so it was answered: never "aún no"
      if (r.counts === true && r.first_try === true) return { line: "used", at: done.at };
      if (r.attempts > 1) then = r.correct ? "right" : "not-right-yet";
      return { line: "answered", then: then };
    }
    if (s === "held") return { line: "held" };
    if (r && (r.attempts || 0) > 0) return { line: "practice" };
    return { line: "not-yet" };
  }

  // The day the learner recorded comparing the written answer of this card (their own report), or null.
  function writtenLine(store, bid, wh) {
    store = orEmpty(store);
    if (!storeOk(store)) return null;
    var e = own(store.self_checked, bid) ? store.self_checked[bid] : null;
    return isMap(e) && e.h === wh ? (typeof e.at === "string" ? e.at : null) : null;
  }
  // The written answer's comparison, recorded once for each card.
  function recordCompared(store, bid, wh, today) {
    store = orEmpty(store);
    if (!storeOk(store)) fail("Unreadable", "the check's record cannot be read, so this visit is not saved");
    var out = clone(store);
    if (writtenLine(out, bid, wh) === null) out.self_checked[bid] = { h: wh, at: today };
    return out;
  }

  // A number as a learner types it: the practice sections' rule, written out again because that script is not loaded here.
  function parseNumber(text) {
    var s = String(text).replace(/−/g, "-").replace(/[$,%\s]/g, "");
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    return Number(s);
  }

  var api = { emptyStore: emptyStore, storeOk: storeOk, finish: finish, answerAfterFinish: answerAfterFinish, partLine: partLine,
    writtenLine: writtenLine, recordCompared: recordCompared, parseNumber: parseNumber };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  var holder = document.getElementById("chk-data");
  if (!holder) return;
  var D = JSON.parse(holder.textContent), S = core.store, KEY = D.key, $ = core.dom.$, $all = core.dom.$all;
  var isIndex = !D.parts;
  var local = emptyStore();            // what a visit holds when the stored value cannot be used
  var HELD = "No se pudo leer su registro anterior de esta verificación, así que esta visita no se guarda. El registro se conserva sin cambios.";
  var OTHER = "Este negocio se terminó en otra pestaña, así que las respuestas elegidas en esta página no se registraron. Aquí se muestra lo que se conserva.";
  var STUCK = "No se eliminó nada. Este navegador tiene un valor en el lugar donde estaría el registro de la verificación, y esta página no puede quitarlo " +
    "por sí sola. \"Olvidar todo\", en la página de progreso, lo elimina junto con todo lo demás que guarda este sitio.";
  var GONE = "El registro de esta verificación se borró en otra pestaña. Esta página volvió al estado anterior a Terminar y se borraron las respuestas elegidas en ella. " +
    "Elija sus respuestas de nuevo.";
  var LINES = {
    held: "No se pudo leer su registro de esta pregunta. Se conserva tal como está, y las nuevas respuestas a ella no se guardan. " +
      "\"Borrar esta verificación\", en la página de índice de la verificación, lo elimina.",
    earlier: "Respondida después de la retroalimentación de una versión anterior.",
    practice: "Respondida después de la retroalimentación, como práctica.",
    "not-yet": "Aún sin responder."
  };

  // The stored value and what this page may do with it: {rec, held}. `rec` is always a store this page can use.
  function look(state) {
    var assessed = state.assessments, r;
    if (assessed === undefined) return { rec: emptyStore(), held: false };
    if (!isMap(assessed)) return { rec: local, held: true };
    r = own(assessed, KEY) ? assessed[KEY] : undefined;
    if (r === undefined || r === null) return { rec: emptyStore(), held: false };
    return storeOk(r) ? { rec: r, held: false } : { rec: local, held: true };
  }
  // Every write: read the record again, change only this page's key, and save. `change` gets the store and returns the new
  // one. Returns {rec, saved}: whether the browser kept it. A store this page cannot read is never written.
  function write(change) {
    var st = S.load(), v = look(st), out = change(v.rec);
    if (v.held) { local = out; return { rec: out, saved: false }; }
    if (!isMap(st.assessments)) st.assessments = {};
    st.assessments[KEY] = out;
    return { rec: out, saved: S.save(st) };
  }

  function toggle(el, yes) { if (el && el.hidden === yes) el.hidden = !yes; }
  function put(el, text, shown) {
    if (!el) return;
    if (el.textContent !== text) el.textContent = text;
    if (shown !== false) toggle(el, !!text);
  }
  function lineText(line, label) {
    if (line.line === "used") return "Usada en un negocio nuevo: justo antes de la retroalimentación, el " + S.niceDate(line.at) + " (" + label + ").";
    if (line.line === "answered") {
      return "Respondida en " + label + ", no justo antes de la retroalimentación." +
        (line.then ? " Luego practicada después de la retroalimentación: " + (line.then === "right" ? "right" : "aún incorrecta") + "." : "");
    }
    if (line.line === "changed") {
      return "Respondida en " + label + " antes de la retroalimentación. Esta pregunta ha cambiado desde entonces, así que esa respuesta no se muestra. " +
        "Puede responderla de nuevo como práctica.";
    }
    if (line.line === "unread") {
      return "Respondida en " + label + " antes de la retroalimentación, pero este navegador no tiene un registro legible de esa respuesta. " +
        "Responderla de nuevo, como práctica, reemplaza lo que está guardado.";
    }
    return LINES[line.line];
  }
  function notes(v) {
    var kept = S.kept();
    put($("[data-held]"), v.held ? HELD : "");
    put($(".p-newer"), kept ? (kept === "newer" ? S.NEWER_LINE : S.UNREADABLE_LINE) : "");
    toggle($(".p-storage"), !S.persistent());
  }

  /* ================================================================== the index */
  if (isIndex) {
    var where = {};
    Object.keys(D.businesses).forEach(function (bid) {
      D.businesses[bid].parts.forEach(function (p) { where[p.id] = { bid: bid, part: p }; });
    });
    var refreshIndex = function () {
      var v = look(S.load()), rec = v.rec;
      notes(v);
      $all("[data-pline]").forEach(function (el) {
        var w = where[el.getAttribute("data-pline")], b = D.businesses[w.bid],
          line = v.held || !(own(rec.done, w.bid) && rec.done[w.bid].h === b.h) ? null : partLine(rec, w.bid, b.h, w.part);
        put(el, line ? lineText(line, b.label) : "");
      });
      $all("[data-bline]").forEach(function (el) {
        var bid = el.getAttribute("data-bline"), b = D.businesses[bid], d = own(rec.done, bid) ? rec.done[bid] : null,
          w = writtenLine(rec, bid, b.wh), t = [];
        if (v.held) { put(el, ""); return; }
        t.push(d ? "Terminado el " + S.niceDate(d.at) + (d.h === b.h ? "." : ", antes de que cambiara la tarjeta de este negocio.") : "Sin terminar.");
        if (w) t.push("Respuesta escrita comparada con la respuesta modelo (su propio informe), " + S.niceDate(w) + ".");
        put(el, t.join(" "));
      });
    };
    S.onChange(refreshIndex);
    S.listen(refreshIndex);
    root.addEventListener("pageshow", refreshIndex);
    var confirmBox = $("[data-clear-confirm]");
    var confirmOpen = function (open) { toggle(confirmBox, open); (open ? $("[data-clear-no]") : $("[data-clear]")).focus(); };
    $("[data-clear]").addEventListener("click", function () { confirmOpen(true); });
    $("[data-clear-no]").addEventListener("click", function () { confirmOpen(false); });
    $("[data-clear-yes]").addEventListener("click", function () {
      var st = S.load(), assessed = st.assessments, saved = true, stuck = assessed !== undefined && !isMap(assessed), said;
      if (isMap(assessed) && own(assessed, KEY)) {
        delete assessed[KEY];
        if (!Object.keys(assessed).length) delete st.assessments;
        saved = S.save(st);
      }
      if (!stuck) local = emptyStore();
      refreshIndex();
      confirmOpen(false);
      said = stuck ? STUCK : saved ? "Se borró el registro de esta verificación." : "Borrado solo para esta visita. Este navegador no puede conservar nada después de que usted salga.";
      put($("[data-note-clear]"), said, true);
    });
    $all("[data-after]").forEach(function (el) { el.hidden = true; });
    $all(".p-static").forEach(function (el) { el.hidden = true; });
    refreshIndex();
    core.ready();
    return;
  }

  /* ================================================================== a business's page */
  var parts = D.parts, box = {}, ui = {}, byId = {}, finishedNow = false;
  parts.forEach(function (p) {
    byId[p.id] = p;
    box[p.id] = document.getElementById(p.id);
    ui[p.id] = { open: false, chosen: false };
  });
  function formOf(pid, vid) { return $('[data-form="' + pid + '"][data-version="' + vid + '"]', box[pid]); }

  // What a form holds: {answered, ok}, or {answered: false, why} when it is incomplete.
  function read(part, vid) {
    var f = formOf(part.id, vid), key = part.k[vid], t = part.type, picked, x, sels, got;
    if (t === "choice") {
      picked = $all("input:checked", f);
      return picked.length ? { answered: true, ok: picked[0].value === key } : { answered: false, why: "Primero elija una respuesta." };
    }
    if (t === "multi") {
      picked = $all("input:checked", f).map(function (i) { return i.value; }).sort();
      return picked.length ? { answered: true, ok: JSON.stringify(picked) === JSON.stringify(key) } : { answered: false, why: "Primero elija una respuesta." };
    }
    if (t === "numeric") {
      x = parseNumber($("[data-numeric]", f).value);
      return x === null ? { answered: false, why: "Type a number, for example 125 or $125.50." }
        : { answered: true, ok: Math.abs(x - key.a) <= 1e-9 + (key.t || 0) };
    }
    sels = $all("select[data-row-select]", f);
    if (sels.some(function (s) { return !s.value; })) return { answered: false, why: "Primero coloque cada fila en un grupo." };
    got = sels.every(function (s) { return key[s.getAttribute("data-row-select")] === s.value; });
    return { answered: true, ok: got };
  }
  function lockForm(f, yes) {
    $all("input,select", f).forEach(function (i) { i.disabled = yes; });
  }
  function clearForm(f) {
    $all("input", f).forEach(function (i) { if (i.type === "text") i.value = ""; else i.checked = false; });
    $all("select", f).forEach(function (s) { s.value = ""; });
    put($("[data-fb]", f), "");
  }
  function say(f, strong, text) {
    var fb = $("[data-fb]", f), p = document.createElement("p"), b = document.createElement("strong");
    p.className = "p-verdict"; p.setAttribute("tabindex", "-1");
    b.textContent = strong; p.appendChild(b);
    if (text) p.appendChild(document.createTextNode(" " + text));
    fb.replaceChildren(p);
    fb.hidden = false;
    p.focus();
  }

  function isDone(rec) { return own(rec.done, D.id) && rec.done[D.id].h === D.h; }
  function count() {
    return parts.filter(function (p) { return read(p, "base").answered; }).length;
  }
  function showCount() {
    if (finishedNow) return;
    var n = count();
    put($("[data-count]"), n === 0 ? "Aún no hay nada respondido" : n + " of " + parts.length + " preguntas respondidas", false);
  }
  // The label of the button that opens a question again, or null when it is not offered: a question left unanswered or
  // changed since; a choose-every-one or a sorting question that did not count.
  function againLabel(part, rec) {
    var raw = own(rec.items, part.id) ? rec.items[part.id] : undefined, s = stateOf(raw, part.h);
    if (s === "held") return null;
    if (s === "live") {
      if ((raw.attempts || 0) === 0) return "Responder esta pregunta";
      return (part.type === "multi" || part.type === "classify") && !raw.counts ? "Intentar esta pregunta de nuevo" : null;
    }
    return "Responder esta pregunta";
  }

  // The page after "Terminar": every line, every answer and its reasoning, and what may still be practiced.
  function showFinished(rec, v) {
    var d = rec.done[D.id], written = writtenLine(rec, D.id, D.wh), list = $("[data-results-list]");
    finishedNow = true;
    $all("[data-after]").forEach(function (el) { el.hidden = false; });
    $all("[data-base-answer],[data-criteria]").forEach(function (el) { el.open = true; });
    toggle($("[data-finish-row]"), false);
    toggle($("[data-confirm]"), false);
    put($("[data-count]"), "Terminado el " + S.niceDate(d.at) + ".", false);
    put($("[data-results-intro]"), "Usted terminó este negocio el " + S.niceDate(d.at) + ". Each question now shows where you stand and its " +
      "razonamiento. Las respuestas que dé a partir de aquí son práctica: se conservan y nunca se muestran como usadas en un negocio nuevo.", false);
    toggle($("[data-results]"), true);
    list.replaceChildren();
    parts.forEach(function (p) {
      var line = partLine(rec, D.id, D.h, p), el = box[p.id], u = ui[p.id], again = againLabel(p, rec), li = document.createElement("li"),
        a = document.createElement("a"), t = document.createElement("span"), f = formOf(p.id, "base"), text = lineText(line, D.label);
      put($("[data-line]", el), text);
      a.setAttribute("href", "#" + p.id); a.textContent = $("h3", el).textContent;
      t.className = "chk-line"; t.textContent = text;
      li.appendChild(a); li.appendChild(t); list.appendChild(li);
      var shown = u.open || u.chosen;
      toggle($("[data-static]", el), !shown);
      toggle(f, shown);
      lockForm(f, !u.open);
      toggle($("[data-check-row]", f), u.open);
      toggle($("[data-again-row]", el), !u.open && !!again);
      if (again) $("[data-again]", el).textContent = again;
    });
    put($("[data-written-line]"), written ? "Respuesta escrita comparada con la respuesta modelo (su propio informe), " + S.niceDate(written) + "." : "", false);
    syncRecord();
    notes(v);
  }
  // The page before "Terminar", or put back to it when the record this page showed is gone (cleared in another tab). A page that
  // had shown the reasoning is put back empty: no answer chosen after the feedback is kept to be recorded as given before it.
  function showBefore(v) {
    var wasFinished = finishedNow;
    finishedNow = false;
    $all("[data-after]").forEach(function (el) { el.hidden = true; });
    toggle($("[data-results]"), false);
    toggle($("[data-finish-row]"), true);
    parts.forEach(function (p) {
      var el = box[p.id], f = formOf(p.id, "base");
      toggle($("[data-static]", el), false);
      toggle(f, true);
      lockForm(f, false);
      toggle($("[data-check-row]", f), false);
      toggle($("[data-again-row]", el), false);
      put($("[data-line]", el), "");
      ui[p.id] = { open: false, chosen: false };
      if (wasFinished) {
        $all("[data-form]", el).forEach(clearForm);
        $all("details", el).forEach(function (d) { d.open = false; });
      }
    });
    put($("[data-written-line]"), "", false);
    syncRecord();
    showCount();
    notes(v);
  }
  function refresh() {
    var v = look(S.load());
    if (isDone(v.rec)) showFinished(v.rec, v);
    else showBefore(v);
  }
  // A change made in another tab, or this page shown again: the page shows what is kept. When that moves it between "before" and
  // "after" Finish, the page says so, and if the control that had focus is gone from the screen, focus goes to what it says.
  function elsewhere() {
    var was = finishedNow, note = $("[data-note]"), f;
    refresh();
    if (finishedNow === was) return;
    put(note, was ? GONE : OTHER);
    f = $(":focus");
    if (!f || f.disabled || f.offsetParent === null) note.focus();
  }

  /* ---- Finish */
  function doFinish() {
    var answers = {}, w;
    parts.forEach(function (p) { var s = read(p, "base"); if (s.answered) answers[p.id] = s.ok; });
    try { w = write(function (rec) { return finish(rec, D.id, D.h, parts, answers, S.now()); }); }
    catch (e) {
      if (e.name !== "Refused") throw e;
      put($("[data-note]"), OTHER);
      refresh();
      return;
    }
    parts.forEach(function (p) { ui[p.id].chosen = true; ui[p.id].open = false; });
    put($("[data-note]"), "");
    refresh();
    $("#results").scrollIntoView();                          // below the sticky header (the page's scroll margin)
    $("#results-h").focus({ preventScroll: true });
  }
  $("[data-finish]").addEventListener("click", function () {
    var n = parts.length - count();
    if (n === 0) { doFinish(); return; }
    put($("[data-confirm-text]"), n + " of " + parts.length + " questions " + (n === 1 ? "has" : "have") + " respuesta completa. Si termina ahora, " +
      (n === 1 ? "it is" : "están") + " con " + (n === 1 ? "its" : "their") + " razonamiento, y lo que responda después es práctica.", true);
    toggle($("[data-confirm]"), true);
    $("[data-finish-no]").focus();
  });
  $("[data-finish-yes]").addEventListener("click", doFinish);
  $("[data-finish-no]").addEventListener("click", function () { toggle($("[data-confirm]"), false); $("[data-finish]").focus(); });

  /* ---- practice after Finish */
  function practice(part, vid) {
    var f = formOf(part.id, vid), s = read(part, vid), w;
    if (!s.answered) { say(f, s.why); return; }
    try { w = write(function (rec) { return answerAfterFinish(rec, D.id, D.h, part, vid, s.ok, S.now()); }); }
    catch (e) {
      if (e.name !== "Refused") throw e;
      say(f, "Esta respuesta no se registró.", "El registro cambió en otra pestaña o no se puede cambiar aquí. Recargue la página para ver lo que se conserva.");
      return;
    }
    if (vid === "base") ui[part.id].open = !s.ok && againLabel(part, w.rec) !== null;
    if (vid === "base" && !ui[part.id].open) lockForm(f, true);
    $all("[data-version-answer]", box[part.id]).forEach(function (d) { if (vid !== "base") d.open = true; });
    say(f, s.ok ? "Correcto." : "Incorrecto.", "Esta respuesta es práctica: se conserva y no se muestra como usada en un negocio nuevo." +
      (w.saved ? "" : " Este navegador no la está guardando."));
    ui[part.id].chosen = true;
    refresh();
    $("[data-fb] p", f).focus();
  }
  parts.forEach(function (p) {
    var el = box[p.id];
    $all("[data-check]", el).forEach(function (btn) {
      btn.addEventListener("click", function () { practice(p, btn.closest("[data-form]").getAttribute("data-version")); });
    });
    $("[data-again]", el).addEventListener("click", function () {
      var f = formOf(p.id, "base");
      clearForm(f);
      ui[p.id].open = true;
      ui[p.id].chosen = true;
      refresh();
      $("input,select", f).focus();
    });
    el.addEventListener("change", showCount);
    el.addEventListener("input", showCount);
  });

  /* ---- the written answer's comparison (typed text is never kept) */
  var text = $("#written-text"), recordBtn = $("[data-record]");
  function syncRecord() { recordBtn.disabled = !(finishedNow && text.value.trim()); }
  text.addEventListener("input", syncRecord);
  recordBtn.addEventListener("click", function () {
    syncRecord();
    if (recordBtn.disabled) return;
    var w = write(function (rec) { return recordCompared(rec, D.id, D.wh, S.now()); });
    put($("[data-written-line]"), "Respuesta escrita comparada con la respuesta modelo (su propio informe), " + S.niceDate(writtenLine(w.rec, D.id, D.wh)) + "." +
      (w.saved ? "" : " Este navegador no la está guardando."), false);
  });

  S.onChange(elsewhere);
  S.listen(elsewhere);
  root.addEventListener("pageshow", elsewhere);
  // Leaving the page empties what was typed or chosen, so Back (the browser's cache of the page) never shows it again.
  root.addEventListener("pagehide", function () {
    text.value = "";
    parts.forEach(function (p) { $all("[data-form]", box[p.id]).forEach(clearForm); });
  });

  // Until the business is finished the question's words are in its controls, so the copy for a visitor without scripts goes.
  $all("[data-static]").forEach(function (el) { el.hidden = true; });
  $all("[data-after]").forEach(function (el) { el.hidden = true; });
  $all(".p-static").forEach(function (el) { el.hidden = true; });
  refresh();
  core.ready();
})(typeof window !== "undefined" ? window : this);
