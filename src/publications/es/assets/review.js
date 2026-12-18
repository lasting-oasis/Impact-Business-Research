/* Spaced review: which practiced questions are due, how they are grouped, what a review answer does to the schedule, and the
   sentences the learner reads about it. A classic script (assets/review.js) loaded after core.js, only by the Practice page.
   Nothing here reads the clock, the storage or the page, makes a request or changes its arguments: every function takes the
   day and the record it works on. The Python reference is review_select.py, whose docstrings give the rules; the shared
   fixtures hold the cases both must answer the same. Under Node the functions are exported for the parity test. */
(function (root) {
  "use strict";
  var C = typeof module !== "undefined" && module.exports ? require("./core.js") : root.IBR;
  if (!C || !C.live) return;       // core.js did not load: the page stays as it is with scripts off

  var INTERVALS = [1, 3, 7, 16, 35], CAP = 10, HIST_KEEP = 10, RETENTION_DAYS = 7;
  var UNTRIED = "untried", NOT_IN_REVIEW = "not-in-review", CHANGED_HASH = "changed-hash", NEWER_RULE = "newer-rule",
    HELD = "held", SCHEDULED = "scheduled", DUE = "due";
  var MONTHS = ["enero", "febrero", "marzo", "abril", "May", "junio", "julio", "agosto", "septiembre", "octubre",
    "noviembre", "diciembre"];

  function isObject(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }      // text, character by character, with no locale

  /* ------------------------------------------------------------------ days */
  function utc(day) { return Date.UTC(+day.slice(0, 4), day.slice(5, 7) - 1, +day.slice(8, 10)); }
  function addDays(day, n) { return C.utcDay(utc(day) + n * 864e5); }
  function daysBetween(earlier, later) { return Math.round((utc(later) - utc(earlier)) / 864e5); }
  // The day as IBR.store.niceDate writes it (December 3, 2026), without asking the browser for a locale.
  function niceDay(day) { return MONTHS[+day.slice(5, 7) - 1] + " " + (+day.slice(8, 10)) + ", " + (+day.slice(0, 4)); }

  /* ------------------------------------------------------------------ the graph */
  // {related: {id: {id: true}}, parent: {id: id}} from the concept list; `related` is read both ways, `requires` not at all.
  function conceptIndex(concepts) {
    var rel = Object.create(null), parent = Object.create(null);
    concepts.forEach(function (c) {
      if (!rel[c.id]) rel[c.id] = Object.create(null);
      (c.related || []).forEach(function (o) {
        rel[c.id][o] = true;
        if (!rel[o]) rel[o] = Object.create(null);
        rel[o][c.id] = true;
      });
      if (c.parent) parent[c.id] = c.parent;
    });
    return { related: rel, parent: parent };
  }
  function conceptsRelated(x, y, g) {
    if (x === y || (g.related[x] && g.related[x][y])) return true;
    var px = g.parent[x], py = g.parent[y];
    return (px !== undefined && px === py) || px === y || py === x;
  }
  function related(a, b, g) {
    if (a.concepts.length && b.concepts.length) {
      return a.concepts.some(function (x) { return b.concepts.some(function (y) { return conceptsRelated(x, y, g); }); });
    }
    return a.module === b.module;
  }

  /* ------------------------------------------------------------------ one question's place in review */
  // The entry a question in review has when none of its current form is stored: box 1, due the day after its last answer.
  function derivedEntry(h, at, today) {
    at = C.validDate(at) ? at : null;
    return { h: h, box: 1, due: at ? addDays(at, 1) : today, last: at, hist: [], retained: null };
  }
  // {status, entry} of one index row: `entry` is the stored one or else derivedEntry's. Never written here.
  function itemStatus(row, record, today) {
    var id = row.item, lesson = ((record || {}).lessons || {})[row.module];
    var store = isObject(lesson) && isObject(lesson.items) ? lesson.items : {};
    var rec = store[id], meta = { hashes: {} }, rv = (record || {}).review;
    meta.hashes[id] = row.hash;
    var stored = isObject(rv) ? rv[id] : undefined;
    if (isObject(rec) && rec.h !== row.hash) return { status: CHANGED_HASH, entry: null };
    if (isObject(rec) && C.held(store, meta, id)) return { status: C.newerRule(rec) ? NEWER_RULE : HELD, entry: null };
    var own = isObject(stored) && stored.h === row.hash;
    if (own && !C.entryOk(stored)) return { status: HELD, entry: null };      // held whatever the answer record, as on a lesson page
    var live = C.live(store, meta, id), entry;
    if (!live) return { status: UNTRIED, entry: null };
    if (!(live.counts === true || (live.missed && live.missed.length))) return { status: NOT_IN_REVIEW, entry: null };
    entry = own ? stored : derivedEntry(row.hash, live.at, today);
    return { status: entry.due <= today ? DUE : SCHEDULED, entry: entry };
  }
  function dueRows(index, record, today) {
    var out = [];
    index.forEach(function (row) {
      var s = itemStatus(row, record, today);
      if (s.status === DUE) out.push({ item: row.item, module: row.module, objective: row.objective,
        concepts: row.concepts.slice(), due: s.entry.due });
    });
    return out;
  }
  function dueCount(index, record, today) { return dueRows(index, record, today).length; }

  /* ------------------------------------------------------------------ the session */
  function orderRows(rows, today, order) {
    return rows.slice().sort(function (a, b) {
      return (daysBetween(b.due, today) - daysBetween(a.due, today)) || (order.indexOf(a.module) - order.indexOf(b.module)) ||
        cmp(a.item, b.item);
    });
  }
  function buildGroups(rows, g, today, order) {
    var ordered = orderRows(rows, today, order), groups = [], taken = {};
    ordered.forEach(function (first, k) {
      if (taken[first.item]) return;
      var group = [first];
      taken[first.item] = true;
      ordered.slice(k + 1).forEach(function (r) {
        if (!taken[r.item] && group.every(function (m) { return related(r, m, g); })) { group.push(r); taken[r.item] = true; }
      });
      groups.push(group);
    });
    return groups;
  }
  // An outcome is a lesson and an objective; a question with no objective is its own outcome.
  function outcomeOf(r) {
    return r.objective !== null && r.objective !== undefined ? JSON.stringify(["o", r.module, String(r.objective)])
      : JSON.stringify(["i", r.module, r.item]);
  }
  function deal(group) {
    var by = new Map(), out = [], n, longest = 0;
    group.forEach(function (r) { var k = outcomeOf(r); if (!by.has(k)) by.set(k, []); by.get(k).push(r.item); });
    var lists = Array.from(by.values());
    lists.forEach(function (x) { if (x.length > longest) longest = x.length; });
    for (n = 0; n < longest; n++) lists.forEach(function (x) { if (n < x.length) out.push(x[n]); });
    return out;
  }
  // {groups: [[item ids, dealt]], session: [item ids]} from due rows. A row may carry `state` (the shared fixtures do):
  // only a row without one, or "tried", is scheduled. Rows due after today and rows of lessons outside `order` are left out.
  function select(rows, g, today, order, onlyModule, cap) {
    cap = cap === undefined ? CAP : cap;
    var keep = rows.filter(function (r) {
      return (r.state === undefined || r.state === "tried") && C.validDate(r.due) && r.due <= today && order.indexOf(r.module) >= 0 &&
        (onlyModule === undefined || onlyModule === null || r.module === onlyModule);
    });
    var groups = buildGroups(keep, g, today, order).map(deal), session = [];
    groups.forEach(function (x) { session = session.concat(x.slice(0, Math.max(0, cap - session.length))); });
    return { groups: groups, session: session };
  }
  function sessionFor(index, record, g, today, order, onlyModule, cap) {
    return select(dueRows(index, record, today), g, today, order, onlyModule, cap);
  }

  /* ------------------------------------------------------------------ answers and the schedule */
  // The first fresh version, in the set's order, that the learner has never tried; the base question when none is left.
  function reviewVersion(row, answerRecord) {
    var tries = isObject(answerRecord) && isObject(answerRecord.tries) ? answerRecord.tries : {}, i;
    for (i = 0; i < row.fresh.length; i++) if (!(own(tries, row.fresh[i]) && tries[row.fresh[i]])) return row.fresh[i];
    return "base";
  }
  // The oldest day kept in the entry's history, or its `last` day when there is none.
  function retentionStart(entry) {
    var h = Array.isArray(entry.hist) ? entry.hist : [];
    if (h.length && Array.isArray(h[0]) && C.validDate(h[0][0])) return h[0][0];
    return C.validDate(entry.last) ? entry.last : null;
  }
  // The entry after one answer on `day` to the question of hash `h` (null when it has none); `o` names what the answer was:
  // {in_review, ok, unaided, counted_before, counts_after, fresh}. See the reference's docstring for the four rules.
  function afterAnswer(entry, h, day, o) {
    var has = isObject(entry) && entry.h === h;
    if (o.counts_after && !o.counted_before) return { h: h, box: 1, due: addDays(day, 1), last: day, hist: [[day, "c"]], retained: null };
    if (o.in_review && has) {
      var good = o.ok && o.unaided, box = good ? Math.min(5, entry.box + 1) : 1, retained = entry.retained === undefined ? null : entry.retained;
      var hist = (Array.isArray(entry.hist) ? entry.hist : []).concat([[day, good ? "c" : "w"]]).slice(-HIST_KEEP), start = retentionStart(entry);
      if (retained === null && good && o.fresh && o.counted_before && start !== null && daysBetween(start, day) >= RETENTION_DAYS) retained = day;
      return { h: h, box: box, due: addDays(day, good ? INTERVALS[box - 1] : 1), last: day, hist: hist, retained: retained };
    }
    if (!has && !o.ok) return { h: h, box: 1, due: addDays(day, 1), last: day, hist: [[day, "w"]], retained: null };
    return entry === undefined ? null : entry;
  }

  /* ------------------------------------------------------------------ what the learner reads */
  function dueReason(n) {
    return (n === 1 ? "1 pregunta toca repasar." : n + " preguntas tocan repasar.") + " Espaciar la práctica a lo largo de varios días ayuda a recordar.";
  }
  function itemReason(row, today, lessonTitle) {
    return (row.due === today ? "Para hoy" : "Pendiente desde " + niceDay(row.due)) + ". From " + lessonTitle + ".";
  }
  function groupReason(rows, conceptNames, lessonTitles, left) {
    if (rows.length === 1 && !left) return "Una pregunta sola: no encajó en un grupo de preguntas relacionadas, por lo que no se mezcla con ninguna otra.";
    var what;
    if (rows.every(function (r) { return r.concepts.length; })) {
      var names = [];
      rows.forEach(function (r) {
        r.concepts.forEach(function (c) {
          var name = own(conceptNames, c) ? conceptNames[c] : c;
          if (names.indexOf(name) < 0) names.push(name);
        });
      });
      what = "practican ideas relacionadas (" + names.join(", ") + ")";
    } else what = "provienen de una misma lección, " + lessonTitles[rows[0].module];
    if (rows.length === 1) return "Esta pregunta va con otras que " + what + ", por eso se mezclan. Las demás no cupieron en esta sesión.";
    return "Estas preguntas " + what + ", por eso se mezclan." + (left ? " El resto de este grupo no cupo en esta sesión." : "");
  }
  function nextReviewSentence(entry, today, first) {
    var days = daysBetween(today, entry.due);
    return (first ? "Esta es la primera respuesta que cuenta, así que su calendario empieza ahora: próximo repaso " : "Próximo repaso ") +
      (days === 1 ? "tomorrow" : "in " + days + " días, el " + niceDay(entry.due)) +
      ". A right answer without help moves the next review further out (after 1, 3, 7, 16, then 35 days); a miss, a hint or " +
      "un razonamiento mostrado lo regresa al día siguiente.";
  }

  var api = { INTERVALS: INTERVALS, CAP: CAP, addDays: addDays, daysBetween: daysBetween, niceDay: niceDay, conceptIndex: conceptIndex,
    conceptsRelated: conceptsRelated, related: related, derivedEntry: derivedEntry, itemStatus: itemStatus, dueRows: dueRows, dueCount: dueCount,
    orderRows: orderRows, buildGroups: buildGroups, deal: deal, select: select, sessionFor: sessionFor, reviewVersion: reviewVersion,
    retentionStart: retentionStart, afterAnswer: afterAnswer, dueReason: dueReason, itemReason: itemReason, groupReason: groupReason,
    nextReviewSentence: nextReviewSentence };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.IBR.review = api;
})(typeof window !== "undefined" ? window : this);
