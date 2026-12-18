/* The model of the break-even and capacity lab: the market month's four Saturdays at one price, as one period. Served as
   assets/labbreakeven.js after core.js and simcore.js, only on that lab's page, so that no other page pays for it. Pure: money in
   integer cents, no storage or page. It adds the model to simcore.js's RUN, where lab.js finds it; in Node the function is exported
   for tests/check_lab.js. The fixed values (P) come with the page from the scenario registry; simulate.py's _kofi_breakeven is the
   reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  // v: lever values (dollars; the second oven as 0 or 1; the demand and the reaction as option text). The loaves sold are the smaller
  // of the ceiling and what customers would buy; the break-even quantity and the price that just covers the fixed costs are rounded up.
  function kofiBreakeven(P, v) {
    var price = S.dollarsToCents(v.price), extra = S.dollarsToCents(v.extra), per = P.react_per * 100, one = price - P.ingredient;
    var base = { low: P.demand_low, month: P.demand_month, high: P.demand_high }[v.demand];
    var rate = { none: null, little: P.react_little, lot: P.react_lot }[v.response];
    if (base === undefined || rate === undefined) throw new Error("demanda o reacción desconocida");
    var demand = rate === null ? base : Math.max(0, Math.floor((base * per - rate * (price - P.price)) / per));
    var ceiling = P.days * (P.batches + (v.oven ? P.oven2_batches : 0)) * P.units, sold = Math.min(demand, ceiling);
    if (one < 1 || sold < 1) throw new Error("una hogaza debe dejar algo después de sus ingredientes, y se deben vender algunas hogazas");
    var market = P.days * P.stall + P.insurance, oven = v.oven ? P.days * P.oven2_rent : 0, fixed = market + extra + oven;
    var breakeven = Math.ceil(fixed / one), hundredths = Math.floor((fixed * 200 + one) / (2 * one));
    var revenue = sold * price, variable = sold * P.ingredient, contribution = revenue - variable, profit = contribution - fixed, margin = sold - breakeven;
    if (variable + market + extra + oven !== revenue - profit) throw new Error("las partes del costo no suman");
    return {
      contribution_unit: one, fixed: fixed, breakeven_price: P.ingredient + Math.ceil(fixed / sold), revenue: revenue, contribution: contribution,
      profit: profit, gap: revenue - profit, gap_ingredients: variable, gap_market: market, gap_extra: extra, gap_oven: oven, ceiling: ceiling,
      demand: demand, sold: sold, breakeven_units: breakeven, margin_units: margin, margin_pct: Math.floor(100 * margin / sold),
      above_ceiling: breakeven > ceiling ? 1 : 0, above_demand: breakeven > demand ? 1 : 0, loss: profit < 0 ? 1 : 0,
      breakeven_exact: Math.floor(hundredths / 100) + "." + ("0" + (hundredths % 100)).slice(-2),
      limiter: demand > ceiling ? "el horno" : demand < ceiling ? "customers" : "tanto el horno como los clientes"
    };
  }

  S.RUN["kofi-breakeven"] = kofiBreakeven;
  if (typeof module !== "undefined" && module.exports) module.exports = { kofiBreakeven: kofiBreakeven };
})(typeof window !== "undefined" ? window : this);
