/* "Sugerido a continuación" on the Academy Overview, in a private preview build only (assets/page-suggest.js, after page-overview.js).
   Up to three suggestions of the rules resume, interp, transfer and place, each with the reason it was made, "Ahora no" (set
   aside for seven days) and "No volver a sugerir esto". It reads lessons[ref].items (the hash and outcome of each answer),
   modules[ref].step and .done, lessons[ref].opened, placement[course] and dismissed[rule:target]; it writes only
   dismissed[rule:target], the shape the review suggestion's own "not now" keeps. The pages it may name come from the page's
   data block (#overview-data, its `suggest` part), never from the record. Nothing polls, and nothing it reads or writes leaves the browser (the site-wide font request is the only outside request a page makes). */
(function (root) {
  "use strict";
  // A day YYYY-MM-DD (the shape the record keeps; IBR.validDate checks the calendar where core.js is loaded).
  function dateOk(x) { return typeof x === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x) && (!root.IBR || !root.IBR.validDate || root.IBR.validDate(x)); }
  // The rules resume, interp, transfer and place (python: recommend.suggest): at most three, in rule order; dismissed ones out.
  var REASONS = { resume: "Usted estuvo aquí la última vez.", interp: "Usted puede resolver esto con cifras. Esta pregunta plantea qué significa la cifra.",
    transfer: "Esa verificación puso la idea en un contexto nuevo. Aquí está en otro distinto.",
    place: "Sus respuestas a la verificación inicial sugieren empezar aquí. Usted puede empezar donde quiera." };
  // One normalisation, the same in recommend.py: a part of the wrong kind counts as absent (an object part that is not a
  // plain object is empty; done and opened count only as a valid day; missed and shown only as a non-empty list).
  function isO(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function part(x, k) { var v = isO(x) && Object.prototype.hasOwnProperty.call(x, k) ? x[k] : null; return isO(v) ? v : {}; }
  function own(x, k) { return Object.prototype.hasOwnProperty.call(x, k) ? x[k] : undefined; }
  function listed(x) { return Array.isArray(x) && x.length > 0; }
  function suggest(st, data, today) {
    var out = [], mods = part(st, "modules"), ls = part(st, "lessons");
    function rec(q) { var e = own(part(part(ls, q[0]), "items"), q[1]); return isO(e) ? e : null; }
    function counts(q) { var e = rec(q); return !!e && e.h === q[2] && e.counts === true; }
    function tried(q) { var e = rec(q); return !!e && e.h === q[2]; }
    (data.lessons || []).forEach(function (l) {
      var m = own(mods, l.ref);
      if (isO(m) && typeof m.step === "string" && m.step && !dateOk(m.done) && (l.steps || []).indexOf(m.step) >= 0) out.push(["resume", "step:" + l.ref + "/" + m.step]);
    });
    (data.interp || []).forEach(function (o) {
      var c = o.numeric.concat(o.other).filter(counts);
      if (c.length && c.every(function (q) { return o.numeric.indexOf(q) >= 0; })) {
        var f = o.other.filter(function (q) { return !tried(q); });
        if (f.length) out.push(["interp", "item:" + f[0][0] + "/" + f[0][1]]);
      }
    });
    (data.transfer || []).forEach(function (o) {
      var bad = o.checks.filter(function (q) { var e = rec(q); return tried(q) && !counts(q) && (listed(e.missed) || listed(e.shown)); });
      if (bad.length) {
        var el = o.checks.filter(function (q) { return q[0] !== bad[0][0] && !tried(q); });
        if (el.length) out.push(["transfer", "item:" + el[0][0] + "/" + el[0][1]]);
      }
    });
    Object.keys(data.courses || {}).forEach(function (c) {
      var refs = data.courses[c], p = own(part(st, "placement"), c);
      if (isO(p) && typeof p.suggested === "string" && refs.indexOf(p.suggested) >= 0 && !refs.some(function (r) {
        var L = own(ls, r); return (isO(L) && dateOk(L.opened)) || isO(own(mods, r)); })) out.push(["place", "lesson:" + p.suggested]);
    });
    var seen = {}, picked = [];
    out.forEach(function (x) {
      var key = x[0] + ":" + x[1], d = own(part(st, "dismissed"), key);
      var off = isO(d) && (d.forever === true || (dateOk(d.until) && d.until > today));
      if (seen[key] || off) return;
      seen[key] = 1; picked.push({ rule: x[0], target: x[1], reason: REASONS[x[0]] });
    });
    return picked.slice(0, 3);
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { suggest: suggest }; return; }
  var IBR = root.IBR, doc = root.document;
  if (!doc || !IBR || !IBR.store) return;
  var S = IBR.store, $ = IBR.dom.$, on = IBR.dom.on, dataEl = $("#overview-data"), lines = $("#continue-lines"), data;
  if (!dataEl || !lines) return;
  try { data = JSON.parse(dataEl.textContent); } catch (e) { return; }
  function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function el(tag, text) { var e = doc.createElement(tag); if (text) e.textContent = text; return e; }
  function link(href, text) { var a = el("a", text); a.href = href; return a; }
  // the section page-overview.js shows or hides: there while something is in it (a line, a suggestion, the due suggestion)
  function show() {
    var sec = $("#continue"), toc = $("#toc-continue"), box = $("#due-suggestion"), has = lines.hasChildNodes() || !!(box && !box.hidden);
    if (sec) sec.hidden = !has;
    if (toc) toc.hidden = !has;
  }

  var sug = null, status = el("p");
  status.className = "vh"; status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
  // outside "Donde lo dejó", so it is still read when the last suggestion goes and the section is hidden
  var sec0 = $("#continue"); if (sec0 && sec0.parentNode) sec0.parentNode.insertBefore(status, sec0.nextSibling);
  function suggestions() {
    if (!data.suggest || S.kept()) return;
    // inside the lines page-overview.js redraws, first: a redraw empties them and this puts it back
    if (!sug) { sug = el("div"); sug.id = "continue-suggest"; }
    sug.textContent = "";
    if (sug.parentNode) sug.parentNode.removeChild(sug);
    var st = S.load(), list = suggest(st, data.suggest, IBR.today());
    if (list.length) lines.insertBefore(sug, lines.firstChild);
    show();
    if (!list.length) return;
    sug.appendChild(el("h3", "Más sugerencias"));
    var ul = el("ul");
    list.forEach(function (x, idx) {
      var key = x.target.slice(x.target.indexOf(":") + 1).split("/"), pg = data.suggest.pages[key[0]] || data.suggest.pages[x.target.slice(7)];
      if (!pg) return;
      var q = x.target.slice(x.target.indexOf(":") + 1), isQ = x.rule === "interp" || x.rule === "transfer",
        anchor = isQ ? own(data.suggest.anchors || {}, q) : null, title = isQ ? own(data.suggest.titles || {}, q) : null,
        name = pg[1] + (title ? ": " + title : x.rule === "resume" ? ": donde se detuvo" : "");
      var li = el("li"), href = pg[0] + (anchor ? "#" + anchor : "");
      li.appendChild(link(href, name)); li.appendChild(el("span", " " + x.reason + " "));
      [["Ahora no", function (d) { for (var i = 0; i < 7; i++) d = IBR.dayAfter(d); return { until: d }; }],
       ["No volver a sugerir esto", function () { return { forever: true }; }]].forEach(function (b) {
        var bt = el("button", b[0]); bt.type = "button"; bt.className = "btn w"; bt.setAttribute("aria-label", b[0] + ": " + name);
        on(bt, "click", function () {
          var s2 = S.load(); if (!isObj(s2.dismissed)) s2.dismissed = {};
          s2.dismissed[x.rule + ":" + x.target] = b[1](IBR.today()); S.save(s2); suggestions();
          // keep the learner's place: the next suggestion's link, else the section's heading; say what was set aside
          var links = sug.querySelectorAll("li a"), h = $("#continue-h") || sug.querySelector("h3");
          var to = links[Math.min(idx, links.length - 1)] || (h && h.offsetParent !== null ? h : $("main h1") || $("h1"));
          if (to) { if (!to.getAttribute("href") && !to.hasAttribute("tabindex")) to.setAttribute("tabindex", "-1"); to.focus(); }
          status.textContent = name + (b[0] === "Ahora no" ? ": dejada aparte por siete días." : ": no se volverá a sugerir.");
        });
        li.appendChild(bt);
      });
      ul.appendChild(li);
    });
    sug.appendChild(ul);
  }
  S.onChange(suggestions);
  suggestions();
})(typeof window !== "undefined" ? window : this);
