/* "Donde lo dejó" on the Academy Overview. A classic script (assets/page-overview.js) loaded after core.js, review.js, the
   review index and page-review.js; it does nothing on a page without #continue and stops where core.js did not load, so the page
   stays complete and the section stays hidden with scripts off. It reads this browser's record and writes nothing: the lessons
   and labs it can name come from the page's own data block (the lessons and labs this build has, in the order of the course),
   never from the record. Read: lessons[ref].opened, modules[ref].step, .seen and .done (seen compared with the lesson's current
   step ids), whether a lesson was read to the end (IBR.ended: lessons[ref].reached_end or modules[ref].done, the rule the
   Progress page uses too),
   labs[id].branches[*].log.updated, in a private preview modules["story-" + id].step and experiences[id].branches[*].log.updated,
   and, through page-review.js, the review entries and dismissed["due:practice"]. A lesson
   read to the end gives way to the next lesson of its course not yet opened (the data block's `next`), or, at the course's
   end, to its own practice. The record is read when the page opens, when this browser reports a change and after the
   suggestion is put off; nothing polls. */
(function (root) {
  "use strict";
  var IBR = root.IBR, doc = root.document;
  if (!doc || !IBR || !IBR.store) return;
  var S = IBR.store, $ = IBR.dom.$, on = IBR.dom.on;
  var sec = $("#continue"), dataEl = $("#overview-data"), data;
  if (!sec || !dataEl) return;
  try { data = JSON.parse(dataEl.textContent); } catch (e) { return; }
  var box = $("#due-suggestion"), lines = $("#continue-lines"), evid = $("#continue-evidence"), toc = $("#toc-continue");
  var PROGRESS = "progress.html";

  function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function child(o, k) { return isObj(o) && own(o, k) && isObj(o[k]) ? o[k] : null; }
  function count(n, one) { return n + " " + one + (n === 1 ? "" : "s"); }
  function el(tag, text) { var e = doc.createElement(tag); if (text) e.textContent = text; return e; }
  function link(href, text) { var a = el("a", text); a.href = href; return a; }
  function para(before, a, after) {
    var p = el("p", before);
    if (a) { p.appendChild(a); p.appendChild(doc.createTextNode(after || "")); }
    return p;
  }
  // The step view's own reading of modules[ref]: another shape is absent, a missing seen is empty.
  function position(st, ref) {
    var m = child(st.modules, ref);
    if (m && m.seen == null) m = { v: m.v, step: m.step, done: m.done, seen: [] };
    return m && typeof m.v === "number" && Array.isArray(m.seen) && (m.step == null || typeof m.step === "string") &&
      (m.done == null || IBR.validDate(m.done)) && m.seen.every(function (x) { return typeof x === "string"; }) ? m : null;
  }
  function listOf(items) {
    var ul = el("ul");
    ul.className = "left";
    items.forEach(function (it) { var li = el("li"); li.appendChild(link(it[0], it[1])); li.appendChild(el("span", it[2])); ul.appendChild(li); });
    return ul;
  }

  function render() {
    if (IBR.dueSync) IBR.dueSync();
    var st = S.load(), kept = S.kept(), notes = [], lessons = [], labs = [], tales = [], opened = 0, read = 0;
    lines.textContent = "";
    evid.textContent = "";
    if (!S.persistent()) notes.push(para("This browser is not keeping your progress, so this page cannot show where you left off. Lessons and practice still work; nothing will be remembered."));
    if (kept) notes.push(para((kept === "newer" ? S.NEWER_LINE : S.UNREADABLE_LINE) + " ", link(PROGRESS, "Su progreso"), kept === "newer" ? " dice más." : " puede guardarlo en un archivo, sin cambios."));
    else if (S.asideValues().length) notes.push(para("Una parte de lo que guardaba este navegador no se pudo leer y se dejó aparte. ", link(PROGRESS, "Su progreso"), " indica cuál parte."));
    if (!kept) {
      var byRef = {}, named = {};
      data.lessons.forEach(function (l) { byRef[l.ref] = l; });
      // a lesson this list would say nothing of (no valid day opened, no step reached, not read to the end) is not yet opened
      function untouched(ref) {
        var L = child(st.lessons, ref), m = position(st, ref);
        return !(L && IBR.validDate(L.opened)) && !(m && typeof m.step === "string") && !IBR.ended(st, ref);
      }
      data.lessons.forEach(function (l) {
        var L = child(st.lessons, l.ref), m = position(st, l.ref), seen = 0, going, end = IBR.ended(st, l.ref), day = L && IBR.validDate(L.opened) ? L.opened : null;
        if (day) opened++;
        if (end) read++;
        going = !!l.steps && !!m && typeof m.step === "string" && !m.done;
        if (going) l.steps.forEach(function (id) { if (m.seen.indexOf(id) >= 0) seen++; });
        if (going) lessons.push([l.href, l.title, "Pasos vistos: " + seen + " of " + l.steps.length + "."]);
        else if (day && !end) lessons.push([l.href, l.title, "Abierta el " + S.niceDate(day) + ". Not read to the end yet."]);
        if (!end) return;
        // read to the end: the next lesson of its course not yet opened, or, at the course's end, the lesson's own practice
        var n = byRef[l.next];
        while (n && !untouched(n.ref) && IBR.ended(st, n.ref)) n = byRef[n.next];
        if (n && untouched(n.ref) && !named[n.ref]) { named[n.ref] = 1; lessons.push([n.href, n.title, "Siguiente en el orden sugerido, después de " + l.title + ".", 1]); }
        else if (!l.next && l.practice) lessons.push([l.href + "#practice", l.title, "Leída hasta el final el " + S.niceDate(end) + ". Its practice is at the end of the lesson."]);
      });
      data.labs.forEach(function (lab) {
        var r = child(st.labs, "lab:" + lab.slug), n = 0, last = null;
        ["a", "b", "c"].forEach(function (k) {
          var b = child(r && r.branches, k), g = child(b, "log");
          if (!g) return;
          n++;
          if (IBR.validDate(g.updated) && (!last || g.updated > last)) last = g.updated;
        });
        if (n) labs.push([lab.href, lab.title, "Un laboratorio. Planes guardados: " + n + "." + (last ? " Último cambio el " + S.niceDate(last) + "." : "")]);
      });
      // a story's chapter reached: modules["story-" + id].step is "chNN:weeks run"; its plans are experiences[id].branches
      (data.stories || []).forEach(function (sto) {
        var m = child(st.modules, "story-" + sto.id), step = m && typeof m.step === "string" ? m.step.split(":")[0] : "";
        var ch = step && Object.prototype.hasOwnProperty.call(sto.chapters, step) ? sto.chapters[step] : null;
        if (!ch) return;
        var r = child(st.experiences, sto.id), n = 0, last = null;
        ["a", "b", "c"].forEach(function (k) {
          var g = child(child(r && r.branches, k), "log");
          if (!g) return;
          n++;
          if (IBR.validDate(g.updated) && (!last || g.updated > last)) last = g.updated;
        });
        tales.push([ch.href, sto.title + ", chapter " + ch.n + ": " + ch.title,
          "Planes guardados: " + n + "." + (last ? " Último cambio el " + S.niceDate(last) + "." : "")]);
      });
    }
    notes.forEach(function (p) { lines.appendChild(p); });
    if (lessons.length || labs.length || tales.length) lines.appendChild(el("p", "En este navegador, en el orden del curso:"));
    if (lessons.length) {
      // "more" counts only lessons Your progress lists: a next lesson not yet opened has no entry there
      var shown = lessons.slice(0, 3), more = lessons.slice(3).filter(function (x) { return !x[3]; }).length, ul = listOf(shown);
      lines.appendChild(ul);
      if (more) lines.appendChild(para("and " + count(more, "more lesson") + ": ", link(PROGRESS, "Su progreso"), ""));
    }
    if (labs.length) lines.appendChild(listOf(labs.slice(0, 2)));
    if (tales.length) lines.appendChild(listOf(tales.slice(0, 2)));
    if (opened && !kept) {
      evid.appendChild(doc.createTextNode("Abiertas en este navegador: " + count(opened, "lesson") + ". Read to the end: " + read + ". Each lesson's practice says what counts as evidence of understanding, and "));
      evid.appendChild(link(PROGRESS, "Su progreso"));
      evid.appendChild(doc.createTextNode(" lo muestra, lección por lección. También puede guardar una copia en un archivo."));
    }
    refresh();
  }
  // The section is there while something in it is: a line above, or the suggestion that questions are due.
  function refresh() {
    var has = lines.hasChildNodes() || !!(box && !box.hidden);
    sec.hidden = !has;
    if (toc) toc.hidden = !has;
  }

  // page-review.js has already put the suggestion off by the time these run (its handlers were added first)
  if (box) ["#due-later", "#due-off"].forEach(function (id) { on($(id, box), "click", refresh); });
  S.listen(render);
  S.onChange(render);
  render();
})(typeof window !== "undefined" ? window : this);
