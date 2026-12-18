/* The model of the quality and productivity lab: one made-up order of items made to a check, the items that fail it and are made again,
   and the extra minutes of care on every item. Served as assets/labquality.js after core.js and simcore.js, only on that lab's page, so
   that no other page pays for it. Pure: money in integer cents, no storage or page. It adds the model to simcore.js's RUN, where lab.js
   finds it; in Node the functions are exported for the tests. The fixed values (P) come with the page from the lab's figures;
   simulate.py's _rework is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function whole(x, lo, hi, step) {
    if (typeof x !== "number" || x % 1 || x < lo || x > hi || (x - lo) % step) throw new Error("un valor está fuera de su rango");
    return x;
  }
  function halfUp(n, d) { return Math.floor((2 * n + d) / (2 * d)); }

  // n items in the order, r of them failing the check and made again (an assumption), c extra minutes of care on every item.
  function order(P, n, r, c) {
    var first = P.sew * n, care = c * n, again = P.retie * r, minutes = first + care + again, revenue = P.price * n,
      tenths = halfUp(600 * n, minutes);
    var o = { right_first: n - r, right_pct: Math.floor(100 * (n - r) / n), minutes_first: first, minutes_care: care, minutes_retie: again,
      minutes: minutes, pace: Math.floor(tenths / 10) + "." + tenths % 10, care_break: Math.ceil(care / P.retie), revenue: revenue,
      per_hour: halfUp(revenue * 60, minutes), plain_per_hour: P.price * 60 / P.sew, seems: minutes * P.per_minute,
      gap_care: care * P.per_minute, gap_retie: again * P.per_minute };
    o.gap = o.seems - o.revenue;
    if (o.gap_care + o.gap_retie !== o.gap) throw new Error("las partes de la brecha no suman la brecha");
    return o;
  }

  function run(P, v) {
    return order(P, whole(v.bandanas, 24, 120, 12), whole(v.retied, 0, 24, 2), whole(v.care, 0, 3, 1));
  }

  S.RUN["rework-order"] = run;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run, order: order };
})(typeof window !== "undefined" ? window : this);
