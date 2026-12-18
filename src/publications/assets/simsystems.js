/* The simulation core's subsystems for the browser: the twins of src/simmarket.py (market and demand: the requests of
   a period, customers who give up waiting) and src/simops.py (operations: work through stages with minutes each, work
   that fails a check, hours bought for a period). Whole numbers only. A queue is a list of cohorts [period they asked in,
   how many], oldest first. Needs the lab part, simrun.js, loaded before it, and adds IBR.sim.market and IBR.sim.ops
   (under Node, to the lab part's exports). Pure functions: no storage, page or network. Not served by the build yet. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simrun.js") : root && root.IBR && root.IBR.sim;
  if (!S) return;                                    // the lab part did not load: nothing to add to
  var divFloor = S.divFloor;
  function total(q) { return q.reduce(function (a, c) { return a + c[1]; }, 0); }
  // max(0, base + floor(reaction x (reference - price) / per))
  function requests(base, reaction, price, reference, per) { return Math.max(0, base + divFloor(reaction * (reference - price), per)); }
  function arrive(q, t, n) { return q.map(function (c) { return c.slice(); }).concat(n > 0 ? [[t, n]] : []); }
  // [the cohorts still waiting, how many gave up]: those who asked in period a give up when t - a >= patience
  function giveUp(q, t, patience) {
    var stay = [], gone = 0;
    q.forEach(function (c) { if (t - c[0] < patience) stay.push(c.slice()); else gone += c[1]; });
    return [stay, gone];
  }
  // [the first n of a queue, the rest], oldest first
  function take(q, n) {
    var taken = [], rest = [];
    q.forEach(function (c) {
      var x = Math.min(c[1], n);
      if (x > 0) { taken.push([c[0], x]); n -= x; }
      if (c[1] - x > 0) rest.push([c[0], c[1] - x]);
    });
    return [taken, rest];
  }
  // [jobs done, queue left, minutes used]: done = min(waiting, floor(minutes / each))
  function through(q, minutes, each) {
    var done = Math.min(total(q), divFloor(Math.max(minutes, 0), each)), r = take(q, done);
    return [r[0], r[1], done * each];
  }
  // [failed, remainder carried] = divmod(carry + checked x rate, 10000)
  function failed(checked, rate, carry) { var x = carry + checked * rate; return [divFloor(x, 10000), x - 10000 * divFloor(x, 10000)]; }
  // the first stage with the lowest rate when that rate is below the requests, else -1 (the requests are the limit)
  function bottleneck(rates, asked) { var low = Math.min.apply(null, rates); return low < asked ? rates.indexOf(low) : -1; }
  function bought(hours, rate) { return [60 * hours, hours * rate]; }
  S.market = { requests: requests, arrive: arrive, giveUp: giveUp };
  S.ops = { total: total, take: take, through: through, failed: failed, bottleneck: bottleneck, bought: bought };
  if (typeof module !== "undefined" && module.exports) module.exports = S;
})(typeof window !== "undefined" ? window : this);
