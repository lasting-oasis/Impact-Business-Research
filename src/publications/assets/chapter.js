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
    if (v === null || v === undefined) return "Not defined";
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
    w.tabIndex = 0; w.setAttribute("role", "region"); w.setAttribute("aria-label", label + ", table, scrolls sideways if wide");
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
    if (held) notice = b.label + " was made in " + (parseInt(b.log.model.split("@")[1], 10) > D.decl.version ? "a newer" : "another") +
      " version of this story that this page cannot run. Its decisions are kept, listed here, until you clear them. Until then this page runs " + WHO + "'s decisions" +
      (Object.keys(rec.branches).length < 3 ? "; what you try goes into a new plan." : " and keeps nothing you try: three plans are the most it keeps.");
    else if (ls.status === "replayed") { var c = D.changes[String(D.decl.version)]; notice = D.title + " changed on " + I.store.niceDate(c.date) + ": " + c.note + " Your decisions were replayed in the new version, so figures may differ from before."; }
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
    if (S.recordProblems(shape, M, E).length) { held = true; notice = "Your saved decisions for this story could not be read. Clear them to start again."; return; }
    rec = r; open(r.active);
    var step = m && typeof m.step === "string" ? m.step.split(":") : [];
    if (step[0] === CID && !held) ran = Math.min(N, Math.max(0, parseInt(step[1], 10) || 0));
  }
  function storageLine() {
    var k = I.store.kept();
    return k === "newer" ? I.store.NEWER_LINE : k === "unreadable" ? I.store.UNREADABLE_LINE : !I.store.persistent()
      ? "This browser is not keeping your decisions, so they will be gone when you leave this page. Everything else works." : "";
  }
  function save(pick) {
    if (held) {
      if (pick || !rec || Object.keys(rec.branches).length > 2) return true;
      var was = rec.branches[plan].label;
      rec = S.addBranch(rec, log); plan = rec.active; held = false; heldList = null;
      made = notice = "What you try is kept in " + rec.branches[plan].label + "; " + was + " is kept as it was until you clear it.";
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
    if (!ok && I.store.persistent()) notice = "This browser could not keep this run after you leave. Your progress page can save your record to a file.";
    return ok;
  }
  function whose(lid, k) { var f = first(log, CID, lid); return f && k >= f ? "you" : WHO; }
  function whoLine(res, lid) {
    var f = first(log, CID, lid), rs = runs(res, CH, lid);
    var text = rs.map(function (r, i) { return low(word(lid, r[1])) + (rs.length === 1 ? (/^No(t|,)? /.test(word(lid, r[1])) ? " in any week" : " in every week") : i === rs.length - 1 && r[0].length > 1 ? " from week " + r[0][0] : " in " + weeks(r[0])); }).join("; ");
    if (!f) return WHO + " decides: " + text + ".";
    var gone = dropped(CH, log, lid).map(function (d) { return WHO + "'s change to " + low(word(lid, d[1])) + " in week " + d[0] + " no longer applies, because you decide this from week " + f + "."; });
    return "You decide from week " + f + " (" + text + ")." + (gone.length ? " " + gone.join(" ") : "");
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
    if (held) tools.appendChild(add(el("p"), button("Clear your saved decisions for " + D.title, clearAll)));
    if (rec) {
      var keys = Object.keys(rec.branches).sort();
      if (!held) tools.appendChild(el("p", rec.branches[plan].label + (storageLine() ? ", kept for this visit only." : ", saved in this browser. Last changed on " + I.store.niceDate(rec.branches[plan].log.updated) + ".")));
      if (keys.length > 1) {
        var sel = el("select"); sel.id = "story-plan"; sel.style.minHeight = "2.75rem";   // W4P-11: a target as tall as the buttons
        keys.forEach(function (k) { var o = el("option", rec.branches[k].label); o.value = k; o.selected = k === plan; sel.appendChild(o); });
        sel.addEventListener("change", function () { open(sel.value); ran = held ? 0 : N; save(1); render(); status("Showing " + rec.branches[plan].label + "."); focusOn("story-plan"); });
        var lab = el("label", "Plan shown "); lab.htmlFor = "story-plan";
        tools.appendChild(add(el("p"), lab, sel));
      }
    }
    if (ran === N) { tools.appendChild(el("p", "Every week of this chapter has run. Start it again, or keep this plan and try another, below.")); return; }
    tools.appendChild(el("h3", "Decisions for week " + (ran + 1)));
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
        var line = "You decide " + label(lid).toLowerCase() + ": " + low(word(lid, v)) + " from week " + (ran + 1) + ".";
        if (gone.length > before) line += " " + WHO + "'s change in week " + gone[gone.length - 1][0] + " no longer applies.";
        status(line);
        document.getElementById(id).focus();
      });
      add(g, lab, sel, who);
      if (first(log, CID, lid)) g.appendChild(button("Let " + WHO + " decide this again", function () { handBack(lid); }));
      tools.appendChild(g);
    });
    if (mine(log, CID).length) {
      var fs = el("fieldset"), lg = el("legend", P.predict.question);
      fs.appendChild(lg);
      ["more", "less", "same"].forEach(function (v) {
        var i = el("input"), l = el("label"); i.type = "radio"; i.name = "story-predict"; i.value = v; i.id = "story-predict-" + v;
        i.checked = guesses[plan] === v; i.addEventListener("change", function () { guesses[plan] = v; });
        l.htmlFor = i.id; l.textContent = v === "same" ? "The same" : v.charAt(0).toUpperCase() + v.slice(1);
        fs.appendChild(add(el("p"), i, l));
      });
      tools.appendChild(add(fs, el("p", "Not counted and not kept: it is for you to compare with what happens.", "small")));
    }
  }
  function heldEntry(e) {
    var w = String(e[0]).split(":"), lv = P.levers[e[1]], v = lv && lv.words[String(e[2])];
    return (w[1] ? "Chapter " + parseInt(w[0].slice(2), 10) + ", week " + w[1] : "Week " + w[0]) + ": " + (lv ? lv.label : e[1]) + ", " + (v ? low(v) : e[2]) + ".";
  }
  function verdict(res, ow) {
    var o = P.predict.output, a = co(ow)[o], b = co(res)[o], g = guesses[plan], d = direction(a, b);
    return g ? "You predicted: " + (g === "same" ? "the same" : g) + ". In this model: " + (d === "same" ? "the same" : d) + ", " + fmt(S, out(o).unit, b) + " against " + fmt(S, out(o).unit, a) + "." : "";
  }
  function handBack(lid) {
    var before = ran ? result().periods[CH.offset + ran - 1].state.cash : 0;
    log = giveBack(log, CID, lid);
    save();
    var r = result();
    render(r);
    status(label(lid) + ": " + WHO + "'s decision again in this chapter." + (ran ? " " + up(weeks(range(ran))) + (ran > 1 ? " were" : " was") + " run again: at the end of week " + ran + ", " +
      state("cash").label.toLowerCase() + ": " + fmt(S, "cents", r.periods[CH.offset + ran - 1].state.cash) + "; it was " + fmt(S, "cents", before) + "." : ""));
    focusOn("story-" + lid);
  }
  function range(n) { var a = []; for (var i = 1; i <= n; i++) a.push(i); return a; }
  function weekLine(res, k) {
    var st = res.figures.periods[CH.offset + k - 1].statement.cash;
    return "Week " + k + " run. Money in " + S.fmtMoney(st.receipts) + ", money out " + S.fmtMoney(st.payments) + ", at the end " + S.fmtMoney(st.closing) + ".";
  }
  function renderWeeks(res) {
    acts.replaceChildren(); wkBody.replaceChildren();
    var lines = S.lines(M, res), rows = [], wk = wkBody;
    acts.hidden = ran >= N;
    if (ran < N) {
      var go = button("Run week " + (ran + 1), function () { runTo(ran + 1, go); }, "primary"); go.id = "story-run";
      var rest = button("Run the rest of the chapter", function () { runTo(N, rest); }); rest.id = "story-rest";
      add(acts, go, rest);
    }
    for (var k = 1; k <= ran; k++) {
      var c = res.figures.periods[CH.offset + k - 1].statement.cash;
      rows.push(["Week " + k, S.fmtMoney(c.receipts), S.fmtMoney(c.payments), S.fmtMoney(c.closing)]);
    }
    if (!ran) { wk.appendChild(el("p", "No week has run yet in this plan.")); return; }
    wk.appendChild(table("The weeks", ["Week", "Money in", "Money out", "At the end"], rows));
    for (k = 1; k <= ran; k++) {
      var t = CH.offset + k, evs = res.periods[t - 1].events.filter(function (e) { return own(D.decl.explain, e.kind); });
      var ls = lines.filter(function (l) { return l.t === t; }), ul = el("ul");
      ls.forEach(function (l, i) {
        var o = evs[i].origin, ours = (P.causes[evs[i].kind] || CH.levers).map(function (lid) { return whose(lid, k); });
        var mix = ours.indexOf("you") < 0 ? WHO + "'s" : ours.indexOf(WHO) < 0 ? "yours" : "yours and " + WHO + "'s";
        ul.appendChild(el("li", up(l.text.replace(/^Week \d+: /, "").replace(/\.$/, "")) + " (" + (o === "decision" ? "from the decisions in force, " + mix : o === "scheduled" ? "from an earlier week" : "chance") + ")."));
      });
      if (!ls.length) ul.appendChild(el("li", "Nothing out of the usual."));
      var s = res.figures.periods[t - 1].statement.cash;
      add(wk, el("h3", "What happened in week " + k), ul,
        add(el("details"), el("summary", "Week " + k + " in full"), table("Week " + k + " in full", ["Line", "Amount"],
          [["At the start of the week", S.fmtMoney(s.opening)], ["Money in", S.fmtMoney(s.receipts)], ["Money out", S.fmtMoney(s.payments)], ["At the end of the week", S.fmtMoney(s.closing)]])));
    }
  }
  function runTo(k, pressed) {
    ran = k;
    save();
    var res = render();
    var say = weekLine(res, k);
    if (ran === N) {
      var v = verdict(res, owners());
      status(say + (v ? " " + v : "") + " What changed follows.");
      document.getElementById("what-changed").focus();
    } else { status(say); var b2 = document.getElementById(pressed.id); if (b2) b2.focus(); }
  }
  function confirmThen(host, question, yes, fn) {
    var box = el("div", undefined, "confirm"), no = button("Cancel", function () { box.remove(); host.focus(); });
    add(box, el("p", question), button(yes, fn, "primary"), no);
    host.parentNode.insertBefore(box, host.nextSibling);
    no.focus();
  }
  function renderEnd(res) {
    endEl.replaceChildren();
    if (ran < N) { endEl.appendChild(el("p", "Run the weeks to see what changed.")); return; }
    var ow = owners(), v = verdict(res, ow);
    endEl.appendChild(el("h3", "This chapter in figures"));
    if (v) { var vp = el("p", v); vp.id = "story-verdict"; endEl.appendChild(vp); }
    endEl.appendChild(table("This chapter in figures", ["Measure", "Your plan", WHO + "'s decisions, same opening"],
      P.measures.map(function (o) { return [measureName(o), fmt(S, out(o).unit, co(res)[o]), fmt(S, out(o).unit, co(ow)[o])]; })));
    endEl.appendChild(el("h3", "Who decided what"));
    var ul = el("ul");
    CH.levers.forEach(function (lid) { ul.appendChild(el("li", label(lid) + ": " + (first(log, CID, lid) ? "you, from week " + first(log, CID, lid) : WHO) + ".")); });
    endEl.appendChild(ul);
    endEl.appendChild(el("h3", "What carries forward"));
    var last = res.periods[CH.offset + N - 1].state;
    endEl.appendChild(el("p", WHO + " starts the next chapter with " + CH.carries.map(function (x) { return state(x).label.toLowerCase() + ": " + fmt(S, state(x).unit, last[x]); }).join("; ") + "."));
    var acts = el("p", undefined, "actions");
    var again = button("Start this chapter again", function () {
      var go = function () { log = S.resetChapter(log, CID); ran = 0; delete guesses[plan]; save(); render(); status("This chapter starts again from week 1."); document.getElementById("story-run").focus(); };
      if (mine(log, CID).length) confirmThen(again, "This removes your decisions for this chapter in " + (rec ? rec.branches[plan].label : "this plan") + ". Start again?", "Start again", go); else go();
    });
    add(endEl, add(acts, again));
    if (held) { /* a held plan takes no new plan until it is cleared */ } else if (!rec || Object.keys(rec.branches).length < 3) {
      acts.appendChild(button("Keep this plan and try another", function () {
        save(); rec = S.addBranch(rec, S.resetChapter(log, CID)); plan = rec.active; log = rec.branches[plan].log; ran = 0; save(); render();
        status(rec.branches[plan].label + " starts this chapter on " + WHO + "'s decisions. Your earlier plan is kept."); document.getElementById("story-run").focus();
      }));
      acts.appendChild(button("Start this chapter as " + WHO + " reached it", function () {
        save(); rec = S.startFromDefault(rec, E, CID, today()); plan = rec.active; log = rec.branches[plan].log; ran = 0; save(); render();
        status(rec.branches[plan].label + " starts this chapter where " + WHO + "'s own decisions left " + D.pronouns.object + ", with every earlier chapter on " + D.pronouns.determiner + " decisions."); document.getElementById("story-run").focus();
      }));
    } else endEl.appendChild(el("p", "Three plans are the most this page keeps. Start one of them again to try something else."));
    var keys = rec ? Object.keys(rec.branches).sort().filter(function (k) { return k === plan ? !held : runnable(k); }) : [];
    if (keys.length > 1) {
      var rs = keys.map(function (k) { return k === plan ? res : S.runExperience(E, runnable(k)); });
      endEl.appendChild(el("h3", "Compare your plans"));
      endEl.appendChild(table("Your plans compared", ["Measure"].concat(keys.map(function (k) { return rec.branches[k].label; })),
        P.measures.map(function (o) { return [measureName(o)].concat(rs.map(function (r) { return fmt(S, out(o).unit, co(r)[o]); })); })));
      endEl.appendChild(el("p", "The plans are compared on every measure. None is called the best."));
    }
    var clear = button("Clear all your plans for " + D.title, function () {
      confirmThen(clear, "This clears every plan of " + D.title + " and where you are in it, in this browser. Clear them?", "Clear", clearAll);
    });
    endEl.appendChild(add(el("p"), clear));
  }
  function clearAll() {
    var st = I.store.load();
    if (st.experiences) delete st.experiences[KEY];
    if (st.modules) delete st.modules[MOD];
    var ok = I.store.save(st);
    guesses = {}; load(); render();
    status(ok ? "Your plans for " + D.title + " were cleared." : "Cleared for this visit.");
    focusOn("story-run");
  }
  function render(res) {
    res = res || result();
    renderTools(res); renderWeeks(res); renderEnd(res);
    return res;
  }
  load();
  try { render(); } catch (e) { held = true; rec = null; log = fresh(); notice = "Your saved decisions for this story could not be run. Clear them to start again."; render(); }
  [tools, wk, endEl].forEach(function (x) { x.hidden = false; });
  I.ready();
  I.store.onChange(function () { load(); render(); });
})(typeof window !== "undefined" ? window : this);
