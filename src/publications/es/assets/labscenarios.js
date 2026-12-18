/* The model of the scenarios and sensitivity lab: one made-up evening that is either quiet or busy, against a flat fee offered for
   the same evening. Served as assets/labscenarios.js after core.js and simcore.js, only on that lab's page, so that no other page
   pays for it. Pure: money in integer cents, no storage or page. It adds the model to simcore.js's RUN, where lab.js finds it; in
   Node the function is exported for the tests. The fixed values and the ranges (P) come with the page from the lab's figures;
   simulate.py's _scenarios is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function inRange(x, r) {
    if (typeof x !== "number" || x % 1 || x < r[0] || x > r[1] || (x - r[0]) % r[2]) throw new Error("un valor está fuera de su rango");
    return x;
  }
  // "37.5%": a share as a percent to the hundredth, half up, without trailing zeros.
  function percent(num, den) {
    var h = Math.floor((20000 * num + den) / (2 * den)), rest = h % 100;
    return (h - rest) / 100 + (rest ? "." + String(100 + rest).slice(1).replace(/0$/, "") : "") + "%";
  }

  // v: the room (option text), the tickets of a quiet night and of a busy night, what a ticket leaves (dollars) and the chance of
  // a busy night (percent). A night sells the tickets assumed for it, no more than the room seats; the hire is paid either way.
  function run(P, v) {
    if (typeof v.room !== "string" || !/^[a-z]+$/.test(v.room) || typeof P[v.room + "_seats"] !== "number") throw new Error("sala desconocida");
    var seats = P[v.room + "_seats"], hire = P[v.room + "_hire"], fee = P.fee;
    var q = inRange(v.quiet, P.quiet_range), b = inRange(v.busy, P.busy_range), leaves = inRange(v.leaves * 100, P.leaves_range);
    var c = inRange(v.chance, P.chance_range);
    var sq = Math.min(q, seats), sb = Math.min(b, seats), quiet = sq * leaves - hire, busy = sb * leaves - hire;
    if ((busy - quiet) * c % 100 || busy <= quiet) throw new Error("el resultado ponderado no son centavos enteros");
    var weighted = quiet + (busy - quiet) * c / 100, gapBusy = c * (fee - busy) / 100, gapQuiet = (100 - c) * (fee - quiet) / 100;
    if (gapBusy % 1 || gapQuiet % 1 || gapBusy + gapQuiet !== fee - weighted) throw new Error("las partes de la brecha no suman la brecha");
    var need = Math.ceil((fee + hire) / leaves);
    return {
      seats_quiet: sq, seats_busy: sb, turned_away: Math.max(0, b - seats), hire: hire, quiet_result: quiet, busy_result: busy,
      over_limit: quiet < -P.risk ? 1 : 0, weighted: weighted, per_point: (busy - quiet) / 100, busy_part: -gapBusy, quiet_part: -gapQuiet,
      fee: fee, weighted_vs_fee: weighted - fee, quiet_vs_fee: quiet - fee, busy_vs_fee: busy - fee,
      tie_chance: fee < quiet ? "ninguna (su propia noche es mejor que la tarifa, sea cual sea la probabilidad)" : fee > busy ? "ninguna (la tarifa es mejor, sea cual sea la probabilidad)" : percent(fee - quiet, busy - quiet),
      seats_to_match: need, match_over_room: need > seats ? 1 : 0, gap: fee - weighted, gap_busy: gapBusy, gap_quiet: gapQuiet
    };
  }

  S.RUN["evening-scenarios"] = run;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run };
})(typeof window !== "undefined" ? window : this);
