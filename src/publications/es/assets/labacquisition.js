/* The model of the acquisition economics lab: one made-up promotion's eight weeks, the first visits credited to it and the open slots
   that limit the visits it adds. Served as assets/labacquisition.js after core.js and simcore.js, only on that lab's page, so that no
   other page pays for it. Pure: money in integer cents, no storage or page. It adds the model to simcore.js's RUN, where lab.js finds
   it; in Node the functions are exported for the tests. The fixed values (P) come with the page from the lab's figures; simulate.py's
   _promotion is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function whole(x, lo, hi, step) {
    if (typeof x !== "number" || x % 1 || x < lo || x > hi || (x - lo) % step) throw new Error("un valor está fuera de su rango");
    return x;
  }
  function halfUp(n, d) { return Math.floor((2 * n + d) / (2 * d)); }

  // c credited first visits, a of them by people who would have come anyway (served in the usual slots), r percent of those given a
  // first visit asking for a second, s open slots. First visits take the open slots first; second visits take what is left.
  function weeks(P, c, a, r, s) {
    var per = P.per_visit, cost = P.promotion, fresh = c - a, served = Math.min(s, fresh), wanted = Math.floor(served * r / 100);
    var repeats = Math.min(s - served, wanted), visits = served + repeats;
    var o = { "new": fresh, served_first: served, turned_first: fresh - served, repeats_wanted: wanted, repeats_served: repeats,
      repeats_turned: wanted - repeats, visits_added: visits, slots_empty: s - visits, repeats_value: repeats * per, seems: c * per - cost, added: visits * per,
      cost: cost, net: visits * per - cost, visits_needed: Math.ceil(cost / per), cost_per_credited: halfUp(cost, c),
      cost_per_new: halfUp(cost, served), gap_anyway: a * per, gap_turned: (fresh - served) * per, gap_repeats: -repeats * per };
    o.gap = o.seems - o.net;
    if (o.gap_anyway + o.gap_turned + o.gap_repeats !== o.gap) throw new Error("las partes de la brecha no suman la brecha");
    return o;
  }

  function run(P, v) {
    var o = weeks(P, whole(v.credited, 10, 40, 5), whole(v.anyway, 0, 8, 2), whole(v.returns, 0, 100, 25), whole(v.slots, 4, 40, 4));
    var turned = o.turned_first + o.repeats_turned;
    o.loss = o.net < 0 ? 1 : 0;
    var asked = "los clientes nuevos y las segundas visitas que piden";
    o.limiter = turned && !o.slots_empty ? "los espacios abiertos" : o.slots_empty && !turned ? asked : "los espacios abiertos, y " + asked + ", alike";
    return o;
  }

  S.RUN["promotion-window"] = run;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run, weeks: weeks };
})(typeof window !== "undefined" ? window : this);
