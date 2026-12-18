/* The code of Kofi's story in chapters, the twin of src/simmodels/kofi_story.py (declaration and equations:
   content/sim/kofi-story.json and .md; chapters: content/sim/experiences/kofi/). Needs simrun.js loaded before it;
   registers its code with IBR.sim (under Node, exports it). Every figure is made up. */
(function (root) {
  "use strict";
  var S = typeof module !== "undefined" && module.exports ? require("./simrun.js") : root && root.IBR && root.IBR.sim;
  if (!S || !S.register) return;
  var WEEKS = [6, 8, 8, 8, 8, 10], LOAF = "loaves", FLOUR = "flour";
  var OVEN = { none: "oven_batches", rent: "rent_oven", mixer: "mixer_oven" };
  var EXTRA = { lots: [], cafe_due: [], money: 0, baked: 0, sold: 0, wasted: 0, sold_out: 0, written: 0, written_cost: 0,
    late: 0, short: 0, marked: 0, cafe_loaves: 0, invoiced: 0, owner_paid: 0, preordered: 0, wed_sold: 0, days: 0,
    equip_paid: 0, rent_paid: 0, crowd: 0 };
  function initial(s) { Object.keys(EXTRA).forEach(function (k) { s[k] = JSON.parse(JSON.stringify(EXTRA[k])); }); return s; }
  function chapterOf(t) {
    var n = t;
    for (var i = 0; i < WEEKS.length; i++) { if (n <= WEEKS[i]) return [i + 1, n]; n -= WEEKS[i]; }
    throw new Error("period " + t);
  }
  function usable(lots, t) {
    var n = 0;
    lots.forEach(function (l) { if ((l[0] === t && !l[2]) || l[0] === t - 1) n += l[1]; });
    return n;
  }
  function take(lots, t, n) {
    var rank = lots.map(function (l) {
      return l[0] === t && !l[2] ? 0 : l[0] === t - 1 && l[2] ? 1 : l[0] === t - 1 ? 2 : 9;
    });
    var idx = lots.map(function (_, i) { return i; }).sort(function (a, b) { return rank[a] - rank[b] || a - b; });
    var used = {}, left = n, out = [];
    idx.forEach(function (i) {
      if (rank[i] === 9) return;
      var u = Math.min(lots[i][1], left); used[i] = u; left -= u;
    });
    lots.forEach(function (l, i) { var r = l[1] - (used[i] || 0); if (r) out.push([l[0], r, l[2]]); });
    return out;
  }
  function sell(baked, crowd, md, p) {
    var wait = md ? Math.min(p.md_wait, crowd) : 0, full = Math.min(crowd - wait, baked), left = baked - full, half = 0;
    if (md && left) { half = Math.min(left, wait); half += Math.floor((left - half) * p.md_share / 10000); }
    var unmet = crowd - full - (md ? Math.min(wait, baked - full) : 0);
    return [full, half, left - half, Math.max(unmet, 0)];
  }
  function priceEffect(p, price) { return price === 550 ? p.more_at_550 : price === 650 ? -p.less_at_650 : 0; }
  function step(s, p, d, draws, t) {
    var txs = [], events = [];
    function ev(kind, origin, values) { events.push({ kind: kind, origin: origin, values: values }); }
    function tx(kind, f) { txs.push(S.tx(t, kind, f)); }
    var co = chapterOf(t), c = co[0], crowdDraw = draws.crowd[0], wedDraw = draws.crowd[1], lateDraw = draws.late[0];
    // 0. money arriving
    if (s.card_due) { tx("card_payout", { amount: s.card_due, when: "lunes" }); s.cash += s.card_due; s.card_due = 0; }
    var paid = 0, due = [];
    s.cafe_due.forEach(function (x) { if (x[0] === t) paid += x[1]; else due.push([x[0], x[1]]); });
    s.cafe_due = due;
    if (paid) {
      tx("payment_received", { amount: paid, when: "café" }); s.cash += paid; s.owed -= paid;
      ev("cafe_paid", "scheduled", { amount: paid, weeks: p.invoice_weeks });
    }
    // 1. the oven
    var oven = c >= 4 ? d.oven : "none";
    if (c >= 4 && oven === "mixer" && !s.has_mixer) {
      tx("asset_purchase", { amount: p.mixer_cost, when: "mixer" });
      s.cash -= p.mixer_cost; s.equipment += p.mixer_cost; s.has_mixer = 1; s.equip_paid += p.mixer_cost;
      ev("mixer", "decision", { amount: p.mixer_cost });
    }
    if (c >= 4 && oven === "rent") {
      tx("overhead", { amount: p.rent_cost, behaviour: "fixed", when: "alquiler del horno" }); s.cash -= p.rent_cost; s.rent_paid += p.rent_cost;
    }
    var cap = p[OVEN[s.has_mixer && oven !== "rent" ? "mixer" : oven]];
    // 2. the plan
    var cafeB = c >= 5 ? d.cafe : 0, pre = c >= 6 && d.preorders ? p.preorder_loaves : 0;
    var preB = Math.ceil(pre / p.per_batch), want = c <= 3 ? d.batches : d.batches_big;
    var marketB = Math.max(0, Math.min(want, cap - cafeB - preB));
    if (marketB < want) ev("oven_full", "decision", { batches: marketB, wanted: want, oven: cap });
    var wed = c >= 6 && !!d.wednesday, wedB = wed ? p.wed_batches : 0, plan = cafeB + preB + marketB + wedB;
    // 3. ingredients
    var hold = c >= 2 ? d.hold : 0, carried = 0;
    s.lots.forEach(function (l) { if (l[0] === t - 1 && l[2]) carried += l[1]; });
    var order = Math.max(0, plan + hold - carried), late = c >= 2 && lateDraw === 1 && order > 0, cost;
    if (order) {
      cost = order * p.batch_cost;
      tx("ingredient_purchase", { amount: cost, item: FLOUR, units: order, when: "jueves" });
      s.cash -= cost; s.flour += order; s.flour_value += cost; s.lots.push([t, order, late ? 1 : 0]);
    }
    if (late) { s.late += 1; ev("late", "random", { batches: order }); }
    var have = usable(s.lots, t), held = have, x;
    x = Math.min(cafeB, have); cafeB = x; have -= x;
    var preB2 = Math.min(preB, have); have -= preB2;
    var marketN = Math.min(marketB, have); have -= marketN;
    var wedN = Math.min(wedB, have), bake = cafeB + preB2 + marketN + wedN;
    if (bake < plan) { s.short += plan - bake; ev("short", "decision", { batches: plan - bake, held: held }); }
    if (bake) {
      s.lots = take(s.lots, t, bake); cost = bake * p.batch_cost;
      tx("bake", { amount: cost, item: LOAF, units: bake * p.per_batch, material: FLOUR, used: bake, when: "sábado" });
      s.flour -= bake; s.flour_value -= cost; s.loaves += bake * p.per_batch;
    }
    tx("capacity", { resource: "batches", units: cap });
    if (bake - wedN) tx("use", { resource: "batches", units: bake - wedN });
    // 4. the café
    if (cafeB) {
      var n = cafeB * p.per_batch, amount = n * p.cafe_price;
      tx("invoice", { amount: amount, when: "café" });
      s.owed += amount; s.cafe_due.push([t + p.invoice_weeks, amount]); s.invoiced += amount; s.cafe_loaves += n; s.loaves -= n;
    }
    // 5. the market day
    var price = c >= 3 ? d.loaf_price : p.price;
    var crowd = crowdDraw + (c === 4 ? p.autumn_extra : 0) - (c === 6 ? p.winter_less : 0);
    crowd += priceEffect(p, price);
    crowd = Math.max(crowd, 0);
    var walkup = pre ? Math.floor(crowd * (10000 - p.pre_share) / 10000) : crowd, md = c >= 3 && !!d.markdown;
    crowd = walkup + pre;
    var preSold = Math.min(pre, preB2 * p.per_batch), preLeft = preB2 * p.per_batch - preSold;
    var r = sell(marketN * p.per_batch + preLeft, walkup, md, p), full = r[0], half = r[1], left = r[2], unmet = r[3];
    unmet += pre - preSold;
    var sold = preSold + full + half;
    ev("crowd", "random", { loaves: crowd });
    if (pre) ev("preorders", "decision", { loaves: preSold });
    var revenue = (preSold + full) * price + half * Math.floor(price / 2);
    // 6. Wednesday evening
    var wedSold = 0, wedLeft = 0, wcrowd = 0;
    if (wed) {
      wcrowd = Math.floor(wedDraw * p.wed_share / 10000);
      var w = sell(wedN * p.per_batch, wcrowd, false, p);
      wedSold = w[0]; wedLeft = w[2]; revenue += w[0] * price; unmet += w[3];
      tx("direct_cost", { amount: p.wed_fee, behaviour: "fixed", when: "puesto del miércoles" }); s.cash -= p.wed_fee;
      ev("wednesday", "decision", { loaves: w[0], wanted: wcrowd });
    }
    var drawn = half - Math.min(half, md ? Math.min(p.md_wait, walkup) : 0);
    tx("demand", { item: LOAF, units: crowd + drawn + cafeB * p.per_batch + wcrowd });
    if (revenue) {
      var card = Math.floor(revenue * p.card_share / 10000);
      tx("sale", { amount: revenue, cash: revenue - card, card: card, item: LOAF, units: sold + wedSold, when: "market" });
      s.cash += revenue - card;
      var fee = Math.floor(card * p.card_fee_bp / 10000);
      if (fee) tx("card_fee_deducted", { amount: fee, when: "comisión de tarjeta" });
      s.card_due = card - fee; s.loaves -= sold + wedSold;
    }
    if (half) { s.marked += half; ev("markdown", "decision", { loaves: half }); }
    var gone = left + wedLeft;
    if (cafeB) tx("sale", { amount: 0, cash: 0, card: 0, item: LOAF, units: cafeB * p.per_batch, when: "café" });
    if (gone) { tx("waste", { item: LOAF, units: gone, when: "2 p.m." }); s.loaves -= gone; ev("given_away", "decision", { loaves: gone }); }
    if (unmet) ev("sold_out", "random", { loaves: unmet });
    tx("direct_cost", { amount: p.stall_fee, behaviour: "fixed", when: "stall" }); s.cash -= p.stall_fee;
    // 7. his pay
    var pay = c >= 5 ? d.pay : p.pay_before;
    if (pay) { tx("owner_pay", { amount: pay, when: "domingo" }); s.cash -= pay; s.owner_paid += pay; }
    // 8. ingredients that will not keep
    var keep = [], goneLots = 0;
    s.lots.forEach(function (l) { if (l[0] < t) goneLots += l[1]; else keep.push([l[0], l[1], l[2]]); });
    s.lots = keep;
    if (goneLots) {
      cost = goneLots * p.batch_cost;
      tx("stock_written_off", { amount: cost, item: FLOUR, units: goneLots, when: "sábado por la noche" });
      s.flour -= goneLots; s.flour_value -= cost; s.written += goneLots; s.written_cost += cost;
      ev("written_off", "decision", { batches: goneLots });
    }
    s.money += revenue; s.baked += bake * p.per_batch; s.sold += sold + wedSold; s.wasted += gone; s.sold_out += unmet;
    s.preordered += preSold; s.wed_sold += wedSold; s.days += 1 + (wed ? 1 : 0); s.crowd += crowd;
    return [s, txs, events];
  }
  var SUMS = { money_in: "money", baked: "baked", sold: "sold", wasted: "wasted", sold_out: "sold_out",
    written_off: "written", written_cost: "written_cost", late_days: "late", short: "short", marked: "marked",
    cafe_loaves: "cafe_loaves", invoiced: "invoiced", owner_paid: "owner_paid", preordered: "preordered",
    wed_sold: "wed_sold", rent_paid: "rent_paid", equip_paid: "equip_paid", wanted: "crowd" };
  function lowest(ps, extra) {
    var lows = extra.slice();
    ps.forEach(function (q) { if (q.lowest) lows.push(q.lowest.cash); });
    return lows.length ? Math.min.apply(null, lows) : null;
  }
  function below(p, ps) {
    return ps.filter(function (q) { return (q.lowest ? q.lowest.cash : q.statement.cash.closing) < p.floor; }).length;
  }
  function outputs(decl, p, periods, figures) {
    var l = periods[periods.length - 1].state, out = {}, low = lowest(figures.periods, []);
    Object.keys(SUMS).forEach(function (o) { out[o] = l[SUMS[o]]; });
    out.kept = figures.run.income.profit; out.cash_end = l.cash; out.owed_end = l.owed;
    out.lowest_cash = low === null ? l.cash : low; out.weeks_below = below(p, figures.periods);
    return out;
  }
  function chapterOutputs(decl, res, first, last) {
    var end = res.periods[last - 1].state, before = first > 1 ? res.periods[first - 2].state : null, out = {}, k = 0;
    var ps = res.figures.periods.slice(first - 1, last), low = lowest(ps, before ? [before.cash] : []);
    Object.keys(SUMS).forEach(function (o) { out[o] = end[SUMS[o]] - (before ? before[SUMS[o]] : 0); });
    ps.forEach(function (q) { k += q.statement.income.profit; });
    out.kept = k; out.cash_end = end.cash; out.owed_end = end.owed;
    out.lowest_cash = low === null ? end.cash : low; out.weeks_below = below(res.params, ps);
    return out;
  }
  var code = { initial: initial, step: step, outputs: outputs, chapterOutputs: chapterOutputs };
  S.register("kofi-story@1", code);
  if (typeof module !== "undefined" && module.exports) module.exports = code;
})(typeof window !== "undefined" ? window : this);
