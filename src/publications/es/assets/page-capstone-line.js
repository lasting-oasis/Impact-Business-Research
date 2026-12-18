/* The progress page's one line in a private preview build: "Un negocio completo: las seis tareas comparadas", shown when this
   browser's record holds the capstone's store with every task compared under its current hash and the day all six were. It
   shows nothing else from the store, never writes, and keeps nothing. A separate small script, so that the progress page
   stays inside its script total; the shape check is the one page-capstone.js makes (a test holds the two equal). The release
   scripts name none of this: the page's element and data block, and this script's tag, are written only by a preview build.

   Plain JavaScript, a classic script served as a same-site file after core.js and workspace.js. Under Node it exports its
   shape check for the tests. */
(function (root) {
  "use strict";
  var core = typeof module !== "undefined" && module.exports ? require("./core.js") : root.IBR;
  if (!core) return;
  var HASH = /^[0-9a-f]{12}$/;
  function isMap(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function stampOk(e) {
    return isMap(e) && Object.keys(e).length === 2 && typeof e.h === "string" && HASH.test(e.h) && core.validDate(e.at);
  }
  function stampsOk(o) {
    return isMap(o) && Object.keys(o).every(function (k) { return core.ID.test(k) && stampOk(o[k]); });
  }
  function storeOk(s) {
    return isMap(s) && Object.keys(s).every(function (k) { return k === "v" || k === "readings" || k === "self_checked" || k === "done"; }) &&
      s.v === "1" && own(s, "readings") && stampsOk(s.readings) && own(s, "self_checked") && stampsOk(s.self_checked) &&
      (!own(s, "done") || stampOk(s.done));
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { storeOk: storeOk };
  if (typeof document === "undefined") return;

  var line = document.getElementById("cap-progress"), holder = document.getElementById("cap-data");
  if (!line || !holder) return;
  var D = JSON.parse(holder.textContent), S = core.store, KEY = "capstone:" + D.name, list = document.getElementById("progress-list");
  function refresh() {
    var a = S.load().assessments, r = isMap(a) ? a[KEY] : undefined, text = "";
    if (storeOk(r) && isMap(r.done) && r.done.h === D.done && Object.keys(D.tasks).every(function (id) {
      return own(r.self_checked, id) && r.self_checked[id].h === D.tasks[id];
    })) text = "Un negocio completo: las seis tareas comparadas, " + S.niceDate(r.done.at) + ". This is your own report of what you did.";
    if (line.textContent !== text) line.textContent = text;
    if (line.hidden === !!text) line.hidden = !text;
  }
  S.onChange(refresh);
  S.listen(refresh);
  root.addEventListener("pageshow", refresh);
  // workspace.js draws the list again after a file is loaded or a lesson is cleared: the line follows it
  if (list && root.MutationObserver) new MutationObserver(refresh).observe(list, { childList: true });
  refresh();
})(typeof window !== "undefined" ? window : this);
