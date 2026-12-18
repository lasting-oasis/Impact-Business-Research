/* The direction prediction of a lab page. Served as assets/labdirection.js before lab.js, only on a lab whose prediction asks
   which way a measure goes (its declaration's predict.directions); no other lab pays for it. For each question the learner
   answered (more, less or the same) it says what was predicted and which way the model went, from the sign of the output that
   the model's declaration names for the measure. Nothing is scored or stored. Every word of a lab comes from its declaration.
   In Node the pure function is exported for tests/check_lab_form.js. */
(function (root) {
  "use strict";
  // Which way a measure went from the month as set up (up, down or same), from the sign of the output the model names for it.
  function way(m, id, a, base) { var o = m.direction[id]; return a[o] > base[o] ? "up" : a[o] < base[o] ? "down" : "same"; }
  // The sentences for the questions that were answered. `tools` holds the radios (named lab-predict-<id>); outOf and signed are lab.js's.
  function says(data, tools, m, out, base, outOf, signed) {
    var L = data.direction_labels, lc = function (k) { return L[k].toLowerCase(); };
    return (data.directions || []).map(function (d) {
      var g = m.direction[d.id] && tools.querySelector('input[name="lab-predict-' + d.id + '"]:checked');      // a question for another model has no output here
      if (!g) return "";
      var o = outOf(m, m.direction[d.id]), w = way(m, d.id, out, base);
      return "Usted predijo que " + d.name + " sería " + lc(g.value) + ". In this model, compared with " + (data.base || "el mes tal como está configurado") + ", it is " + lc(w) +
        (w === "same" ? "" : " (" + signed(o, out[o.id] - base[o.id]) + ")") + ".";
    }).filter(Boolean);
  }
  var api = { way: way, says: says };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.IBR) root.IBR.labDirection = api;
})(typeof window !== "undefined" ? window : this);
