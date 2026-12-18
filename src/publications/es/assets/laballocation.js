/* The model of the strategic resource allocation lab: one made-up week of the owner's hours, shared between standard appointments and
   trial scent trios of a new kind of work, against a week of standard work only. Served as assets/laballocation.js after core.js and simcore.js,
   only on that lab's page, so that no other page pays for it. Pure: money in integer cents, no storage or page. It adds the model to
   simcore.js's RUN, where lab.js finds it; in Node the functions are exported for the tests. The fixed values (P) come with the page
   from the lab's figures; simulate.py's _allocation is the reference it must equal. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simcore.js") : root && root.IBR;
  if (!S || !S.RUN) return;      // simcore.js did not run: the page stays as it is without scripts

  function whole(x, lo, hi) {
    if (typeof x !== "number" || x % 1 || x < lo || x > hi) throw new Error("un valor está fuera de su rango");
    return x;
  }

  // s scent trios set aside, t scent trios the regulars ask for, o standard appointments booked. A scent trio is made only if
  // asked for; the hours of one nobody asked for go back to standard appointments, which take whole blocks of hours; an hour too few
  // for an appointment stays idle.
  function week(P, s, t, o) {
    var made = Math.min(s, t), left = P.hours - P.trial_hours * made, std = Math.min(o, Math.floor(left / P.standard_hours));
    var only = Math.min(o, Math.floor(P.hours / P.standard_hours));
    var r = { trials_made: made, trials_turned: t - made, slots_unused: s - made, trial_hours: P.trial_hours * made, hours_left: left,
      standard_made: std, standard_turned: o - std, standard_hours: P.standard_hours * std, idle_hours: left - P.standard_hours * std,
      trial_value: made * P.trial_leaves, standard_value: std * P.standard_leaves, only_made: only,
      only_idle: P.hours - P.standard_hours * only, only_value: only * P.standard_leaves, displaced: only - std,
      displaced_value: (only - std) * P.standard_leaves };
    r.total = r.trial_value + r.standard_value;
    r.against_only = r.total - r.only_value;
    r.learning_needed = Math.max(0, -r.against_only);
    r.gap = r.only_value - r.total;
    r.gap_trials = -r.trial_value;
    r.gap_displaced = r.displaced_value;
    if (r.gap_trials + r.gap_displaced !== r.gap) throw new Error("las partes de la brecha no suman la brecha");
    return r;
  }

  function run(P, v) {
    var r = week(P, whole(v.slots, 0, 4), whole(v.trials, 0, 6), whole(v.orders, 0, 16));
    r.limiter = r.standard_turned ? "las horas" : r.idle_hours >= P.standard_hours ? "las reservas" : "tanto las horas como las reservas";
    return r;
  }

  S.RUN["trial-hours-week"] = run;
  if (typeof module !== "undefined" && module.exports) module.exports = { run: run, week: week };
})(typeof window !== "undefined" ? window : this);
