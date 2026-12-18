/* The model of the pricing and contribution lab: Rosa's March at other prices. Served as assets/labpricing.js after core.js and
   simcore.js, only on that lab's page, so that no other page pays for it. Pure: money in integer cents, no storage or page. It
   adds the model to simcore.js's RUN, where lab.js finds it; in Node the function is exported for tests/check_lab.js. The
   fixed values (P) come with the page from the scenario registry; simulate.py's _rosa_pricing is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  // v: lever values (dollars; jobs and response as option text). Jobs customers book are rounded down to a whole job.
  function rosaPricing(P, v) {
    var price = S.dollarsToCents(v.price), supplies = S.dollarsToCents(v.supplies), overhead = S.dollarsToCents(v.overhead);
    var per = P.react_per * 100, jobs = Math.min(Number(v.jobs), Math.floor(P.capacity_hours / P.hours_per_job));
    var rate = { none: null, little: P.react_little, lot: P.react_lot }[v.response];
    if (rate === undefined) throw new Error("reacción desconocida");
    if (rate !== null) jobs = Math.min(jobs, Math.max(0, Math.floor((P.jobs * per - rate * (price - P.price)) / per)));
    if (jobs < 1) throw new Error("no se reserva ningún trabajo a este precio");
    var one = price - supplies, revenue = jobs * price, variable = jobs * supplies;
    var contribution = revenue - variable, profit = contribution - overhead;
    if (variable + overhead !== revenue - profit) throw new Error("las partes del costo no suman");
    return {
      contribution_unit: one, contribution_hour: Math.floor((2 * one + P.hours_per_job) / (2 * P.hours_per_job)),
      cover_price: supplies + Math.ceil(overhead / jobs), jobs: jobs, hours: jobs * P.hours_per_job, revenue: revenue,
      contribution: contribution, profit: profit, loss: profit < 0 ? 1 : 0, gap: revenue - profit, gap_supplies: variable,
      gap_overhead: overhead
    };
  }

  S.RUN["rosa-pricing"] = rosaPricing;
  if (typeof module !== "undefined" && module.exports) module.exports = { rosaPricing: rosaPricing };
})(typeof window !== "undefined" ? window : this);
