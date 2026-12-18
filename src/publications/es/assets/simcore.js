/* The simulation core: money in cents, the models, the reconciliation of the transfer exercise, the goals of simulation
   tasks. Pure functions: no storage, page or network. Served as assets/simcore.js after core.js, only on a lesson with a
   simulation or an exercise with the learner's own figures; in a browser they join window.IBR, and under Node they are
   exported for the parity tests against simulate.py. */
(function (root) {
  "use strict";
  /* ------------------------------------------------------------------ money */
  var MINUS = "−";

  // Half up, for non-negative integers: round(n / d).
  function roundDiv(n, d) { return Math.floor((2 * n + d) / (2 * d)); }

  function fmtMoney(cents) {
    var neg = cents < 0, c = Math.abs(cents), whole = Math.floor(c / 100), rest = c % 100;
    var w = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? MINUS : "") + "$" + w + (rest ? "." + (rest < 10 ? "0" : "") + rest : "");
  }

  // Dollars typed by a person, to integer cents; null when it is not an amount. Half up to the cent.
  function parseMoney(text) {
    if (text === null || text === undefined) return null;
    var s = String(text).replace(/−/g, "-").replace(/[$,\s]/g, "");
    var m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(s) || /^(-?)()\.(\d+)$/.exec(s);
    if (!m) return null;
    var frac = m[3] || "", whole = m[2] || "0";
    var cents = parseInt(whole, 10) * 100 + parseInt((frac + "00").slice(0, 2), 10);
    if (frac.length > 2 && parseInt(frac.charAt(2), 10) >= 5) cents += 1;
    return m[1] ? -cents : cents;
  }

  function dollarsToCents(x) { return Math.round(Number(x) * 100); }

  /* ------------------------------------------------------------------ models (money in cents) */
  var DAYS = { Mon: "lunes", Tue: "martes", Wed: "miércoles", Thu: "jueves", Fri: "viernes", Sat: "sábado", Sun: "domingo" };

  // rosa-march. P: fixed values from the registry (cents). v: lever values (dollars; vacuum_in_march 1 or 0).
  function rosaMarch(P, v) {
    var collected = dollarsToCents(v.collected), tax = dollarsToCents(v.tax_set_aside), owner = dollarsToCents(v.owner_pay);
    var vacuum = P.vacuum * (v.vacuum_in_march ? 1 : 0);
    var costs = P.direct + P.overhead, profit = P.revenue - costs;
    var cashEnd = P.opening + collected - costs - vacuum - tax - owner;
    var change = cashEnd - P.opening, gap = profit - change;
    var o = {
      revenue: P.revenue, direct: P.direct, overhead: P.overhead, costs: costs, profit: profit, cash_end: cashEnd,
      cash_change: change, owed_end: P.revenue - collected, below_zero: cashEnd < 0 ? 1 : 0, gap: gap,
      gap_owed: P.revenue - collected, gap_vacuum: vacuum, gap_tax: tax, gap_owner_pay: owner
    };
    if (o.gap_owed + o.gap_vacuum + o.gap_tax + o.gap_owner_pay !== gap) throw new Error("the gap parts do not add up");
    return o;
  }

  // kofi-market-month. Returns the events too, for explaining a result.
  function kofiTrace(P, v) {
    var weeks = P.weeks, bake, buy, i;
    if (v.batches === "example") { bake = P.example_bake.slice(); buy = P.example_buy.slice(); }
    else { bake = []; buy = []; for (i = 0; i < weeks; i++) { bake.push(Number(v.batches)); buy.push(Number(v.batches)); } }
    var lag = Number(v.payout_lag), owner = dollarsToCents(v.owner_pay);
    var balance = P.opening, stock = P.stock_open, events = [], payouts = {};
    var made = 0, soldTotal = 0, revenueTotal = 0, feesTotal = 0, usedTotal = 0, stallTotal = 0;
    function event(w, d, what, amount) { balance += amount; events.push({ week: w, day: d, what: what, amount: amount, balance: balance }); }
    for (var w = 1; w <= weeks; w++) {
      var madeW = bake[w - 1] * P.batch_units, d = P.demand[w - 1];
      var sold = Math.min(madeW, d), revenue = sold * P.price;
      var card = roundDiv(P.card[w - 1] * sold, d), fee = roundDiv(card * P.fee_per_mille, 1000);
      payouts[w] = card - fee;
      if (w === P.insurance_when[0] && P.insurance_when[1] === "Mon") event(w, "Mon", "insurance", -P.insurance);
      if (lag === 2 && payouts[w - 1] !== undefined) { event(w, "Mon", "pago con tarjeta", payouts[w - 1]); delete payouts[w - 1]; }
      if (v.mixer && w === P.mixer_when[0] && P.mixer_when[1] === "Wed") event(w, "Wed", "mixer", -P.mixer);
      stock += buy[w - 1] * P.batch_cost;
      event(w, "Thu", "ingredients", -buy[w - 1] * P.batch_cost);
      if (lag === 7 && payouts[w - 1] !== undefined) { event(w, "Sat", "pago con tarjeta", payouts[w - 1]); delete payouts[w - 1]; }
      event(w, "Sat", "ventas en efectivo", revenue - card);
      event(w, "Sat", "cuota del puesto", -P.stall_fee);
      var used = bake[w - 1] * P.batch_cost;
      stock -= used;
      event(w, "Sun", "pago de la persona dueña", -owner);
      made += madeW; soldTotal += sold; revenueTotal += revenue; feesTotal += fee; usedTotal += used; stallTotal += P.stall_fee;
    }
    var low = events[0];
    for (i = 0; i < events.length; i++) if (events[i].balance < low.balance) low = events[i];
    var transit = 0;
    for (var k in payouts) if (Object.prototype.hasOwnProperty.call(payouts, k)) transit += payouts[k];
    return { events: events, made: made, sold: soldTotal, revenue: revenueTotal, card_fees: feesTotal,
      ingredients_used: usedTotal, stall_fees: stallTotal, stock_end: stock, in_transit_end: transit,
      cash_end: balance, lowest: low };
  }

  function kofiMarketMonth(P, v) {
    var s = kofiTrace(P, v);
    var costs = s.stall_fees + P.insurance + s.card_fees + s.ingredients_used;
    var profit = s.revenue - costs, change = s.cash_end - P.opening, gap = profit - change;
    var wasted = s.made - s.sold, mixer = P.mixer * (v.mixer ? 1 : 0);
    var ownerTotal = dollarsToCents(v.owner_pay) * P.weeks, stockPart = s.stock_end - P.stock_open;
    if (ownerTotal + mixer + s.in_transit_end + stockPart !== gap) throw new Error("the gap parts do not add up");
    return {
      made: s.made, sold: s.sold, wasted: wasted, waste_cost: roundDiv(wasted * P.batch_cost, P.batch_units),
      revenue: s.revenue, ingredients_used: s.ingredients_used, stall_fees: s.stall_fees, card_fees: s.card_fees,
      insurance: P.insurance, costs: costs, profit: profit, cash_end: s.cash_end, cash_change: change,
      lowest_cash: s.lowest.balance, lowest_when: "Week " + s.lowest.week + ", " + DAYS[s.lowest.day],
      below_zero: s.lowest.balance < 0 ? 1 : 0, in_transit_end: s.in_transit_end, stock_end: s.stock_end, gap: gap,
      gap_owner_pay: ownerTotal, gap_mixer: mixer, gap_in_transit: s.in_transit_end, gap_stock: stockPart
    };
  }

  // reconcile: all in cents. lines: [{amount, dir}], dir "lower" or "higher". `recordable` is the guard: balanced, with at
  // least one dollar of difference to explain, and no line for an amount of zero.
  function reconcile(profit, start, end, lines) {
    var difference = profit - (end - start), explained = 0, zero = false;
    for (var i = 0; i < lines.length; i++) {
      explained += lines[i].dir === "higher" ? -lines[i].amount : lines[i].amount;
      if (lines[i].amount === 0) zero = true;
    }
    var remainder = difference - explained, balanced = Math.abs(remainder) <= 100 ? 1 : 0;
    return { difference: difference, explained: explained, remainder: remainder, balanced: balanced,
      recordable: balanced && Math.abs(difference) >= 100 && !zero ? 1 : 0 };
  }

  var RUN = { "rosa-march": rosaMarch, "kofi-market-month": kofiMarketMonth };
  var TRACE = { "kofi-market-month": kofiTrace };      // the models that date their events (simulate.TRACES)

  /* ------------------------------------------------------------------ goals: data, never eval */
  // kinds: {output id: "money"|"count"|"flag"|"text"}. Money outputs are in cents; a goal states dollars.
  function goalHolds(goal, kinds, values, out) {
    function operand(name) {
      var i = name.indexOf(":"), kind = name.slice(0, i), id = name.slice(i + 1);
      if (kind === "output") return kinds[id] === "money" ? out[id] / 100 : Number(out[id]);
      return Number(values[id]);
    }
    function test(g) {
      if (Object.prototype.toString.call(g) === "[object Object]") {
        var key = g.all ? "all" : "any", parts = g[key], i;
        for (i = 0; i < parts.length; i++) {
          var r = test(parts[i]);
          if (key === "all" && !r) return false;
          if (key === "any" && r) return true;
        }
        return key === "all";
      }
      var have = Math.round(operand(g[0]) * 100), want = Math.round(Number(g[2]) * 100);
      switch (g[1]) {
        case "==": return have === want;
        case "!=": return have !== want;
        case ">=": return have >= want;
        case "<=": return have <= want;
        case ">": return have > want;
        default: return have < want;
      }
    }
    return test(goal);
  }

  var api = { roundDiv: roundDiv, fmtMoney: fmtMoney, parseMoney: parseMoney, rosaMarch: rosaMarch,
    kofiMarketMonth: kofiMarketMonth, kofiTrace: kofiTrace, reconcile: reconcile, goalHolds: goalHolds, RUN: RUN, TRACE: TRACE,
    dollarsToCents: dollarsToCents };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  var IBR = root && root.IBR;
  if (typeof document === "undefined" || !IBR) return;      // core.js did not load: lesson.js then starts nothing
  Object.keys(api).forEach(function (k) { IBR[k] = api[k]; });
})(typeof window !== "undefined" ? window : this);
