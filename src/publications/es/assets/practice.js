/* The learning engine's questions (choice, multi, numeric, classify, predictions), their feedback and their records. Served as
   assets/practice.js after core.js: lesson.js starts a lesson's questions (IBR.practice.setup), page-review.js the Practice
   page's (IBR.practice.init). No network request; progress lives in localStorage only, through IBR.store. */
(function () {
  "use strict";
  var IBR = window.IBR;
  if (!IBR || !IBR.store) return;    // core.js did not load: the page stays as it is with scripts off
  var S = IBR.store, $ = IBR.dom.$, on = IBR.dom.on, show = IBR.dom.show;
  var $all = IBR.dom.$all, escapeHtml = IBR.dom.escapeHtml;
  var applyAnswer = IBR.applyAnswer, live = IBR.live, markShown = IBR.markShown, newRecord = IBR.newRecord,
    restartVersion = IBR.restartVersion, held = IBR.held;
  var load = S.load, save = S.save, now = S.now, lessonRec = S.lessonRec, memoryOnly = S.memoryOnly;

  /* ------------------------------------------------------------------ small helpers */
  function parseNumber(text) {
    var s = String(text).replace(/−/g, "-").replace(/[$,%\s]/g, "");
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    return Number(s);
  }

  var STATUS = { none: "Aún sin responder", tried: "Respondida, aún sin ser correcta", ok: "Correcta",
    okShown: "Correcta, después de mostrar el razonamiento", okCase: "Correcta, después de abrir los textos propios de este caso", predictNone: "Aún sin predecir", predicted: "Predicción hecha" };
  var REVEAL_LINE = "El razonamiento está abierto abajo. Una respuesta dada después de verlo se registra, pero no como evidencia de comprensión.";
  var CASE_LINE = "La explicación o los criterios propios de este caso se abrieron antes de responder esta pregunta. Una respuesta aquí se registra, pero no como evidencia de comprensión.";
  // A stored option id names one of this page's options only as an own key: "constructor" or "toString" is not an option.
  function own(o, k) { return !!o && typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k); }

  /* ------------------------------------------------------------------ the questions of one section */
  // Returns what lesson.js and simview.js build on (`c` below). `opts` is given only by the Practice page, which wires one
  // review question at a time: versionOf(id) names the version to show, answered(...) writes the review entry in place of
  // schedule(), and after(...) runs after the feedback.
  function setup(section, data, opts) {
    var ref = data.lesson, meta = data, views = {};
    var storageNotes = $all(".p-storage"), newerNote = $(".p-newer");
    var inEvidence = {};
    data.evidence.items.forEach(function (id) { inEvidence[id] = true; });

    function mutate(fn) {
      var st = load(), L = lessonRec(st, ref, data.set);
      fn(L, st);
      save(st);
    }
    function record() { return lessonRec(load(), ref, data.set); }
    function liveRec(store, id) { return live(store, meta, id); }
    // A question whose saved record is held (newer, or not what this page's rule could write: core.js) is practiced on this
    // page only: its record here is never saved.
    var pageOnly = {};
    function put(store, id, val) { if (!held(store, meta, id)) store[id] = val; }
    function workRec(L, id) {
      if (held(L.items, meta, id)) return pageOnly[id] || null;
      delete pageOnly[id];
      return liveRec(L.items, id);
    }

    function syncNotices() {
      storageNotes.forEach(function (n) { n.textContent = S.persistent() ? "" : n.getAttribute("data-text"); });
      if (newerNote) { newerNote.textContent = S.kept() ? (S.kept() === "newer" ? S.NEWER_LINE : S.UNREADABLE_LINE) : ""; show(newerNote, !!S.kept()); }
    }
    S.listen(syncNotices);

    // A closed menu cuts a long label off, so the chosen label is also written out under the menu in full whenever it
    // would not fit. It is for the eyes only: the menu itself already says its value to a screen reader.
    var measure = document.createElement("canvas").getContext && document.createElement("canvas").getContext("2d");
    function echoSelects() {
      $all("select", section).forEach(function (s) {
        var p = s.nextSibling && s.nextSibling.className === "p-chosen" ? s.nextSibling : null;
        if (!p) {
          p = document.createElement("p"); p.className = "p-chosen"; p.setAttribute("aria-hidden", "true");
          s.parentNode.insertBefore(p, s.nextSibling);
          on(s, "change", echoSelects);
        }
        var o = s.options[s.selectedIndex], text = s.value && o ? o.textContent : "", cut = false;
        if (text && measure && s.clientWidth) {
          var cs = window.getComputedStyle(s);
          measure.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
          cut = measure.measureText(text).width > s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 24;
        }
        p.textContent = cut ? text : "";
        p.hidden = !cut;
      });
    }
    window.addEventListener("resize", echoSelects);
    // After any change: the menus' echoes, what lesson.js adds (c.onRender), and each held question's note.
    function render() {
      echoSelects();
      var L = record();
      if (c.onRender) c.onRender(L);
      Object.keys(views).forEach(function (id) {
        var v = views[id], r = held(L.items, meta, id);
        show(v.heldNote, !!r);
        if (r) v.heldNote.textContent = (IBR.newerRule(r) ? "Su registro guardado de esta pregunta fue escrito por una versión más reciente de este sitio." :
          "Su registro guardado de esta pregunta no es uno que esta página pudiera haber escrito.") + " Se conserva tal como está y no se cuenta aquí, y las respuestas en esta página no se guardan.";
      });
    }

    /* -- choice, multi, numeric, classify items */
    function View(el) {
      var v = { el: el, id: el.getAttribute("data-item"), type: el.getAttribute("data-type"),
        hash: el.getAttribute("data-hash"), spec: data.items[el.getAttribute("data-item")], ver: 0, locked: false };
      if (opts) v.spec.versions.forEach(function (x, i) { if (x.id === opts.versionOf(v.id)) v.ver = i; });
      v.predict = !!v.spec.predict;
      v.inCase = !!el.parentNode.closest('.p-item[data-type="case"]');
      v.fb = $(".p-feedback", el); v.detail = $(".p-detail", el); v.status = $("[data-status]", el); v.form = $(".p-form", el);
      v.checkBtn = $(".p-check", el); v.revealBtn = $(".p-reveal", el); v.anotherBtn = $(".p-another", el);
      v.restartBtn = $(".p-restart", el); v.showWrongBtn = $(".p-showwrong", el); v.why = $(".p-why", el); v.stale = $(".p-stale", el);
      v.legend = $("legend", el);
      v.heldNote = document.createElement("p"); v.heldNote.className = "p-held"; v.heldNote.setAttribute("role", "status"); v.heldNote.hidden = true;
      v.stale.parentNode.insertBefore(v.heldNote, v.stale.nextSibling);
      v.hintHtml = v.legend && $(".p-hint", v.legend) ? $(".p-hint", v.legend).outerHTML : "";
      return v;
    }
    function versionSpec(v) { return v.spec.versions[v.ver]; }
    function versionId(v) { return versionSpec(v).id; }
    function canAnother(v) { return v.spec.versions.length > 1 && !v.predict; }
    function itemRec(id) { return workRec(record(), id); }
    function setStatus(v, text) { if (v.status) v.status.textContent = text; }
    // The live region holds a short verdict and a count; the details sit outside it. Focus goes to the verdict.
    function say(v, short, detailHtml, focus) {
      v.fb.innerHTML = '<p class="p-verdict" tabindex="-1"><strong>' + short + "</strong></p>";
      v.detail.innerHTML = detailHtml || "";
      if (focus) v.fb.firstChild.focus();
    }
    function inputs(v) { return $all("input[data-opt]", v.el); }

    function lockItem(v, locked) {
      v.locked = locked;
      inputs(v).forEach(function (i) { i.disabled = locked; });
      $all("select[data-row-select]", v.el).forEach(function (s) { s.disabled = locked; });
      var n = $("[data-numeric]", v.el);
      if (n) n.readOnly = locked;
      show(v.checkBtn, !locked);
    }
    function clearMarks(v) {
      $all(".p-mark", v.el).forEach(function (m) { m.parentNode.removeChild(m); });
      $all(".p-row", v.el).forEach(function (r) { r.className = "p-row"; });
      $all(".p-row-fb", v.el).forEach(function (p) { p.hidden = true; p.textContent = ""; });
    }
    function mark(label, text) {
      var s = document.createElement("span");
      s.className = "p-mark"; s.textContent = " (" + text + ")";
      label.appendChild(s);
    }

    // Draw one version of a choice or numeric question: its prompt, its options, its reasoning.
    function drawVersion(v) {
      var ver = versionSpec(v);
      if (v.type === "choice" || v.type === "multi") {
        var kind = v.type === "multi" ? "checkbox" : "radio", fs = $("fieldset", v.el);
        $all(".p-opt", fs).forEach(function (o) { o.parentNode.removeChild(o); });
        ver.order.forEach(function (oid) {
          var d = document.createElement("div"), lab = document.createElement("label"), inp = document.createElement("input"),
            sp = document.createElement("span");
          d.className = "p-opt"; inp.type = kind; inp.name = "p-" + v.id.replace("/", "--"); inp.value = oid;
          inp.setAttribute("data-opt", oid); sp.innerHTML = ver.text[oid];
          lab.appendChild(inp); lab.appendChild(document.createTextNode(" ")); lab.appendChild(sp); d.appendChild(lab);
          fs.appendChild(d);
        });
        if (v.legend) v.legend.innerHTML = ver.prompt + v.hintHtml;
      } else if (v.type === "numeric") {
        $(".p-prompt", v.el).innerHTML = ver.prompt;
      } else if (v.type === "classify" && !$(".p-row", v.el)) drawRows(v);
      var body = v.why && $(".p-why-body", v.why);
      if (ver.why && body) body.innerHTML = ver.why;
    }

    // The rows of a sorting question, built from its data: a label and a menu of the groups for each.
    function drawRows(v) {
      var ul = $(".p-rows", v.el), spec = v.spec, base = "p-" + v.id.replace("/", "--");
      spec.order.forEach(function (rid) {
        var li = document.createElement("li"), lab = document.createElement("label"), sp = document.createElement("span"),
          sel = document.createElement("select"), fb = document.createElement("p"), o = document.createElement("option");
        li.className = "p-row"; li.setAttribute("data-row", rid);
        lab.setAttribute("for", base + "--" + rid); sp.innerHTML = spec.rows[rid].text; lab.appendChild(sp);
        sel.id = base + "--" + rid; sel.setAttribute("data-row-select", rid);
        o.value = ""; o.textContent = "Elija un grupo"; sel.appendChild(o);
        spec.cat_order.forEach(function (cid) {
          var c = document.createElement("option"); c.value = cid; c.textContent = spec.cats[cid]; sel.appendChild(c);
        });
        fb.className = "p-row-fb"; fb.hidden = true;
        li.appendChild(lab); li.appendChild(sel); li.appendChild(fb); ul.appendChild(li);
      });
    }

    function resetUI(v) {
      clearMarks(v);
      drawVersion(v);
      lockItem(v, false);
      $all("select[data-row-select]", v.el).forEach(function (s) { s.value = ""; });
      var n = $("[data-numeric]", v.el);
      if (n) n.value = "";
      v.fb.innerHTML = ""; v.detail.innerHTML = "";
      var ob = $(".p-observed", v.el); if (ob) ob.parentNode.removeChild(ob);
      show(v.revealBtn, false); show(v.anotherBtn, false); show(v.restartBtn, false); show(v.showWrongBtn, false); show(v.stale, false);
      v.lastCount = null;
      if (v.why) { v.why.hidden = true; v.why.open = false; }
      setStatus(v, v.predict ? STATUS.predictNone : STATUS.none);
    }

    function isShown(r, vid) { return !!(r && r.shown && r.shown.indexOf(vid) >= 0); }
    // Marked by the case's own texts, not "Mostrar el razonamiento" (offered only after two tries; the texts mark untried versions).
    function byCase(v, r, vid) { return v.inCase && isShown(r, vid) && !(r.tries && r.tries[vid] >= 2); }
    function allShown(v, r) { return v.spec.versions.every(function (x) { return isShown(r, x.id); }); }

    // The version's tries so far and whether its reasoning (or a multi's or classify's detail) was shown, before the answer.
    function standing(v) {
      var r = itemRec(v.id), vid = versionId(v);
      return { tries: r && r.tries ? (r.tries[vid] || 0) : 0, shown: isShown(r, vid) };
    }
    // The first wrong attempt at a multi or a classify gets a count and nothing more.
    function countOnly(v) {
      var s = standing(v);
      return (v.type === "multi" || v.type === "classify") && s.tries === 0 && !s.shown;
    }

    // The record for writing: new when none is current and well formed; one lacking a field is rebuilt keeping what it holds.
    function ensureRecord(L, v) {
      var r = L.items[v.id];
      if (held(L.items, meta, v.id)) return pageOnly[v.id] || (pageOnly[v.id] = newRecord(v.hash));
      if (!live(L.items, meta, v.id)) return (L.items[v.id] = newRecord(v.hash));
      if (!r.versions || !r.tries || !r.missed || !r.shown) {
        var old = r;
        r = L.items[v.id] = newRecord(v.hash);
        ["missed", "shown", "tries", "versions", "attempts", "correct", "counts", "first_try", "first", "r", "hinted", "at"].forEach(function (k) {
          if (old[k] !== undefined) r[k] = old[k];
        });
      }
      return r;
    }

    // The review entry, by IBR.reviewWrite (core.js), written only when it changes. `was`: the record before this answer.
    function schedule(st, v, was, r, ok) {
      var rv = isObj(st.review) ? st.review : (st.review = {}), w = IBR.reviewWrite(rv[v.id], v.hash, was, r, ok);
      if (w !== undefined) rv[v.id] = w;
    }
    function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }

    function recordAnswer(v, ok) {
      var out = null;
      mutate(function (L, st) {
        var r = ensureRecord(L, v);
        var before = r.counts, vid = versionId(v), was = { counted: before, inReview: before || r.missed.length > 0, at: r.at, tries: r.tries[vid] || 0,
          unaided: r.shown.indexOf(vid) < 0 && !(Array.isArray(r.hinted) && r.hinted.indexOf(vid) >= 0) };
        r.h = v.hash; r.at = now();
        applyAnswer(r, vid, ok, v.type, !!versionSpec(v).fresh);
        if (!inEvidence[v.id]) r.counts = r.first_try = false;
        out = { rec: JSON.parse(JSON.stringify(r)), newlyCounts: r.counts && !before, n: r.versions[vid].n };
        if (inEvidence[v.id] && (!data.review || data.review.indexOf(v.id) >= 0) && pageOnly[v.id] !== r) { if (opts) opts.answered(st, v, was, r, ok, vid); else schedule(st, v, was, r, ok); }
      });
      return out;
    }

    // Is there another version whose answer could still count (a fresh one, not yet tried, not shown)?
    function freshLeft(v, r) {
      var cur = versionId(v);
      return v.spec.versions.some(function (x) {
        return x.id !== cur && x.fresh && !(r && r.tries && r.tries[x.id]) && !isShown(r, x.id);
      });
    }

    // Whether an answer counts: only the set's evidence list decides, here and in the record above.
    function evidenceNote(v, out, ok) {
      if (!ok || !inEvidence[v.id]) return "";
      if (pageOnly[v.id]) return "<p>This answer is not saved and does not count: this question's saved record is kept as it is.</p>";
      var r = out.rec, vid = versionId(v), tries = r.tries[vid] || 0, multi = v.type === "multi" || v.type === "classify";
      var end = memoryOnly() ? " (no se conserva: este navegador no está guardando su práctica)" : ".";
      if (out.newlyCounts) return "<p>This answer counts toward evidence of understanding" + end + "</p>";
      if (r.counts) return "<p>This question already counts toward evidence of understanding" + end + "</p>";
      var more = freshLeft(v, r) ? " Pruebe otra versión para tener una nueva oportunidad." : "";
      var tail = "por lo que esta respuesta se registra pero no cuenta como evidencia de comprensión.";
      if (byCase(v, r, vid)) return "<p>This case's own explanation or criteria were opened before you answered, " + tail + more + "</p>";
      if (isShown(r, vid)) return "<p>The reasoning or the detailed feedback was shown first, " + tail + more + "</p>";
      if (tries > (multi ? 2 : 1)) return "<p>It took more than " + (multi ? "dos intentos" : "un intento") + " en esta versión, " + tail + more + "</p>";
      return "<p>You missed this question, or were shown its reasoning, on another version earlier. A choose-one version that only changes the figures does not count after that; only one that asks something different does, " + tail + more + "</p>";
    }

    function afterAnswer(v, ok, out, countedOnly) {
      var r = out.rec, vid = versionId(v);
      if (ok) {
        setStatus(v, byCase(v, r, vid) ? STATUS.okCase : isShown(r, vid) ? STATUS.okShown : STATUS.ok);
        if (v.why) show(v.why, true);
        show(v.revealBtn, false); show(v.showWrongBtn, false);
        if (v.type === "numeric") { show(v.anotherBtn, true); lockItem(v, true); }
        else { lockItem(v, true); show(v.anotherBtn, canAnother(v)); }
        if (isShown(r, vid) && v.type !== "numeric") show(v.restartBtn, true);
      } else {
        setStatus(v, STATUS.tried);
        show(v.showWrongBtn, !!countedOnly);
        if (r.versions[vid].n >= 2) show(v.revealBtn, true);
      }
      render();
      if (opts) opts.after(v, ok, out);
    }

    // A misconception is sent once, by id, in the data's `misc` table.
    function misText(key) { return key ? data.misc[key] : null; }
    function misLine(key) { return key ? '<p class="p-mis"><strong>The misconception:</strong> ' + misText(key) + "</p>" : ""; }

    // Said at the end of a count-only verdict, before the learner chooses to ask which are wrong.
    var WARN_WRONG = " Si pregunta cuáles son incorrectas, su siguiente respuesta se registra pero no cuenta.";
    // The count-only verdict of a multi: counts, never which options.
    function multiCount(right, chosen, missing) {
      var s = right ? (chosen === 1 ? "Su elección es correcta" : right + " of your " + chosen + " choices " + (right === 1 ? "is" : "are") + " right")
        : (chosen === 1 ? "Su elección no es correcta" : "Ninguna de sus elecciones es correcta");
      return s + (missing ? ", and " + missing + " right " + (missing === 1 ? "respuesta es" : "respuestas son") + " missing" : "") + ".";
    }
    // The detailed feedback for a multi, for the choices made (an empty list when nothing is selected any more).
    function multiDetail(v, spec, chosen, ok) {
      var items = [];
      spec.order.forEach(function (id) {
        var o2 = spec.options[id], picked = chosen.indexOf(id) >= 0, inp = inputs(v).filter(function (i) { return i.getAttribute("data-opt") === id; })[0];
        if (picked) {
          items.push("<li><strong>You chose: " + spec.text[id] + "</strong> (" + (o2.ok ? "correct" : "no correcta") + "). " + o2.fb + misLine(o2.ok ? null : o2.mis) + "</li>");
          mark(inp.parentNode, o2.ok ? "su respuesta, correcta" : "su respuesta, no correcta");
        } else if (o2.ok) {
          items.push("<li><strong>You did not choose: " + spec.text[id] + "</strong> (it was correct). " + o2.fb + "</li>");
          mark(inp.parentNode, "correcta, no elegida");
        }
      });
      return '<ul class="plain">' + items.join("") + "</ul>" + (ok ? "" : "<p>Try again.</p>");
    }
    function classifyDetail(v) {
      var rightRows = 0, total = 0;
      $all("select[data-row-select]", v.el).forEach(function (s) {
        var id = s.getAttribute("data-row-select"), r = v.spec.rows[id], right = s.value === r.answer;
        var li = s.parentNode, fb = $(".p-row-fb", li);
        total++; if (right) rightRows++;
        if (!s.value) {
          li.className = "p-row wrong"; mark(li.firstChild, "sin colocar");
          fb.innerHTML = "El grupo correcto es " + escapeHtml(v.spec.cats[r.answer]) + ". " + r.fb;
        } else {
          li.className = "p-row " + (right ? "right" : "wrong");
          mark(li.firstChild, right ? "correct" : "no correcta");
          fb.innerHTML = right ? escapeHtml(v.spec.cats[r.answer]) + ". " + r.fb :
            "Usted lo colocó en " + escapeHtml(v.spec.cats[s.value]) + ", lo cual no es correcto. " + r.fb + (r.mis ? " <strong>The misconception:</strong> " + misText(r.mis) : "");
        }
        fb.hidden = false;
      });
      return { right: rightRows, total: total };
    }
    function rowsSentence(right, total, tail) {
      return right + " of " + total + " rows " + (right === 1 ? "is" : "are") + " right. " + tail;
    }

    function checkChoice(v) {
      var chosen = inputs(v).filter(function (i) { return i.checked; }).map(function (i) { return i.getAttribute("data-opt"); });
      if (!chosen.length) { say(v, "Primero elija una respuesta.", "", true); return; }
      clearMarks(v);
      var spec = versionSpec(v), ok, short, html, only = false;
      if (v.type === "choice") {
        var o = spec.options[chosen[0]];
        ok = o.ok;
        mark(inputs(v).filter(function (i) { return i.checked; })[0].parentNode, ok ? "su respuesta, correcta" : "su respuesta, no correcta");
        html = "<p>" + o.fb + "</p>" + (ok ? "" : misLine(o.mis) + "<p>Try again.</p>");
        short = (ok ? "Correcto." : "No del todo.");
      } else {
        only = countOnly(v);
        ok = true; var right = 0, missing = 0;
        spec.order.forEach(function (id) {
          var o2 = spec.options[id], picked = chosen.indexOf(id) >= 0;
          if (picked !== o2.ok) ok = false;
          if (picked && o2.ok) right++;
          if (!picked && o2.ok) missing++;
        });
        if (ok) { html = multiDetail(v, spec, chosen, true); short = "Correcto: usted eligió todas las respuestas correctas y ninguna otra."; }
        else if (only) { html = "<p>Try again.</p>"; short = multiCount(right, chosen.length, missing) + WARN_WRONG; }
        else { html = multiDetail(v, spec, chosen, false); short = multiCount(right, chosen.length, missing); }
        v.lastCount = multiCount(right, chosen.length, missing);
      }
      var out = recordAnswer(v, ok);
      if (v.type === "choice" || ok) short += " Attempt " + out.n + ".";
      say(v, short, html + evidenceNote(v, out, ok), true);
      afterAnswer(v, ok, out, only);
    }

    function checkClassify(v) {
      var sels = $all("select[data-row-select]", v.el);
      if (sels.some(function (s) { return !s.value; })) { say(v, "Primero coloque cada fila en un grupo.", "", true); return; }
      clearMarks(v);
      var rightRows = 0, ok = true, only = countOnly(v);
      sels.forEach(function (s) { if (s.value === v.spec.rows[s.getAttribute("data-row-select")].answer) rightRows++; else ok = false; });
      var short, html;
      if (ok) { classifyDetail(v); short = "Correcto: las " + sels.length + " filas son correctas."; html = ""; }
      else if (only) { short = rowsSentence(rightRows, sels.length, "Revise de nuevo las demás.") + WARN_WRONG; html = "<p>Try again.</p>"; }
      else { classifyDetail(v); short = rowsSentence(rightRows, sels.length, "Las demás están marcadas abajo."); html = "<p>Move the rows marked not correct and try again.</p>"; }
      v.lastCount = rowsSentence(rightRows, sels.length, "Revise de nuevo las demás.");
      var out = recordAnswer(v, ok);
      say(v, short, html + evidenceNote(v, out, ok), true);
      afterAnswer(v, ok, out, only);
    }

    // "Mostrar cuáles son incorrectas": the feedback for each option or row. It marks this version as shown, so what is answered
    // after it is recorded but not counted as evidence.
    function showWrong(v) {
      var vid = versionId(v), snapshot = null, short, html;
      mutate(function (L) {
        var r = ensureRecord(L, v);
        markShown(r, vid);
        snapshot = JSON.parse(JSON.stringify(r));
      });
      clearMarks(v);
      if (v.type === "multi") {
        var chosen = inputs(v).filter(function (i) { return i.checked; }).map(function (i) { return i.getAttribute("data-opt"); });
        html = multiDetail(v, versionSpec(v), chosen, false);
      } else { classifyDetail(v); html = "<p>Move the rows marked not correct and try again.</p>"; }
      short = v.lastCount || "Aquí están las incorrectas.";
      html += '<p class="p-revealed">The feedback for each one is open. An answer given after seeing it is recorded, but not as evidence of understanding.</p>';
      show(v.showWrongBtn, false);
      say(v, short, html, true);
      render();
    }

    function checkNumeric(v) {
      var input = $("[data-numeric]", v.el), x = parseNumber(input.value);
      if (x === null) { say(v, "Type a number, for example 125 or $125.50.", "", true); return; }
      var spec = v.spec, ver = versionSpec(v), eps = 1e-9 + (spec.tol || 0);
      var ok = Math.abs(x - ver.answer) <= eps, html;
      if (ok) html = "<p>" + spec.ok + "</p>";
      else {
        var hit = null;
        ver.wrong.forEach(function (w) { if (!hit && Math.abs(x - w.v) <= eps) hit = w; });
        html = "<p>" + (hit ? hit.fb : spec.other) + "</p>" + (hit ? misLine(hit.mis) : "") + "<p>Try again.</p>";
      }
      var out = recordAnswer(v, ok);
      say(v, (ok ? "Correcto." : "No del todo.") + " Attempt " + out.n + ".", html + evidenceNote(v, out, ok), true);
      afterAnswer(v, ok, out);
    }

    /* -- a prediction: not graded, locked after one answer, never evidence */
    function checkPredict(v) {
      var chosen = inputs(v).filter(function (i) { return i.checked; })[0];
      if (!chosen) { say(v, "Primero elija lo que espera.", "", true); return; }
      var oid = chosen.getAttribute("data-opt");
      mutate(function (L) {
        var p = { h: v.hash, r: IBR.RULE_VERSION, attempts: 1, predicted: oid, at: now() };
        if (held(L.items, meta, v.id)) pageOnly[v.id] = p; else L.items[v.id] = p;
      });
      showPrediction(v, oid, true);
      var sim = v.simOwner;
      if (sim) sim.unlock();
      render();
    }
    // The option a stored prediction names, when it is one of this question's options; otherwise none was made.
    function predictedOf(v, r) {
      return r && own(v.spec.bare, r.predicted) && own(versionSpec(v).options, r.predicted) ? r.predicted : null;
    }
    function showPrediction(v, oid, focus) {
      var ver = versionSpec(v), o = ver.options[oid];
      lockItem(v, true);
      inputs(v).forEach(function (i) { if (i.getAttribute("data-opt") === oid) i.checked = true; });
      setStatus(v, STATUS.predicted);
      say(v, "Usted predijo: " + v.spec.bare[oid] + ". Now test it.", "<p>" + o.fb + "</p>", focus);
      if (v.simOwner) v.simOwner.observed();
    }

    function check(v) {
      if (v.locked) return;
      if (v.predict) checkPredict(v);
      else if (v.type === "choice" || v.type === "multi") checkChoice(v);
      else if (v.type === "numeric") checkNumeric(v);
      else if (v.type === "classify") checkClassify(v);
    }

    function reveal(v) {
      var vid = versionId(v), snapshot = null;
      mutate(function (L) {
        var r = ensureRecord(L, v);
        markShown(r, vid);
        snapshot = JSON.parse(JSON.stringify(r));
      });
      if (v.why) { v.why.hidden = false; v.why.open = true; }
      show(v.revealBtn, false); show(v.showWrongBtn, false);
      if (v.type === "numeric") show(v.anotherBtn, true); else { show(v.restartBtn, true); show(v.anotherBtn, canAnother(v)); }
      var line = REVEAL_LINE;
      if (v.type === "numeric") line += " Pruebe otra versión para tener una pregunta nueva.";
      else { line += " Puede reiniciar la pregunta para practicarla."; if (canAnother(v)) line += " O pruebe otra versión para tener una pregunta nueva."; }
      if (allShown(v, snapshot)) line += " Se le mostró el razonamiento de todas las versiones de esta pregunta, así que ninguna respuesta adicional puede contar como evidencia.";
      say(v, "El razonamiento está abierto abajo.", v.detail.innerHTML + '<p class="p-revealed">' + line + "</p>", true);
      render();
    }

    function nextVersion(v, r) {
      var n = v.spec.versions.length, k, i;
      for (k = 1; k < n; k++) {
        i = (v.ver + k) % n;
        var vr = r && r.versions && r.versions[v.spec.versions[i].id];
        if (!isShown(r, v.spec.versions[i].id) && !(vr && vr.ok)) return i;
      }
      return (v.ver + 1) % n;
    }

    function another(v) {
      v.ver = nextVersion(v, itemRec(v.id));
      resetUI(v);
      var r = itemRec(v.id), vr = r && r.versions && r.versions[versionId(v)];
      if (vr && vr.ok) applyRecord(v, null);
      else {
        if (isShown(r, versionId(v))) showShownState(v, r);
        else setStatus(v, STATUS.none);
        var first = inputs(v)[0] || $("select", v.el) || $("[data-numeric]", v.el);
        if (first) first.focus();
      }
      render();
    }

    function restart(v) {
      mutate(function (L) { var r = workRec(L, v.id); if (r && r.versions) restartVersion(r, versionId(v)); });
      resetUI(v);
      var r = itemRec(v.id);
      if (isShown(r, versionId(v))) showShownState(v, r);
      var first = inputs(v)[0] || $("select", v.el) || $("[data-numeric]", v.el);
      if (first) first.focus();
      render();
    }

    // The reasoning for this version was shown earlier: keep it open, and say what that means.
    function showShownState(v, r) {
      var c = byCase(v, r, versionId(v));
      if (v.why && !c) { show(v.why, true); v.why.open = true; }
      setStatus(v, STATUS.none);
      v.detail.innerHTML = '<p class="p-revealed">' + (c ? CASE_LINE : REVEAL_LINE) + "</p>";
      show(v.restartBtn, false);
      if (canAnother(v) && !allShown(v, r)) show(v.anotherBtn, true);
    }

    function applyRecord(v, dropped) {
      var r = itemRec(v.id);
      if (dropped && dropped.ids[v.id]) show(v.stale, true);
      if (!r) return;
      var vid = versionId(v), vr = r.versions && r.versions[vid];
      if (v.predict) { if (predictedOf(v, r)) showPrediction(v, r.predicted, false); return; }
      if (vr && vr.ok) {
        setStatus(v, byCase(v, r, vid) ? STATUS.okCase : isShown(r, vid) ? STATUS.okShown : STATUS.ok);
        if (v.type === "choice" || v.type === "multi") {
          inputs(v).forEach(function (i) {
            var o = versionSpec(v).options[i.getAttribute("data-opt")];
            if (o.ok) { i.checked = true; mark(i.parentNode, "correct"); }
          });
          lockItem(v, true);
        } else if (v.type === "classify") {
          $all("select[data-row-select]", v.el).forEach(function (s) { s.value = v.spec.rows[s.getAttribute("data-row-select")].answer; });
          lockItem(v, true);
        } else lockItem(v, true);
        if (v.why) show(v.why, true);
        say(v, "Usted respondió esto correctamente antes" + (byCase(v, r, vid) ? ", después de abrir los textos propios de este caso" : isShown(r, vid) ? ", después de mostrar el razonamiento" : "") + ".",
          "<p>The reasoning is below.</p>" + (inEvidence[v.id] && r.counts ? "<p>This question counts toward evidence of understanding.</p>" : ""), false);
        show(v.anotherBtn, canAnother(v));
        if (isShown(r, vid) && v.type !== "numeric") show(v.restartBtn, true);
      } else if (vr && vr.n > 0) {
        setStatus(v, STATUS.tried);
        if (vr.n >= 2 || isShown(r, vid)) show(v.revealBtn, !isShown(r, vid));
        if ((v.type === "multi" || v.type === "classify") && !isShown(r, vid) && (r.tries && r.tries[vid]) === 1) show(v.showWrongBtn, true);
        say(v, "Usted ha intentado esto " + vr.n + (vr.n === 1 ? " time" : " times") + " y aún no es correcto.",
          byCase(v, r, vid) ? '<p class="p-revealed">' + CASE_LINE + "</p>" : "", false);
        if (isShown(r, vid) && !byCase(v, r, vid)) {
          if (v.why) { show(v.why, true); v.why.open = true; }
          show(v.restartBtn, v.type !== "numeric"); show(v.anotherBtn, canAnother(v));
        }
      } else if (isShown(r, vid)) showShownState(v, r);
    }

    // A view for each question; any other item goes, in document order, to lesson.js's `part`.
    function build(part) {
      $all(".p-item", section).forEach(function (el) {
        var id = el.getAttribute("data-item"), type = el.getAttribute("data-type");
        if (type === "sim" || type === "transfer" || type === "worksheet" || type === "case") { if (part) part(el, id, type); return; }
        var v = views[id] = View(el);
        on(v.form, "submit", function (ev) { ev.preventDefault(); check(v); });
        on(v.revealBtn, "click", function () { reveal(v); });
        on(v.showWrongBtn, "click", function () { showWrong(v); });
        on(v.anotherBtn, "click", function () { another(v); });
        on(v.restartBtn, "click", function () { restart(v); });
      });
    }

    var c = { data: data, views: views, build: build, render: render, syncNotices: syncNotices, mutate: mutate, record: record,
      liveRec: liveRec, workRec: workRec, itemRec: itemRec, put: put, ensureRecord: ensureRecord, resetUI: resetUI,
      applyRecord: applyRecord, isShown: isShown, versionId: versionId, inputs: inputs, predictedOf: predictedOf,
      clearPageOnly: function () { pageOnly = {}; } };
    return c;
  }

  // The Practice page: drawn at the version review chose; nothing is dropped or restored, and no earlier answer is shown.
  function init(section, data, opts) {
    var c = setup(section, data, opts);
    c.build();
    Object.keys(c.views).forEach(function (id) { c.resetUI(c.views[id]); });
    c.syncNotices();
  }

  IBR.practice = { init: init, setup: setup, parseNumber: parseNumber };
  // lesson.js starts a lesson's section and then marks the page ready; any other page is ready now.
  if (!(document.getElementById("practice-data") && document.getElementById("practice"))) IBR.ready();
})();
