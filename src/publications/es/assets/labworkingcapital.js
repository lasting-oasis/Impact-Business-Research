/* The model of the working capital lab: one made-up season of weekly deliveries, walked week by week. Served as
   assets/labworkingcapital.js after core.js and simcore.js, only on that lab's page, so that no other page pays for it. Pure: money
   in integer cents, no storage or page. It adds the model to simcore.js's RUN and TRACE, where lab.js finds it (TRACE draws the
   balance through the season for the learner's own run); in Node the functions are exported for the tests. The fixed values (P) come
   with the page from the lab's figures; simulate.py's working_capital_trace and _working_capital are the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function whole(x, lo, hi, step) {
    if (typeof x !== "number" || x % 1 || x < lo || x > hi || (x - lo) % step) throw new Error("un valor está fuera de su rango");
    return x;
  }

  // v: the weeks customers take to pay, the weeks stock waits and the weeks before the supplier is paid (whole weeks), and the
  // order as option text. Monday: the firm pays for the deliveries of c weeks before; Wednesday: the lumber yard is paid for the
  // materials that arrived p weeks before; Friday: the rent. Materials arrive s weeks before the delivery they are for.
  function trace(P, v) {
    var c = whole(v.customer_weeks, 0, 8, 2), s = whole(v.stock_weeks, 0, P.first - 1, 1), p = whole(v.supplier_weeks, 0, 4, 2);
    var n = P.orders.indexOf(Number(v.order)) >= 0 && String(Number(v.order)) === v.order ? Number(v.order) : 0;
    if (!n) throw new Error("pedido desconocido");
    var sale = n * P.price, buy = n * P.materials, balance = P.opening, profit = 0, events = [], weekly = [{ week: 0, cash: balance, profit: 0 }];
    var delivered = function (u) { return u >= P.first && u <= P.weeks; }, arrives = function (u) { return u >= P.first - s && u <= P.weeks; };
    function event(week, day, what, amount) { balance += amount; events.push({ week: week, day: day, what: what, amount: amount, balance: balance }); }
    var owed = 0, stock = 0, payable = 0, below = 0, w, low;
    for (w = 1; w <= P.weeks; w++) {
      if (delivered(w - c)) event(w, "Mon", "pago de la firma", sale);
      if (arrives(w - p)) event(w, "Wed", "materiales pagados", -buy);
      event(w, "Fri", "alquiler del taller", -P.rent);
      profit += (delivered(w) ? n * (P.price - P.materials) : 0) - P.rent;
      weekly.push({ week: w, cash: balance, profit: profit });
      if (balance < 0) below++;
      if (delivered(w) && w + c > P.weeks) owed += sale;
      if (arrives(w) && w + s > P.weeks) stock += buy;
      if (arrives(w) && w + p > P.weeks) payable += buy;
    }
    low = events[0];
    events.forEach(function (e) { if (e.balance < low.balance) low = e; });
    return { events: events, weekly: weekly, delivered: n * (P.weeks - P.first + 1), cash_end: balance, lowest: low, owed_end: owed,
      stock_end: stock, payable_end: payable, weeks_below: below };
  }

  function run(P, v) {
    var t = trace(P, v), revenue = t.delivered * P.price, materials = t.delivered * P.materials, rent = P.weeks * P.rent;
    var profit = revenue - materials - rent, change = t.cash_end - P.opening, gap = profit - change;
    if (t.owed_end + t.stock_end - t.payable_end !== gap) throw new Error("las partes de la brecha no suman la brecha");
    return {
      cycle_weeks: v.stock_weeks + v.customer_weeks - v.supplier_weeks, delivered: t.delivered, revenue: revenue, materials_used: materials,
      rent: rent, profit: profit, cash_end: t.cash_end, cash_change: change, lowest_cash: t.lowest.balance,
      lowest_when: "week " + t.lowest.week + " (" + { Mon: "lunes", Wed: "miércoles", Fri: "viernes" }[t.lowest.day] + ")", lowest_week: t.lowest.week,
      below_zero: t.lowest.balance < 0 ? 1 : 0, weeks_below: t.weeks_below, owed_end: t.owed_end, stock_end: t.stock_end,
      payable_end: t.payable_end, gap: gap, gap_owed: t.owed_end, gap_stock: t.stock_end, gap_payable: -t.payable_end
    };
  }

  S.RUN["working-capital-season"] = run;
  S.TRACE["working-capital-season"] = trace;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run, trace: trace };
})(typeof window !== "undefined" ? window : this);
