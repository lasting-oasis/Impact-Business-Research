/* The progress part of the workspace: the progress page, which lists what this browser holds about each lesson's
   practice, lets the learner look at the record, clear one lesson or everything, keep a copy in a file, and load such a
   file back.
   Plain JavaScript, no libraries, a classic script served as a same-site file (assets/workspace.js) after core.js and
   records.js, only on the progress page. Nothing here makes a network request; the record is read through IBR.store, a
   saved file is made in the page, and a chosen file is read in the page and checked by IBR.records (records.js). */
(function (root) {
  "use strict";
  var IBR = root.IBR;
  // core.js or records.js did not load: the page stays as it is with scripts off
  if (typeof document === "undefined" || !IBR || !IBR.store || !IBR.records) return;
  var leftOut = IBR.records.leftOut, lostAnswers = IBR.records.lostAnswers, importText = IBR.records.importText, exportText = IBR.records.exportText;
  var MAX_FILE = IBR.records.MAX_FILE;

  /* ------------------------------------------------------------------ the progress page */
  var S = IBR.store, $ = IBR.dom.$, on = IBR.dom.on, show = IBR.dom.show;
  var countRows = IBR.countRows, evidenceOf = IBR.evidenceOf;
  var load = S.load, forgetAll = S.forgetAll, niceDate = S.niceDate;
  var PROBLEMS = {
    size: "Este archivo es demasiado grande para ser un archivo de progreso de IBR.",
    newer: "Este archivo fue guardado por una versión más reciente de este sitio, que esta página no puede leer.",
    toobig: "Este archivo contiene más de lo que este navegador conserva.",
    other: "Este archivo no es un archivo de progreso de IBR."
  };

  function initProgress(meta) {
    var list = document.getElementById("progress-list"), note = document.getElementById("progress-storage");
    var forgetBtn = document.getElementById("forget-btn"), confirmBox = document.getElementById("forget-confirm");
    var done = document.getElementById("forget-done");
    var newer = document.getElementById("progress-newer"), keep = document.getElementById("keep-live");
    var aside = document.getElementById("progress-aside"), rawBox = document.getElementById("raw-box");
    var imported = document.getElementById("progress-imported");
    // The names of every part set aside, read again from each value kept under the second key.
    function asideNames() {
      var out = [];
      (S.kept() ? [] : S.asideValues()).forEach(function (v) {
        var m;
        try { m = IBR.migrate(JSON.parse(v), today()); } catch (e) { m = null; }
        (m && m.aside ? m.aside : ["una parte que esta página no puede nombrar"]).forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
      });
      return out;
    }
    function syncNotices() {
      var names = asideNames();
      show(note, !S.persistent());
      show(keep, !S.kept());          // a record this page cannot read is never exported over or replaced
      if (newer) { newer.textContent = S.kept() ? (S.kept() === "newer" ? S.NEWER_LINE : S.UNREADABLE_LINE) : ""; show(newer, !!S.kept()); }
      aside.textContent = names.length ? S.ASIDE_LINE + names.join(", ") + ". It is kept as it was, apart from your record." : "";
      show(aside, !!names.length);
      show(rawBox, !!S.kept() || !!names.length);     // what this page cannot read can still be saved, unchanged
    }
    S.listen(syncNotices);

    function line(ul, text) { var li = document.createElement("li"); li.textContent = text; ul.appendChild(li); }
    function button(text, fn) {
      var b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = text; on(b, "click", fn); return b;
    }
    function clearer(ref, art) {
      var box = document.createElement("div"), p = document.createElement("p"), open = button("Borrar el progreso de esta lección", function () {
        show(box, true); box.lastChild.focus();      // the focus starts on Cancel
      });
      box.hidden = true; box.className = "p-clear-one"; p.setAttribute("role", "status");
      p.textContent = "¿Quitar el registro de esta lección de este navegador?";
      box.appendChild(p);
      box.appendChild(button("Sí, borrarlo", function () {
        S.forgetLesson(ref); render();
        done.textContent = "El progreso de esta lección se borró de este navegador.";
        var a = $("a", list); if (a) a.focus();
      }));
      box.appendChild(button("Cancelar", function () { show(box, false); open.focus(); }));
      art.appendChild(open); art.appendChild(box);
    }
    // Each question whose review entry says it was remembered after a week or more, with the day: apart from the counts of
    // evidence, with no total. Only an entry of the question's current form, in a record this page counts, is read.
    function remembered(art, st, L, m) {
      var ul = document.createElement("ul"), rv = st.review || {};
      ul.className = "plain p-remembered"; ul.setAttribute("aria-label", "Recordado después de una semana o más");
      Object.keys(m.titles || {}).forEach(function (id) {
        var e = rv[id], t = m.titles[id];
        if (e && e.h === m.hashes[id] && IBR.entryOk(e) && IBR.validDate(e.retained) && IBR.live(L.items, m, id))
          line(ul, "Recordado después de una semana o más: " + niceDate(e.retained) + ". " + t + (/[.?!]$/.test(t) ? "" : "."));
      });
      if (ul.firstChild) art.appendChild(ul);
    }
    // The steps of a lesson the stored position has seen, read as the step view reads it (a missing seen is empty, an entry of
    // another shape is absent); only ids the lesson has now are counted. Nothing is written.
    function stepsSeen(st, ref, ids) {
      var m = (st.modules || {})[ref], n = 0;
      if (!m || typeof m !== "object" || typeof m.v !== "number" || (m.step != null && typeof m.step !== "string") ||
          (m.done != null && !IBR.validDate(m.done))) return 0;
      if (!Array.isArray(m.seen) || !m.seen.every(function (x) { return typeof x === "string"; })) return 0;
      ids.forEach(function (id) { if (m.seen.indexOf(id) >= 0) n++; });
      return n;
    }
    function render() {
      var st = load(), refs = Object.keys(meta.lessons);
      if (IBR.dueSync) IBR.dueSync();      // the suggestion above follows this record
      list.innerHTML = "";
      imported.textContent = !S.kept() && IBR.validDate(st.imported) ? "Algunos de estos registros se cargaron desde un archivo el " + niceDate(st.imported) +
        ". Records from a file are your own report of what a browser held." : "";
      show(imported, !!imported.textContent);
      if (S.kept()) return;          // the stored records are left as they are, and nothing is said about them here
      refs.forEach(function (ref) {
        var m = meta.lessons[ref], L = st.lessons[ref], e = evidenceOf(L, m);
        var art = document.createElement("article"); art.className = "p-prog";
        var h = document.createElement("h2"), a = document.createElement("a");
        a.href = m.href; a.textContent = m.lesson_title; h.appendChild(a); art.appendChild(h);
        var ul = document.createElement("ul"); ul.className = "plain";
        if (!L) { line(ul, "No se abrió en este navegador."); }
        else {
          line(ul, "Opened: " + (L.opened ? niceDate(L.opened) : "sin registrar") + ".");
          var end = IBR.ended(st, ref);
          line(ul, "Llegó al final de la lección: " + (end ? niceDate(end) : "aún no") + ".");
          var sn = m.steps ? stepsSeen(st, ref, m.steps) : 0;
          if (sn) line(ul, "Pasos vistos: " + sn + " of " + m.steps.length + ".");
          countRows(e, m).forEach(function (r) {
            if (r[0] === "Evidencia de comprensión") line(ul, "Evidencia de comprensión, según la regla de este conjunto de práctica: " + (e.met ? "reached." : "aún no lograda."));
            else line(ul, r[0] + ": " + r[1] + (/[.]$/.test(r[1]) ? "" : "."));
          });
        }
        art.appendChild(ul);
        var p = document.createElement("p"); p.className = "p-hint"; p.textContent = "La regla: " + m.evidence.rule;
        art.appendChild(p);
        if (L) remembered(art, st, L, m);
        if (L) clearer(ref, art);
        list.appendChild(art);
      });
      if (!refs.length) { var p2 = document.createElement("p"); p2.textContent = "Ninguna lección tiene todavía una sección de práctica."; list.appendChild(p2); }
      var raw = document.getElementById("inspect-text");
      try { raw.textContent = JSON.stringify(st, null, 1); } catch (e) { raw.textContent = "Este registro no se puede mostrar como texto."; }
    }
    on(forgetBtn, "click", function () { show(confirmBox, true); $("#forget-yes").focus(); });
    on(document.getElementById("forget-no"), "click", function () { show(confirmBox, false); forgetBtn.focus(); });
    on(document.getElementById("forget-yes"), "click", function () {
      forgetAll(); show(confirmBox, false); render();
      done.textContent = "Todo lo que este sitio guardaba en este navegador se ha eliminado.";
      forgetBtn.focus();
    });

    /* -- a copy in a file, and a file back */
    var exportBtn = document.getElementById("export-btn"), keepMsg = document.getElementById("keep-msg");
    function today() { return IBR.today(); }
    function download(name, text, type) {
      var url = URL.createObjectURL(new Blob([text], { type: type }));
      var a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return name;
    }
    // The file, and what was left out of it: a record the import checks would not keep (a day after today is written as
    // today, never a reason to leave one out).
    function wholeLessons(n) {            // a lesson left out whole takes its saved answers with it
      return n ? " Una lección excluida por completo se lleva consigo sus registros de respuestas guardados (" + n + " here)." : "";
    }
    function saveCopy() {
      var st = load(), n = leftOut(st, today());
      return "Se le pidió a su navegador que guardara " + download("ibr-learning-" + today() + ".json", exportText(st, today()), "application/json") + "." +
        (n ? " " + IBR.plural(n, "entry", "entries") + " que no coincidían con lo que conserva este sitio " + (n === 1 ? "was" : "were") + " excluidas de él." +
          wholeLessons(lostAnswers(st, today())) : "");
    }
    on(exportBtn, "click", function () { keepMsg.textContent = saveCopy(); });
    on(document.getElementById("raw-btn"), "click", function () {
      var r = S.raw();
      document.getElementById("raw-msg").textContent = r === null ? "Este navegador ya no lo conserva." :
        "Se le pidió a su navegador que guardara " + download("ibr-learning-unread-" + today() + ".txt", r, "text/plain") + ", tal como lo conserva este navegador.";
    });
    var persistBtn = document.getElementById("persist-btn");
    if (persistBtn && navigator.storage && navigator.storage.persist) {
      show(persistBtn, true);
      on(persistBtn, "click", function () {
        navigator.storage.persist().then(function (yes) {
          keepMsg.textContent = yes ? "Este navegador aceptó conservar lo que guarda este sitio." :
            "Este navegador no aceptó conservar lo que guarda este sitio. Guardar una copia en un archivo sigue funcionando.";
        }, function () { keepMsg.textContent = "Este navegador no aceptó conservar lo que guarda este sitio."; });
      });
    }
    var file = document.getElementById("import-file"), msg = document.getElementById("import-msg");
    var box = document.getElementById("import-confirm"), pending = null;
    function closeImport(text) { pending = null; show(box, false); file.value = ""; msg.textContent = text || ""; }
    function problem(code) { closeImport((PROBLEMS[code] || PROBLEMS.other) + " No se cambió nada."); }
    on(file, "change", function () {
      var f = file.files && file.files[0];
      closeImport("");
      if (!f) return;
      if (f.size > MAX_FILE) { problem("size"); return; }
      var reader = new FileReader();
      reader.onerror = function () { problem("other"); };
      reader.onload = function () {
        var r = importText(String(reader.result), today(), S.localDay);      // an older file's times become the learner's days
        if (!r.ok) { problem(r.error); return; }
        pending = r.ok;
        var s = r.summary, here = holds(load()), there = holds(r.ok), text = "Este archivo contiene " + IBR.plural(there.lessons, "lesson") + " with " + IBR.plural(s.items, "registro de respuestas guardado") +
          " (" + there.counted + " contados como evidencia)" + (s.labs ? " and " + IBR.plural(s.labs, "laboratorio o experiencia guardado") : "") +
          (s.latest ? ", el más reciente: " + niceDate(s.latest) : "") + ".";
        if (there.held) text += " " + IBR.plural(there.held, "record") + " se conservarían pero no se contarían: fueron escritos por una versión más reciente de este sitio, o no son lo que la regla de este sitio pudo haber escrito.";
        if (there.unknown.length) text += " También contiene registros de " + (there.unknown.length === 1 ? "a lesson" : "lessons") + " que este sitio no tiene (" +
          there.unknown.join(", ") + "); they would be kept but not listed.";
        if (s.dropped || s.stores.length) text += " " + (s.dropped ? IBR.plural(s.dropped, "entry", "entries") : "Algunas partes") +
          " no coincidían con lo que conserva este sitio y se excluirán" + (s.stores.length ? " (" + s.stores.join(", ") + ")" : "") + "." +
          wholeLessons(s.lost);
        text += " Este navegador conserva ahora " + IBR.plural(here.lessons, "lesson") + " (" + here.counted + " contados como evidencia).";
        var lost = leftOut(load(), today());      // held here, but no file can carry it
        if (lost) text += " También contiene " + IBR.plural(lost, "entry", "entries") + " that did not match what this site keeps; replacing would remove " + (lost === 1 ? "it" : "them") + "." +
          wholeLessons(lostAnswers(load(), today()));
        if (there.counted < here.counted) text += " El archivo tiene menos respuestas contadas que este navegador: reemplazar haría perder " + (here.counted - there.counted) + ".";
        document.getElementById("import-summary").textContent = text + " Los registros de un archivo son su propio informe de lo que conservaba un navegador. ¿Reemplazar lo que conserva este navegador con él?";
        show(box, true);
        $("#import-yes").focus();
      };
      reader.readAsText(f);
    });
    on(document.getElementById("import-yes"), "click", function () {
      if (!pending || S.kept()) { closeImport(""); return; }
      pending.imported = today();
      closeImport(S.save(pending) ? "Su archivo reemplazó lo que conservaba este navegador." :
        "Este navegador no guardó los registros del archivo. Se muestran en esta página solo hasta que la cierre.");
      render();
    });
    on(document.getElementById("import-no"), "click", function () { closeImport("No se cambió nada."); file.focus(); });
    on(document.getElementById("import-copy"), "click", function () { msg.textContent = saveCopy(); });

    // Lessons and counted answers in a record: the lessons this site has, counted as their pages count them, and the names
    // of any others.
    function holds(st) {
      var out = { lessons: 0, counted: 0, held: 0, unknown: [] };
      Object.keys(st.lessons || {}).forEach(function (ref) {
        if (!Object.prototype.hasOwnProperty.call(meta.lessons, ref)) { out.unknown.push(ref); return; }
        var e = evidenceOf(st.lessons[ref], meta.lessons[ref]);
        out.lessons++; out.counted += e.items.done; out.held += e.held + e.newer;
      });
      return out;
    }

    show(document.getElementById("progress-live"), true);
    show(document.getElementById("progress-nojs"), false);
    load();
    syncNotices();
    render();
    S.onChange(function () { syncNotices(); render(); });      // another tab answered, cleared or loaded a file
  }

  var pm = document.getElementById("progress-data");
  if (pm) initProgress(JSON.parse(pm.textContent));
  IBR.ready();
})(typeof window !== "undefined" ? window : this);
