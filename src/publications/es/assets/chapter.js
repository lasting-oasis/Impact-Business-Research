/* A chapter of a story: the view (assets/chapter.js), private preview only. The twin runs the story; this file keeps the
   learner's entries, plans (experiences[story]) and place (modules["story-" + story]); it never stores a prediction or text. */
(function (root) {
  "use strict";
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function at(cid, k) { return cid + ":" + k; }
  function mine(log, cid) {
    return log.decisions.filter(function (e) { return String(e[0]).split(":")[0] === cid; })
      .map(function (e) { return [parseInt(String(e[0]).split(":")[1], 10), e[1], e[2]]; });
  }
  function first(log, cid, lid) {
    return mine(log, cid).reduce(function (f, e) { return e[1] === lid && (!f || e[0] < f) ? e[0] : f; }, 0);
  }
  function setEntry(log, cid, k, lid, v) {
    var out = copy(log);
    out.decisions = out.decisions.filter(function (e) { return !(e[0] === at(cid, k) && e[1] === lid); });
    out.decisions.push([at(cid, k), lid, v]);
    return out;
  }
  function giveBack(log, cid, lid) {
    var out = copy(log);
    out.decisions = out.decisions.filter(function (e) { return !(String(e[0]).split(":")[0] === cid && e[1] === lid); });
    return out;
  }
  function dropped(ch, log, lid) {
    var f = first(log, ch.chapter, lid);
    return f ? ch.default_decisions.filter(function (d) { return d[1] === lid && d[0] >= f; }).map(function (d) { return [d[0], d[2]]; }) : [];
  }
  function runs(result, ch, lid) {
    var out = [];
    for (var k = 1; k <= ch.periods; k++) {
      var v = result.periods[ch.offset + k - 1].decisions[lid], last = out[out.length - 1];
      if (last && last[1] === v) last[0].push(k); else out.push([[k], v]);
    }
    return out;
  }
  function weeks(ks) { return ks.length === 1 ? "week " + ks[0] : ks.length === 2 ? "weeks " + ks[0] + " and " + ks[1] : "weeks " + ks[0] + " to " + ks[ks.length - 1]; }
  function direction(a, b) { return b > a ? "more" : b < a ? "less" : "same"; }
  function fmt(S, unit, v) {
    if (v === null || v === undefined) return "No definido";
    var w = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    if (unit === "cents") return S.fmtMoney(v);
    if (unit === "minutes") return Math.floor(v / 60).toLocaleString("en-US") + " hours" + (v % 60 ? " " + (v % 60) + " minutes" : "");
    if (unit === "hours") return w + " hours";
    if (unit === "yesno") return v ? "Yes" : "No";
    return (v < 0 ? "−" : "") + w;
  }
  var api = { mine: mine, first: first, setEntry: setEntry, giveBack: giveBack, dropped: dropped, runs: runs, weeks: weeks, direction: direction, fmt: fmt };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  var I = root && root.IBR, S = I && I.sim;
  if (typeof document === "undefined" || !I || !S || !S.runExperience || !I.store) return;   // the page stays as it is without scripts

  /* ---------- the page */
  var dataEl = document.getElementById("story-data"), tools = document.getElementById("story-tools");
  var wk = document.getElementById("story-weeks"), endEl = document.getElementById("story-end");
  if (!dataEl || !tools || !wk || !endEl) return;
  var D = JSON.parse(dataEl.textContent), P = D.page, WHO = D.who, CID = D.chapter, KEY = D.story, MOD = "story-" + D.story;
  var M = S.model(D.decl, D.luck || null), E = S.experience(D.story, M, D.chapters), CH = E.chapter(CID), N = CH.periods;
  var rec = null, plan = "a", log, ran = 0, notice = "", made = "", held = false, heldList = null, guesses = {};
  function el(tag, text, cls) { var e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function button(text, fn, cls) { var b = el("button", text, cls || "secondary"); b.type = "button"; b.addEventListener("click", fn); return b; }
  function table(label, heads, rows) {
    var w = el("div", undefined, "table"), t = el("table"), tr = el("tr"), body = el("tbody");
    w.tabIndex = 0; w.setAttribute("role", "region"); w.setAttribute("aria-label", label + ", tabla, se desplaza hacia los lados si es ancha");
    heads.forEach(function (h) { var th = el("th", h); th.scope = "col"; tr.appendChild(th); });
    rows.forEach(function (r) {
      var row = el("tr");
      r.forEach(function (c, j) { var cell = el(j ? "td" : "th", c, j ? "num" : ""); if (!j) cell.scope = "row"; row.appendChild(cell); });
      body.appendChild(row);
    });
    return add(w, add(t, add(el("thead"), tr), body));
  }
  function word(lid, v) { return P.levers[lid].words[String(v)]; }
  function up(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function low(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function label(lid) { return P.levers[lid].label; }
  function co(r) { return M.code.chapterOutputs ? M.code.chapterOutputs(D.decl, r, CH.offset + 1, CH.offset + N) : r.outputs; }
  function out(id) { return D.decl.outputs.filter(function (o) { return o.id === id; })[0]; }
  // a measure's name on this chapter's page: the chapter's own wording where it gives one, else the model's
  function measureName(id) { return (P.output_labels || {})[id] || out(id).label; }
  function state(id) { return D.decl.state.filter(function (o) { return o.id === id; })[0]; }
  function today() { return I.today(); }
  function fresh() { return S.defaultLog(M, "default", today(), CID === E.chapters[0].chapter ? undefined : CID); }
  function result() { return S.runExperience(E, log); }
  function owners() { return S.runExperience(E, S.resetChapter(log, CID)); }
  var acts = el("p", undefined, "actions"), live = el("p", undefined, "status"), wkBody = el("div");
  live.id = "story-status"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite");
  add(wk, acts, live, wkBody);
  function status(text) { live.textContent = (made ? made + " " : "") + text; made = ""; }
  function focusOn(id) { var e = document.getElementById(id) || document.getElementById("story-run"); if (e) e.focus(); }

  function other(lg) {
    return !!lg && typeof lg.model === "string" && lg.model !== M.name && lg.model.split("@")[0] === D.decl.model && /^\d{4}-\d\d-\d\d$/.test(lg.updated) &&
      Array.isArray(lg.decisions) && lg.decisions.every(function (e) { return Array.isArray(e) && e.length === 3; });
  }
  function runnable(k) { var b = rec.branches[k], ls = S.logStatus(M, b.log, E); return ls.status === "held" ? null : ls.status === "replayed" ? ls.log : b.log; }
  function open(k) {
    var b = rec.branches[k], ls = S.logStatus(M, b.log, E);
    plan = k; held = ls.status === "held"; heldList = held ? ls.decisions : null; notice = "";
    log = held ? fresh() : ls.status === "replayed" ? ls.log : b.log;
    if (held) notice = b.label + " se creó en " + (parseInt(b.log.model.split("@")[1], 10) > D.decl.version ? "a newer" : "another") +
      " de esta historia que esta página no puede ejecutar. Sus decisiones se conservan, enumeradas aquí, hasta que usted las borre. Mientras tanto, esta página ejecuta las decisiones de " + WHO + "'s decisions" +
      (Object.keys(rec.branches).length < 3 ? "; what you try goes into a new plan." : " y no conserva nada de lo que usted pruebe: tres planes es el máximo que conserva.");
    else if (ls.status === "replayed") { var c = D.changes[String(D.decl.version)]; notice = D.title + " cambió el " + I.store.niceDate(c.date) + ": " + c.note + " Sus decisiones se reprodujeron en la nueva versión, por lo que las cifras pueden diferir de las anteriores."; }
  }
  function modEntry(st) {
    var m = st.modules && typeof st.modules === "object" && own(st.modules, MOD) ? st.modules[MOD] : null;
    return m && typeof m === "object" && !Array.isArray(m) && Array.isArray(m.seen)
      && m.seen.every(function (x) { return typeof x === "string"; }) ? m : null;
  }
  function load() {
    var st = I.store.load(), r = st.experiences && own(st.experiences, KEY) ? st.experiences[KEY] : null, m = modEntry(st);
    rec = null; held = false; heldList = null; notice = ""; log = fresh(); ran = 0;
    if (!r) return;
    var shape = copy(r);
    if (shape && shape.branches && typeof shape.branches === "object") Object.keys(shape.branches).forEach(function (k) { var b = shape.branches[k]; if (b && other(b.log)) b.log = fresh(); });
    if (S.recordProblems(shape, M, E).length) { held = true; notice = "No se pudieron leer sus decisiones guardadas de esta historia. Bórrelas para empezar de nuevo."; return; }
    rec = r; open(r.active);
    var step = m && typeof m.step === "string" ? m.step.split(":") : [];
    if (step[0] === CID && !held) ran = Math.min(N, Math.max(0, parseInt(step[1], 10) || 0));
  }
  function storageLine() {
    var k = I.store.kept();
    return k === "newer" ? I.store.NEWER_LINE : k === "unreadable" ? I.store.UNREADABLE_LINE : !I.store.persistent()
      ? "Este navegador no está conservando sus decisiones, así que se perderán cuando salga de esta página. Todo lo demás funciona." : "";
  }
  function save(pick) {
    if (held) {
      if (pick || !rec || Object.keys(rec.branches).length > 2) return true;
      var was = rec.branches[plan].label;
      rec = S.addBranch(rec, log); plan = rec.active; held = false; heldList = null;
      made = notice = "Lo que usted pruebe se conserva en " + rec.branches[plan].label + "; " + was + " se conserva tal como estaba hasta que usted lo borre.";
    }
    var st = I.store.load();
    if (!pick) { log.updated = today(); rec = rec ? S.setLog(rec, plan, log) : S.newRecord(log); }
    rec.active = plan;
    st.experiences = st.experiences || {};
    st.experiences[KEY] = rec;
    st.modules = st.modules || {};
    // a module entry of the wrong kind (not an object, or seen not a list of strings) is treated as absent and replaced
    var m = modEntry(st) || { v: D.decl.version, step: null, seen: [], done: null };
    if (!st.modules || typeof st.modules !== "object" || Array.isArray(st.modules)) st.modules = {};
    m.v = D.decl.version; m.step = at(CID, ran);
    if (ran === N && m.seen.indexOf(CID) < 0) m.seen.push(CID);
    if (!m.done && E.chapters.every(function (c) { return m.seen.indexOf(c.chapter) >= 0; }) && CID === D.final) m.done = today();
    st.modules[MOD] = m;
    var ok = I.store.save(st);
    if (!ok && I.store.persistent()) notice = "Este navegador no pudo conservar esta ejecución después de que usted salga. Su página de progreso puede guardar su registro en un archivo.";
    return ok;
  }
  function whose(lid, k) { var f = first(log, CID, lid); return f && k >= f ? "you" : WHO; }
  function whoLine(res, lid) {
    var f = first(log, CID, lid), rs = runs(res, CH, lid);
    var text = rs.map(function (r, i) { return low(word(lid, r[1])) + (rs.length === 1 ? (/^No(t|,)? /.test(word(lid, r[1])) ? " en cualquier semana" : " en todas las semanas") : i === rs.length - 1 && r[0].length > 1 ? " desde la semana " + r[0][0] : " in " + weeks(r[0])); }).join("; ");
    if (!f) return WHO + " decides: " + text + ".";
    var gone = dropped(CH, log, lid).map(function (d) { return WHO + ": el cambio a " + low(word(lid, d[1])) + " in week " + d[0] + " ya no se aplica, porque usted decide esto desde la semana " + f + "."; });
    return "Usted decide desde la semana " + f + " (" + text + ")." + (gone.length ? " " + gone.join(" ") : "");
  }

  function renderTools(res) {
    tools.replaceChildren();
    var lines = [notice, storageLine()].filter(Boolean).map(function (t) { return el("p", t, "notice"); });
    lines.forEach(function (p) { tools.appendChild(p); });
    if (heldList) {
      var hl = el("ul");
      heldList.forEach(function (e) { hl.appendChild(el("li", heldEntry(e))); });
      tools.appendChild(hl);
    }
    if (held) tools.appendChild(add(el("p"), button("Borrar sus decisiones guardadas de " + D.title, clearAll)));
    if (rec) {
      var keys = Object.keys(rec.branches).sort();
      if (!held) tools.appendChild(el("p", rec.branches[plan].label + (storageLine() ? ", conservadas solo durante esta visita." : ", guardadas en este navegador. Último cambio el " + I.store.niceDate(rec.branches[plan].log.updated) + ".")));
      if (keys.length > 1) {
        var sel = el("select"); sel.id = "story-plan"; sel.style.minHeight = "2.75rem";   // W4P-11: a target as tall as the buttons
        keys.forEach(function (k) { var o = el("option", rec.branches[k].label); o.value = k; o.selected = k === plan; sel.appendChild(o); });
        sel.addEventListener("change", function () { open(sel.value); ran = held ? 0 : N; save(1); render(); status("Showing " + rec.branches[plan].label + "."); focusOn("story-plan"); });
        var lab = el("label", "Plan mostrado "); lab.htmlFor = "story-plan";
        tools.appendChild(add(el("p"), lab, sel));
      }
    }
    if (ran === N) { tools.appendChild(el("p", "Todas las semanas de este capítulo se han ejecutado. Empiécelo de nuevo, o conserve este plan y pruebe otro, más abajo.")); return; }
    tools.appendChild(el("h3", "Decisiones para la semana " + (ran + 1)));
    CH.levers.forEach(function (lid) {
      var lv = M.lever(lid), g = el("div", undefined, "lever"), id = "story-" + lid, now = res.periods[CH.offset + ran].decisions[lid];
      var who = el("p", whoLine(res, lid), "small"); who.id = id + "-who";
      if (P.once.indexOf(lid) >= 0 && ran > 0) { add(tools, add(g, el("p", label(lid) + ": " + word(lid, now) + "."), who)); return; }
      var lab = el("label", label(lid)), sel = el("select"); lab.htmlFor = id; sel.id = id; sel.style.minHeight = "2.75rem"; sel.setAttribute("aria-describedby", who.id);
      S.leverValues(lv).forEach(function (v) { var o = el("option", word(lid, v)); o.value = String(v); o.selected = v === now; sel.appendChild(o); });
      sel.addEventListener("change", function () {
        var v = S.leverValues(lv).filter(function (x) { return String(x) === sel.value; })[0], before = dropped(CH, log, lid).length;
        log = setEntry(log, CID, ran + 1, lid, v);
        save();
        var r = result(), gone = dropped(CH, log, lid);
        render(r);
        var line = "Usted decide " + label(lid).toLowerCase() + ": " + low(word(lid, v)) + " desde la semana " + (ran + 1) + ".";
        if (gone.length > before) line += " " + WHO + ": el cambio en la semana " + gone[gone.length - 1][0] + " ya no se aplica.";
        status(line);
        document.getElementById(id).focus();
      });
      add(g, lab, sel, who);
      if (first(log, CID, lid)) g.appendChild(button("Let " + WHO + " decide esto de nuevo", function () { handBack(lid); }));
      tools.appendChild(g);
    });
    if (mine(log, CID).length) {
      var fs = el("fieldset"), lg = el("legend", P.predict.question);
      fs.appendChild(lg);
      ["more", "less", "same"].forEach(function (v) {
        var i = el("input"), l = el("label"); i.type = "radio"; i.name = "story-predict"; i.value = v; i.id = "story-predict-" + v;
        i.checked = guesses[plan] === v; i.addEventListener("change", function () { guesses[plan] = v; });
        l.htmlFor = i.id; l.textContent = v === "same" ? "Igual" : v.charAt(0).toUpperCase() + v.slice(1);
        fs.appendChild(add(el("p"), i, l));
      });
      tools.appendChild(add(fs, el("p", "No se cuenta ni se conserva: es para que usted lo compare con lo que ocurre.", "small")));
    }
  }
  function heldEntry(e) {
    var w = String(e[0]).split(":"), lv = P.levers[e[1]], v = lv && lv.words[String(e[2])];
    return (w[1] ? "Chapter " + parseInt(w[0].slice(2), 10) + ", week " + w[1] : "Week " + w[0]) + ": " + (lv ? lv.label : e[1]) + ", " + (v ? low(v) : e[2]) + ".";
  }
  function verdict(res, ow) {
    var o = P.predict.output, a = co(ow)[o], b = co(res)[o], g = guesses[plan], d = direction(a, b);
    return g ? "Usted predijo: " + (g === "same" ? "igual" : g) + ". In this model: " + (d === "same" ? "igual" : d) + ", " + fmt(S, out(o).unit, b) + " against " + fmt(S, out(o).unit, a) + "." : "";
  }
  function handBack(lid) {
    var before = ran ? result().periods[CH.offset + ran - 1].state.cash : 0;
    log = giveBack(log, CID, lid);
    save();
    var r = result();
    render(r);
    status(label(lid) + ": " + WHO + ": la decisión de nuevo en este capítulo." + (ran ? " " + up(weeks(range(ran))) + (ran > 1 ? " were" : " was") + " se ejecutó de nuevo: al final de la semana " + ran + ", " +
      state("cash").label.toLowerCase() + ": " + fmt(S, "cents", r.periods[CH.offset + ran - 1].state.cash) + "; it was " + fmt(S, "cents", before) + "." : ""));
    focusOn("story-" + lid);
  }
  function range(n) { var a = []; for (var i = 1; i <= n; i++) a.push(i); return a; }
  function weekLine(res, k) {
    var st = res.figures.periods[CH.offset + k - 1].statement.cash;
    return "Week " + k + " ejecutada. Dinero que entra " + S.fmtMoney(st.receipts) + ", dinero que sale " + S.fmtMoney(st.payments) + ", al final " + S.fmtMoney(st.closing) + ".";
  }
  function renderWeeks(res) {
    acts.replaceChildren(); wkBody.replaceChildren();
    var lines = S.lines(M, res), rows = [], wk = wkBody;
    acts.hidden = ran >= N;
    if (ran < N) {
      var go = button("Ejecutar la semana " + (ran + 1), function () { runTo(ran + 1, go); }, "primary"); go.id = "story-run";
      var rest = button("Ejecutar el resto del capítulo", function () { runTo(N, rest); }); rest.id = "story-rest";
      add(acts, go, rest);
    }
    for (var k = 1; k <= ran; k++) {
      var c = res.figures.periods[CH.offset + k - 1].statement.cash;
      rows.push(["Week " + k, S.fmtMoney(c.receipts), S.fmtMoney(c.payments), S.fmtMoney(c.closing)]);
    }
    if (!ran) { wk.appendChild(el("p", "Todavía no se ha ejecutado ninguna semana en este plan.")); return; }
    wk.appendChild(table("Las semanas", ["Semana", "Dinero que entra", "Dinero que sale", "Al final"], rows));
    for (k = 1; k <= ran; k++) {
      var t = CH.offset + k, evs = res.periods[t - 1].events.filter(function (e) { return own(D.decl.explain, e.kind); });
      var ls = lines.filter(function (l) { return l.t === t; }), ul = el("ul");
      ls.forEach(function (l, i) {
        var o = evs[i].origin, ours = (P.causes[evs[i].kind] || CH.levers).map(function (lid) { return whose(lid, k); });
        var mix = ours.indexOf("you") < 0 ? WHO + "'s" : ours.indexOf(WHO) < 0 ? "yours" : "suya y " + WHO + "'s";
        ul.appendChild(el("li", up(l.text.replace(/^Week \d+: /, "").replace(/\.$/, "")) + " (" + (o === "decision" ? "de las decisiones vigentes, " + mix : o === "scheduled" ? "de una semana anterior" : "chance") + ")."));
      });
      if (!ls.length) ul.appendChild(el("li", "Nada fuera de lo común."));
      var s = res.figures.periods[t - 1].statement.cash;
      add(wk, el("h3", "Lo que ocurrió en la semana " + k), ul,
        add(el("details"), el("summary", "Week " + k + " in full"), table("Week " + k + " in full", ["Línea", "Monto"],
          [["Al inicio de la semana", S.fmtMoney(s.opening)], ["Dinero que entra", S.fmtMoney(s.receipts)], ["Dinero que sale", S.fmtMoney(s.payments)], ["Al final de la semana", S.fmtMoney(s.closing)]])));
    }
  }
  function runTo(k, pressed) {
    ran = k;
    save();
    var res = render();
    var say = weekLine(res, k);
    if (ran === N) {
      var v = verdict(res, owners());
      status(say + (v ? " " + v : "") + " A continuación se muestra lo que cambió.");
      document.getElementById("what-changed").focus();
    } else { status(say); var b2 = document.getElementById(pressed.id); if (b2) b2.focus(); }
  }
  function confirmThen(host, question, yes, fn) {
    var box = el("div", undefined, "confirm"), no = button("Cancelar", function () { box.remove(); host.focus(); });
    add(box, el("p", question), button(yes, fn, "primary"), no);
    host.parentNode.insertBefore(box, host.nextSibling);
    no.focus();
  }
  function renderEnd(res) {
    endEl.replaceChildren();
    if (ran < N) { endEl.appendChild(el("p", "Ejecute las semanas para ver qué cambió.")); return; }
    var ow = owners(), v = verdict(res, ow);
    endEl.appendChild(el("h3", "Este capítulo en cifras"));
    if (v) { var vp = el("p", v); vp.id = "story-verdict"; endEl.appendChild(vp); }
    endEl.appendChild(table("Este capítulo en cifras", ["Medida", "Su plan", WHO + ": decisiones propias, mismo inicio"],
      P.measures.map(function (o) { return [measureName(o), fmt(S, out(o).unit, co(res)[o]), fmt(S, out(o).unit, co(ow)[o])]; })));
    endEl.appendChild(el("h3", "Quién decidió qué"));
    var ul = el("ul");
    CH.levers.forEach(function (lid) { ul.appendChild(el("li", label(lid) + ": " + (first(log, CID, lid) ? "usted, desde la semana " + first(log, CID, lid) : WHO) + ".")); });
    endEl.appendChild(ul);
    endEl.appendChild(el("h3", "Lo que continúa"));
    var last = res.periods[CH.offset + N - 1].state;
    endEl.appendChild(el("p", WHO + " empieza el próximo capítulo con " + CH.carries.map(function (x) { return state(x).label.toLowerCase() + ": " + fmt(S, state(x).unit, last[x]); }).join("; ") + "."));
    var acts = el("p", undefined, "actions");
    var again = button("Empezar este capítulo de nuevo", function () {
      var go = function () { log = S.resetChapter(log, CID); ran = 0; delete guesses[plan]; save(); render(); status("Este capítulo empieza de nuevo desde la semana 1."); document.getElementById("story-run").focus(); };
      if (mine(log, CID).length) confirmThen(again, "Esto elimina sus decisiones de este capítulo en " + (rec ? rec.branches[plan].label : "este plan") + ". Start again?", "Empezar de nuevo", go); else go();
    });
    add(endEl, add(acts, again));
    if (held) { /* a held plan takes no new plan until it is cleared */ } else if (!rec || Object.keys(rec.branches).length < 3) {
      acts.appendChild(button("Conservar este plan y probar otro", function () {
        save(); rec = S.addBranch(rec, S.resetChapter(log, CID)); plan = rec.active; log = rec.branches[plan].log; ran = 0; save(); render();
        status(rec.branches[plan].label + " empieza este capítulo con las decisiones de " + WHO + ". Su plan anterior se conserva."); document.getElementById("story-run").focus();
      }));
      acts.appendChild(button("Empezar este capítulo como lo dejó " + WHO + "", function () {
        save(); rec = S.startFromDefault(rec, E, CID, today()); plan = rec.active; log = rec.branches[plan].log; ran = 0; save(); render();
        status(rec.branches[plan].label + " empieza este capítulo donde las decisiones propias de " + WHO + " lo dejaron a " + D.pronouns.object + ", con todos los capítulos anteriores según " + D.pronouns.determiner + " decisions."); document.getElementById("story-run").focus();
      }));
    } else endEl.appendChild(el("p", "Esta página conserva tres planes como máximo. Empiece de nuevo uno de ellos para probar otra cosa."));
    var keys = rec ? Object.keys(rec.branches).sort().filter(function (k) { return k === plan ? !held : runnable(k); }) : [];
    if (keys.length > 1) {
      var rs = keys.map(function (k) { return k === plan ? res : S.runExperience(E, runnable(k)); });
      endEl.appendChild(el("h3", "Comparar sus planes"));
      endEl.appendChild(table("Sus planes comparados", ["Medida"].concat(keys.map(function (k) { return rec.branches[k].label; })),
        P.measures.map(function (o) { return [measureName(o)].concat(rs.map(function (r) { return fmt(S, out(o).unit, co(r)[o]); })); })));
      endEl.appendChild(el("p", "Los planes se comparan en todas las medidas. Ninguno se califica como el mejor."));
    }
    var clear = button("Borrar todos sus planes de " + D.title, function () {
      confirmThen(clear, "Esto borra todos los planes de " + D.title + " y el punto en que usted va, en este navegador. ¿Borrarlos?", "Borrar", clearAll);
    });
    endEl.appendChild(add(el("p"), clear));
  }
  function clearAll() {
    var st = I.store.load();
    if (st.experiences) delete st.experiences[KEY];
    if (st.modules) delete st.modules[MOD];
    var ok = I.store.save(st);
    guesses = {}; load(); render();
    status(ok ? "Sus planes de " + D.title + " se borraron." : "Borrado solo para esta visita.");
    focusOn("story-run");
  }
  function render(res) {
    res = res || result();
    renderTools(res); renderWeeks(res); renderEnd(res);
    return res;
  }
  load();
  try { render(); } catch (e) { held = true; rec = null; log = fresh(); notice = "No se pudieron ejecutar sus decisiones guardadas de esta historia. Bórrelas para empezar de nuevo."; render(); }
  [tools, wk, endEl].forEach(function (x) { x.hidden = false; });
  I.ready();
  I.store.onChange(function () { load(); render(); });
})(typeof window !== "undefined" ? window : this);
