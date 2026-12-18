/* A lab page on a model of the simulation core: its controls and outcome panel. Served as assets/labcore.js after core.js, the
   core's twin (simrun.js), the subsystems (simsystems.js) and the model's own code, and, when the prediction asks which way a
   measure goes, labdirection.js; it takes the place of simcore.js and lab.js on such a page. It adds no model arithmetic: the
   twin runs the model in the page, from the declaration that travels in the page's data block, and writes and reads the plan's
   decision log (minimalLog, logStatus). This file checks the learner's choices against the declared ranges, shows the result
   by dimension with the weekly table, keeps the decisions (never the results) of up to three plans in the learner's record as
   `labs[lab id]`, and compares them. Every word comes from the lab's declaration. Nothing is typed, so nothing typed can be
   stored. In Node the pure functions are exported for tests/check_lab_core.js. */
(function (root) {
  "use strict";
  var PLANS = ["a", "b", "c"], own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var isObj = function (v) { return !!v && typeof v === "object" && !Array.isArray(v); };

  /* ---------- pure parts */
  function outOf(m, id) { return m.outputs.filter(function (o) { return o.id === id; })[0]; }
  function lever(m, id) { return m.levers.filter(function (l) { return l.id === id; })[0]; }
  function defaults(m) { var v = {}; m.levers.forEach(function (l) { v[l.id] = l.default; }); return v; }
  function whole(n) { return (n < 0 ? "−" : "") + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  // A share in basis points as a percent with the hundredths that are not zero (7500 is 75%, 9333 is 93.33%).
  function percent(bp) { var r = bp % 100; return Math.floor(bp / 100) + (r ? "." + ((r < 10 ? "0" : "") + r).replace(/0$/, "") : "") + "%"; }
  function fmt(S, o, v) {
    return v === null ? "No definido" : o.kind === "money" ? S.fmtMoney(v) : o.kind === "share" ? percent(v) : o.kind === "count" ? whole(v) : String(v);
  }
  function amt(l, x) { return l.noun ? x + l.noun[x === 1 ? 0 : 1] : String(x); }
  // "" when the choices are a complete, listed set of values; otherwise the sentence that says what to choose.
  function validate(m, v) {
    if (!isObj(v)) return "Faltan las decisiones.";
    for (var k in v) if (own(v, k) && !lever(m, k)) return "No hay ninguna decisión llamada " + k + ".";
    for (var i = 0; i < m.levers.length; i++) {
      var l = m.levers[i], x = v[l.id];
      if (x === undefined) return "Elija un valor para " + l.label + ".";
      if (l.control === "number") {
        if (typeof x !== "number" || !isFinite(x) || x % 1 || x < l.min || x > l.max || (x - l.min) % l.step)
          return "Choose " + l.label + " from " + amt(l, l.min) + " to " + amt(l, l.max) + " en incrementos de " + amt(l, l.step) + ".";
      } else if (l.control === "yesno") {
        if (x !== 0 && x !== 1) return "Elija sí o no para " + l.label + ".";
      } else if (typeof x !== "string" || !l.options.some(function (o) { return o.value === x; })) return "Elija un valor de la lista para " + l.label + ".";
    }
    return "";
  }
  // The core's own value of a choice: a select's option as the declaration spells it (a price is a whole number of cents).
  function typed(M, l, x) {
    if (l.control !== "select") return x;
    var o = M.decl.levers.filter(function (z) { return z.id === l.id; })[0].options.filter(function (z) { return String(z) === x; })[0];
    return o === undefined ? x : o;
  }
  // The shortest decision log that gives these choices, every one set in week 1 and kept.
  function encode(S, M, m, v, day) {
    var week1 = {};
    m.levers.forEach(function (l) { week1[l.id] = typed(M, l, v[l.id]); });
    return S.minimalLog(M, { 1: week1 }, "default", day);
  }
  // The choices of a stored log this page can show (the same value in every week, from week 1), else null; and whether it was
  // written under an earlier version (replayed). A plan with a setting that changes in a later week is held, as this page
  // keeps one setting for all six weeks.
  function decode(S, M, m, log) {
    var st = S.logStatus(M, log);
    if (st.status === "held" || !Array.isArray(log.decisions) || log.decisions.length > 200) return null;
    if (log.decisions.some(function (e) { return e[0] !== 1; })) return null;
    var now = S.decisionsInForce(M.decl, log.decisions, 1), v = {};
    m.levers.forEach(function (l) { v[l.id] = l.control === "select" ? String(now[l.id]) : now[l.id]; });
    return validate(m, v) ? null : { values: v, replayed: st.status === "replayed" };
  }
  function runIt(S, M, m, v) {
    var err = validate(m, v), r;
    if (err) return { error: err };
    try { r = S.run(M, encode(S, M, m, v, "2026-12-10")); } catch (e) { return { error: "No se pudo calcular esta ejecución." }; }
    return { out: r.outputs, result: r };
  }
  function sum(xs) { return xs.reduce(function (a, b) { return a + b; }, 0); }
  function jobs(q) { return sum(q.map(function (c) { return c[1]; })); }
  // One row for each week of a run: each column of the declaration reads one figure of the week from the run's own records (the
  // rise of a total of the state, the capacity recorded for a resource, the jobs left in queues, a kind of event, or the name of
  // the position of a list of the state that rose).
  function weekly(cols, result) {
    var before = null;
    return result.periods.map(function (p) {
      var s = p.state, row = { week: p.t };
      cols.forEach(function (c) {
        var f = c.from;
        row[c.id] = f === "delta" ? s[c.key] - (before ? before[c.key] : 0)
          : f === "resource" ? sum(p.transactions.filter(function (x) { return x.type === "capacity" && x.resource === c.resource; }).map(function (x) { return x.units; }))
          : f === "queue" ? sum(c.keys.map(function (k) { return jobs(s[k]); }))
          : f === "event" ? sum(p.events.filter(function (e) { return e.kind === c.kind; }).map(function (e) { return e.values[c.value]; }))
          : c.names[s[c.key].findIndex(function (b, i) { return b > (before ? before[c.key][i] : 0); })];
      });
      before = s;
      return row;
    });
  }
  var api = { amt: amt, percent: percent, fmt: fmt, validate: validate, encode: encode, decode: decode, runIt: runIt, weekly: weekly, defaults: defaults };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  var I = root && root.IBR, S = I && I.sim;
  if (typeof document === "undefined" || !I || !S || !I.store) return;     // an earlier script did not run: the page stays as it is without scripts

  /* ---------- the page */
  var tools = document.getElementById("lab-tools"), dataEl = document.getElementById("lab-data");
  if (!tools || !dataEl) return;
  var data = JSON.parse(dataEl.textContent), models = data.models, KEY = "lab:" + data.slug, cores = {};
  Object.keys(models).forEach(function (k) { cores[k] = S.model(models[k].declaration); });
  var byId = function (id) { return document.getElementById("lab-" + id); };
  var modelSel = byId("model"), planSel = byId("plan"), results = byId("results"), status = byId("status");
  var held = false;
  function el(tag, text, cls) { var e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  function table(label, heads, rows) {
    var wrap = el("div", undefined, "table"), t = el("table"), tr = el("tr"), body = el("tbody");
    wrap.tabIndex = 0; wrap.setAttribute("role", "region"); wrap.setAttribute("aria-label", label + ", tabla, se desplaza hacia los lados si es ancha");
    heads.forEach(function (h) { var th = el("th", h); th.scope = "col"; tr.appendChild(th); });
    add(t, add(el("thead"), tr), body);
    rows.forEach(function (r) {
      var row = el("tr");
      r.forEach(function (c, j) { var cell = el(j ? "td" : "th", c); if (!j) cell.scope = "row"; row.appendChild(cell); });
      body.appendChild(row);
    });
    return add(wrap, t);
  }
  function details(title, child) { return add(el("details"), el("summary", title), child); }
  function f(o, v) { return fmt(S, o, v); }
  function signed(o, v) { return (v > 0 ? "+" : "") + f(o, v); }
  function clearGuess() { [].forEach.call(tools.querySelectorAll('input[name^="lab-predict"]'), function (r) { r.checked = false; }); }
  function controls(name) { return [].slice.call(tools.querySelectorAll('[data-model="' + name + '"] [data-lever]')); }
  function readValues(name) {
    var m = models[name], v = {};
    controls(name).forEach(function (s) { var l = lever(m, s.getAttribute("data-lever")); v[l.id] = l.control === "select" ? s.value : Number(s.value); });
    return v;
  }
  function pick(name, values) {
    modelSel.value = name;
    [].slice.call(tools.querySelectorAll("fieldset[data-model]")).forEach(function (g) { g.hidden = g.getAttribute("data-model") !== name; });
    controls(name).forEach(function (s) { s.value = String(values[s.getAttribute("data-lever")]); });
  }
  function dd(m, out, base) {
    var wrap = el("div");
    m.groups.forEach(function (g) {
      var list = m.outputs.filter(function (o) { return o.group === g[0] && m.key.indexOf(o.id) >= 0; });
      if (!list.length) return;
      var dl = el("dl"), s = el("section", undefined, "dim");
      list.forEach(function (o) {
        var change = (o.kind === "money" || o.kind === "count") && out[o.id] !== null && out[o.id] !== base[o.id] ? " (" + signed(o, out[o.id] - base[o.id]) + " from " + data.base + ")" : "";
        add(dl, el("dt", o.label), el("dd", f(o, out[o.id]) + change));
      });
      wrap.appendChild(add(s, el("h4", g[1]), dl));
    });
    return wrap;
  }
  function weeks(name, m, result) {
    var cols = m.weekly.columns, rows = weekly(cols, result);
    return add(el("div"), el("h4", m.weekly.heading), el("p", m.weekly.lead),
      table(m.weekly.heading, ["Semana"].concat(cols.map(function (c) { return c.label; })), rows.map(function (r) {
        return ["Week " + r.week].concat(cols.map(function (c) { return c.from === "index" ? r[c.id] : whole(r[c.id]); }));
      })), m.no_trace && el("p", m.no_trace));
  }
  // One control at a time: each control at each of its choices, every other control as in this run.
  function oneAtATime(name, m, values) {
    var rows = [], ds = m.sensitivity.map(function (id) { return outOf(m, id); });
    m.levers.forEach(function (l) {
      var tries = l.control === "number" ? [l.min, l.max].map(function (x) { return [x, amt(l, x)]; }) : l.control === "yesno" ? [[0, "No"], [1, "Yes"]] :
        l.options.map(function (o) { return [o.value, o.label]; });
      tries.forEach(function (t) {
        var v = {}; for (var k in values) v[k] = values[k];
        v[l.id] = t[0];
        var r = runIt(S, cores[name], m, v);
        if (r.out) rows.push([l.label, t[1]].concat(ds.map(function (d) { return f(d, r.out[d.id]); })));
      });
    });
    var w = m.controls || "decision";      // what the controls shown are, as the build names them
    return details("Cambie un " + w + " at a time", add(el("div"), el("p", "Todo otro " + w + " se mantiene como en esta ejecución."),
      table("One " + w + " at a time", [w.charAt(0).toUpperCase() + w.slice(1), "Configuración"].concat(ds.map(function (d) { return d.label; })), rows)));
  }
  function saved(record) {
    return PLANS.filter(function (p) { return isObj(record.branches) && own(record.branches, p) && isObj(record.branches[p]); }).map(function (p) {
      var name = modelSel.value, r = decode(S, cores[name], models[name], record.branches[p].log);
      return r ? { plan: p, name: name, values: r.values } : null;
    }).filter(Boolean);
  }
  function show(name, values, record) {
    var m = models[name], r = runIt(S, cores[name], m, values), base = runIt(S, cores[name], m, defaults(m)).out;
    results.replaceChildren();
    if (r.error) { status.textContent = r.error; return null; }
    var out = r.out, says = [];
    add(results, el("h3", "Resultados en este modelo"));
    if (I.labDirection) says = I.labDirection.says(data, tools, m, out, base, outOf, signed);   // loaded only by a lab whose prediction asks which way
    if (says.length) add(results, el("p", says.join(" ")), el("p", "Su predicción no se califica ni se guarda.", "note"));
    add(results, dd(m, out, base), weeks(name, m, r.result));
    Object.keys(m.notes).forEach(function (id) { if (out[id]) add(results, el("p", m.notes[id])); });
    var others = saved(record).filter(function (s) { return s.name === name && s.plan !== planSel.value; });
    if (others.length) {
      var cols = [{ name: "Como está configurado", out: base }].concat(others.map(function (s) { return { name: "Plan " + s.plan.toUpperCase(), out: runIt(S, cores[name], m, s.values).out }; }), [{ name: "Plan " + planSel.value.toUpperCase() + " (esta ejecución)", out: out }]);
      add(results, el("h4", "Sus planes guardados, lado a lado"), table("Planes guardados", ["Medida"].concat(cols.map(function (c) { return c.name; })),
        m.key.map(function (id) { var d = outOf(m, id); return [d.label].concat(cols.map(function (c) { return f(d, c.out[id]); })); })),
        el("p", "Los planes se comparan en todas las medidas. Ninguno se califica como el mejor."));
    }
    add(results, oneAtATime(name, m, values));
    status.textContent = "Ejecución terminada: " + m.announce.replace(/\{([a-z_]+)\}/g, function (_, id) { return f(outOf(m, id), out[id]); }) + "." + (says.length ? " " + says.join(" ") : "");
    return out;
  }
  function recordOf(state) { return state.labs && own(state.labs, KEY) && isObj(state.labs[KEY]) ? state.labs[KEY] : { active: "a", branches: {} }; }
  function recordOK(r) { return PLANS.indexOf(r.active) >= 0 && isObj(r.branches) && Object.keys(r.branches).every(function (k) { return PLANS.indexOf(k) >= 0; }); }
  function sync(replay, first) {
    var rec = recordOf(I.store.load()), ok = recordOK(rec), branch, name = modelSel.value;
    if (first && ok) planSel.value = rec.active;
    branch = ok && own(rec.branches, planSel.value) ? rec.branches[planSel.value] : undefined;
    var d = branch ? decode(S, cores[name], models[name], branch.log) : null;
    held = !ok || (branch !== undefined && !d);
    byId("run").disabled = held; byId("replay").disabled = !d;
    results.replaceChildren();
    clearGuess();
    pick(name, d ? d.values : defaults(models[name]));
    if (held) status.textContent = data.status.held;
    else if (d) { show(name, d.values, rec); status.textContent = (replay ? "Plan reproducido " : "Plan restaurado ") + planSel.value.toUpperCase() + (d.replayed ? ". " + data.status.changed : "."); }
    else status.textContent = "No hay ninguna ejecución guardada para el Plan " + planSel.value.toUpperCase() + ".";
  }
  byId("run").addEventListener("click", function () {
    var state = I.store.load(), rec = recordOf(state), plan = planSel.value, name = modelSel.value, m = models[name], v = readValues(name);
    if (!recordOK(rec) || (own(rec.branches, plan) && !decode(S, cores[name], m, rec.branches[plan].log))) { sync(); return; }
    var err = validate(m, v);
    if (err) { status.textContent = err; return; }
    rec.active = plan; rec.branches[plan] = { label: "Plan " + plan.toUpperCase(), log: encode(S, cores[name], m, v, I.today()) };
    if (!state.labs) state.labs = {};
    state.labs[KEY] = rec;
    var ok = I.store.save(state), out = show(name, v, rec);
    clearGuess();
    byId("replay").disabled = false;
    if (out) status.textContent += " " + (ok ? "Plan " + plan.toUpperCase() + " está guardado en este navegador." : "Este navegador no pudo conservar el plan después de que usted salga.");
  });
  modelSel.addEventListener("change", function () { pick(modelSel.value, defaults(models[modelSel.value])); results.replaceChildren(); clearGuess(); if (!held) status.textContent = data.status.choose; });
  planSel.addEventListener("change", function () { sync(); });
  byId("replay").addEventListener("click", function () { sync(true); });
  function confirm(open) { byId("confirm").hidden = !open; byId(open ? "cancel" : "reset").focus(); }
  byId("reset").addEventListener("click", function () { confirm(true); });
  byId("cancel").addEventListener("click", function () { confirm(false); });
  byId("clear").addEventListener("click", function () {
    var state = I.store.load();
    if (state.labs) delete state.labs[KEY];
    var ok = I.store.save(state);
    planSel.value = "a"; modelSel.selectedIndex = 0; confirm(false); sync();
    status.textContent = ok ? "Se borraron los planes de este laboratorio." : "Borrado solo para esta visita. Este navegador no puede conservar nada después de que usted salga.";
  });
  I.store.onChange(function () { sync(false, true); });
  sync(false, true);
  tools.hidden = false;
  // A link whose target is a closed disclosure opens it (on load and when the address changes).
  function reveal() {
    var t = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (t && t.tagName === "DETAILS") { t.open = true; t.scrollIntoView(); }
  }
  addEventListener("hashchange", reveal);
  reveal();
})(typeof window !== "undefined" ? window : this);
