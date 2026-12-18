/* The shared part of the learning engine's script: the evidence rule, the record and its storage, and the namespace IBR
   that the other scripts of a page read them from.
   Plain JavaScript, no libraries, a classic script (no modules), served as a same-site file (assets/core.js) before the
   scripts of the page's own feature (simcore.js and practice.js on a lesson, records.js and workspace.js on the progress
   page). Nothing here makes a network request; progress lives in this browser's localStorage only.

   The pure functions are exported under Node for the parity tests, which compare them with the Python references in
   practice.py and records.py. In a browser everything is on window.IBR: the pure functions directly, the record's storage
   as IBR.store, and the small DOM helpers as IBR.dom. The money, the models and the goals are in simcore.js. */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------------ records and evidence */
  // An item's stored record: {h, r, attempts, correct, counts, first_try, first, versions: {id: {n, ok}}, tries: {id: n},
  // missed: [ids], shown: [ids], at}.
  //   r               the version of the evidence rule the record was started under. It is not in the item's hash (the hash
  //                   has its own frozen rule number), so changing the rule never makes a record look like a changed question;
  //                   at: the day of the last answer, as YYYY-MM-DD.
  //   versions[id].n  the attempts at a version that "Empezar esta pregunta de nuevo" resets (what the page shows);
  //   tries[id]       the attempts ever made at a version, which nothing but clearing the lesson resets;
  //   missed          versions that have had a wrong attempt; shown: versions whose reasoning was shown;
  //   first           the version the learner attempted first; counts: an answer that counts as evidence.
  var RULE_VERSION = 3;
  function newRecord(h) {
    return { h: h, r: RULE_VERSION, attempts: 0, correct: false, counts: false, first_try: false, first: null, versions: {}, tries: {},
      missed: [], shown: [], at: null };
  }
  function versionOf(r, vid) {
    if (!r.versions[vid]) r.versions[vid] = { n: 0, ok: false };
    return r.versions[vid];
  }
  // An answer at version `vid` counts as evidence only when it is right and (1) that version's reasoning was never
  // shown; (2) it is the first attempt ever at the version, or, for a multi or a classify, the second when the first
  // was answered with the count-only verdict (anything more shown marks the version shown); (3) no other version of
  // the item was answered wrongly or had its reasoning shown before, unless this version is `fresh` (a numeric version,
  // or a choice variant marked distinct). first_try is set when an answer counts at the version tried first, on its
  // first attempt. The Python reference is practice.apply_answer.
  function applyAnswer(r, vid, ok, type, fresh) {
    var ver = versionOf(r, vid), before = r.tries[vid] || 0;
    if (r.first === null || r.first === undefined) r.first = vid;
    r.attempts++; ver.n++;
    r.tries[vid] = before + 1;
    if (ok) {
      ver.ok = true; r.correct = true;
      var others = r.missed.concat(r.shown).filter(function (x) { return x !== vid; });
      var allowed = type === "multi" || type === "classify" ? 2 : 1;
      if (r.shown.indexOf(vid) < 0 && before + 1 <= allowed && (fresh || !others.length)) {
        r.counts = true;
        if (before === 0 && r.first === vid) r.first_try = true;
      }
    } else if (r.missed.indexOf(vid) < 0) { r.missed.push(vid); r.missed.sort(); }
    return r;
  }
  function markShown(r, vid) {
    if (r.shown.indexOf(vid) < 0) { r.shown.push(vid); r.shown.sort(); }
    return r;
  }
  // Starting a question again clears the resettable attempts at that version, not the tally of tries, the missed
  // versions, the mark that its reasoning was shown or the version tried first.
  function restartVersion(r, vid) {
    r.versions[vid] = { n: 0, ok: false };
    r.correct = Object.keys(r.versions).some(function (k) { return r.versions[k].ok; });
    return r;
  }

  // A record's shape: missed and shown lists of strings, tries and versions objects (a missing field is no fault).
  function isObject(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function isStrings(x) { return Array.isArray(x) && x.every(function (i) { return typeof i === "string"; }); }
  // Checked down to each entry (a whole tally; {n whole, ok boolean if any}): a tampered entry is never read, nor thrown on.
  function isCount(x) { return typeof x === "number" && isFinite(x) && x >= 0 && Math.floor(x) === x; }
  function eachValue(o, ok) { return Object.keys(o).every(function (k) { return ok(o[k]); }); }
  // A record written under a later evidence rule than this page's: kept as it is and not counted here, as a newer schema is.
  function newerRule(r) { return isObject(r) && typeof r.r === "number" && r.r > RULE_VERSION; }
  // What this rule could have written: not a newer rule; first_try implies counts; a counted record is correct, answered,
  // and has a version answered right, tried, and neither shown nor hinted (a counted version offers neither).
  function consistent(r) {
    if (newerRule(r) || (r.first_try === true && r.counts !== true)) return false;
    if (r.counts !== true) return true;
    var t = isObject(r.tries) ? r.tries : {}, vs = isObject(r.versions) ? r.versions : {};
    var off = [].concat(isStrings(r.shown) ? r.shown : [], isStrings(r.hinted) ? r.hinted : []);
    return r.correct === true && typeof r.attempts === "number" && r.attempts >= 1 && Object.keys(vs).some(function (v) {
      return isObject(vs[v]) && vs[v].ok === true && off.indexOf(v) < 0 && typeof t[v] === "number" && t[v] >= 1;
    });
  }
  function shapeOk(r) {
    return isObject(r) && (r.missed === undefined || isStrings(r.missed)) && (r.shown === undefined || isStrings(r.shown)) &&
      (r.tries === undefined || (isObject(r.tries) && eachValue(r.tries, isCount))) &&
      (r.versions === undefined || (isObject(r.versions) && eachValue(r.versions, function (v) {
        return isObject(v) && isCount(v.n) && (v.ok === undefined || typeof v.ok === "boolean");
      })));
  }
  // A record is used and counted only when its hash is the item's, its shape is sound and the rule could have written it.
  function live(store, meta, id) {
    var r = store && store[id];
    return r && typeof r === "object" && r.h === meta.hashes[id] && shapeOk(r) && consistent(r) ? r : null;
  }
  // A record of the item's own hash that is not live is held: kept as it is, never counted, never written over, never
  // removed by the page. Only a record whose hash differs (its question changed) is removed.
  function held(store, meta, id) {
    var r = store && store[id];
    return isObject(r) && typeof r.h === "string" && r.h === meta.hashes[id] && !live(store, meta, id) ? r : null;
  }
  // rec: a lesson's stored record; meta: {hashes, tracked, evidence}. A record whose hash differs does not count. Every
  // count the learner is shown comes from this one function.
  function evidenceOf(rec, meta) {
    rec = rec || {};
    var ev = meta.evidence, tr = meta.tracked, i, r, id, k;
    var res = { items: { done: 0, total: ev.items.length, first: 0 }, tasks: { done: 0, total: ev.tasks.length },
      answered: 0, correct: 0, questions: tr.items.length, predicted: 0, predictions: tr.predictions.length,
      tasksAll: 0, tasksAllTotal: tr.tasks.length, transfer: { done: 0, total: tr.transfer.length },
      self: { done: 0, total: tr.self_checked.length }, stale: 0, held: 0, newer: 0 };
    for (i = 0; i < ev.items.length; i++) {
      r = live(rec.items, meta, ev.items[i]);
      if (r && r.counts) { res.items.done++; if (r.first_try) res.items.first++; }
    }
    for (i = 0; i < ev.tasks.length; i++) if (live(rec.tasks, meta, ev.tasks[i])) res.tasks.done++;
    for (i = 0; i < tr.items.length; i++) {
      r = live(rec.items, meta, tr.items[i]);
      if (r && r.attempts > 0) res.answered++;
      if (r && r.correct) res.correct++;
    }
    for (i = 0; i < tr.predictions.length; i++) {
      r = live(rec.items, meta, tr.predictions[i]);
      if (r && r.predicted) res.predicted++;
    }
    for (i = 0; i < tr.tasks.length; i++) if (live(rec.tasks, meta, tr.tasks[i])) res.tasksAll++;
    for (i = 0; i < tr.transfer.length; i++) if (live(rec.transfer, meta, tr.transfer[i])) res.transfer.done++;
    for (i = 0; i < tr.self_checked.length; i++) if (live(rec.self_checked, meta, tr.self_checked[i])) res.self.done++;
    ["items", "tasks", "transfer", "self_checked"].forEach(function (key) {
      var store = rec[key];
      if (store && typeof store === "object") for (id in store) {
        if (!Object.prototype.hasOwnProperty.call(store, id) || live(store, meta, id)) continue;
        if (!held(store, meta, id)) res.stale++;
        else if (newerRule(store[id])) res.newer++;
        else res.held++;
      }
    });
    res.practiced = res.answered > 0;
    res.met = res.items.done === res.items.total && res.tasks.done === res.tasks.total;
    return res;
  }

  function plural(n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); }

  // The lines the panel and the progress page show after "Abierta" and "Llegó al final", from one evidenceOf result.
  // `pageOnly` is true when this browser is not saving the practice: the counts are then labelled "solo en esta página".
  function countRows(e, meta, pageOnly) {
    var rows = [], tag = pageOnly ? " (solo en esta página)" : "";
    rows.push(["Practicada" + tag, e.practiced ? e.answered + " of " + plural(e.questions, "question") + " answered" : "Aún no"]);
    rows.push(["Preguntas contadas como evidencia de comprensión" + tag, e.items.done + " of " + e.items.total]);
    rows.push(["Respondidas correctamente al primer intento" + tag, e.items.first + " of " + e.items.total]);
    if (e.predictions) rows.push(["Predicciones hechas (sin calificar)" + tag, e.predicted + " of " + e.predictions]);
    if (e.tasks.total) rows.push(["Tareas de simulación alcanzadas" + tag, e.tasks.done + " of " + e.tasks.total]);
    if (e.transfer.total || e.self.total) {
      var bits = [];
      if (e.transfer.total) bits.push("sus propias cifras conciliadas: " + e.transfer.done + " of " + e.transfer.total);
      if (e.self.total) bits.push("respuestas escritas comparadas con los criterios: " + e.self.done + " of " + e.self.total);
      rows.push(["Aplicado a su propio negocio (autoinformado)" + tag, bits.join("; ") + ". This is your own report and is never counted as evidence of understanding."]);
    }
    if (e.stale) rows.push(["Guardado para una pregunta que ha cambiado", plural(e.stale, "record") + " ya no coinciden, por lo que " + (e.stale === 1 ? "it does" : "no se cuentan") + ""]);
    if (e.newer) rows.push(["Guardado por una versión más reciente de este sitio", plural(e.newer, "record") + " se conservan tal como " + (e.newer === 1 ? "it is" : "están") + ", sin contarse en esta página"]);
    if (e.held) rows.push(["Guardado pero no contado", plural(e.held, "record") + " que la regla de esta página no pudo haber escrito, se conservan tal como " + (e.held === 1 ? "it is" : "están") + " y no se cuentan"]);
    rows.push(["Evidencia de comprensión", (e.met ? "Reached. " : "Aún no alcanzada. ") + meta.evidence.rule]);
    return rows;
  }

  // The no-script answers are hidden by the script itself, not only by the stylesheet, so that what is recorded never
  // depends on the stylesheet having loaded: an answer that was opened and read cannot sit beside a live control.
  function hideStatic(doc) {
    var els = doc.querySelectorAll(".p-static"), i;
    for (i = 0; i < els.length; i++) els[i].hidden = true;
  }


  /* ------------------------------------------------------------------ the record (schema 4) and the move to it */
  // Dates are days, YYYY-MM-DD. migrate(value, today, zone: ms -> learner's day, UTC if absent) is pure and returns {ok,
  // aside} or {bad: "newer" | "unreadable"}; its reference is records.migrate (fixtures: tests/fixtures/records).
  var SCHEMA = 4, MAX_DEPTH = 64;
  var ID = /^[A-Za-z0-9][A-Za-z0-9:\/_.-]{0,79}$/;
  var STAMP = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})(\.[0-9]{3})?Z$/;
  // The fields a migrated record keeps (the shape the import checks name); anything else an older page stored is left out.
  var KEEP = { lesson: ["set", "opened", "reached_end", "items", "tasks", "transfer", "self_checked"],
    answer: ["h", "r", "attempts", "correct", "counts", "first_try", "first", "versions", "tries", "missed", "shown", "hinted", "at",
      "predicted", "seen"], block: ["h", "at"], version: ["n", "ok"] };
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function prune(o, keys) { Object.keys(o).forEach(function (k) { if (keys.indexOf(k) < 0) delete o[k]; }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(y, m, d) { return y + "-" + pad(m) + "-" + pad(d); }
  function utcDay(ms) { var d = new Date(ms); return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  function validDate(s) {
    var m = typeof s === "string" && /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(s);
    if (!m || m[1] < 2000 || m[1] > 2999) return false;
    var d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3];
  }
  function dayAfter(s) { return utcDay(Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10) + 1)); }
  // A review entry the schedule can read: a hash, a whole box from 1 to 5 and a due day. An entry of a question's own hash that is
  // not this is held wherever it is met: never scheduled, never written over.
  function entryOk(e) {
    return isObject(e) && typeof e.h === "string" && typeof e.box === "number" && Math.floor(e.box) === e.box && e.box >= 1 && e.box <= 5 &&
      validDate(e.due);
  }
  // review[id] after one answer, or undefined to leave it (reference: lesson_page_write). `old`: stored; `h`: the hash; `was`:
  // the answer record before ({counted, inReview, at}); `r` after; `ok`: right. First counting starts the schedule; a wrong
  // answer with no entry starts one; a question in review with no entry gets the one it would have had; a misshapen entry
  // is never written over.
  function reviewWrite(old, h, was, r, ok) {
    var day = r.at, own = isObject(old) && old.h === h, e = own ? old : null, a = validDate(was.at) ? was.at : null;
    function entry(due, last, hist) { return { h: h, box: 1, due: due, last: last, hist: hist, retained: null }; }
    if (own && !entryOk(old)) return undefined;
    if (!e && was.inReview) e = entry(a ? dayAfter(a) : day, a, []);
    if (r.counts && !was.counted) e = entry(dayAfter(day), day, [[day, "c"]]);
    else if (!e && !ok) e = entry(dayAfter(day), day, [[day, "w"]]);
    return e && JSON.stringify(e) !== JSON.stringify(old) ? e : undefined;
  }
  // Deeper than any record this site writes: refused before it is read, so neither language runs out of stack on it.
  function tooDeep(x) {
    var st = [[x, 1]], e, k;
    while (st.length) {
      e = st.pop();
      if (e[1] > MAX_DEPTH) return true;
      if (e[0] && typeof e[0] === "object") for (k in e[0]) if (has(e[0], k)) st.push([e[0][k], e[1] + 1]);
    }
    return false;
  }
  // An older page's UTC timestamp becomes the learner's day of that instant; a value starting with a day keeps it; others
  // are removed. A day after today (a clock ahead, a move west) becomes today.
  function toDay(o, k, today, zone) {
    if (!has(o, k) || o[k] === null) return;
    var v = o[k], m = typeof v === "string" && STAMP.exec(v), d = typeof v === "string" ? v.slice(0, 10) : "";
    if (m && validDate(d) && +m[4] < 24 && +m[5] < 60 && +m[6] < 60) d = zone(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6], m[7] ? +m[7].slice(1) : 0));
    if (validDate(d)) o[k] = d > today ? today : d; else delete o[k];
  }
  var STORES = ["modules", "review", "labs", "experiences", "projects", "prefs", "dismissed", "placement"];

  function migrate(x, today, zone) {
    zone = zone || utcDay;
    var s = isObject(x) ? x.schema : undefined;
    if (typeof s !== "number") return { bad: "unreadable" };
    if (s > SCHEMA) return { bad: "newer" };
    var out = clone(x), L, r, aside = [];
    if (s === SCHEMA) {          // already schema 4: only its outline is checked; a part of the wrong kind is set aside
      if (!isObject(out.lessons)) return { bad: "unreadable" };
      ["created", "imported"].concat(STORES, "goals").forEach(function (k) {
        if (has(out, k) && !(k === "goals" ? Array.isArray(out[k]) : k === "created" || k === "imported" ? typeof out[k] === "string" : isObject(out[k]))) {
          aside.push(k); delete out[k];
        }
      });
      out.schema = SCHEMA;
      return aside.length ? { ok: out, aside: aside } : { ok: out };
    }
    if ((s !== 1 && s !== 2 && s !== 3) || !isObject(x.lessons)) return { bad: "unreadable" };
    out = { schema: SCHEMA, created: today, lessons: clone(x.lessons), modules: {}, review: {}, labs: {}, experiences: {},
      projects: {}, prefs: {}, goals: [], dismissed: {}, placement: {} };
    // in a fixed order, so that when two lessons hold the same question id, the first lesson's review entry is the one kept
    Object.keys(out.lessons).sort().forEach(function (ref) {
      L = out.lessons[ref];
      if (!isObject(L)) return;
      prune(L, KEEP.lesson);
      toDay(L, "opened", today, zone); toDay(L, "reached_end", today, zone);
      if (isObject(L.items)) Object.keys(L.items).forEach(function (id) {
        r = L.items[id];
        if (!isObject(r)) return;
        prune(r, KEEP.answer);
        if (isObject(r.versions)) Object.keys(r.versions).forEach(function (v) { if (isObject(r.versions[v])) prune(r.versions[v], KEEP.version); });
        toDay(r, "at", today, zone); toDay(r, "seen", today, zone);
        r.r = RULE_VERSION;
        if (r.counts === true && typeof r.h === "string" && ID.test(id) && ID.test(ref) && !has(out.review, id)) {
          out.review[id] = { h: r.h, box: 1, due: r.at && dayAfter(r.at) > today ? dayAfter(r.at) : today, last: r.at || null,
            hist: [], retained: null };
        }
      });
      ["tasks", "transfer", "self_checked"].forEach(function (k) {
        if (!isObject(L[k])) return;
        Object.keys(L[k]).forEach(function (id) {
          var v = L[k][id];
          if (typeof v === "string") { var o = { at: v }; toDay(o, "at", today, zone); if (o.at) L[k][id] = o.at; else delete L[k][id]; }
          else if (isObject(v)) { prune(v, KEEP.block); toDay(v, "at", today, zone); }
        });
      });
    });
    return { ok: out };
  }

  // Read to the end (python: recommend.py): reached_end (one page) or modules[ref].done (every step); the earlier day.
  function ended(st, ref) {
    var a = (st.lessons[ref] || {}).reached_end, b = ((st.modules || {})[ref] || {}).done;
    a = validDate(a) && a; b = validDate(b) && b;
    return a && b ? (a < b ? a : b) : a || b || null;
  }
  // After a second miss (recommend.py; tries outlive a restart): the lines with an idea no question of which counts.
  function pre(r, ls, lines) {
    var m = r && r.missed || [], v = r && r.versions || {}, t = r && r.tries || {};
    return m.length > 1 || m.some(function (k) { return t[k] > 1 && !(v[k] || {}).ok; }) ? lines.filter(function (p) {
      return p.c.some(function (qs) { return qs.length && !qs.some(function (q) { var e = ((ls[q[0]] || {}).items || {})[q[1]]; return e && e.h === q[2] && e.counts === true; }); });
    }) : [];
  }

  var api = { evidenceOf: evidenceOf, countRows: countRows, newRecord: newRecord, applyAnswer: applyAnswer, markShown: markShown, ended: ended, pre: pre,
    restartVersion: restartVersion, shapeOk: shapeOk, consistent: consistent, newerRule: newerRule, held: held, hideStatic: hideStatic, migrate: migrate,
    validDate: validDate, dayAfter: dayAfter, entryOk: entryOk, reviewWrite: reviewWrite, utcDay: utcDay, ymd: ymd, tooDeep: tooDeep, KEEP: KEEP,
    RULE_VERSION: RULE_VERSION, SCHEMA: SCHEMA, ID: ID, plural: plural, live: live };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  /* ------------------------------------------------------------------ storage */
  // The day, as YYYY-MM-DD in the learner's own time zone. Every date this script writes or compares comes from this one
  // function. A test can supply its own before this script runs (window.IBR = {today: function () {...}}).
  var IBR = root.IBR = root.IBR || {};
  if (typeof IBR.today !== "function") IBR.today = function () { return localDay(new Date()); };
  // The learner's own day of an instant (a Date, or milliseconds), in this browser's time zone.
  function localDay(t) { var d = new Date(+t); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  var KEY = "ibr-learning", ASIDE = "ibr-learning-aside";
  function newState() { return { schema: SCHEMA, created: IBR.today(), lessons: {} }; }
  var mem = newState();
  var persistent = true;       // false once this browser refuses a read or a write: then state stays in memory
  var kept = null;             // "newer" or "unreadable" when the stored value must be left as it is: then nothing is written
  var listeners = [];
  var NEWER_LINE = "Este navegador contiene registros de práctica de una versión más reciente de este sitio. Esta página los deja como están, por lo que lo que usted haga aquí no se recordará.";
  var UNREADABLE_LINE = "Este navegador contiene registros de práctica que esta página no puede leer. Esta página los deja como están, por lo que lo que usted haga aquí no se recordará.";
  var ASIDE_LINE = "Esta página no pudo leer una parte de lo que contenía este navegador, así que se dejó aparte y no se usa: ";

  function notifyStorage() { for (var i = 0; i < listeners.length; i++) listeners[i](persistent, kept); }

  // Schemas 1 to 4 are read and moved to 4 (records of an older rule no longer match and are dropped with a notice); a
  // higher schema or an unreadable value is "newer" or "unreadable", never overwritten. `moved`: write it back.
  function readStored(raw) {
    var x, r;
    try { x = JSON.parse(raw); } catch (e) { return { bad: "unreadable" }; }
    if (tooDeep(x)) return { bad: "unreadable" };
    r = migrate(x, IBR.today(), localDay);
    if (r.ok) r.moved = x.schema !== SCHEMA || !!r.aside;
    return r;
  }

  // When this browser cannot keep records (storage blocked or refused, or a newer record to leave alone), state stays
  // in memory, and in sessionStorage where that works, so that a miss survives a reload for the rest of the session.
  var sessionLoaded = false;
  function memoryOnly() { return !persistent || !!kept; }
  function loadSession() {
    if (!sessionLoaded) {
      sessionLoaded = true;
      try {
        var raw = window.sessionStorage.getItem(KEY), r = raw ? readStored(raw) : null;
        if (r && r.ok) mem = r.ok;
      } catch (e) { /* no session storage either: the state is in memory only */ }
    }
    return mem;
  }
  function saveSession(state) {
    try { window.sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* in memory only */ }
  }

  function load() {
    if (memoryOnly()) return loadSession();
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); }
    catch (e) { persistent = false; notifyStorage(); return loadSession(); }
    if (raw === null || raw === undefined) { mem = newState(); return mem; }
    var r = readStored(raw);
    if (r.bad) { kept = r.bad; mem = newState(); notifyStorage(); return loadSession(); }
    mem = r.ok;
    // a part of the wrong kind is kept, unchanged, under a second key before the record is written without it; a later one
    // is kept beside the earlier ones (the key then holds a list of the stored values, each as it was)
    if (r.aside) {
      try {
        var had = asideValues();
        if (had.indexOf(raw) < 0) window.localStorage.setItem(ASIDE, had.length ? JSON.stringify(had.concat(raw)) : raw);
      } catch (e) { /* written below or not at all */ }
    }
    if (r.moved) save(mem);      // an older record is written back as schema 4 as soon as it has been read
    return mem;
  }

  // Returns whether the record was kept by this browser (false when it is held on this page only).
  function save(state) {
    mem = state;
    if (memoryOnly()) { saveSession(state); return false; }
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { persistent = false; notifyStorage(); saveSession(state); return false; }
  }

  // The values set aside, each as it was: the second key holds one, or a list once there are two (a value is an object).
  function asideValues() {
    var t = null, x;
    try { t = window.localStorage.getItem(ASIDE); } catch (e) { return []; }
    if (t === null) return [];
    try { x = JSON.parse(t); } catch (e) { return [t]; }
    return Array.isArray(x) && x.every(function (v) { return typeof v === "string"; }) ? x : [t];
  }
  // What this page cannot use, unchanged: the stored value if newer or unreadable, else the values set aside; or null.
  function raw() {
    if (!kept) { var a = asideValues(); return a.length ? a.join("\n") : null; }
    try { return window.localStorage.getItem(KEY); } catch (e) { return null; }
  }

  // Another tab of this site changed the record: the page shows it again.
  function onChange(fn) {
    window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) fn(e); });
  }

  function forgetAll() {
    mem = newState();
    kept = null;
    try { window.sessionStorage.removeItem(KEY); } catch (e) { /* nothing kept there */ }
    if (persistent) { try { window.localStorage.removeItem(KEY); window.localStorage.removeItem(ASIDE); } catch (e) { persistent = false; } }
    notifyStorage();
  }

  // Forget one lesson: its record, the review entries of its questions, and its place in the steps.
  function forgetLesson(ref) {
    var st = load(), L = st.lessons[ref];
    if (L && isObject(L.items) && isObject(st.review)) Object.keys(L.items).forEach(function (id) { delete st.review[id]; });
    delete st.lessons[ref];
    if (isObject(st.modules)) delete st.modules[ref];
    save(st);
  }

  function now() { return IBR.today(); }

  function lessonRec(state, ref, set) {
    var L = state.lessons[ref];
    if (!L || typeof L !== "object") L = state.lessons[ref] = {};
    L.set = set;
    ["items", "tasks", "transfer", "self_checked"].forEach(function (k) {
      if (!L[k] || typeof L[k] !== "object") L[k] = {};
    });
    delete L.blocks;
    return L;
  }

  // A stored day as the learner reads it ("December 7, 2026"). The parts are read as a local date, so no time zone moves it.
  function niceDate(day) {
    if (!day) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
    if (!m) return String(day).slice(0, 10);
    try { return new Date(+m[1], m[2] - 1, +m[3]).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }); }
    catch (e) { return String(day).slice(0, 10); }
  }

  /* ------------------------------------------------------------------ small helpers */
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }
  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function show(el, yes) { if (el) el.hidden = !yes; }

  // Called by the script of a page once the page is set up: only now do the practice controls show and the no-script
  // answers hide.
  function ready() {
    hideStatic(document);
    var el = document.documentElement;
    if (!/(^| )learn-ready( |$)/.test(el.className)) el.className += " learn-ready";
  }

  Object.keys(api).forEach(function (k) { IBR[k] = api[k]; });
  IBR.store = { load: load, save: save, forgetAll: forgetAll, forgetLesson: forgetLesson, memoryOnly: memoryOnly, now: now, lessonRec: lessonRec,
    niceDate: niceDate, persistent: function () { return persistent; }, kept: function () { return kept; },
    listen: function (fn) { listeners.push(fn); }, NEWER_LINE: NEWER_LINE, UNREADABLE_LINE: UNREADABLE_LINE, ASIDE_LINE: ASIDE_LINE,
    raw: raw, asideValues: asideValues, onChange: onChange, localDay: localDay };
  IBR.dom = { $: $, $all: $all, on: on, escapeHtml: escapeHtml, show: show };
  IBR.ready = ready;
})(typeof window !== "undefined" ? window : this);
