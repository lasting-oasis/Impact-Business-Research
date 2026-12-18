(function () {
  "use strict";
  var IBR = window.IBR, doc = document, root = doc.documentElement;
  var src = doc.getElementById("module-data"), bar = doc.querySelector(".st-bar");
  if (!IBR || !IBR.store || !IBR.lesson || !src || !bar || !/(^| )learn-ready( |$)/.test(root.className)) return;
  var S = IBR.store, $ = IBR.dom.$, $all = IBR.dom.$all, on = IBR.dom.on;
  var data, steps, ids, owner = {}, blocks, sec, head = [], end, live, sum, inner, after, gos, last, firstItem, at = -1, active = false;

  // what the view hides is marked, so that print and one-page reading show it again
  function hide(el, yes) {
    if (!el) return;
    if (yes) { if (!el.hidden) { el.hidden = true; el.setAttribute("data-step-hidden", ""); } }
    else if (el.hasAttribute("data-step-hidden")) { el.hidden = false; el.removeAttribute("data-step-hidden"); }
  }
  function label(i) { return "Step " + (i + 1) + " of " + ids.length + ": " + steps[i].title; }
  function visible(el) { return el.getClientRects().length > 0; }
  function focusOn(el) {
    if (!el) return;
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus();
  }
  function firstHeading() { return $all("#content h2,#content h3,#content h4").filter(visible)[0]; }

  // modules[REF] = {v, step, seen, done}; an entry of another shape is treated as absent (a missing or null seen is empty)
  function entry() {
    var m = (S.load().modules || {})[data.module];
    if (m && typeof m === "object" && m.seen == null) m.seen = [];
    return m && typeof m === "object" && typeof m.v === "number" && Array.isArray(m.seen) && (m.step == null || typeof m.step === "string") &&
      (m.done == null || IBR.validDate(m.done)) && m.seen.every(function (x) { return typeof x === "string"; }) ? m : null;
  }
  function record(i) {
    var m = entry() || { seen: [] }, st = S.load(), seen = m.seen.slice();
    if (seen.indexOf(ids[i]) < 0) seen.push(ids[i]);
    st.modules = st.modules || {};
    st.modules[data.module] = { v: data.version, step: ids[i], seen: seen,
      done: m.done || (ids.every(function (x) { return seen.indexOf(x) >= 0; }) ? S.now() : null) };
    S.save(st);
  }
  function resume() {
    var m = entry(), i = m ? ids.indexOf(m.step) : 0;
    if (i >= 0) return i;
    for (i = 0; i < ids.length; i++) if (m.seen.indexOf(ids[i]) < 0) return i;
    return 0;
  }
  function pref(v) {
    var st = S.load();
    if (v) { st.prefs = st.prefs || {}; st.prefs.reading = v; S.save(st); }
    return (st.prefs || {}).reading;
  }

  // the summary, drawn by the builder: each item's state as the panel counts it (lesson.js), and its review date
  function draw() {
    var L = IBR.lesson, rv = S.load().review || {}, fb = $("[data-st-fb]");
    try {
      var W = JSON.parse($("[data-st-out]").getAttribute("data-st-words"));
      $all("[data-st-state]").forEach(function (el) {
        var id = el.getAttribute("data-st-state"), e = rv[id];
        el.textContent = W[L.state(id)] + (IBR.entryOk(e) && e.h === L.data.hashes[id] ? ". Review from " + S.niceDate(e.due) : "");
      });
      if (fb) fb.hidden = true;
    } catch (x) { if (fb) fb.hidden = false; }
  }
  function show(i) {
    var s = steps[i];
    at = i;
    blocks.forEach(function (el) { hide(el, owner[el.getAttribute("data-block")] !== i); });
    hide(sec, !s.items.length);
    head.forEach(function (el) { hide(el, el.tagName !== "H2" && i !== firstItem); });
    hide(end, s.blocks.indexOf(last) < 0);
    sum.hidden = s.type !== "summary";
    if (!sum.hidden) draw();
    $("[data-st-pos]").textContent = label(i);
    gos.forEach(function (b) { var to = i + +b.getAttribute("data-st-go"); b.hidden = to < 0 || to >= ids.length; });
    $all(".st-list a").forEach(function (a, j) { if (j === i) a.setAttribute("aria-current", "step"); else a.removeAttribute("aria-current"); });
    $(".st-list").open = false;
    record(i);
  }
  function changed(i, el) {      // a change the reader asked for: announced, focus moved
    if (i !== at) { show(i); live.textContent = label(i); }
    focusOn(el || firstHeading());
    IBR.lesson.end();
  }
  function go(i) {
    if (i < 0 || i >= ids.length) return;
    history.pushState(null, "", "#" + ids[i]);
    changed(i, null);
  }
  // the step "#practice" names: the first step with questions at or after the one shown, else the first of them
  function practiceStep() {
    for (var i = Math.max(at, 0); i < steps.length; i++) if (steps[i].items.length) return i;
    return firstItem;
  }
  // the step an address names: a step id, #practice, or an element by its block
  function fromHash() {
    var h, el, b, i;
    try { h = decodeURIComponent(location.hash.slice(1)); } catch (x) { return null; }
    if (!h) return null;
    i = ids.indexOf(h);
    if (i >= 0) return [i, null];
    if (h === "practice" || h === "practice-h") return [practiceStep(), doc.getElementById("practice-h")];
    el = doc.getElementById(h);
    b = el && el.closest("[data-block]");
    if (!b) return null;
    return [owner[b.getAttribute("data-block")], /^H[1-6]$/.test(el.tagName) ? el : $(".p-h", el) || el];
  }
  function route() {
    var r = active && fromHash();
    if (r) changed(r[0], r[1]);
  }

  function labels() {
    $all("[data-st-mode]").forEach(function (b) { b.textContent = active ? "Leer como una sola página" : "Leer por pasos"; });
  }
  function stepMode(i) {
    active = true;
    root.classList.add("st-on");
    inner.hidden = after.hidden = false;
    labels();
    show(i);
  }
  function pageMode() {
    active = false;
    $all("[data-step-hidden]").forEach(function (el) { hide(el, false); });
    root.classList.remove("st-on", "st-focus");
    $("[data-st-focus]").setAttribute("aria-pressed", "false");
    inner.hidden = after.hidden = sum.hidden = true;
    labels();
  }

  try {
    data = JSON.parse(src.textContent);
    steps = data.steps;
    ids = steps.map(function (s) { return s.id; });
    steps.forEach(function (s, i) {
      s.blocks.concat(s.items.map(function (x) { return "i:" + x; })).forEach(function (k) {
        if (owner.hasOwnProperty(k)) throw new Error(k);
        owner[k] = i;
      });
    });
    blocks = $all("[data-block]");
    var seen = {};
    blocks.forEach(function (el) {
      var k = el.getAttribute("data-block");
      if (!owner.hasOwnProperty(k) || seen[k]) throw new Error(k);
      seen[k] = 1;
      if (k.charAt(0) === "h") last = k;
    });
    sec = $("#practice"); end = $("#lesson-end"); live = $("[data-st-live]"); sum = $("[data-st-sum]");
    inner = $("[data-st-in]"); after = $("[data-st-after]");
    if (Object.keys(owner).length !== blocks.length || ids.length < 2 || !sec || !live || !sum || !inner || !after) return;
    for (var el = sec.firstElementChild; el && !el.hasAttribute("data-block"); el = el.nextElementSibling)
      if (!el.matches(".p-storage,.p-newer,.p-dropped,.p-resume")) head.push(el);
    firstItem = steps.map(function (s) { return s.items.length > 0; }).indexOf(true);

    gos = $all("[data-st-go]");
    gos.forEach(function (b) { on(b, "click", function () { go(at + +b.getAttribute("data-st-go")); }); });
    $all("[data-st-mode]").forEach(function (b) {
      on(b, "click", function () {
        if (active) {
          pref("page");
          pageMode();
          history.replaceState(null, "", location.pathname + location.search);
        } else {
          pref("steps");
          var i = resume();
          history.replaceState(null, "", "#" + ids[i]);
          stepMode(i);
        }
        if (!visible(b)) bar.querySelector("[data-st-mode]").focus();
      });
    });
    on($("[data-st-focus]"), "click", function (ev) {
      ev.currentTarget.setAttribute("aria-pressed", String(root.classList.toggle("st-focus")));
    });
    window.addEventListener("hashchange", route);
    window.addEventListener("popstate", route);
    S.onChange(function () { if (active && steps[at].type === "summary") draw(); });

    bar.hidden = false;
    if (pref() === "page") pageMode();
    else {
      var r = fromHash();
      if (!r) {
        r = [resume(), null];
        history.replaceState(null, "", "#" + ids[r[0]]);
      }
      stepMode(r[0]);
      if (r[1]) r[1].scrollIntoView();
      IBR.lesson.end();
    }
  } catch (x) {
    $all("[data-step-hidden]").forEach(function (el) { hide(el, false); });
    root.classList.remove("st-on", "st-focus");
    $all(".st-bar,[data-st-after],[data-st-sum]").forEach(function (el) { el.hidden = true; });
  }
})();
