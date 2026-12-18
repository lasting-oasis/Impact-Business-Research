/* The Practice page's list of due questions, and the suggestion that questions are due. A classic script loaded after
   core.js, review.js, the review index and, on the Practice page, practice.js; it does nothing on a page without its
   elements or where one of those did not load (the page stays as it is with scripts off). The session is fixed when the
   page opens, a mode is chosen or the next session is asked for, and never moves while the learner answers. Written: the
   review entry afterAnswer gives for the first checked answer to a session's question (with practice.js's answer record),
   prefs.practice and dismissed["due:practice"]. "Dejar para después" writes nothing. */
(function (root) {
  "use strict";
  var IBR = root.IBR, doc = root.document;
  if (!doc || !IBR || !IBR.store || !IBR.review || !IBR.data || !IBR.data.reviewIndex) return;
  var S = IBR.store, R = IBR.review, X = IBR.data.reviewIndex, $ = IBR.dom.$, $all = IBR.dom.$all, on = IBR.dom.on, show = IBR.dom.show;
  var KEY = "due:practice", POSTPONE = 7;
  var graph = R.conceptIndex(X.concepts), names = {}, byId = {}, titles = {};
  X.concepts.forEach(function (c) { names[c.id] = c.name; });
  X.rows.forEach(function (r) { byId[r.item] = r; });
  Object.keys(X.lessons).forEach(function (ref) { titles[ref] = X.lessons[ref].title; });

  function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function today() { return IBR.today(); }
  function make(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function dueRows() { return S.kept() ? [] : R.dueRows(X.rows, S.load(), today()); }
  function ask(n) { return n === 1 ? "1 pregunta está" : n + " preguntas están"; }

  // Dismissing and postponing the suggestion.
  // "forever", "until <day>" or null: what the learner has done to the suggestion.
  function setAside(st) {
    var d = isObj(st.dismissed) ? st.dismissed[KEY] : null;
    if (!isObj(d)) return null;
    if (d.forever === true) return "forever";
    return IBR.validDate(d.until) && d.until > today() ? d.until : null;
  }
  function setDismissed(value) {
    var st = S.load();
    if (!isObj(st.dismissed)) st.dismissed = {};
    if (value) st.dismissed[KEY] = value; else delete st.dismissed[KEY];
    S.save(st);
  }

  function initSuggestion(box) {
    function sync() {
      var n = dueRows().length;
      show(box, n > 0 && !S.kept() && setAside(S.load()) === null);
      $("#due-text", box).textContent = R.dueReason(n);
    }
    function aside(v, said) { setDismissed(v); sync(); $("h1").focus(); $("#due-said").textContent = said; }
    on($("#due-later", box), "click", function () { var d = R.addDays(today(), POSTPONE); aside({ until: d }, "Sugerencia pospuesta hasta el " + S.niceDate(d) + "."); });
    on($("#due-off", box), "click", function () { aside({ forever: true }, "Esta sugerencia no se volverá a mostrar."); });
    $("h1").setAttribute("tabindex", "-1");
    S.listen(sync);
    IBR.dueSync = sync;
    sync();
  }

  // The Practice page.
  function initPage(page) {
    var count_ = $("#review-count"), lessons = $("#review-lessons"), session = $("#review-session"), groupsEl = $("#review-groups");
    var done = $("#review-done"), doneText = $("#review-done-text"), next = $("#review-next"), radios = $all("input[name=review-mode]");
    var params = new URLSearchParams(root.location.search), asked = params.has("module") ? params.get("module") : null;
    var mod = asked !== null && Object.prototype.hasOwnProperty.call(X.lessons, asked) ? asked : null;
    var stored = S.load(), mode = asked !== null ? "module" : stored.prefs && stored.prefs.practice === "module" ? "module" : "mixed";
    var questions = [];

    function notices() {
      $all(".p-storage").forEach(function (n) { n.textContent = S.persistent() ? "" : n.getAttribute("data-text"); });
      var k = $(".p-newer");
      k.textContent = S.kept() ? (S.kept() === "newer" ? S.NEWER_LINE : S.UNREADABLE_LINE) : "";
      show(k, !!S.kept());
    }
    S.listen(notices);
    notices();

    function resetLine() {
      var line = $("#due-reset"), a = setAside(S.load());
      $("#due-reset-text").textContent = a === "forever" ? "Usted desactivó la sugerencia de que hay preguntas pendientes de repaso." :
        "Usted pospuso la sugerencia de que hay preguntas pendientes de repaso hasta el " + (a ? S.niceDate(a) : "") + ".";
      show(line, a !== null);
    }
    on($("#due-reset-btn"), "click", function () { setDismissed(null); resetLine(); });

    function choose(m) {
      var st = S.load();
      if (!isObj(st.prefs)) st.prefs = {};
      st.prefs.practice = m;
      S.save(st);
      mode = m;
      if (m === "mixed" && asked !== null) { asked = null; mod = null; try { root.history.replaceState(null, "", root.location.pathname); } catch (e) { /* address left as it is */ } }
      start(false);
    }
    radios.forEach(function (r) { on(r, "change", function () { if (r.checked) choose(r.value); }); });
    on(next, "click", function () { start(true); });

    // One lesson's address, and the lessons with how many of their questions are due.
    function lessonList(rows) {
      lessons.textContent = "";
      if (mode !== "module") { lessons.hidden = true; return; }
      lessons.hidden = false;
      if (mod) {
        var p = make("p", "", "Practicando una lección: " + titles[mod] + ". ");
        var a = make("a", "", "Elegir otra lección");
        a.href = "?module=";
        p.appendChild(a);
        lessons.appendChild(p);
        return;
      }
      lessons.appendChild(make("h2", "", "Elegir una lección"));
      lessons.firstChild.id = "review-lessons-h";
      var ul = make("ul", "plain");
      X.order.forEach(function (ref) {
        if (!X.lessons[ref]) return;
        var n = rows.filter(function (r) { return r.module === ref; }).length, li = make("li"), a2 = make("a", "", ref + " " + titles[ref]);
        a2.href = "?module=" + encodeURIComponent(ref);
        li.appendChild(a2);
        li.appendChild(doc.createTextNode(": " + (n ? n + " due" : "ninguna pendiente")));
        ul.appendChild(li);
      });
      lessons.appendChild(ul);
    }

    function finish() {
      if (questions.some(function (q) { return q.state === "open" || q.state === "loading"; })) return;
      var n = dueRows().length;
      doneText.textContent = "Esta sesión terminó. " + (n ? ask(n) + " aún por repasar, incluidas las que dejó para después." : "Hoy no hay más preguntas pendientes.");
      show(next, n > 0);
      show(done, true);
    }

    function lessonAnswer(row) {
      var L = S.load().lessons[row.module];
      return isObj(L) && isObj(L.items) ? L.items[row.item] : null;
    }

    function lessonLink(row, frag, text) {
      var a = make("a", "", text);
      a.href = X.lessons[row.module].href.split("#")[0] + "#" + frag;
      return a;
    }

    function mount(q, row, item) {
      var id = row.item, vid = R.reviewVersion(row, lessonAnswer(row)), spec = {};
      q.slot.innerHTML = item.html;
      var head = $(".p-h", q.slot);      // the button tells which question it leaves
      if (head) q.leave.setAttribute("aria-describedby", head.id);
      spec[id] = item.spec;
      var hashes = {};
      hashes[id] = item.hash;
      IBR.practice.init(q.slot, { lesson: row.module, set: item.set, hashes: hashes, misc: item.misc, items: spec, models: {}, counts: {},
        tracked: { items: [id], predictions: [], tasks: [], transfer: [], self_checked: [] }, evidence: { items: [id], tasks: [], rule: "" } }, {
        versionOf: function () { return vid; },
        // the review answer: the first checked answer to this question on this page; written with the answer record
        answered: function (st, v, was, r, ok, vid2) {
          var t = r.at, old = isObj(st.review) ? st.review[id] : undefined, has = isObj(old) && old.h === row.hash, res;
          if (has && !IBR.entryOk(old)) return;
          q.first = r.counts === true && !was.counted;
          res = R.afterAnswer(has ? old : R.derivedEntry(row.hash, was.at, t), row.hash, t, { in_review: true, ok: ok, unaided: was.unaided, counted_before: was.counted,
            counts_after: r.counts === true, fresh: was.tries === 0 && row.fresh.indexOf(vid2) >= 0 });
          if (res && JSON.stringify(res) !== JSON.stringify(old)) { if (!isObj(st.review)) st.review = {}; st.review[id] = res; }
        },
        // the feedback has been shown: the question closes, and the next review is said
        after: function (v) {
          q.state = "answered";
          $all("input,select,textarea,button", v.el).forEach(function (c) { c.disabled = true; });
          $all(".p-actions", v.el).forEach(function (a) { a.hidden = true; });
          $all("p", v.detail).forEach(function (p) { if (/try again\.$/i.test(p.textContent.trim())) p.parentNode.removeChild(p); });
          var verdict = $(".p-verdict", v.fb);
          if (verdict) verdict.innerHTML = verdict.innerHTML.replace(/\s*If you ask which are wrong[^.]*\./, "");
          var e = S.load().review && S.load().review[id], note = make("div", "p-review-note");
          if (e && e.h === row.hash && IBR.entryOk(e)) note.appendChild(make("p", "", R.nextReviewSentence(e, today(), q.first)));
          var close = make("p", "", "Esta pregunta está cerrada para esta sesión. ");
          close.appendChild(lessonLink(row, v.el.id, "Practíquela de nuevo en la página de su lección"));
          close.appendChild(doc.createTextNode("."));
          note.appendChild(close);
          if (S.memoryOnly()) note.appendChild(make("p", "", "Este navegador no está guardando su progreso, así que el día indicado arriba no se conservará: esta pregunta volverá como si usted no la hubiera respondido aquí."));
          v.el.appendChild(note);
          q.leave.hidden = true;
          finish();
        }
      });
      if (q.state !== "left") q.state = "open";      // a question left while its script was loading stays left
    }

    function load(row, cb) {
      var rv = IBR.data.review = IBR.data.review || {};
      if (rv[row.item]) { cb(rv[row.item]); return; }
      var s = make("script");
      s.src = X.base + X.dir + row.item.replace(/\//g, "--") + ".js?v=" + row.v;
      s.onload = function () { cb(rv[row.item] || null); };
      s.onerror = function () { cb(null); };
      doc.head.appendChild(s);
    }

    function question(row, dueRow, t) {
      var box = make("div", "p-q"), why = make("p", "p-q-why", R.itemReason(dueRow, t, titles[row.module])), slot = make("div", "p-slot", "Cargando la pregunta.");
      var leave = make("button", "btn", "Dejar para después"), back = make("p", "p-left"), q = { state: "loading", slot: slot, leave: leave };
      leave.type = "button";
      back.hidden = true;
      back.appendChild(doc.createTextNode("Dejada para después. Sigue pendiente y no se guardó nada. "));
      var again = make("button", "btn", "Responderla ahora");
      again.type = "button";
      back.appendChild(again);
      on(leave, "click", function () {
        q.state = "left"; slot.hidden = true; leave.hidden = true; back.hidden = false; again.focus(); finish();
      });
      on(again, "click", function () {
        q.state = "open"; slot.hidden = false; leave.hidden = false; back.hidden = true; show(done, false);
        var f = $("input,select,button", slot); if (f) f.focus();
      });
      box.appendChild(why); box.appendChild(slot); box.appendChild(make("p", "p-actions")).appendChild(leave); box.appendChild(back);
      questions.push(q);
      load(row, function (item) {
        if (!item) {
          q.state = "left"; leave.hidden = true;
          slot.textContent = "No se pudo cargar esta pregunta. Puede practicarla en ";
          slot.appendChild(lessonLink(row, "practice", "la página de su lección"));
          slot.appendChild(doc.createTextNode("."));
          finish();
          return;
        }
        mount(q, row, item);
      });
      return box;
    }

    // `focus`: the learner asked for the next session, so the new list is announced by moving to its heading.
    function start(focus) {
      var t = today(), rows = dueRows(), n = rows.length, kept = !!S.kept();
      questions = [];
      groupsEl.textContent = "";
      show(done, false);
      radios.forEach(function (r) { r.checked = r.value === mode; });
      resetLine();
      count_.textContent = kept ? "" : n ? R.dueReason(n) + " Una sesión toma como máximo " + R.CAP + " preguntas, en grupos de preguntas relacionadas." :
        "Hoy no hay preguntas pendientes de repaso. Una pregunta regresa unos días después de que usted la responde. Las preguntas entran en el repaso después de que usted las responde en la página de una lección.";
      lessonList(rows);
      var sess = n && !(mode === "module" && !mod) ? R.select(rows, graph, t, X.order, mode === "module" ? mod : null) : { groups: [], session: [] };
      if (n && mode === "module" && mod) {
        var here = rows.filter(function (r) { return r.module === mod; }).length;
        count_.textContent += " " + (here ? here + " of them " + (here === 1 ? "is" : "are") + " de esta lección." : "Ninguna de ellas es de esta lección.");
      }
      var rowOf = {};
      rows.forEach(function (r) { rowOf[r.item] = r; });
      var groups = sess.groups.map(function (g) { return { all: g, shown: g.filter(function (id) { return sess.session.indexOf(id) >= 0; }) }; })
        .filter(function (g) { return g.shown.length; });
      groups.forEach(function (g, k) {
        var sec = make("section", "p-group"), h = make("h3", "", "Group " + (k + 1) + " of " + groups.length), why;
        h.id = "review-group-" + (k + 1);
        sec.setAttribute("aria-labelledby", h.id);
        why = R.groupReason(g.shown.map(function (id) { return rowOf[id]; }), names, titles, g.all.length - g.shown.length);
        sec.appendChild(h); sec.appendChild(make("p", "p-group-why", why));
        g.shown.forEach(function (id) { sec.appendChild(question(byId[id], rowOf[id], t)); });
        groupsEl.appendChild(sec);
      });
      show(session, groups.length > 0);
      if (focus && groups.length) $("#review-session-h").focus();
    }

    show(page, true);
    show($("#review-nojs"), false);
    start(false);
  }

  var page = $("#review-live"), box = $("#due-suggestion");
  if (page && IBR.practice) initPage(page);
  if (box) initSuggestion(box);
  IBR.ready();
})(typeof window !== "undefined" ? window : this);
