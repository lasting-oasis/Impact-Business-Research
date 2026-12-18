/* The model of the hiring and capacity lab: one made-up day of orders, the owner's own hours, a helper's shift with the hours it
   costs in showing the work, and the delivery slots that limit what is delivered. Served as assets/labhiring.js after core.js and
   simcore.js, only on that lab's page, so that no other page pays for it. Pure: money in integer cents, no storage or page. It adds
   the model to simcore.js's RUN, where lab.js finds it; in Node the functions are exported for the tests. The fixed values (P) come
   with the page from the lab's figures; simulate.py's _helper_shift is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function whole(x, lo, hi) {
    if (typeof x !== "number" || x % 1 || x < lo || x > hi) throw new Error("un valor está fuera de su rango");
    return x;
  }

  // s delivery slots, t of her own hours spent showing the helper, u of the helper's hours that go into orders. Only whole orders
  // count; what is made is delivered as far as the slots go; the shift is paid in full.
  function day(P, s, t, u) {
    var per = P.per_order, each = P.hours_each, hours = P.owner_hours - t + u, canA = Math.floor(P.owner_hours / each),
      canW = Math.floor(hours / each), all = Math.floor((P.owner_hours + P.shift_hours) / each),
      doneA = Math.min(P.ordered, s, canA), doneW = Math.min(P.ordered, s, canW), extra = doneW - doneA;
    var o = { hours_with: hours, hours_added: u - t, hours_lost: t + P.shift_hours - u, idle_with: hours - each * doneW,
      can_alone: canA, can_with: canW, done_alone: doneA, done_with: doneW, extra: extra, empty_with: s - doneW,
      turned_alone: P.ordered - doneA, turned_with: P.ordered - doneW, day_alone: per * doneA, day_with: per * doneW - P.shift,
      extra_value: per * extra, shift: P.shift, net: per * extra - P.shift, extra_needed: Math.ceil(P.shift / per),
      seems: per * (all - canA) - P.shift, gap_hours: per * (all - canW), gap_slots: per * (canW - canA - extra) };
    o.gap = o.seems - o.net;
    if (o.gap_hours + o.gap_slots !== o.gap || o.day_with - o.day_alone !== o.net) throw new Error("las partes de la brecha no suman la brecha");
    return o;
  }
  function limiter(can, s) {
    return can < s ? "las horas de tallado" : s < can ? "los espacios de entrega" : "tanto las horas de tallado como los espacios de entrega";
  }

  function run(P, v) {
    var s = whole(v.slots, 4, 12), o = day(P, s, whole(v.training, 0, 4), whole(v.usable, 4, 8));
    o.loss = o.net < 0 ? 1 : 0;
    o.limiter_alone = limiter(o.can_alone, s);
    o.limiter_with = limiter(o.can_with, s);
    return o;
  }

  S.RUN["helper-shift"] = run;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run, day: day };
})(typeof window !== "undefined" ? window : this);
