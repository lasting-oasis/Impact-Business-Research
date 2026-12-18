/* The model of the automation economics lab: one made-up weekly routine, done by hand or with a tool that drafts it for a person to
   check, counted in full over the weeks the tool is used. Served as assets/labautomation.js after core.js and simcore.js, only on that
   lab's page, so that no other page pays for it. Pure: money in integer cents, minutes as whole numbers, no storage or page. It adds the
   model to simcore.js's RUN, where lab.js finds it; in Node the functions are exported for the tests. The fixed values (P) come with
   the page from the lab's figures; simulate.py's _listing is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function whole(x, lo, hi, step) {
    if (typeof x !== "number" || x % 1 || x < lo || x > hi || (x - lo) % step) throw new Error("un valor está fuera de su rango");
    return x;
  }

  // w weeks of use, c minutes a week checking, f minutes a week fixing, r dollars an hour of the owner's time. Compared with the
  // template routine by hand, for the same result; the setup is spent once and the fee every week.
  function weeks(P, w, c, f, r) {
    var m = r * 100 / 60, fee = P.fee, up = c + f + P.upkeep, tool = P.run + up, saved = P.hand - tool;
    if (m % 1) throw new Error("el valor de una hora debe ser un número entero de centavos por minuto");
    var mins = w * P.hand - (w * tool + P.setup);
    var o = { week_tool: tool, week_saved: saved, week_value: saved * m - fee, hand_total: w * P.hand, tool_total: w * tool + P.setup,
      supervision: w * up, minutes_saved: mins, time_value: mins * m, fees: w * fee, net: mins * m - w * fee, setup_value: P.setup * m,
      seems: w * (P.now - P.run) * m, gap_hand: w * (P.now - P.hand) * m, gap_supervision: w * up * m, gap_setup: P.setup * m, gap_fees: w * fee };
    o.gap = o.seems - o.net;
    if (o.gap_hand + o.gap_supervision + o.gap_setup + o.gap_fees !== o.gap) throw new Error("las partes de la brecha no suman la brecha");
    if (o.net !== w * o.week_value - o.setup_value) throw new Error("lo que deja la herramienta no es las semanas de uso menos la configuración inicial");
    return o;
  }

  function run(P, v) {
    var o = weeks(P, whole(v.weeks, 4, 52, 4), whole(v.check, 35, 95, 15), whole(v.fix, 0, 70, 5), whole(v.rate, 18, 48, 6));
    var n = o.week_value > 0 ? Math.ceil(o.setup_value / o.week_value) : 0;
    o.loss = o.net < 0 ? 1 : 0;
    o.payback = n ? n + (n === 1 ? " week" : " weeks") : "nunca, con estas cifras, porque una semana de uso no deja nada o deja menos";
    return o;
  }

  S.RUN["listing-tool"] = run;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run, weeks: weeks };
})(typeof window !== "undefined" ? window : this);
