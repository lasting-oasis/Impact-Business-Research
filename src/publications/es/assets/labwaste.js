/* The model of the inventory and waste lab: one made-up day of batches made before opening. Served as assets/labwaste.js after
   core.js and simcore.js, only on that lab's page, so that no other page pays for it. Pure: money in integer cents, no storage or
   page. It adds the model to simcore.js's RUN, where lab.js finds it; in Node the functions are exported for the tests. The fixed
   values (P) come with the page from the lab's figures; simulate.py's _batch_waste is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function whole(x, lo, hi) {
    if (typeof x !== "number" || x % 1 || x < lo || x > hi) throw new Error("un valor está fuera de su rango");
    return x;
  }

  // One day: b batches made and paid for, d customers each wanting one item, k damaged items in every batch. The items sold are
  // the smaller of the customers and the items ready; what is left at closing is thrown away. Each item carries an equal share
  // of its batch's cost (P.unit_cost), so the cost splits exactly into the items sold, damaged and left unsold.
  function day(P, b, d, k) {
    var made = b * P.per_batch, hurt = b * k, ready = made - hurt, sold = Math.min(d, ready), unsold = ready - sold;
    var cost = b * P.batch_cost, parts = [sold * P.unit_cost, hurt * P.unit_cost, unsold * P.unit_cost];
    if (parts[0] + parts[1] + parts[2] !== cost) throw new Error("el costo no se divide en los conceptos");
    return { made: made, damaged_total: hurt, ready: ready, sold: sold, unsold: unsold, waste: hurt + unsold, unfilled: d - sold,
      revenue: sold * P.price, cost: cost, contribution: sold * P.price - cost, gap_sold: parts[0], gap_damaged: parts[1],
      gap_unsold: parts[2] };
  }

  function run(P, v) {
    var b = whole(v.batches, 1, P.most_batches), d = whole(v.demand, P.demand_least, P.demand_most), k = whole(v.damaged, 0, P.damaged_most);
    var t = day(P, b, d, k), before = day(P, b - 1, d, k);
    t.gap = t.cost;
    t.margin_sold = t.revenue - t.gap_sold;
    t.loss = t.contribution < 0 ? 1 : 0;
    t.last_sold = t.sold - before.sold;
    t.last_added = t.contribution - before.contribution;
    t.limiter = d < t.ready ? "customers" : d > t.ready ? "the " + P.many + " ready" : "tanto los clientes como los " + P.many + " listos";
    return t;
  }

  S.RUN["batch-waste-day"] = run;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run, day: day };
})(typeof window !== "undefined" ? window : this);
