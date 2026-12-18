/* A lab page's controls and outcome panel (the lab form). Served as assets/lab.js after core.js and simcore.js, only on a lab
   page. Every word that belongs to one lab (what is compared, the bridge, the dated trace, the notes) comes from that lab's
   declaration through the page's data block. It adds no arithmetic of the models: every figure comes from simcore.js's RUN
   and TRACE; this file
   checks the learner's choices against the declared ranges, shows the result by dimension, from profit to the change in cash,
   as a dated balance, beside the saved plans and one decision at a time, and keeps the decisions (never the results) of up to
   three plans in the learner's record as `labs[lab id]`. Nothing is typed, so nothing typed can be stored. In Node the pure
   functions are exported for tests/check_lab.js. */
(function (root) {
  "use strict";
  var PLANS = ["a", "b", "c"], own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var isObj = function (v) { return !!v && typeof v === "object" && !Array.isArray(v); };

  /* ---------- pure parts */
  function money(I, c) { return I.fmtMoney(c); }
  // A number control's value as the page shows it, by the unit the control declares: dollars for USD, otherwise the number and its noun.
  function amt(I, l, x) { return l.unit === "USD" ? money(I, x * 100) : x + l.noun[x === 1 ? 0 : 1]; }
  function defaults(m) { var v = {}; m.levers.forEach(function (l) { v[l.id] = l.default; }); return v; }
  // "" when the choices are a complete, listed set of values; otherwise the sentence that says what to choose.
  function validate(I, m, v) {
    var i, l, x;
    if (!isObj(v)) return "Faltan las decisiones.";
    for (var k in v) if (own(v, k) && !m.levers.some(function (z) { return z.id === k; })) return "No hay ninguna decisión llamada " + k + ".";
    for (i = 0; i < m.levers.length; i++) {
      l = m.levers[i]; x = v[l.id];
      if (x === undefined) return "Elija un valor para " + l.label + ".";
      if (l.control === "number") {
        if (typeof x !== "number" || !isFinite(x) || x % 1 || x < l.min || x > l.max || (x - l.min) % l.step)
          return "Choose " + l.label + " from " + amt(I, l, l.min) + " to " + amt(I, l, l.max) + " en incrementos de " + amt(I, l, l.step) + ".";
      } else if (l.control === "yesno") {
        if (x !== 0 && x !== 1) return "Elija sí o no para " + l.label + ".";
      } else if (!l.options.some(function (o) { return o.value === String(x) && typeof x === "string"; })) return "Elija un valor de la lista para " + l.label + ".";
    }
    return "";
  }
  // {out} or {error}: refused before it runs when a choice is outside its range, and refused after when a figure is not a number.
  function runIt(I, name, m, v) {
    var err = validate(I, m, v), out;
    if (err) return { error: err };
    try { out = I.RUN[name](m.params, v); } catch (e) { return { error: "No se pudo calcular esta ejecución." }; }
    for (var k in out) if (own(out, k) && typeof out[k] === "number" && !isFinite(out[k])) return { error: "No se pudo calcular esta ejecución." };
    return { out: out };
  }
  // A plan's decision log: decisions off the defaults, as [period, lever id, value]; a select stores its option text.
  function encode(name, m, v, day) {
    var d = [];
    m.levers.forEach(function (l) { if (String(v[l.id]) !== String(l.default)) d.push([1, l.id, l.control === "select" ? String(v[l.id]) : Number(v[l.id])]); });
    return { model: name + "@" + m.version, scenario: "default", seed: 0, updated: day, decisions: d };
  }
  // {name, values, replayed} for a log this page can replay (an earlier version of a model replays when every value is still
  // listed; a newer or unreadable version does not), else null. A select's value is its option text; a whole number is read as
  // the text of a digit option, which is how the first revision stored it.
  function decode(I, models, log) {
    if (!isObj(log) || log.seed !== 0 || log.scenario !== "default" || log.luck !== undefined || !Array.isArray(log.decisions) ||
        log.decisions.length > 200 || typeof log.model !== "string") return null;
    var at = log.model.lastIndexOf("@"), name = log.model.slice(0, at), ver = log.model.slice(at + 1);
    if (at < 1 || !/^[1-9][0-9]{0,5}$/.test(ver) || !own(models, name) || +ver > models[name].version) return null;
    var m = models[name], v = defaults(m);
    for (var i = 0; i < log.decisions.length; i++) {
      var e = log.decisions[i], l, sel;
      if (!Array.isArray(e) || e.length !== 3 || e[0] !== 1) return null;
      l = m.levers.filter(function (z) { return z.id === e[1]; })[0];
      sel = !!l && l.control === "select";
      if (!l || !(Number.isSafeInteger(e[2]) || (sel && typeof e[2] === "string"))) return null;
      v[l.id] = sel ? String(e[2]) : e[2];
    }
    return validate(I, m, v) ? null : { name: name, values: v, replayed: +ver !== m.version };
  }
  function outOf(m, id) { return m.outputs.filter(function (o) { return o.id === id; })[0]; }
  // The route from the lab's first measure to its last through the gap (m.bridge): the first, each item of the gap taken away,
  // the last. The rows add up.
  function bridge(m, out) {
    var b = m.bridge, rows = [[outOf(m, b.from).label, out[b.from]]];
    m.outputs.forEach(function (o) {
      if (o.group === b.group && o.id !== b.gap) rows.push([o.label.replace(/^of which: /, "").replace(/^./, function (c) { return c.toUpperCase(); }), -out[o.id]]);
      if (b.subtotal && o.id === b.subtotal.after) rows.push([outOf(m, b.subtotal.output).label, out[b.subtotal.output]]);
    });
    rows.push([outOf(m, b.to).label, out[b.to]]);
    return rows;
  }
  function fmt(I, d, v) { return d.kind === "money" ? money(I, v) : d.kind === "flag" ? (v ? "Yes" : "No") : d.kind === "count" ? (v < 0 ? "\u2212" : "") + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : String(v); }
  // A lab's sentence with {output id} filled from a run ({opening} from the model's parameters).
  function fill(I, text, m, out) {
    return text.replace(/\{([a-z_]+)\}/g, function (_, id) { return id === "opening" ? money(I, m.params.opening) : fmt(I, outOf(m, id), out[id]); });
  }
  // The index of the lowest balance after an event (the first of equals); the opening balance is not an event.
  function lowest(bal) {
    var low = 1;
    for (var i = 1; i < bal.length; i++) if (bal[i] < bal[low]) low = i;
    return low;
  }
  // Bars on one scale: the centre line is zero and the largest amount reaches an end. An all-zero list has no scale.
  function bars(values) {
    var top = Math.max.apply(null, values.map(Math.abs).concat([0]));
    return values.map(function (x) { var f = top ? 50 * Math.abs(x) / top : 0; return [(x < 0 ? 50 - f : 50).toFixed(1), f.toFixed(1)]; });
  }
  // The outputs of a run off the defaults' run, among those m.compare lists for each measure: any change counts as a change
  // in that measure (the lowest balance counts as cash).
  function changed(m, a, base) {
    var out = {};
    Object.keys(m.compare).forEach(function (k) { out[k] = m.compare[k].filter(function (id) { return a[id] !== base[id]; }); });
    return out;
  }
  function category(m, a, base) {
    var c = changed(m, a, base), ks = Object.keys(c), hit = ks.filter(function (k) { return c[k].length; });
    return hit.length === ks.length ? "both" : hit.length ? hit[0] : "neither";
  }
  // "only cash changed: lowest balance during the month −$194", naming the measures that moved.
  function verdict(I, m, measures, a, base) {
    var n = Object.keys(measures).map(function (k) { return measures[k]; }), cat = category(m, a, base), c = changed(m, a, base), parts = [];
    Object.keys(c).forEach(function (k) { c[k].forEach(function (id) { var d = outOf(m, id), x = a[id] - base[id]; parts.push(d.label.charAt(0).toLowerCase() + d.label.slice(1) + " " + (x > 0 ? "+" : "") + fmt(I, d, x)); }); });
    return (cat === "both" ? "both " + n[0] + " and " + n[1] + " changed" : cat === "neither" ? "neither " + n[0] + " nor " + n[1] + " changed" : "only " + measures[cat] + " changed") + (parts.length ? ": " + parts.join("; ") : "");
  }
  var api = { amt: amt, validate: validate, runIt: runIt, encode: encode, decode: decode, bridge: bridge, bars: bars, category: category, verdict: verdict, fill: fill, lowest: lowest, defaults: defaults };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  var I = root && root.IBR;
  if (typeof document === "undefined" || !I || !I.RUN || !I.store) return;     // an earlier script did not run: the page stays as it is without scripts

  /* ---------- the page */
  var tools = document.getElementById("lab-tools"), dataEl = document.getElementById("lab-data");
  if (!tools || !dataEl) return;
  var data = JSON.parse(dataEl.textContent), models = data.models, KEY = "lab:" + data.slug, BASE = data.base || "el mes tal como está configurado";
  var byId = function (id) { return document.getElementById("lab-" + id); };
  var modelSel = byId("model"), planSel = byId("plan"), results = byId("results"), status = byId("status");
  var held = false;
  var DAYS = { Mon: "lunes", Tue: "martes", Wed: "miércoles", Thu: "jueves", Fri: "viernes", Sat: "sábado", Sun: "domingo" };
  function el(tag, text, cls) { var e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  var tableCount = 0;
  function table(label, heads, rows, barList) {
    var wrap = el("div", undefined, "table"), t = el("table"), tr = el("tr"), body = el("tbody");
    wrap.tabIndex = 0; wrap.setAttribute("role", "region"); wrap.setAttribute("aria-label", label + ", table " + (++tableCount) + ", se desplaza hacia los lados si es ancha");
    heads.forEach(function (h) { var th = el("th", h); th.scope = "col"; tr.appendChild(th); });
    add(t, add(el("thead"), tr), body);
    rows.forEach(function (r, i) {
      var row = el("tr");
      r.forEach(function (c, j) {
        var cell = el(j ? "td" : "th", c);
        if (!j) cell.scope = "row";
        if (barList && j === r.length - 1) {
          var bar = el("span", undefined, "bar"), fill = el("i");
          bar.setAttribute("aria-hidden", "true"); fill.style.setProperty("--l", barList[i][0] + "%"); fill.style.setProperty("--w", barList[i][1] + "%");
          cell.appendChild(add(bar, fill));
        }
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    return add(wrap, t);
  }
  function details(title, child) { return add(el("details"), el("summary", title), child); }
  function f(d, v) { return fmt(I, d, v); }
  function signed(d, v) { return (v > 0 ? "+" : "") + f(d, v); }
  function clearGuess() { [].forEach.call(tools.querySelectorAll('input[name^="lab-predict"]'), function (r) { r.checked = false; }); }
  function controls(name) { return [].slice.call(tools.querySelectorAll('[data-model="' + name + '"] [data-lever]')); }
  function readValues(name) {
    var m = models[name], v = {};
    controls(name).forEach(function (s) {
      var l = m.levers.filter(function (z) { return z.id === s.getAttribute("data-lever"); })[0];
      v[l.id] = l.control === "select" ? s.value : Number(s.value);
    });
    return v;
  }
  function pick(name, values) {
    modelSel.value = name;
    [].slice.call(tools.querySelectorAll("fieldset[data-model]")).forEach(function (f) { f.hidden = f.getAttribute("data-model") !== name; });
    controls(name).forEach(function (s) { s.value = String(values[s.getAttribute("data-lever")]); });
  }
  function dd(m, name, out, base) {
    var wrap = el("div");
    m.groups.forEach(function (g) {
      var list = m.outputs.filter(function (o) { return o.group === g[0] && m.key.indexOf(o.id) >= 0 && g[0] !== m.bridge.group; });
      if (!list.length) return;
      var dl = el("dl"), s = el("section", undefined, "dim");
      list.forEach(function (o) {
        var change = (o.kind === "money" || o.kind === "count") && out[o.id] !== base[o.id] ? " (" + signed(o, out[o.id] - base[o.id]) + " from " + BASE + ")" : "";
        add(dl, el("dt", o.label), el("dd", f(o, out[o.id]) + change));
      });
      wrap.appendChild(add(s, el("h4", g[1]), dl));
    });
    return wrap;
  }
  function svg(tag, attrs) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  // The balance after each payment and receipt, as steps, with the zero line and the lowest point marked. Linear scale from the
  // lower of zero and the lowest balance to the higher of zero and the highest; every value is also in the table beside it.
  function timeline(name, m, values, out) {
    var ev = I.TRACE[name](m.params, values).events, W = 320, H = 200, L = 64, R = 8, T = 16, B = 26, i, lo = 0, hi = 0;
    var bal = [m.params.opening].concat(ev.map(function (e) { return e.balance; }));
    bal.forEach(function (b) { lo = Math.min(lo, b); hi = Math.max(hi, b); });
    var span = hi - lo || 1, X = function (k) { return L + k * (W - L - R) / ev.length; }, Y = function (b) { return T + (hi - b) * (H - T - B) / span; };
    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", class: "lab-chart", "aria-label": fill(I, m.trace.chart, m, out) });
    var d = "M" + X(0) + " " + Y(bal[0]), low = lowest(bal);
    for (i = 1; i < bal.length; i++) d += " H" + X(i).toFixed(1) + " V" + Y(bal[i]).toFixed(1);
    [hi, 0, lo].filter(function (v, k, a) { return a.indexOf(v) === k; }).forEach(function (v) {
      var t = svg("text", { x: L - 4, y: Y(v) + 5, "text-anchor": "end" }); t.textContent = money(I, v);
      add(s, svg("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? "zero" : "grid" }), t);
    });
    ev.forEach(function (e, k) { if (!k || e.week !== ev[k - 1].week) { var t = svg("text", { x: X(k + 1), y: H - 7 }); t.textContent = "Wk " + e.week; s.appendChild(t); } });
    return add(s, svg("path", { d: d, class: "trace" }), svg("circle", { cx: X(low), cy: Y(bal[low]), r: 4, class: "low" }));
  }
  function trace(name, m, values) {
    var ev = I.TRACE[name](m.params, values).events;
    return table(m.trace.table, ["Cuándo", "Evento"].concat(m.trace.columns), ev.map(function (e) {
      return ["Week " + e.week + ", " + DAYS[e.day], e.what.charAt(0).toUpperCase() + e.what.slice(1), money(I, e.amount), money(I, e.balance)];
    }));
  }
  function sensitivity(name, m, values) {
    var rows = [], ds = m.sensitivity.map(function (id) { return m.outputs.filter(function (o) { return o.id === id; })[0]; });
    m.levers.forEach(function (l) {
      var tries = l.control === "number" ? [[l.min, amt(I, l, l.min)], [l.max, amt(I, l, l.max)]] : l.control === "yesno" ? [[0, "No"], [1, "Yes"]] :
        l.options.map(function (o) { return [o.value, o.label]; });
      tries.forEach(function (t) {
        var v = {}; for (var k in values) v[k] = values[k];
        v[l.id] = t[0];
        var r = runIt(I, name, m, v);
        if (r.out) rows.push([l.label, t[1]].concat(ds.map(function (d) { return f(d, r.out[d.id]); })));
      });
    });
    var w = m.controls || "decision";
    return details("Cambie un " + w + " at a time", add(el("div"), el("p", "Todo otro " + w + " se mantiene como en esta ejecución."),
      table("One " + w + " at a time", [w.charAt(0).toUpperCase() + w.slice(1), "Configuración"].concat(ds.map(function (d) { return d.label + (d.kind === "money" ? " (USD)" : ""); })), rows)));
  }
  function saved(record) {
    return PLANS.filter(function (p) { return isObj(record.branches) && own(record.branches, p) && isObj(record.branches[p]); }).map(function (p) {
      var r = decode(I, models, record.branches[p].log);
      return r ? { plan: p, name: r.name, values: r.values } : null;
    }).filter(Boolean);
  }
  function show(name, values, record) {
    var m = models[name], r = runIt(I, name, m, values), base = I.RUN[name](m.params, defaults(m));
    results.replaceChildren();
    if (r.error) { status.textContent = r.error; return null; }
    var out = r.out, rows = bridge(m, out), b = bars(rows.map(function (x) { return x[1]; })), bd = m.bridge;
    add(results, el("h3", "Resultados en este modelo, en dólares estadounidenses"));
    var guess = tools.querySelector('input[name="lab-predict"]:checked'), says = [];
    if (guess) says.push("Usted predijo: " + data.predict[guess.value].toLowerCase() + ". In this model, compared with " + BASE + ", " + verdict(I, m, data.measures, out, base) + ".");
    if (I.labDirection) says = says.concat(I.labDirection.says(data, tools, m, out, base, outOf, signed));   // loaded only by a lab whose prediction asks which way
    if (says.length) add(results, el("p", says.join(" ")), el("p", "Su predicción no se califica ni se guarda.", "note"));
    add(results, dd(m, name, out, base));
    add(results, el("h4", bd.heading),
      el("p", "Each bar uses one scale for the whole table. Its centre line is $0, so a bar to the left of it is negative."),
      table(bd.heading, ["Concepto", "Monto (USD) y barra"], rows.map(function (x) { return [x[0], money(I, x[1])]; }), b),
      el("p", fill(I, bd.line, m, out)));
    if (m.trace) {
      add(results, el("h4", m.trace.heading), el("p", fill(I, m.trace.line, m, out)), svg0(name, m, values, out), details("Las mismas cifras como tabla", trace(name, m, values)));
    } else add(results, el("p", m.no_trace));
    Object.keys(m.notes).forEach(function (id) { if (out[id]) add(results, el("p", m.notes[id])); });
    var others = saved(record).filter(function (s) { return s.name === name && s.plan !== planSel.value; });
    if (others.length) {
      var cols = [{ name: "Como está configurado", out: base }].concat(others.map(function (s) { return { name: "Plan " + s.plan.toUpperCase(), out: I.RUN[name](m.params, s.values) }; }), [{ name: "Plan " + planSel.value.toUpperCase() + " (esta ejecución)", out: out }]),
        here = cols[cols.length - 1], rest = cols.slice(1, -1);
      add(results, el("h4", "Sus planes guardados, lado a lado"), table("Planes guardados", ["Medida"].concat(cols.map(function (c) { return c.name; }), rest.map(function (c) { return "Esta ejecución menos " + c.name; })),
        m.key.map(function (id) { var d = outOf(m, id); return [d.label].concat(cols.map(function (c) { return f(d, c.out[id]); }), rest.map(function (c) { return d.kind === "money" || d.kind === "count" ? signed(d, here.out[id] - c.out[id]) : ""; })); })),
        el("p", "Los planes se comparan en todas las medidas. Ninguno se califica como el mejor."));
    }
    add(results, sensitivity(name, m, values));
    status.textContent = "Ejecución terminada: " + fill(I, m.announce, m, out) + "." + (says.length ? " " + says.join(" ") : "");
    return out;
  }
  function svg0(name, m, values, out) { var wrap = el("div", undefined, "chart"); wrap.appendChild(timeline(name, m, values, out)); return wrap; }
  function recordOf(state) { return state.labs && own(state.labs, KEY) && isObj(state.labs[KEY]) ? state.labs[KEY] : { active: "a", branches: {} }; }
  function recordOK(r) { return PLANS.indexOf(r.active) >= 0 && isObj(r.branches) && Object.keys(r.branches).every(function (k) { return PLANS.indexOf(k) >= 0; }); }
  function sync(replay, first) {
    var rec = recordOf(I.store.load()), ok = recordOK(rec), branch;
    if (first && ok) planSel.value = rec.active;
    branch = ok && own(rec.branches, planSel.value) ? rec.branches[planSel.value] : undefined;
    var d = branch ? decode(I, models, branch.log) : null;
    held = !ok || (branch !== undefined && !d);
    byId("run").disabled = held; byId("replay").disabled = !d;
    results.replaceChildren();
    clearGuess();
    pick(d ? d.name : modelSel.value, d ? d.values : defaults(models[modelSel.value]));
    if (held) status.textContent = data.status.held;
    else if (d) { show(d.name, d.values, rec); status.textContent = (replay ? "Plan reproducido " : "Plan restaurado ") + planSel.value.toUpperCase() + (d.replayed ? ". " + data.status.changed : "."); }
    else status.textContent = "No hay ninguna ejecución guardada para el Plan " + planSel.value.toUpperCase() + ".";
  }
  byId("run").addEventListener("click", function () {
    var state = I.store.load(), rec = recordOf(state), plan = planSel.value, name = modelSel.value, m = models[name], v = readValues(name);
    if (!recordOK(rec) || (own(rec.branches, plan) && !decode(I, models, rec.branches[plan].log))) { sync(); return; }
    var err = validate(I, m, v);
    if (err) { status.textContent = err; return; }
    rec.active = plan; rec.branches[plan] = { label: "Plan " + plan.toUpperCase(), log: encode(name, m, v, I.today()) };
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
