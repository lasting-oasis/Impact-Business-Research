/* The code of Rosa's story in chapters, the twin of src/simmodels/rosa_story.py (declaration and equations:
   content/sim/rosa-story.json and .md; chapters: content/sim/experiences/rosa/). Needs simrun.js and simsystems.js
   loaded before it; registers its code with IBR.sim (under Node, exports it). Every figure is made up. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simsystems.js") : root && root.IBR && root.IBR.sim;
  if (!S || !S.ops) return;
  var OP = S.ops, JOB = "jobs", CH1 = 6;
  var EXTRA = { due: [], back_carry: 0, refer_carry: 0, asked: 0, done: 0, moveouts: 0, others: 0, turned: 0, back: 0,
    worked: 0, offered: 0, money: 0, pay_due: [], known_start: 0, invoiced: 0, owner_paid: 0, late_carry: 0, paid_late: 0, weekly_done: 0, reviews: 0, review_carry: 0, boost_due: 0, ads: 0, online: 0,
    sat_turned: 0, friday_carry: 0, helper_moves: 0, helper_cost: 0, idle_min: 0, admin_min: 0, tools_cost: 0, comp_lost: 0 };
  function initial(s) { Object.keys(EXTRA).forEach(function (k) { s[k] = JSON.parse(JSON.stringify(EXTRA[k])); }); return s; }
  function arriving(list, t) {
    var n = 0, rest = [];
    list.forEach(function (c) { if (c[0] === t) n += c[1]; else rest.push([c[0], c[1]]); });
    return [n, rest];
  }
  function serve(t, d, minutes, others, moves, eachOther, eachMove) {
    var left = minutes, took = {}, r, order = [["m", moves, eachMove], ["o", others, eachOther]];
    if (d.jobs === "any") order.reverse();
    order.forEach(function (o) { r = OP.through(o[1] ? [[t, o[1]]] : [], left, o[2]); took[o[0]] = OP.total(r[0]); left -= r[2]; });
    return [took.m, took.o, left];
  }
  function word(s, p, d, t, nMove, ev, quiet) {
    var r = OP.failed(nMove, 10000 - (d.checklist ? p.back_checklist : p.back_plain), s.back_carry), back = nMove - r[0];
    s.back_carry = r[1];
    if (nMove) ev("deposits", "decision", { back: back, moveouts: nMove, checklist: d.checklist ? "with" : "without" });
    if (quiet) return back;
    r = OP.failed(back, p.refer_rate, s.refer_carry);
    s.refer_carry = r[1];
    if (r[0]) { s.due.push([t + p.refer_weeks, r[0]]); s.referred += r[0]; }
    return back;
  }
  function count(s, asked, nMove, nOther, back, worked, offered) {
    s.moveout_customers += nMove; s.paid_by += nMove + nOther; s.asked += asked; s.done += nMove + nOther;
    s.moveouts += nMove; s.others += nOther; s.turned += asked - nMove - nOther; s.back += back; s.worked += worked; s.offered += offered;
  }
  var PLANS = { steady: [17500, 1, 0, 1], grow: [17500, 2, 1, 1], narrow: [19000, 0, 0, 0] }, TAX = [2, 15, 24, 37, 54, 67, 76, 89];
  function step(s, p, d, draws, t) {
    var txs = [], events = [];
    function ev(kind, origin, values) { events.push({ kind: kind, origin: origin, values: values }); }
    function pay(kind, amount, when, extra) {
      var f = { amount: amount, when: when };
      if (extra) f.behaviour = extra;
      txs.push(S.tx(t, kind, f)); s.cash -= amount;
    }
    var k = t - CH1, c3 = k - 13, c4 = c3 - 12, c5 = c4 - 14, c6 = c5 - 6, c7 = c6 - 8, c8 = c7 - 8, c9 = c8 - 8, c10 = c9 - 21;
    var plan = c10 > 0 ? PLANS[d.plan] : null, price = plan ? plan[0] : c4 > 0 ? d.price4 : d.set_price;
    var w = c3 > 0 ? c3 : k, reg = k > 0, open = !reg || k >= p.first_job_week, a = arriving(s.due, t), referred = a[0], others, moves;
    var ch5 = c5 > 0 && c5 <= 6;
    s.due = a[1]; s.referred -= referred;
    if (reg) {
      if (k === 1) { s.known_start = s.moveout_customers; pay("overhead", p.reg_fees, "cuotas de registro", "fixed"); }
      if (w % 4 === 3) pay("overhead", p.phone, "teléfono y software", "fixed");
      var buy = c3 > 0 ? (d.vacuum3 === "week1" && c3 === 1) || (d.vacuum3 === "week6" && c3 === 6) : (d.vacuum === "now" && k === 1) || (d.vacuum === "first-job" && k === 5);
      if (!s.has_vacuum && buy) { pay("asset_purchase", p.vacuum_cost, "vacuum"); s.has_vacuum = 1; ev("bought", "decision", { amount: p.vacuum_cost }); }
      if (c3 > 0 ? w % 4 === 1 : k % 4 === 0 && k <= 12) {
        if (d.insurance === "yearly" && k === 4 && !s.ins_ahead) {
          pay("prepayment", p.ins_year, "un año de seguro"); s.ins_ahead = p.ins_year; ev("insurance_year", "decision", { amount: p.ins_year });
        }
        if (s.ins_ahead > 0) {
          var used = Math.min(p.ins_month, s.ins_ahead);
          txs.push(S.tx(t, "prepayment_used", { amount: used, when: "insurance" })); s.ins_ahead -= used;
        } else pay("overhead", p.ins_month, "insurance", "fixed");
      }
      if (TAX.indexOf(c3) >= 0) { txs.push(S.tx(t, "tax_payment", { amount: p.tax_jan, from: "bank" })); s.cash -= p.tax_jan; }
      if (c7 === 1) s.helper_on = d.trial === "yes" ? 1 : 0;
      if (c8 > 0 && c8 % 4 === 1) {
        var tools = (d.auto_rem ? p.rem_cost : 0) + (d.drafts ? p.draft_cost : 0);
        if (tools) { pay("overhead", tools, "tools", "fixed"); s.tools_cost += tools; }
      }
      if (plan && plan[2]) { pay("overhead", p.boost_cost + p.hood_fuel, "ser encontrado", "fixed"); s.ads += p.boost_cost; }
      if (ch5 && d.boost) { pay("overhead", p.boost_cost, "impulso del anuncio", "fixed"); s.ads += p.boost_cost; }
      if (ch5 && d.hood4 === "yes") pay("overhead", p.hood_fuel, "combustible, cuarta zona", "fixed");
      a = arriving(s.pay_due, t); s.pay_due = a[1];
      if (a[0]) {
        txs.push(S.tx(t, "payment_received", { amount: a[0] }));
        s.cash += a[0]; s.owed -= a[0]; s.money += a[0];
        ev("paid", "scheduled", { amount: a[0] });
      }
    }
    if (referred) ev("referred", "scheduled", { jobs: referred });
    if (!reg) { others = p.other_week; moves = p.moveout_week + referred; }
    else if (!open) { others = 0; moves = referred; }
    else if (c6 > 0) {
      others = p.wk_req + (c6 === p.extra_week && c7 <= 0 ? p.wk_extra : 0);
      moves = (c7 > 0 ? c7 : c6) === p.quiet_week ? p.quiet_req : p.sat_req;
      if (c8 > 0) { moves = c8 === 3 || c8 === 4 ? p.holiday_req : p.winter_req; others = p.wk_req + (d.drafts && c8 % 2 === 0 ? 1 : 0); }
      if (c9 > 0) {
        moves = p.spring_req;
        if ((c10 > 0 || c9 >= p.comp_week) && price > 16200) { moves -= p.comp_loss; s.comp_lost += p.comp_loss; ev("competitor", "scheduled", { jobs: p.comp_loss }); }
        if (c9 >= 13 && c9 <= 16 && c10 <= 0) moves -= p.slow_loss;
        if (plan) moves += plan[2] - (plan[0] === 19000 ? p.moveout_less_190 : 0);
        others = !plan || plan[3] ? p.wk_req + (d.drafts && c9 % 2 === 0 ? 1 : 0) : 0;
      }
    } else {
      others = p["other_at_" + price / 100];
      moves = p.moveout_base + Math.floor(s.known_start / p.per_known) + referred;
      if (price === 19000) moves = Math.max(0, moves - p.moveout_less_190);
      if (ch5) {
        var online = Math.floor(s.reviews / p.per_review) + s.boost_due;
        s.boost_due = 0;
        if (online) ev("online", "decision", { jobs: online });
        s.online += online; moves += online + (d.hood4 === "yes" ? p.hood_requests : 0);
      }
    }
    var hours = d.hours + (reg ? p.reg_hours : 0), asked = others + moves, minutes = open ? 60 * hours : 0, left = minutes;
    var nMove = 0, nOther = 0;
    txs.push(S.tx(t, "demand", { item: JOB, units: asked }));
    var weekly = c4 > 0 && d.offer === "accept" ? p.offer_week : 0;
    if (weekly) {
      txs.push(S.tx(t, "demand", { item: "weekly", units: weekly })); txs.push(S.tx(t, "capacity", { resource: "weekly", units: weekly }));
      left -= weekly * p.weekly_min;
    }
    if (!open) { if (asked) ev("registering", "scheduled", { jobs: asked }); }
    else if (c6 > 0) {
      var each = p.job_min - (s.has_vacuum ? p.vacuum_save : 0);
      if (c8 > 0) {
        var admin = p.rem_min - (d.auto_rem ? p.rem_save : 0) + p.inq_min - (d.drafts ? p.draft_save : 0) +
          p.check_min * (d.auto_rem + d.drafts) + (c8 === 1 ? p.setup_min * (d.auto_rem + d.drafts) : 0);
        left -= admin; s.admin_min += admin; ev("admin", "decision", { minutes: admin });
      }
      if (d.long_sat) left -= p.rest_min;
      var satMin = 60 * (d.long_sat ? p.sat_long : p.day_limit), onSat = Math.min(moves, Math.floor(satMin / each), Math.floor(Math.max(left, 0) / each));
      left -= onSat * each;
      var over = moves - onSat;
      if (onSat) ev("saturday", "decision", { jobs: onSat, hours: Math.floor(satMin / 60) });
      var r = OP.through(others ? [[t, others]] : [], Math.max(left, 0), each);
      nOther = OP.total(r[0]); left -= r[2];
      var friday = 0;
      if (d.friday && over) {
        var fr = OP.failed(over, 10000 - p.friday_take, s.friday_carry);
        s.friday_carry = fr[1];
        friday = Math.min(over - fr[0], Math.floor(Math.max(left, 0) / each));
        left -= friday * each;
        if (friday) ev("friday", "decision", { jobs: friday });
      }
      var helper = 0, shifts = plan ? plan[1] : c9 > 0 ? d.helpers9 : c7 > 0 && s.helper_on && (c8 <= 0 || d.winter_helper === "keep") ? 1 : 0;
      if (shifts) {
        var shift = d.shift * 60, wages = d.rate * d.shift * shifts, employer = Math.floor(wages * p.employer_bp / 10000);
        helper = Math.min(over - friday, shifts * Math.floor(shift / p.job_min));
        txs.push(S.tx(t, "wage_payment", { amount: wages, when: "turno del ayudante" }));
        pay("overhead", employer, "costos del empleador", "fixed");
        s.cash -= wages; s.helper_cost += wages + employer; s.helper_moves += helper; s.idle_min += shifts * shift - helper * p.job_min;
        ev("helper", "decision", { jobs: helper, hours: d.shift * shifts, amount: wages + employer });
      }
      nMove = onSat + friday + helper;
      s.sat_turned += over - friday - helper;
      minutes -= d.long_sat ? p.rest_min : 0;
    } else {
      var eo = p.job_min - (reg && s.has_vacuum ? p.vacuum_save : 0), done = serve(t, d, left, others, moves, eo, eo + (d.checklist ? p.checklist_min : 0));
      nMove = done[0]; nOther = done[1]; left = done[2];
    }
    var nDone = nMove + nOther, worked = open ? minutes - left : 0;
    if (open && asked - nDone) ev("turned_away", "decision", { jobs: asked - nDone, hours: hours });
    if (open) {
      txs.push(S.tx(t, "capacity", { resource: "minutes:rosa", units: minutes }));
      if (worked) txs.push(S.tx(t, "use", { resource: "minutes:rosa", units: worked }));
    }
    txs.push(S.tx(t, "capacity", { resource: JOB, units: nDone }));
    if (weekly) {
      var wa = weekly * p.offer_price;
      txs.push(S.tx(t, "invoice", { amount: wa, item: "weekly", units: weekly, due: t + p.terms_weeks }));
      s.owed += wa; s.invoiced += wa; s.pay_due.push([t + p.terms_weeks, wa]);
      pay("direct_cost", weekly * p.weekly_supplies, "insumos semanales", "variable");
      s.weekly_done += weekly; ev("weekly", "decision", { jobs: weekly, amount: wa });
    }
    if (nDone && !reg) {
      var cash = nDone * p.price;
      txs.push(S.tx(t, "sale", { amount: cash, cash: cash, card: 0, item: JOB, units: nDone }));
      s.cash += cash; s.money += cash;
      pay("direct_cost", nDone * p.supplies, "supplies", "variable");
    } else if (nDone) {
      var amount = nDone * price, late = 0;
      txs.push(S.tx(t, "invoice", { amount: amount, item: JOB, units: nDone, due: t + p.terms_weeks }));
      s.owed += amount; s.invoiced += amount;
      if (c3 > 0) {
        var lr = OP.failed(nDone, d.remind ? p.late_reminded : p.late_plain, s.late_carry);
        late = lr[0]; s.late_carry = lr[1]; s.paid_late += late;
        if (late) ev("late", "decision", { jobs: late, weeks: p.late_weeks });
      }
      if (nDone - late) s.pay_due.push([t + p.terms_weeks, (nDone - late) * price]);
      if (late) s.pay_due.push([t + p.terms_weeks + p.late_weeks, late * price]);
      pay("direct_cost", nDone * p.supplies2, "supplies", "variable");
    }
    var back = word(s, p, d, t, nMove, ev, c6 > 0);
    if (ch5) {
      if (d.ask_reviews && nMove) {
        var rv = OP.failed(nMove, 10000 - p.review_rate, s.review_carry);
        s.review_carry = rv[1];
        if (nMove - rv[0]) ev("reviews", "decision", { reviews: nMove - rv[0], asked: nMove });
        s.reviews += nMove - rv[0];
      }
      if (d.boost) s.boost_due = p.boost_requests;
    }
    if (c7 === 8 && s.helper_on && s.helper_moves < p.reverse_below) { s.helper_on = 0; ev("trial_ends", "scheduled", { jobs: s.helper_moves }); }
    var draw = c3 > 0 ? (c3 % 2 ? 0 : d.owner_draw) : reg && k >= p.owner_from_week && (k - p.owner_from_week) % 2 === 0 ? p.owner_pay : 0;
    if (draw) { txs.push(S.tx(t, "owner_pay", { amount: draw })); s.cash -= draw; s.owner_paid += draw; }
    count(s, asked, nMove, nOther, back, worked, open ? hours : 0);
    return [s, txs, events];
  }
  var SUMS = { money_in: "money", asked: "asked", done: "done", moveouts: "moveouts", others: "others", turned: "turned",
    back: "back", worked_min: "worked", offered_hours: "offered", invoiced: "invoiced", owner_paid: "owner_paid", paid_late: "paid_late", weekly_done: "weekly_done", ads: "ads", online: "online", sat_turned: "sat_turned",
    helper_moves: "helper_moves", helper_cost: "helper_cost", admin_min: "admin_min", tools_cost: "tools_cost", comp_lost: "comp_lost" };
  function lowest(ps, extra) {
    var lows = extra.slice();
    ps.forEach(function (q) { if (q.lowest) lows.push(q.lowest.cash); });
    return lows.length ? Math.min.apply(null, lows) : null;
  }
  function below(p, ps) {
    return ps.filter(function (q) { return (q.lowest ? q.lowest.cash : q.statement.cash.closing) < p.floor; }).length;
  }
  function outputs(decl, p, periods, figures) {
    var l = periods[periods.length - 1].state, low = lowest(figures.periods, []);
    return { money_in: l.money, kept: figures.run.income.profit, cash_end: l.cash, asked: l.asked, done: l.done,
      moveouts: l.moveouts, others: l.others, turned: l.turned, back: l.back, referred_end: l.referred,
      worked_min: l.worked, offered_hours: l.offered, invoiced: l.invoiced, owed_end: l.owed,
      lowest_cash: low === null ? l.cash : low, owner_paid: l.owner_paid, paid_late: l.paid_late, weekly_done: l.weekly_done, reviews_end: l.reviews, ads: l.ads, online: l.online,
      sat_turned: l.sat_turned, helper_moves: l.helper_moves, helper_cost: l.helper_cost, idle_hours: Math.floor(l.idle_min / 60),
      admin_min: l.admin_min, tools_cost: l.tools_cost, comp_lost: l.comp_lost,
      per_hour: Math.floor(figures.run.income.profit * 60 / Math.max(l.worked, 1)), weeks_below: below(p, figures.periods) };
  }
  // A chapter's outputs: sums of its weeks, stocks at its end.
  function chapterOutputs(decl, res, first, last) {
    var end = res.periods[last - 1].state, before = first > 1 ? res.periods[first - 2].state : null, out = {}, k = 0;
    var ps = res.figures.periods.slice(first - 1, last), low = lowest(ps, before ? [before.cash] : []);
    Object.keys(SUMS).forEach(function (o) { out[o] = end[SUMS[o]] - (before ? before[SUMS[o]] : 0); });
    ps.forEach(function (q) { k += q.statement.income.profit; });
    out.kept = k; out.cash_end = end.cash; out.referred_end = end.referred; out.owed_end = end.owed;
    out.lowest_cash = low === null ? end.cash : low; out.weeks_below = below(res.params, ps);
    out.reviews_end = end.reviews; out.idle_hours = Math.floor((end.idle_min - (before ? before.idle_min : 0)) / 60);
    out.per_hour = Math.floor(out.kept * 60 / Math.max(out.worked_min, 1));
    return out;
  }
  var code = { initial: initial, step: step, outputs: outputs, chapterOutputs: chapterOutputs };
  S.register("rosa-story@9", code);
  if (typeof module !== "undefined" && module.exports) module.exports = code;
})(typeof window !== "undefined" ? window : this);
