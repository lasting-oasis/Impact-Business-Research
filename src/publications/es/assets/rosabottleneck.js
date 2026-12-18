/* The code of Rosa's weeks through three stages of work, the twin of src/simmodels/rosa_bottleneck.py (its declaration
   and equations are content/sim/rosa-bottleneck.json and .md). Needs simrun.js and simsystems.js loaded before it, and
   registers its code with IBR.sim (under Node, it exports the code). Every figure is made up. Not served yet. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simsystems.js") : root && root.IBR && root.IBR.sim;
  if (!S || !S.ops) return;
  var MK = S.market, OP = S.ops, STAGES = ["book", "clean", "check"], QUEUES = ["book", "clean", "check", "redo", "recheck"];
  var NAMES = ["Reservas", "Limpieza", "Recorrido y factura", "Solicitudes"];
  function zero() { return { book: 0, clean: 0, check: 0 }; }
  function initial(state) {
    var extra = { pending: [], book: [], clean: [], check: [], redo: [], recheck: [], carry: 0, requests: 0, finished: 0, lost: 0,
      redone: 0, wait_weeks: 0, rework_min: 0, helper_cost: 0, rosa_hours: 0, helper_hours: 0, limit_weeks: [0, 0, 0, 0], held: zero(), used: zero(), set: zero() };
    Object.keys(extra).forEach(function (k) { state[k] = extra[k]; });
    return state;
  }
  function waiting(s) { return QUEUES.reduce(function (a, q) { return a + OP.total(s[q]); }, 0); }
  function step(s, p, d, draws, t) {
    var txs = [], events = [], r;
    function ev(kind, values) { events.push({ kind: kind, origin: "decision", values: values }); }
    function pay(type, f) { txs.push(S.tx(t, type, f)); s.cash -= f.amount; }
    // 1. invoices due this week are paid
    r = S.fallDue(s.pending, t);
    s.pending = r[1];
    r[0].forEach(function (x) { txs.push(x); s.cash += x.amount; s.owed -= x.amount; });
    // 2. requests
    var reaction = d.reaction === "none" ? 0 : p[d.reaction === "little" ? "react_little" : "react_lot"];
    var asked = MK.requests(p.base_requests, reaction, d.price, p.list_price, p.react_per);
    txs.push(S.tx(t, "demand", { item: "jobs", units: waiting(s) + asked }));
    s.book = MK.arrive(s.book, t, asked);
    // 3. booking
    var capBook = 60 * d.book_hours;
    r = OP.through(s.book, capBook, p.book_min);
    var usedBook = r[2];
    s.book = r[1];
    s.clean = s.clean.concat(r[0]);
    // 4. help bought for this week
    var help = OP.bought(d.helper_hours, p.helper_rate);
    if (help[1]) {
      pay("wage_payment", { amount: help[1], hours: d.helper_hours, behaviour: "fixed", when: "help" });
      ev("help", { hours: d.helper_hours, amount: help[1] });
    }
    // 5. cleaning: cleans done again first
    var capClean = 60 * d.clean_hours + help[0], each = 60 * p.clean_hours_each + (d.checklist ? p.checklist_min : 0);
    r = OP.through(s.redo, capClean, p.redo_min);
    var redone = r[0], usedRedo = r[2];
    s.redo = r[1];
    s.recheck = s.recheck.concat(redone);
    r = OP.through(s.clean, capClean - usedRedo, each);
    var cleaned = r[0], usedClean = r[2];
    s.clean = r[1];
    s.check = s.check.concat(cleaned);
    var nClean = OP.total(cleaned), nRedone = OP.total(redone);
    [[nClean * p.supplies, "supplies"], [nRedone * p.redo_supplies, "insumos para limpiezas repetidas"]].forEach(function (x) {
      if (x[0]) pay("direct_cost", { amount: x[0], when: x[1] });
    });
    // 6. walk-through and invoice: cleans done again first, and they pass
    var capCheck = 60 * d.check_hours;
    r = OP.through(s.recheck, capCheck, p.check_min);
    var rechecked = r[0], usedRecheck = r[2];
    s.recheck = r[1];
    r = OP.through(s.check, capCheck - usedRecheck, p.check_min);
    var checked = r[0], usedCheck = r[2];
    s.check = r[1];
    r = OP.failed(OP.total(checked), d.checklist ? p.fail_checklist : p.fail_rate, s.carry);
    var fails = r[0];
    s.carry = r[1];
    r = OP.take(checked, fails);
    s.redo = s.redo.concat(r[0]);
    if (fails) ev("failed", { jobs: fails });
    var done = rechecked.concat(r[1]), nDone = OP.total(done);
    [["minutes:book", capBook, usedBook, 0], ["minutes:clean", capClean, usedClean, usedRedo],
      ["minutes:check", capCheck, usedCheck, usedRecheck]].forEach(function (x) {
      txs.push(S.tx(t, "capacity", { resource: x[0], units: x[1] }));
      if (x[2]) txs.push(S.tx(t, "use", { resource: x[0], units: x[2] }));
      if (x[3]) txs.push(S.tx(t, "rework", { resource: x[0], units: x[3] }));
    });
    // what the week delivered, from the walk-through's minutes and its failures, not from the jobs counted as finished
    txs.push(S.tx(t, "capacity", { resource: "jobs", units: S.divFloor(usedCheck + usedRecheck, p.check_min) - fails }));
    // 7. the invoice
    if (nDone) {
      var amount = nDone * d.price;
      txs.push(S.tx(t, "invoice", { amount: amount, item: "jobs", units: nDone, due: t + p.terms_weeks, when: "invoice" }));
      s.owed += amount;
      s.pending = S.schedule(s.pending, t + p.terms_weeks, "payment_received", { amount: amount, when: "factura pagada" });
    }
    // 8. overheads
    pay("overhead", { amount: S.divFloor(p.overheads_month, 4), when: "seguro, teléfono, software" });
    // the week's limit
    var at = OP.bottleneck([S.divFloor(capBook, p.book_min), S.divFloor(capClean, each), S.divFloor(capCheck, p.check_min)], asked);
    s.limit_weeks[at < 0 ? 3 : at] += 1;
    // 9. the week's end
    var held = { book: OP.total(s.book), clean: OP.total(s.clean) + OP.total(s.redo), check: OP.total(s.check) + OP.total(s.recheck) };
    var gone = 0;
    ["book", "clean"].forEach(function (q) { r = MK.giveUp(s[q], t, d.patience); s[q] = r[0]; gone += r[1]; });
    if (gone) ev("lost", { jobs: gone });
    s.requests += asked;
    s.finished += nDone;
    s.lost += gone;
    s.redone += nRedone;
    s.wait_weeks += done.reduce(function (a, c) { return a + c[1] * (t - c[0]); }, 0);
    s.rework_min += usedRedo + usedRecheck;
    s.helper_cost += help[1];
    s.helper_hours += d.helper_hours;
    s.rosa_hours += d.book_hours + d.clean_hours + d.check_hours;
    var use = { book: usedBook, clean: usedClean + usedRedo, check: usedCheck + usedRecheck };
    var cap = { book: capBook, clean: capClean, check: capCheck };
    STAGES.forEach(function (k) { s.held[k] += held[k]; s.used[k] += use[k]; s.set[k] += cap[k]; });
    return [s, txs, events];
  }
  // the limit of the most weeks; never the requests when a customer was lost or a stage used all its minutes: then
  // the stage with the largest share used (the earliest on a tie)
  function limit(s) {
    var w = s.limit_weeks, at = w.indexOf(Math.max.apply(null, w));
    if (at === 3 && (s.lost > 0 || STAGES.some(function (k) { return s.used[k] === s.set[k]; }))) {
      w = STAGES.map(function (k) { return S.roundHalfAway(10000 * s.used[k], s.set[k]); });
      at = w.indexOf(Math.max.apply(null, w));
    }
    return NAMES[at];
  }
  function outputs(decl, params, periods, figures) {
    var last = periods[periods.length - 1].state, run = figures.run, low = figures.lowest, opening = figures.opening.cash;
    var out = { requests: last.requests, finished: last.finished, lost: last.lost, waiting_end: waiting(last),
      wait_weeks: last.wait_weeks, limit: limit(last), redone: last.redone, rework_min: last.rework_min,
      revenue: run.income.revenue, profit: run.income.profit, cash_end: last.cash,
      lowest_cash: low === null ? opening : Math.min(opening, low.cash), owed_end: last.owed, helper_cost: last.helper_cost,
      rosa_hours: last.rosa_hours, helper_hours_total: last.helper_hours };
    STAGES.forEach(function (k) { out["held_" + k] = last.held[k]; out["used_" + k] = last.used[k]; out["set_" + k] = last.set[k]; });
    return out;
  }
  var code = { initial: initial, step: step, outputs: outputs };
  S.register("rosa-bottleneck@2", code);
  if (typeof module !== "undefined" && module.exports) module.exports = code;
})(typeof window !== "undefined" ? window : this);
