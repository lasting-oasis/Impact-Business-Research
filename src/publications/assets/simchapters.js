/* The simulation core for the browser, its chapter part: the twin of src/simrun.py's experiences (chapters of one
   model, each chapter's plan and the learner's entries, the opening of a chapter), records of up to three branches, and
   recovery (a chapter started again from the default path). It needs the lab part, simrun.js, loaded before it, and adds
   its functions to the same object (IBR.sim in a browser; under Node, the lab part's exports). Pure functions: no
   storage, page or network. Not served by the build yet. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simrun.js") : root && root.IBR && root.IBR.sim;
  if (!S) return;                                    // the lab part did not load: nothing to add to
  var fail = S.fail, isObj = S.isObj, own = S.own, copy = S.copy, sortedKeys = S.sortedKeys, repr = S.repr,
    logError = S.logError, initialState = S.initialState, logProblems = S.logProblems, run = S.run, defaultLog = S.defaultLog;

  /* ------------------------------------------------------------------ branches */
  var LABELS = ["Plan A", "Plan B", "Plan C"], KEYS = ["a", "b", "c"];
  function newRecord(log) { return { active: "a", branches: { a: { label: "Plan A", log: copy(log) } } }; }
  function addBranch(record, log, label) {
    var rec = copy(record), free = KEYS.filter(function (k) { return !own(rec.branches, k); });
    if (!free.length) throw fail("SimError", "a lab or experience holds at most three branches");
    var key = free[0];
    label = label || LABELS[KEYS.indexOf(key)];
    if (LABELS.indexOf(label) < 0) throw fail("SimError", "a branch's label is one of " + LABELS.join(", ") + ", never free text");
    rec.branches[key] = { label: label, log: copy(log) };
    rec.active = key;
    return rec;
  }
  function setLog(record, key, log) {
    var rec = copy(record);
    if (!own(rec.branches, key)) throw fail("SimError", "no branch " + repr(key));
    rec.branches[key].log = copy(log);
    return rec;
  }
  function resetLab(store, key) { var out = copy(store); delete out[key]; return out; }
  function resetChapter(log, chapter) {
    var out = copy(log);
    out.decisions = out.decisions.filter(function (e) { return !(typeof e[0] === "string" && e[0].split(":")[0] === chapter); });
    return out;
  }
  function recordProblems(record, m, exp) {
    var out = [];
    if (!(isObj(record) && Object.keys(record).every(function (k) { return ["active", "branches", "start"].indexOf(k) >= 0; }) &&
        isObj(record.branches))) return ["a record is {active, branches}"];
    var keys = Object.keys(record.branches);
    if (!keys.length || keys.some(function (k) { return KEYS.indexOf(k) < 0; })) out.push("a record holds one to three branches, a, b and c");
    if (!(typeof record.active === "string" && own(record.branches, record.active))) out.push("the active branch is one of the record's branches");
    keys.forEach(function (k) {
      var b = record.branches[k];
      if (!(isObj(b) && sortedKeys(b).join() === "label,log" && LABELS.indexOf(b.label) >= 0)) {
        out.push("branch " + k + ": {label from " + LABELS.join(", ") + ", log}");
        return;
      }
      logProblems(m, b.log, exp).forEach(function (p) { out.push("branch " + k + ": " + p); });
    });
    return out;
  }

  /* ------------------------------------------------------------------ experiences */
  // Chapters of one model (checked by the build), each with its offset: the periods of the chapters before it.
  function experience(id, m, chapters) {
    var offset = 0, chs = chapters.map(function (c) { var x = copy(c); x.offset = offset; offset += x.periods; return x; });
    return { id: id, model: m, chapters: chs, chapter: function (cid) {
      for (var i = 0; i < chs.length; i++) if (chs[i].chapter === cid) return chs[i];
      return null;
    } };
  }
  // Each chapter on its own: every learner entry applies; a default applies only if its period is earlier than the
  // learner's first entry for that lever in the chapter; an untouched lever and an unplayed chapter keep the plan.
  function effectiveEntries(exp, log) {
    var entries = [];
    exp.chapters.forEach(function (ch) {
      var mine = [], first = {};
      log.decisions.forEach(function (e) {
        var i = e[0].indexOf(":");
        if (e[0].slice(0, i < 0 ? e[0].length : i) === ch.chapter) mine.push([parseInt(e[0].slice(i + 1), 10), e[1], e[2]]);
      });
      mine.forEach(function (e) { if (!own(first, e[1]) || e[0] < first[e[1]]) first[e[1]] = e[0]; });
      ch.default_decisions.forEach(function (d) { if (!own(first, d[1]) || d[0] < first[d[1]]) entries.push([ch.offset + d[0], d[1], d[2]]); });
      mine.forEach(function (e) { entries.push([ch.offset + e[0], e[1], e[2]]); });
    });
    return entries;
  }
  function runExperience(exp, log) {
    var found = logProblems(exp.model, log, exp);
    if (found.length) throw logError(found);
    var result = run(exp.model, log, { exp: exp, entries: effectiveEntries(exp, log) });
    var initial = initialState(exp.model, result.params, exp.model.scenario(log.scenario)), ids = exp.model.decl.state.map(function (x) { return x.id; });
    result.chapters = exp.chapters.map(function (ch, i) {
      var start = ch.offset === 0 ? initial : result.periods[ch.offset - 1].state, opening = {}, carried = {};
      ids.forEach(function (k) { opening[k] = start[k]; });
      (ch.offset ? exp.chapters[i - 1].carries : []).forEach(function (c) { carried[c] = start[c]; });
      return { chapter: ch.chapter, first: ch.offset + 1, last: ch.offset + ch.periods, opening: opening, carried: carried };
    });
    return result;
  }
  function chapterOpening(exp, log, chapter) {
    var cs = runExperience(exp, log).chapters;
    for (var i = 0; i < cs.length; i++) if (cs[i].chapter === chapter) return cs[i].opening;
    throw fail("SimError", "no chapter " + repr(chapter));
  }
  function openingChanged(exp, before, after, chapter) {
    var a = chapterOpening(exp, before, chapter), b = chapterOpening(exp, after, chapter);
    return Object.keys(a).some(function (k) { return a[k] !== b[k]; });
  }
  function unplayedBefore(exp, log, chapter) {
    var played = {}, out = [];
    log.decisions.forEach(function (e) { if (typeof e[0] === "string") played[e[0].split(":")[0]] = true; });
    for (var i = 0; i < exp.chapters.length; i++) {
      var c = exp.chapters[i].chapter;
      if (c === chapter) return out;
      if (!played[c]) out.push(c);
    }
    throw fail("SimError", "no chapter " + repr(chapter));
  }
  function startFromDefault(record, exp, chapter, updated) {
    if (!exp.chapter(chapter)) throw fail("SimError", "no chapter " + repr(chapter));
    var active = record.branches[record.active].log, log = defaultLog(exp.model, active.scenario, updated, chapter);
    log.seed = active.seed;
    return addBranch(record, log);
  }

  var api = { newRecord: newRecord, addBranch: addBranch, setLog: setLog, resetLab: resetLab, resetChapter: resetChapter,
    recordProblems: recordProblems, experience: experience, effectiveEntries: effectiveEntries, runExperience: runExperience,
    chapterOpening: chapterOpening, openingChanged: openingChanged, unplayedBefore: unplayedBefore,
    startFromDefault: startFromDefault };
  Object.keys(api).forEach(function (k) { S[k] = api[k]; });
  if (typeof module !== "undefined" && module.exports) module.exports = S;
})(typeof window !== "undefined" ? window : this);
