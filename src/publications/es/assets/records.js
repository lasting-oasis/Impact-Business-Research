/* The checks on a progress file: what an import keeps of a file the learner chose, and what an export writes. Pure
   functions (validate, importText, exportText), with no page of their own.
   Plain JavaScript, no libraries, a classic script served as a same-site file (assets/records.js) after core.js and
   before workspace.js, only on the progress page. Nothing here makes a network request or touches storage.

   Exported under Node for the parity tests, which compare them with the Python reference in records.py over the same
   fixtures; in a browser they are IBR.records. */
(function (root) {
  "use strict";
  var core = typeof module !== "undefined" && module.exports ? require("./core.js") : root.IBR;
  if (!core) return;      // core.js did not load: the progress page stays as it is with scripts off

  /* ------------------------------------------------------------------ checking a record (schema 4)
     A field description is a word or a structure:
       "hash" "id" "model"     a string of that form         "bool"       true or false
       "past"                  a valid day, not after today (a day up to `ahead` becomes today)       "day"   a valid day, any day
       "count"                 a whole number, 0 to 100,000  "int"        a whole number up to 10^12 in size
       ["enum", a, b]          one of these                  ["?", T]     null, or T
       ["list", T]             at most 200 of T              ["ids"]      a list of ids
       ["pair", A, B]          a list of exactly two (["triple", A, B, C] likewise)
       ["or", A, B]            A, or else B                  "chapter"    a chapter and period such as ch03:2
       ["map", T]              an object of ids (at most 200) to T; one bad entry fails the whole object
       ["recs", T]             an object of ids (at most 2,000) to T; a bad entry is dropped and counted
       {"a": T, "b!": T}       an object; "!" marks a required field; fields not named are dropped; a bad field fails it */
  var MAX_FILE = 1048576, MAX_RECORD = 262144, FORMAT = "ibr-learning-export", LAST_DAY = "2999-12-31";
  var ID = core.ID, MODEL = /^[A-Za-z0-9][A-Za-z0-9:\/_.@-]{0,79}$/, HASH = /^[0-9a-f]{12}$/, CHAPTER = /^ch[0-9]{2}:[0-9]{1,4}$/;
  var FAIL = {};
  var ANSWER = { "h!": "hash", r: "count", attempts: "count", correct: "bool", counts: "bool", first_try: "bool",
    first: ["?", "id"], versions: ["map", { "n!": "count", ok: "bool" }], tries: ["map", "count"], missed: ["ids"], shown: ["ids"],
    hinted: ["ids"], at: ["?", "past"], predicted: "id", seen: "past" };
  var BLOCK = { "h!": "hash", at: ["?", "past"] };
  var LESSON = { set: "id", opened: ["?", "past"], reached_end: ["?", "past"], items: ["recs", ANSWER], tasks: ["recs", BLOCK],
    transfer: ["recs", BLOCK], self_checked: ["recs", BLOCK] };
  var LOG = { "model!": "model", "scenario!": "id", "seed!": "count", luck: "model", start: "id", "updated!": "past",
    "decisions!": ["list", ["triple", ["or", "count", "chapter"], "id", ["or", "int", "id"]]] };
  var BRANCHES = { "active!": ["enum", "a", "b", "c"], "branches!": ["map", { "label!": ["enum", "Plan A", "Plan B", "Plan C"], "log!": LOG }], start: "id" };
  var STORES = {
    modules: ["recs", { "v!": "count", step: ["?", "id"], seen: ["ids"], done: ["?", "past"] }],
    review: ["recs", { "h!": "hash", "box!": ["enum", 1, 2, 3, 4, 5], "due!": "day", last: ["?", "past"],
      hist: ["list", ["pair", "past", ["enum", "c", "w"]]], retained: ["?", "past"] }],
    labs: ["recs", BRANCHES], experiences: ["recs", BRANCHES], projects: ["recs", { "steps!": ["map", "past"] }],
    prefs: { reading: ["enum", "steps", "page"], practice: ["enum", "mixed", "module"] },
    dismissed: ["recs", { until: "day", forever: ["enum", true] }],
    placement: ["recs", { "suggested!": "id", "at!": "past" }]
  };
  // The additive `assessments` store: an object of instruments, each under its own key. It is told by its shape, not its key;
  // another shape is dropped and counted. Only validate reads it: core.js is not told. Two shapes are kept. The first is a set of
  // checks on questions in made-up businesses: each question's answer record (the lessons' own shape), for each business a hash,
  // a day, the questions answered before its feedback and the hashes of its earlier cards, and for each a written comparison its
  // hash and day. The second is a whole-course exercise's (a hash and a day for each reading and each task, and the day all its
  // tasks were compared). Hashes and days only: no answer's text is kept.
  var DATED = { "h!": "hash", "at!": "past" };
  var FINISHED = { "h!": "hash", "at!": "past", "before!": ["ids"], earlier: ["list", "hash"] };
  STORES.assessments = ["recs", ["or", { "v!": ["enum", "1"], "items!": ["recs", ANSWER], "self_checked!": ["recs", DATED], "done!": ["recs", FINISHED] },
    { "v!": ["enum", "1"], "readings!": ["recs", DATED], "self_checked!": ["recs", DATED], done: DATED }]];
  function isInt(v) { return typeof v === "number" && isFinite(v) && Math.floor(v) === v; }
  function isMap(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

  // The cleaned value, or FAIL. `c` collects the count of dropped entries and the latest day named.
  function chk(t, v, c) {
    var k, out, i, r, a;
    if (typeof t === "string") {
      switch (t) {
        case "id": return typeof v === "string" && ID.test(v) ? v : FAIL;
        case "model": return typeof v === "string" && MODEL.test(v) ? v : FAIL;
        case "hash": return typeof v === "string" && HASH.test(v) ? v : FAIL;
        case "chapter": return typeof v === "string" && CHAPTER.test(v) ? v : FAIL;
        case "bool": return typeof v === "boolean" ? v : FAIL;
        case "count": return isInt(v) && v >= 0 && v <= 100000 ? v : FAIL;
        case "int": return isInt(v) && Math.abs(v) <= 1e12 ? v : FAIL;
        default:                                      // "past" or "day"
          if (!core.validDate(v)) return FAIL;
          if (t === "past" && v > c.today) { if (v > c.ahead) return FAIL; v = c.today; }
          if (t === "past" && v > c.latest) c.latest = v;
          return v;
      }
    }
    if (Array.isArray(t)) {
      k = t[0];
      if (k === "?") return v === null ? null : chk(t[1], v, c);
      if (k === "enum") return t.indexOf(v, 1) > 0 ? v : FAIL;
      if (k === "or") {
        for (i = 1; i < t.length; i++) {
          a = [c.dropped, c.lost, c.latest];
          r = chk(t[i], v, c);
          if (r !== FAIL) return r;
          c.dropped = a[0]; c.lost = a[1]; c.latest = a[2];      // an alternative that fails leaves nothing counted
        }
        return FAIL;
      }
      if (k === "ids") return chk(["list", "id"], v, c);
      if (k === "list" || k === "pair" || k === "triple") {
        if (!Array.isArray(v) || (k === "list" && v.length > 200) || (k !== "list" && v.length !== t.length - 1)) return FAIL;
        out = [];
        for (i = 0; i < v.length; i++) {
          r = chk(k === "list" ? t[1] : t[i + 1], v[i], c);
          if (r === FAIL) return FAIL;
          out.push(r);
        }
        return out;
      }
      // "map" or "recs"
      if (!isMap(v)) return FAIL;
      var keys = Object.keys(v);
      if (keys.length > (k === "map" ? 200 : 2000)) return FAIL;
      out = {};
      for (i = 0; i < keys.length; i++) {
        var before = c.latest, d0 = c.dropped, e = v[keys[i]];
        r = ID.test(keys[i]) ? chk(t[1], e, c) : FAIL;
        if (r !== FAIL) out[keys[i]] = r;
        else if (k === "map") return FAIL;
        else {                                            // a dropped entry's days are not counted; one entry, whatever it held
          c.dropped = d0 + 1; c.latest = before;
          if (t[1] === LESSON && isMap(e)) {              // the saved answers that would have been kept go with it
            a = chk(["recs", ANSWER], e.items, { today: c.today, ahead: c.ahead, dropped: 0, lost: 0, latest: "" });
            if (a !== FAIL) c.lost += Object.keys(a).length;
          }
        }
      }
      return out;
    }
    if (!isMap(v)) return FAIL;
    out = {};
    for (var name in t) {
      if (!Object.prototype.hasOwnProperty.call(t, name)) continue;
      var req = name.charAt(name.length - 1) === "!", key = req ? name.slice(0, -1) : name;
      if (!Object.prototype.hasOwnProperty.call(v, key)) { if (req) return FAIL; continue; }
      r = chk(t[name], v[key], c);
      if (r === FAIL) return FAIL;
      out[key] = r;
    }
    return out;
  }

  // A record of schema 4 as it may be kept, and a summary of what it holds and what was left out. A day after today but
  // not after `ahead` becomes today (a record made in a time zone further east, or by a clock that was ahead); a later day
  // fails its record. Without `ahead`, no day after today is kept.
  function validate(record, today, ahead) {
    var c = { today: today, ahead: ahead || today, dropped: 0, lost: 0, latest: "" }, out = { schema: core.SCHEMA }, stores = [], r, n;
    ["created", "imported"].forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(record, k) && (r = chk("past", record[k], c)) !== FAIL) out[k] = r;
    });
    c.latest = "";                    // the day the record was made, or loaded, is not a day the learner did anything
    r = chk(["recs", LESSON], record.lessons, c);
    if (r === FAIL) { r = {}; stores.push("lessons"); }
    out.lessons = r;
    Object.keys(STORES).concat("goals").forEach(function (name) {
      if (!Object.prototype.hasOwnProperty.call(record, name)) return;
      var x = chk(name === "goals" ? ["ids"] : STORES[name], record[name], c);
      if (x === FAIL) stores.push(name); else out[name] = x;
    });
    n = 0;
    Object.keys(out.lessons).forEach(function (ref) { n += Object.keys(out.lessons[ref].items || {}).length; });
    r = { dropped: c.dropped, stores: stores, latest: c.latest, lessons: Object.keys(out.lessons).length,
      items: n, labs: Object.keys(out.labs || {}).length + Object.keys(out.experiences || {}).length };
    if (c.lost) r.lost = c.lost;          // present only when saved answers went with a lesson that failed whole
    return { record: out, summary: r };
  }

  function byteLength(text) { return new TextEncoder().encode(text).length; }

  // What the progress page does with the text of a chosen file, up to the learner's choice: {error: code} with the first
  // code that applies (size, notjson, format, newer, schema, record, unreadable, toobig), or {ok: record, summary}.
  function importText(text, today, zone) {
    var f, s, m, v;
    if (byteLength(text) > MAX_FILE) return { error: "size" };
    try { f = JSON.parse(text); } catch (e) { return { error: "notjson" }; }
    if (core.tooDeep(f)) return { error: "notjson" };
    if (!isMap(f) || f.format !== FORMAT) return { error: "format" };
    s = f.schema;
    if (isInt(s) && s > core.SCHEMA) return { error: "newer" };
    if (!isInt(s) || s < 1) return { error: "schema" };
    if (!isMap(f.record)) return { error: "record" };
    if (f.record.schema !== s) return { error: "schema" };
    // a file of schema 4 is checked store by store (a store of the wrong kind is dropped, not a reason to refuse the file)
    m = s === core.SCHEMA ? { ok: f.record } : core.migrate(f.record, today, zone);
    if (m.bad) return { error: m.bad };
    v = validate(m.ok, today, core.dayAfter(core.dayAfter(today)));      // up to two days ahead: the widest gap between time zones
    if (byteLength(JSON.stringify(v.record)) > MAX_RECORD) return { error: "toobig" };
    return { ok: v.record, summary: v.summary };
  }

  // The file the learner keeps: the record, checked as an import would check it, in a labelled envelope. A day after today
  // is written as today, never a reason to leave a record out: the file is the copy the learner keeps.
  function exportText(record, today) {
    return JSON.stringify({ format: FORMAT, exported: today, schema: core.SCHEMA, record: validate(record, today, LAST_DAY).record }, null, 1);
  }

  // How many entries of this record no file the page writes can carry: what an export leaves out and a replacing import
  // would remove (a lesson that fails whole is one entry). The page says so in both places.
  function leftOut(record, today) {
    var s = validate(record, today, LAST_DAY).summary;
    return s.dropped + s.stores.length;
  }

  // How many saved answer records sit inside lessons that fail whole (a lesson's own field of the wrong shape): they go with
  // the lesson, and the messages say so.
  function lostAnswers(record, today) { return validate(record, today, LAST_DAY).summary.lost || 0; }

  var api = { validate: validate, importText: importText, exportText: exportText, leftOut: leftOut, lostAnswers: lostAnswers,
    MAX_FILE: MAX_FILE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else core.records = api;
})(typeof window !== "undefined" ? window : this);
