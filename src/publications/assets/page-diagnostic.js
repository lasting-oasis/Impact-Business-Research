/* The short check's page script ("Where to start: a short check"): choosing an answer for each of the 24 questions, the pair
   of verdicts for each lesson, "I have not met this yet", and the suggestion with its explanation. A private preview build
   writes this page and this file; a release build writes neither.

   It keeps nothing: the answers live in the page and are gone when the page is left. It reads no record, no storage and no
   clock, loads no other script, and makes no network call. It is a classic script on its own (not loaded after core.js),
   so that every script the page runs can be held to what the short check may read.

   The rule is placement.py's `suggest` and `explain`, written again here; the fixtures of tests/fixtures/check give the same
   results from both. Under Node it exports the rule's functions for the tests. */
(function (root) {
  "use strict";

  var RESULTS = ["right", "wrong", "not-met", "unanswered"];
  var REASONS = {
    "ready": null,
    "one-missed": "One of its two questions was missed.",
    "one-unanswered": "One of its two questions was right; the other was not answered.",
    "both-missed": "Both of its questions were missed.",
    "missed-unanswered": "One of its questions was missed and the other was not answered.",
    "none-answered": "You did not answer its questions.",
    "not-met": "You said you have not met its ideas yet."
  };
  // (first result, second result) -> [state, reason key, which question's first concept is named: 0, 1 or null]
  var TABLE = {
    "right,right": ["ready", "ready", null],
    "right,wrong": ["look-back", "one-missed", 1],
    "right,unanswered": ["look-back", "one-unanswered", 1],
    "wrong,wrong": ["start-here", "both-missed", null],
    "wrong,unanswered": ["start-here", "missed-unanswered", null],
    "unanswered,unanswered": ["start-here", "none-answered", null]
  };
  var ALWAYS = "This is a suggestion. Every lesson is open, and you can start anywhere.";
  var CHECK_PHRASE = "the check in six new businesses";
  var NO_START = "Both questions were right for every lesson. Start wherever you like; " + CHECK_PHRASE + " is there when you want it.";
  var THEN_IN_ORDER = "Then go on in order.";
  var LOOK_BACK_HEAD = "Look back at:", READ_HEAD = "Read in full when you reach them:", SKIM_HEAD = "You might skim:";

  function fail(msg) { var e = new Error(msg); e.name = "PlacementError"; throw e; }
  function isMap(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function skippedLine(k) {
    return "Both questions were right for every lesson you answered, and you skipped " + k + " that your earlier practice covered. " +
      "Start wherever you like; " + CHECK_PHRASE + " is there when you want it.";
  }

  // A lesson's state, reason key and the question whose first concept is named, from its two results in either order.
  function pairState(x, y) {
    [x, y].forEach(function (r) {
      if (RESULTS.indexOf(r) < 0) fail("a question's result must be one of " + RESULTS.join(", ") + ", not " + JSON.stringify(r));
    });
    if (x === "not-met" || y === "not-met") return ["start-here", "not-met", null];
    var hit = TABLE[x + "," + y];
    if (hit) return hit;
    hit = TABLE[y + "," + x];
    return [hit[0], hit[1], hit[2] === null ? null : 1 - hit[2]];
  }

  function suggest(results, premarked, course) {
    if (!isMap(results)) fail("results must map question ids to results");
    var modules = course.modules, skipped = {}, states = {}, nSkipped = 0;
    if (isMap(premarked)) Object.keys(premarked).forEach(function (m) {
      if (modules.indexOf(m) >= 0 && premarked[m] === "skipped") { skipped[m] = true; nSkipped++; }
    });
    modules.forEach(function (m) {
      var probes = course.probes[m], pair, st;
      if (probes.length !== 2) fail(m + ": the course must give two questions for each lesson");
      if (skipped[m]) { states[m] = { state: "practiced", reason: null, concept: null }; return; }
      pair = probes.map(function (p) { return own(results, p.id) ? results[p.id] : "unanswered"; });
      st = pairState(pair[0], pair[1]);
      states[m] = { state: st[0], reason: st[1], concept: st[2] === null ? null : probes[st[2]].concept };
    });
    var start = null, i;
    for (i = 0; i < modules.length; i++) {
      if (states[modules[i]].state === "look-back" || states[modules[i]].state === "start-here") { start = modules[i]; break; }
    }
    var later = start ? modules.slice(modules.indexOf(start) + 1) : [], lookBack = [], read = [], skim = [];
    later.forEach(function (m) {
      var s = states[m], asked, entry;
      if (s.state === "look-back") lookBack.push({ module: m, concept: s.concept, reason: s.reason });
      else if (s.state === "start-here") read.push(m);
      else {
        asked = course.probes[m].map(function (p) { return p.outcome; });
        entry = { module: m, state: s.state, asked: [], not_asked: [] };
        if (s.state === "ready") {
          entry.asked = asked;
          entry.not_asked = course.outcomes[m].filter(function (o) { return asked.indexOf(o) < 0; });
        }
        skim.push(entry);
      }
    });
    return { states: states, start: start, look_back: lookBack, read: read, skim: skim, skipped: nSkipped };
  }

  function outcomeWords(o, names) {
    var m;
    if (names && own(names, o)) return names[o];
    m = typeof o === "string" && /^[a-z]+\d+-o(\d+)$/.exec(o);
    if (!m) fail(JSON.stringify(o) + " is not an outcome id this rule can name");
    return "objective " + parseInt(m[1], 10);
  }
  function andList(items) {
    if (items.length <= 1) return items.join("");
    if (items.length === 2) return items[0] + " and " + items[1];
    return items.slice(0, -1).join(", ") + ", and " + items[items.length - 1];
  }

  // The lines of text the page shows, in order.
  function explain(s, course, outcomeNames) {
    var names = course.concept_names || {}, titles = course.titles, lines = [], st, line;
    function concept(c) { return own(names, c) ? names[c] : c; }
    if (s.start) {
      st = s.states[s.start];
      if (st.state === "start-here") lines.push("Start with " + titles[s.start] + ". " + REASONS[st.reason]);
      else {
        line = "Start with " + titles[s.start] + ", and pay close attention to " + concept(st.concept) + ". " + REASONS[st.reason];
        if (s.start !== course.modules[course.modules.length - 1]) line += " " + THEN_IN_ORDER;
        lines.push(line);
      }
    } else if (s.skipped) lines.push(skippedLine(s.skipped));
    else lines.push(NO_START);
    if (s.look_back.length) {
      lines.push(LOOK_BACK_HEAD);
      s.look_back.forEach(function (x) {
        lines.push(titles[x.module] + ": pay close attention to " + concept(x.concept) + ". " + REASONS[x.reason]);
      });
    }
    if (s.read.length) {
      lines.push(READ_HEAD);
      s.read.forEach(function (m) { lines.push(titles[m]); });
    }
    if (s.skim.length) {
      lines.push(SKIM_HEAD);
      s.skim.forEach(function (x) {
        var text;
        if (x.state === "practiced") { lines.push(titles[x.module] + " (practiced in the lessons)"); return; }
        text = titles[x.module] + " (both questions right, on " + andList(x.asked.map(function (o) { return outcomeWords(o, outcomeNames); }));
        if (x.not_asked.length) text += "; not asked: " + andList(x.not_asked.map(function (o) { return outcomeWords(o, outcomeNames); }));
        lines.push(text + ")");
      });
    }
    lines.push(ALWAYS);
    return lines;
  }

  var api = { suggest: suggest, explain: explain, pairState: pairState, REASONS: REASONS, ALWAYS: ALWAYS, NO_START: NO_START,
    THEN_IN_ORDER: THEN_IN_ORDER, LOOK_BACK_HEAD: LOOK_BACK_HEAD, READ_HEAD: READ_HEAD, SKIM_HEAD: SKIM_HEAD };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  var holder = document.getElementById("chk-data");
  if (!holder) return;
  var D = JSON.parse(holder.textContent), course = D.course;
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); }
  function cleanLine(t) { return t.replace(/\s+/g, " ").trim(); }

  // Where each lesson stands: `checked` once its two verdicts are shown (the answers are then fixed), `notMet` when the
  // learner said so. Nothing else is kept, and none of it leaves this page.
  var lessons = {};
  course.modules.forEach(function (m) {
    var el = $('[data-pair="' + m + '"]');
    lessons[m] = { el: el, checked: false, notMet: false, results: {}, probes: course.probes[m].map(function (p) {
      return { id: p.id, box: document.getElementById(p.id) };
    }) };
  });
  function chosen(box) { var i = $("input[type=radio]:checked", box); return i ? i.value : null; }
  function lock(L, yes) {
    L.probes.forEach(function (p) { $all("input", p.box).forEach(function (i) { i.disabled = yes; }); });
  }

  function check(m, focus) {
    var L = lessons[m], lines = [], head = $("[data-result-head]", L.el), list = $("[data-result-list]", L.el);
    if (L.checked || L.notMet) return;
    L.probes.forEach(function (p, i) {
      var c = chosen(p.box), r = c === null ? "unanswered" : c === D.keys[p.id] ? "right" : "wrong";
      L.results[p.id] = r;
      lines.push("Question " + (i + 1) + " of this lesson: " + (r === "right" ? "right." : r === "wrong" ? "not right." : "not answered."));
      if (r !== "unanswered") $all("[data-after]", p.box).forEach(function (d) { d.hidden = false; d.open = true; });
    });
    L.checked = true;
    lock(L, true);
    $("[data-check]", L.el).disabled = true;
    $("[data-notmet]", L.el).disabled = true;
    list.innerHTML = "";
    lines.forEach(function (t) { var li = document.createElement("li"); li.textContent = t; list.appendChild(li); });
    $("[data-result]", L.el).hidden = false;
    if (focus) head.focus();
  }

  function notMet(m) {
    var L = lessons[m], btn = $("[data-notmet]", L.el), note = $("[data-note]", L.el);
    if (L.checked) return;
    L.notMet = !L.notMet;
    btn.setAttribute("aria-pressed", L.notMet ? "true" : "false");
    L.probes.forEach(function (p) {
      $all("input", p.box).forEach(function (i) { i.checked = false; i.disabled = L.notMet; });
    });
    $("[data-check]", L.el).disabled = L.notMet;
    note.textContent = L.notMet ? "Marked: you have not met this lesson's ideas yet. Press the button again to answer its questions instead." : "";
  }

  function render(lines, target) {
    var mode = "", ul = null;
    target.innerHTML = "";
    lines.forEach(function (t) {
      var head = t === LOOK_BACK_HEAD || t === READ_HEAD || t === SKIM_HEAD, el;
      if (head) {
        el = document.createElement("p"); el.innerHTML = "<strong></strong>"; el.firstChild.textContent = t; target.appendChild(el);
        ul = document.createElement("ul"); target.appendChild(ul); mode = "list"; return;
      }
      if (t === ALWAYS) { mode = ""; ul = null; }
      if (mode === "list") { el = document.createElement("li"); el.textContent = t; ul.appendChild(el); return; }
      el = document.createElement("p"); el.textContent = t; target.appendChild(el);
    });
  }

  function showSuggestion() {
    var results = {}, out = $("#chk-suggestion"), body = $("[data-suggestion]", out), s, lines;
    course.modules.forEach(function (m) {
      var L = lessons[m];
      if (!L.checked && !L.notMet && L.probes.some(function (p) { return chosen(p.box) !== null; })) check(m, false);
      L.probes.forEach(function (p) { results[p.id] = L.notMet ? "not-met" : L.checked ? L.results[p.id] : "unanswered"; });
    });
    s = suggest(results, {}, course);
    lines = explain(s, course);
    render(lines, body);
    out.hidden = false;
    if (out.scrollIntoView) out.scrollIntoView();            // below the sticky header (the page's scroll margin)
    $("#chk-suggestion-h").focus({ preventScroll: true });
  }

  course.modules.forEach(function (m) {
    var L = lessons[m];
    $("[data-check]", L.el).addEventListener("click", function () { check(m, true); });
    $("[data-notmet]", L.el).addEventListener("click", function () { notMet(m); });
  });
  $("[data-suggest]").addEventListener("click", showSuggestion);
  // Leaving the page empties every choice and everything the choices produced (the verdicts, the opened answers, a pressed "I have
  // not met this yet", the suggestion), so that Back (the browser's cache of the page) never shows one again.
  root.addEventListener("pagehide", function () {
    $all("input[type=radio]").forEach(function (i) { i.checked = false; i.disabled = false; });
    course.modules.forEach(function (m) {
      var L = lessons[m];
      L.checked = false; L.notMet = false; L.results = {};
      $("[data-check]", L.el).disabled = false;
      $("[data-notmet]", L.el).disabled = false;
      $("[data-notmet]", L.el).setAttribute("aria-pressed", "false");
      $("[data-note]", L.el).textContent = "";
      $("[data-result]", L.el).hidden = true;
      $("[data-result-list]", L.el).innerHTML = "";
      L.probes.forEach(function (p) { $all("[data-after]", p.box).forEach(function (d) { d.hidden = true; d.open = false; }); });
    });
    $("#chk-suggestion").hidden = true;
    $("[data-suggestion]").innerHTML = "";
  });

  $all(".p-static").forEach(function (el) { el.hidden = true; });
  $all("[data-after]").forEach(function (el) { el.hidden = true; });
  var html = document.documentElement;
  if (!/(^| )learn-ready( |$)/.test(html.className)) html.className += " learn-ready";
})(typeof window !== "undefined" ? window : this);
