/* The simulation core for the browser, its lab part: the twin of src/simrun.py's runner (the run, decision logs and
   their status, the explanation lines, comparison, sensitivity, swings and other luck) and of src/simfinance.py
   (whole-cent arithmetic, the transaction vocabulary, double-entry books, the statements and the invariant checker). The
   chapter part, simchapters.js, is loaded after this file on a page that runs an experience and adds experiences,
   records, branches and recovery. The same integer arithmetic and the same rules as the reference: money in whole
   cents, rates in basis points, quantities in whole units, every value that is rounded, divided or kept below 2^50 in
   size, so that each quotient below is exact in a double. Declarations are checked by the build, not here. Pure
   functions: no storage, page or network. Not served by the build yet; under Node it is exported for the parity tests
   against the Python reference (tests/test_simrun_js.py). In a browser it joins window.IBR as IBR.sim. */
(function (root) {
  "use strict";
  var LIMIT = 1125899906842624;              // 2 ** 50
  var MINUS = "−";

  function fail(name, message, problems) {
    var e = new Error(message);
    e.name = name;
    if (problems) e.problems = problems;
    return e;
  }
  function isWhole(x) { return typeof x === "number" && Number.isInteger(x); }
  function isObj(x) { return x !== null && typeof x === "object" && !Array.isArray(x); }
  function own(o, k) { return isObj(o) && Object.prototype.hasOwnProperty.call(o, k); }
  function copy(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function find(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function sum(xs) { return xs.reduce(function (a, b) { return a + b; }, 0); }
  function sortedKeys(o) { return Object.keys(o).sort(); }
  // A value as Python writes it with repr(), so that a problem reads the same in both languages.
  function repr(x) {
    if (x === null || x === undefined) return "None";
    if (x === true) return "True";
    if (x === false) return "False";
    if (typeof x === "number") return String(x);
    if (typeof x === "string") {
      var q = x.indexOf("'") >= 0 && x.indexOf('"') < 0 ? '"' : "'";
      var s = x.replace(/[\\\x00-\x1f\x7f]/g, function (c) {
        return c === "\\" ? "\\\\" : c === "\n" ? "\\n" : c === "\r" ? "\\r" : c === "\t" ? "\\t"
          : "\\x" + ("0" + c.charCodeAt(0).toString(16)).slice(-2);
      });
      return q + (q === "'" ? s.replace(/'/g, "\\'") : s) + q;
    }
    if (Array.isArray(x)) return "[" + x.map(repr).join(", ") + "]";
    return "{" + Object.keys(x).map(function (k) { return repr(k) + ": " + repr(x[k]); }).join(", ") + "}";
  }
  function str(x) { return typeof x === "string" ? x : repr(x); }

  /* ------------------------------------------------------------------ arithmetic */
  function int(x, what) {
    if (!isWhole(x)) throw fail("FinanceError", what + " must be a whole number, not " + repr(x));
    if (Math.abs(x) >= LIMIT) throw fail("FinanceError", what + " is " + x + ", beyond the size this core computes exactly (2**50)");
    return x;
  }
  function divisor(d) {
    int(d, "a divisor");
    if (d <= 0) throw fail("FinanceError", "a divisor must be positive");
  }
  // n / d to the nearest whole number, a half away from zero: sign(n) * floor((2|n| + d) / (2d)).
  function roundHalfAway(n, d) {
    int(n, "a rounded value");
    divisor(d);
    var q = Math.floor((2 * Math.abs(n) + d) / (2 * d));
    return n < 0 && q ? -q : q;
  }
  function divFloor(n, d) { int(n, "a divided value"); divisor(d); return Math.floor(n / d); }
  function divCeil(n, d) { int(n, "a divided value"); divisor(d); return -Math.floor(-n / d) || 0; }
  function share(amount, bp) {
    int(amount, "an amount");
    int(bp, "a rate in basis points");
    return roundHalfAway(amount * bp, 10000);
  }
  // n parts: each the amount divided by n rounded down, the last taking what is left.
  function equalParts(amount, n) {
    int(amount, "an amount");
    int(n, "a number of parts");
    if (n <= 0 || amount < 0) throw fail("FinanceError", "an amount is split into one part or more, and it may not be negative");
    var part = Math.floor(amount / n), out = [];
    for (var i = 1; i < n; i++) out.push(part);
    out.push(amount - part * (n - 1));
    return out;
  }
  function breakEvenUnits(fixed, unit) {
    int(fixed, "a fixed cost");
    int(unit, "a contribution for one unit");
    return unit <= 0 ? null : divCeil(Math.max(fixed, 0), unit);
  }

  /* ------------------------------------------------------------------ the vocabulary */
  var ASSETS = ["cash", "receivables", "in_transit", "stock_value", "prepaid", "equipment", "tax_held"];
  var LIABILITIES = ["payables", "loan"];
  var BALANCES = ASSETS.concat(LIABILITIES);
  var FLOWS = ["revenue", "cost", "owner_pay", "tax_paid"];
  var FLOORED = BALANCES.slice(1);
  var ITEM = /^[a-z][a-z0-9_]*(?::[a-z0-9_]+)?$/;
  var COMMON = ["t", "type", "when", "ref"];
  // type: [required fields, optional fields]
  var A = ["amount"], B = ["behaviour"];
  var TYPES = {
    invoice: [A, ["item", "units", "due"]], payment_received: [A, []], sale: [["amount", "cash", "card"], ["item", "units"]],
    card_fee_deducted: [A, []], card_payout: [A, []], card_fee: [A, []], direct_cost: [A, B], overhead: [A, B],
    ingredient_purchase: [A, ["item", "units"]], bake: [A, ["item", "units", "material", "used"]], waste: [["item", "units"], []],
    asset_purchase: [A, []], tax_set_aside: [A, []], tax_payment: [A, ["from"]], owner_pay: [A, []],
    supplier_invoice: [["amount", "to"], ["item", "units", "behaviour"]], supplier_payment: [A, []], loan_received: [A, []],
    loan_repayment: [A, []], interest: [A, []], wage_payment: [A, ["hours", "behaviour"]], subscription_fee: [A, B],
    refund: [A, []], rework: [["resource", "units"], []], prepayment: [A, []], prepayment_used: [A, B],
    stock_written_off: [["amount", "item", "units"], []], demand: [["item", "units"], []], capacity: [["resource", "units"], []],
    use: [["resource", "units"], []]
  };
  var BEHAVIOUR = { direct_cost: "variable", card_fee: "variable", card_fee_deducted: "variable", bake: "variable",
    stock_written_off: "variable", supplier_invoice: "variable", overhead: "fixed", wage_payment: "fixed",
    subscription_fee: "fixed", prepayment_used: "fixed" };
  var FIELD_INT = ["amount", "cash", "card", "units", "used", "due", "hours"];
  var PLAIN_COST = ["card_fee", "direct_cost", "overhead", "interest", "wage_payment", "subscription_fee"];
  // type: the two accounts its amount moves, [account, sign] each
  var SIMPLE = {
    invoice: [["revenue", 1], ["receivables", 1]], payment_received: [["cash", 1], ["receivables", -1]],
    card_fee_deducted: [["cost", 1], ["in_transit", -1]], card_payout: [["cash", 1], ["in_transit", -1]],
    ingredient_purchase: [["cash", -1], ["stock_value", 1]], bake: [["cost", 1], ["stock_value", -1]],
    asset_purchase: [["cash", -1], ["equipment", 1]], tax_set_aside: [["cash", -1], ["tax_held", 1]],
    owner_pay: [["cash", -1], ["owner_pay", 1]], supplier_payment: [["cash", -1], ["payables", -1]],
    loan_received: [["cash", 1], ["loan", 1]], loan_repayment: [["cash", -1], ["loan", -1]],
    refund: [["revenue", -1], ["cash", -1]], prepayment: [["cash", -1], ["prepaid", 1]],
    prepayment_used: [["cost", 1], ["prepaid", -1]], stock_written_off: [["cost", 1], ["stock_value", -1]]
  };
  PLAIN_COST.forEach(function (k) { SIMPLE[k] = [["cost", 1], ["cash", -1]]; });

  // {account: change} of one transaction, in double entry, with its quantities.
  function postings(t) {
    var k = t.type, a = own(t, "amount") ? t.amount : 0, p = {};
    function add(acct, x) { if (x) p[acct] = (own(p, acct) ? p[acct] : 0) + x; }
    if (own(SIMPLE, k)) SIMPLE[k].forEach(function (e) { add(e[0], e[1] * a); });
    else if (k === "sale") { add("revenue", a); add("cash", t.cash); add("in_transit", t.card); }
    else if (k === "tax_payment") { add(t.from === "held" ? "tax_held" : "cash", -a); add("tax_paid", a); }
    else if (k === "supplier_invoice") { add("payables", a); add(t.to === "stock" ? "stock_value" : "cost", a); }
    var units = own(t, "units") ? t.units : 0;
    if ((k === "ingredient_purchase" || k === "bake") && own(t, "item")) add("units:" + t.item, units);
    if (k === "supplier_invoice" && t.to === "stock" && own(t, "item")) add("units:" + t.item, units);
    if (k === "bake" && own(t, "material")) add("units:" + t.material, -(own(t, "used") ? t.used : 0));
    if ((k === "sale" || k === "waste" || k === "stock_written_off") && own(t, "item")) add("units:" + t.item, -units);
    if (k === "use" || k === "rework") add("use:" + t.resource, units);
    if (k === "capacity") add("capacity:" + t.resource, units);
    if (k === "demand") add("demand:" + t.item, units);
    return p;
  }
  function get(p, k) { return own(p, k) ? p[k] : 0; }
  function worthOf(b) {
    return sum(ASSETS.map(function (a) { return get(b, a); })) - sum(LIABILITIES.map(function (a) { return get(b, a); }));
  }
  function balanced(p) {
    return worthOf(p) === get(p, "revenue") - get(p, "cost") - get(p, "owner_pay") - get(p, "tax_paid");
  }

  function shapeProblems(t) {
    var out = [];
    if (!isObj(t) || !own(TYPES, t.type)) return ["unknown transaction type " + repr(isObj(t) ? t.type : t)];
    var k = t.type, req = TYPES[k][0], allowed = COMMON.concat(req, TYPES[k][1]);
    Object.keys(t).forEach(function (f) { if (allowed.indexOf(f) < 0) out.push(k + ": unknown field " + repr(f)); });
    ["t"].concat(req).forEach(function (f) { if (!own(t, f)) out.push(k + ": missing " + repr(f)); });
    FIELD_INT.forEach(function (f) {
      if (own(t, f) && !(isWhole(t[f]) && t[f] >= 0 && t[f] < LIMIT))
        out.push(k + ": " + f + " must be a whole number of zero or more, not " + repr(t[f]));
    });
    if (!isWhole(t.t) || t.t < 1) out.push(k + ": the period t must be a whole number of 1 or more");
    ["item", "material", "resource"].forEach(function (f) {
      if (own(t, f) && !(typeof t[f] === "string" && ITEM.test(t[f]))) out.push(k + ": " + f + " " + repr(t[f]) + " is not an id");
    });
    ["when", "ref"].forEach(function (f) {
      if (own(t, f) && !(typeof t[f] === "string" && t[f].length > 0 && Array.from(t[f]).length <= 40))
        out.push(k + ": " + f + " must be a short text");
    });
    if (out.length) return out;
    if (k === "sale" && t.cash + t.card !== t.amount) out.push("sale: cash " + t.cash + " + card " + t.card + " is not the amount " + t.amount);
    if (k === "supplier_invoice" && t.to !== "stock" && t.to !== "cost") out.push("supplier_invoice: `to` is stock or cost");
    if (k === "supplier_invoice" && t.to === "cost" && (own(t, "item") || own(t, "units")))
      out.push("supplier_invoice: a bill booked as a cost moves no stock");
    if (k === "tax_payment" && own(t, "from") && t.from !== "bank" && t.from !== "held") out.push("tax_payment: `from` is bank or held");
    if (own(t, "behaviour") && (!own(BEHAVIOUR, k) || (t.behaviour !== "variable" && t.behaviour !== "fixed")))
      out.push(k + ": behaviour is variable or fixed, on a cost");
    if (own(t, "item") !== own(t, "units") && ["invoice", "sale", "ingredient_purchase", "bake", "supplier_invoice"].indexOf(k) >= 0)
      out.push(k + ": item and units go together");
    if (k === "bake" && own(t, "material") !== own(t, "used")) out.push("bake: material and used go together");
    return out;
  }
  function stockProblems(t, stocked) {
    var out = [], k = t.type, has = function (x) { return own(stocked, x); };
    if (k === "invoice" && has(t.item)) out.push("invoice: " + t.item + " is stocked goods; goods sold are a sale");
    if (["bake", "ingredient_purchase", "supplier_invoice", "waste", "stock_written_off"].indexOf(k) >= 0 && own(t, "item") && !has(t.item))
      out.push(k + ": " + t.item + " is not a stocked item of this model");
    if (k === "bake" && own(t, "material") && !has(t.material)) out.push("bake: " + t.material + " is not a stocked item of this model");
    return out;
  }
  function txProblems(t, stocked) {
    var out = shapeProblems(t);
    return out.length ? out : stockProblems(t, stocked || {});
  }
  function tx(t, kind, fields) {
    var x = { t: t, type: kind };
    Object.keys(fields || {}).forEach(function (f) { x[f] = fields[f]; });
    var found = shapeProblems(x);
    if (found.length) throw fail("FinanceError", found.join("; "));
    return x;
  }

  /* ------------------------------------------------------------------ the books */
  function setOf(xs) { var o = {}; xs.forEach(function (x) { o[x] = true; }); return o; }
  function unitsKeys(books) { return Object.keys(books).filter(function (k) { return k.indexOf("units:") === 0; }); }
  function openBooks(opening) {
    var b = {};
    BALANCES.concat(FLOWS).forEach(function (a) { b[a] = 0; });
    Object.keys(opening).forEach(function (k) {
      if (BALANCES.indexOf(k) >= 0 || k.indexOf("units:") === 0) b[k] = int(opening[k], "the opening " + k);
      else throw fail("FinanceError", repr(k) + " is not a balance the books keep");
    });
    b._lowest = null;
    return b;
  }
  // Apply one transaction; return the problems it makes as [invariant, text] pairs.
  function post(books, t, floors, stocked) {
    var problems = [];
    stocked = stocked || setOf(unitsKeys(books).map(function (k) { return k.slice(6); }));
    var where = "period " + (isObj(t) ? str(t.t) : "?");
    var bad = txProblems(t, stocked);
    if (bad.length) return bad.map(function (p) { return ["well_formed", where + ": " + p]; });
    var p = postings(t);
    if (!balanced(p)) problems.push(["double_entry", where + ": " + t.type + " does not balance: " + repr(p)]);
    Object.keys(p).forEach(function (acct) {
      if (acct.indexOf("units:") === 0 && !own(stocked, acct.slice(6))) return;
      books[acct] = get(books, acct) + p[acct];
    });
    FLOORED.forEach(function (a) {
      if (get(p, a) < 0 && books[a] < 0) problems.push([a, where + ": " + a + " below zero (" + books[a] + ") after " + t.type]);
    });
    Object.keys(p).forEach(function (acct) {
      if (acct.indexOf("units:") === 0 && own(stocked, acct.slice(6)) && books[acct] < 0)
        problems.push([t.type === "sale" ? "sold_le_demand_and_available" : "no_negative_stock",
          where + ": units of " + acct.slice(6) + " below zero (" + books[acct] + ") after " + t.type]);
    });
    if (own(p, "cash")) {
      var floor = floors && own(floors, "cash") ? floors.cash : null;
      if (floor !== null && books.cash < floor)
        problems.push(["cash_floor", where + ": cash " + books.cash + " below its floor " + floor + " after " + t.type]);
      var low = books._lowest;
      if (low === null || books.cash < low.cash) books._lowest = { cash: books.cash, t: t.t, when: own(t, "when") ? t.when : null, type: t.type };
    }
    return problems;
  }

  /* ------------------------------------------------------------------ the statements */
  var REVENUE_LINES = [["work_invoiced", ["invoice"]], ["sales", ["sale"]], ["refunds", ["refund"]]];
  var COST_LINES = [["direct", ["direct_cost"]], ["overheads", ["overhead"]], ["card_fees", ["card_fee", "card_fee_deducted"]],
    ["materials_used", ["bake"]], ["written_off", ["stock_written_off"]], ["bought_as_cost", ["supplier_invoice:cost"]],
    ["wages", ["wage_payment"]], ["subscriptions", ["subscription_fee"]], ["paid_ahead_used", ["prepayment_used"]],
    ["interest", ["interest"]]];
  var RECEIPT_LINES = [["customer_payments", ["payment_received"]], ["cash_sales", ["sale:cash"]],
    ["card_payouts", ["card_payout"]], ["loans_received", ["loan_received"]]];
  var PAYMENT_LINES = [["direct", ["direct_cost"]], ["overheads", ["overhead"]], ["card_fees", ["card_fee"]],
    ["stock_bought", ["ingredient_purchase"]], ["supplier_payments", ["supplier_payment"]], ["equipment", ["asset_purchase"]],
    ["paid_ahead", ["prepayment"]], ["wages", ["wage_payment"]], ["subscriptions", ["subscription_fee"]],
    ["interest", ["interest"]], ["refunds", ["refund"]], ["loan_repaid", ["loan_repayment"]],
    ["tax_set_aside", ["tax_set_aside"]], ["tax_paid", ["tax_payment:bank"]], ["owner_pay", ["owner_pay"]]];
  var GAP_ITEMS = [["unpaid_invoices", "receivables", 1], ["card_money_on_its_way", "in_transit", 1],
    ["stock_at_cost", "stock_value", 1], ["costs_paid_ahead", "prepaid", 1], ["equipment_bought", "equipment", 1],
    ["tax_set_aside_or_paid", "tax", 1], ["owner_pay", "owner_pay", 1], ["bills_not_yet_paid", "payables", -1],
    ["loan", "loan", -1]];
  var BALANCE_LINES = [["receivables", ["invoice"], ["payment_received"]],
    ["in_transit", ["sale:card"], ["card_fee_deducted", "card_payout"]],
    ["stock_value", ["ingredient_purchase", "supplier_invoice:stock"], ["bake", "stock_written_off"]],
    ["payables", ["supplier_invoice"], ["supplier_payment"]], ["loan", ["loan_received"], ["loan_repayment"]],
    ["prepaid", ["prepayment"], ["prepayment_used"]], ["tax_held", ["tax_set_aside"], ["tax_payment:held"]],
    ["equipment", ["asset_purchase"], []]];

  // The amount a statement line reads from a transaction: its amount, a named part ("sale:cash"), or nothing.
  function reads(t, key) {
    var i = key.indexOf(":"), kind = i < 0 ? key : key.slice(0, i), part = i < 0 ? "" : key.slice(i + 1);
    if (t.type !== kind) return 0;
    if (part === "cash" || part === "card") return t[part];
    if (part === "stock" || part === "cost") return t.to === part ? t.amount : 0;
    if (part === "bank" || part === "held") return (own(t, "from") ? t.from : "bank") === part ? t.amount : 0;
    return get(t, "amount");
  }
  function readAll(txs, keys) { return sum(txs.map(function (t) { return sum(keys.map(function (k) { return reads(t, k); })); })); }
  function linesOf(table, txs) {
    var o = {};
    table.forEach(function (row) { o[row[0]] = readAll(txs, row[1]); });
    return o;
  }
  function statement(opening, txs, closing) {
    var rev = linesOf(REVENUE_LINES, txs), costs = linesOf(COST_LINES, txs);
    var revenue = rev.work_invoiced + rev.sales - rev.refunds;
    var total = sum(Object.keys(costs).map(function (k) { return costs[k]; }));
    var variable = 0, fixed = 0;
    txs.forEach(function (t) {
      if (own(BEHAVIOUR, t.type) && !(t.type === "supplier_invoice" && t.to !== "cost")) {
        if ((own(t, "behaviour") ? t.behaviour : BEHAVIOUR[t.type]) === "variable") variable += t.amount;
        else fixed += t.amount;
      }
    });
    var receipts = linesOf(RECEIPT_LINES, txs), payments = linesOf(PAYMENT_LINES, txs);
    var inSum = sum(Object.keys(receipts).map(function (k) { return receipts[k]; }));
    var outSum = sum(Object.keys(payments).map(function (k) { return payments[k]; }));
    var flows = { owner_pay: readAll(txs, ["owner_pay"]), tax_paid: readAll(txs, ["tax_payment"]) };
    var gap = {}, gapTotal = 0;
    GAP_ITEMS.forEach(function (g) {
      var x = g[1] === "tax" ? closing.tax_held - opening.tax_held + flows.tax_paid
        : own(flows, g[1]) ? flows[g[1]] : closing[g[1]] - opening[g[1]];
      gap[g[0]] = g[2] * x;
      gapTotal += g[2] * x;
    });
    gap.total = gapTotal;
    var position = {};
    BALANCES.forEach(function (a) { position[a] = closing[a]; });
    position.net_worth = worthOf(closing);
    return {
      income: { revenue_lines: rev, cost_lines: costs, revenue: revenue, costs: total, operating_costs: total - costs.interest,
        operating_profit: revenue - total + costs.interest, interest: costs.interest, profit: revenue - total,
        variable_costs: variable, fixed_costs: fixed, contribution: revenue - variable },
      cash: { opening: opening.cash, receipt_lines: receipts, payment_lines: payments, receipts: inSum, payments: outSum,
        closing: opening.cash + inSum - outSum },
      position: position, gap: gap, flows: flows
    };
  }
  function balancesOf(books) { var o = {}; BALANCES.forEach(function (a) { o[a] = books[a]; }); return o; }

  /* ------------------------------------------------------------------ the invariant checker */
  function identities(where, before, after, s, txs) {
    var out = [], inc = s.income, cash = s.cash, gap = s.gap;
    if (cash.closing !== after.cash)
      out.push("cash: opening " + cash.opening + " + receipts " + cash.receipts + " - payments " + cash.payments +
        " is not the closing balance " + after.cash + where);
    var flows = { revenue: 0, cost: 0, owner_pay: 0, tax_paid: 0 };
    txs.forEach(function (t) {
      var p = postings(t);
      Object.keys(p).forEach(function (a) { if (own(flows, a)) flows[a] += p[a]; });
    });
    if (inc.profit !== flows.revenue - flows.cost)
      out.push("profit: revenue less costs from the statement (" + inc.profit + ") is not the books' " + (flows.revenue - flows.cost) + where);
    if (inc.variable_costs + inc.fixed_costs !== inc.operating_costs)
      out.push("profit: variable " + inc.variable_costs + " + fixed " + inc.fixed_costs + " costs are not the operating costs " +
        inc.operating_costs + where);
    if (inc.profit - (after.cash - before.cash) !== gap.total)
      out.push("gap: profit " + inc.profit + " - change in cash " + (after.cash - before.cash) + " is not the sum of the gap items " +
        gap.total + where);
    if (s.position.net_worth - worthOf(before) !== inc.profit - s.flows.owner_pay - s.flows.tax_paid)
      out.push("net_worth: the change in net worth is not profit less the owner's draws and the tax paid" + where);
    BALANCE_LINES.forEach(function (row) {
      var acct = row[0], x = before[acct] + readAll(txs, row[1]) - readAll(txs, row[2]);
      if (x !== after[acct]) out.push(acct + ": at start " + before[acct] + " + in - out = " + x + ", not " + after[acct] + where);
      if (after[acct] < 0) out.push(acct + ": below zero at the end (" + after[acct] + ")" + where);
    });
    return out;
  }
  function unitsIdentity(where, txs, stocked, before, books) {
    var out = [];
    sortedKeys(stocked).forEach(function (item) {
      var k = "units:" + item, n = function (f) { return txs.filter(f).map(function (t) { return get(t, "units"); }); };
      var made = sum(n(function (t) { return t.type === "bake" && t.item === item; }));
      var bought = sum(n(function (t) { return (t.type === "ingredient_purchase" || t.type === "supplier_invoice") && t.item === item; }));
      var gone = sum(n(function (t) { return ["sale", "waste", "stock_written_off"].indexOf(t.type) >= 0 && t.item === item; }));
      var used = sum(txs.filter(function (t) { return t.type === "bake" && t.material === item; }).map(function (t) { return get(t, "used"); }));
      if (get(before, k) + made + bought - gone - used !== get(books, k))
        out.push("stock_units: " + item + " at start " + get(before, k) + " + made " + made + " + bought " + bought +
          " - sold, wasted or written off " + gone + " - used " + used + " is not " + get(books, k) + " at the end" + where);
    });
    return out;
  }
  // served: the items whose capacity the run records under their own name; what is sold of one may not exceed it.
  function quantities(i, txs, served) {
    var out = [], cap = {}, use = {}, demand = {}, sold = {};
    function add(o, k, x) { o[k] = get(o, k) + x; }
    txs.forEach(function (t) {
      var k = t.type;
      if (k === "capacity") add(cap, t.resource, t.units);
      else if (k === "use" || k === "rework") add(use, t.resource, t.units);
      else if (k === "demand") add(demand, t.item, t.units);
      else if ((k === "sale" || k === "invoice") && own(t, "item")) add(sold, t.item, t.units);
    });
    sortedKeys(use).forEach(function (r) {
      if (use[r] > get(cap, r))
        out.push((r.indexOf("hours:") === 0 ? "hours_per_person" : "capacity") + ": " + use[r] + " of " + r + " used in period " + i +
          ", more than the " + get(cap, r) + " available");
    });
    sortedKeys(sold).forEach(function (item) {
      if (!own(demand, item)) out.push("sold_le_demand_and_available: " + sold[item] + " of " + item + " sold in period " + i + " with no demand recorded");
      else if (sold[item] > demand[item])
        out.push("sold_le_demand_and_available: " + sold[item] + " of " + item + " sold in period " + i + ", more than the " + demand[item] + " wanted");
      if (own(served, item) && sold[item] > get(cap, item))
        out.push("sold_le_demand_and_available: " + sold[item] + " of " + item + " sold in period " + i + ", more than the " + get(cap, item) +
          " its capacity delivered");
    });
    return out;
  }
  function unitsOf(books, keys) { var o = {}; keys.sort().forEach(function (k) { o[k.slice(6)] = books[k]; }); return o; }
  // The invariants of every period and of the run, read only from the transactions: [problems, figures].
  function check(opening, periods, floors) {
    var books = openBooks(opening);
    var stocked = setOf(Object.keys(opening).filter(function (k) { return k.indexOf("units:") === 0; }).map(function (k) { return k.slice(6); }));
    var problems = [], per = [], runOpen = balancesOf(books), runUnits = {};
    unitsKeys(books).forEach(function (k) { runUnits[k] = books[k]; });
    var served = {};
    periods.forEach(function (txs) {
      if (Array.isArray(txs)) txs.forEach(function (t) { if (isObj(t) && t.type === "capacity" && typeof t.resource === "string") served[t.resource] = 1; });
    });
    for (var i = 1; i <= periods.length; i++) {
      var txs = periods[i - 1], before = balancesOf(books), unitsBefore = {}, low = null;
      unitsKeys(books).forEach(function (k) { unitsBefore[k] = books[k]; });
      txs.forEach(function (t) {
        if (isObj(t) && (typeof t.t === "boolean" ? +t.t : t.t) !== i) problems.push("well_formed: a transaction of period " + str(t.t) + " is listed in period " + i);
        post(books, t, floors, stocked).forEach(function (pr) { problems.push(pr[0] + ": " + pr[1]); });
        if (isObj(t) && own(TYPES, t.type) && !shapeProblems(t).length && own(postings(t), "cash") && (low === null || books.cash < low.cash))
          low = { cash: books.cash, when: own(t, "when") ? t.when : null, type: t.type };
      });
      if (problems.some(function (p) { return p.indexOf("well_formed") === 0; })) return [problems, null];
      var after = balancesOf(books), s = statement(before, txs, after), where = " in period " + i;
      problems = problems.concat(identities(where, before, after, s, txs), unitsIdentity(where, txs, stocked, unitsBefore, books),
        quantities(i, txs, served));
      per.push({ t: i, statement: s, balances: after, units: unitsOf(books, unitsKeys(books)), lowest: low });
    }
    var all = [], end = balancesOf(books);
    periods.forEach(function (txs) { txs.forEach(function (t) { all.push(t); }); });
    var whole = statement(runOpen, all, end);
    problems = problems.concat(identities(" over the run", runOpen, end, whole, all),
      unitsIdentity(" over the run", all, stocked, runUnits, books));
    return [problems, { periods: per, run: whole, lowest: books._lowest, opening: runOpen,
      units_opening: unitsOf(runUnits, Object.keys(runUnits)), units: unitsOf(books, unitsKeys(books)) }];
  }

  /* ------------------------------------------------------------------ schedules */
  // [transactions due in period t, in the order scheduled; the rest]. An item due before t was missed: an error.
  function fallDue(pending, t) {
    var now = [], later = [];
    pending.forEach(function (item) {
      if (item.due < t) throw fail("FinanceError", "a scheduled " + item.tx.type + " was due in period " + item.due + " and was not released");
      if (item.due === t) { var x = copy(item.tx); x.t = t; now.push(x); } else later.push(copy(item));
    });
    return [now, later];
  }
  function schedule(pending, due, kind, fields) {
    var out = copy(pending), item = { type: kind };
    Object.keys(fields || {}).forEach(function (f) { item[f] = fields[f]; });
    out.push({ due: due, tx: item });
    return out;
  }

  /* ------------------------------------------------------------------ models */
  var CODES = {};
  function register(name, code) { CODES[name] = code; }
  // A declaration (checked by the build), its luck table (or null), its code (or the one registered under
  // "<model>@<version>"), and the values of registry figures its state is bound to ({path: value}).
  function model(decl, luck, code, registry) {
    var name = decl.model + "@" + decl.version;
    code = code || CODES[name];
    if (!code) throw fail("SimError", "no code is registered for " + name);
    return { decl: decl, luck: luck || null, code: code, name: name, registry: registry || {},
      lever: function (i) { return find(decl.levers, i); }, scenario: function (i) { return find(decl.scenarios, i); } };
  }
  function leverValues(lv) {
    if (lv.control === "number") { var out = []; for (var v = lv.min; v <= lv.max; v += lv.step) out.push(v); return out; }
    if (lv.control === "yesno") return [0, 1];
    return (lv.options || []).slice();
  }
  function leverAccepts(lv, value) {
    if (lv.control === "number") return isWhole(value) && lv.min <= value && value <= lv.max && (value - lv.min) % lv.step === 0;
    if (lv.control === "yesno") return isWhole(value) && (value === 0 || value === 1);
    var opts = lv.options || [];
    return opts.some(function (o) { return typeof o === typeof value && o === value; }) ||
      (isWhole(value) && opts.some(function (o) { return o === String(value); }));
  }
  // A whole number stored for a select whose option is its digits becomes the option.
  function leverValue(lv, value) {
    if (lv.control === "select" && isWhole(value) && (lv.options || []).indexOf(value) < 0) return String(value);
    return value;
  }
  function assumptionPoints(a) {
    var lo = a.range[0], hi = a.range[1];
    if (lo === hi) return [lo];
    var pts = [];
    for (var v = lo; v <= hi; v += a.step) pts.push(v);
    if (pts.length <= 11) return pts;
    var out = [];
    for (var i = 0; i < 11; i++) out.push(pts[Math.floor(i * (pts.length - 1) / 10)]);
    return out;
  }
  // {lever: value} in force in period t: defaults, then entries at periods <= t in period order (list order within one).
  function decisionsInForce(decl, entries, t) {
    var out = {};
    decl.levers.forEach(function (lv) { out[lv.id] = lv.default; });
    entries.slice().sort(function (a, b) { return a[0] - b[0]; }).forEach(function (e) {
      if (e[0] <= t) out[e[1]] = leverValue(find(decl.levers, e[1]), e[2]);
    });
    return out;
  }
  // values[j] for the smallest j with u * W < range * C_j (W the sum of the weights, C_j of the first j + 1).
  function outcome(u, values, weights, range) {
    var total = sum(weights), c = 0;
    for (var j = 0; j < values.length; j++) {
      c += weights[j];
      if (u * total < range * c) return values[j];
    }
    throw fail("SimError", "the luck value " + u + " is not below the table's range " + range);
  }
  function drawsFor(m, seed, t) {
    var streams = m.decl.streams || [], out = {}, raw = {};
    if (!streams.length) return [out, raw];
    if (seed === 0) throw fail("SimError", "a model with streams runs on a luck pattern of 1 or more");
    streams.forEach(function (s) {
      var k = s.per_period, us = m.luck.values[String(seed)][s.id].slice((t - 1) * k, t * k);
      raw[s.id] = us.slice();
      out[s.id] = us.map(function (u) { return outcome(u, s.distribution.values, s.distribution.weights, m.luck.range); });
    });
    return [out, raw];
  }
  function paramsOf(decl, overrides, typed) {
    var out = {};
    decl.assumptions.forEach(function (a) { out[a.id] = a.value; });
    Object.keys(overrides || {}).forEach(function (k) {
      var a = find(decl.assumptions, k), v = overrides[k];
      if (!a) throw fail("SimError", "no assumption " + repr(k));
      var lo = a.range[0], hi = a.range[1];
      if (!(isWhole(v) && lo <= v && v <= hi && (lo === hi || (v - lo) % a.step === 0)))
        throw fail("SimError", k + " = " + repr(v) + " is outside its range " + repr(a.range) + " or off its steps");
      out[k] = v;
    });
    Object.keys(typed || {}).forEach(function (k) {
      var a = find(decl.assumptions, k), v = typed[k];
      if (!a || a.own !== true) throw fail("SimError", k + " is not a figure the learner may type");
      if (!(isWhole(v) && v >= 0 && v < LIMIT)) throw fail("SimError", k + " = " + repr(v) + ": a typed figure is a whole number from 0");
      out[k] = v;
    });
    return out;
  }
  var CHAPTER_PERIOD = /^(ch[0-9]{2}):([1-9][0-9]{0,3})$/;
  function periodOf(p, exp) {
    if (exp && typeof p === "string") {
      var m = CHAPTER_PERIOD.exec(p), ch = m ? exp.chapter(m[1]) : null;
      if (!ch) throw logError([repr(p) + " names no chapter of this experience"]);
      return ch.offset + parseInt(m[2], 10);
    }
    return p;
  }
  function initialState(m, params, scenario) {
    var state0 = {};
    m.decl.state.forEach(function (x) {
      var v = x.initial;
      if (isObj(v)) {
        if (!own(m.registry, v.registry)) throw fail("SimError", "no value is given for the registry figure " + v.registry);
        v = m.registry[v.registry];
      }
      state0[x.id] = v;
    });
    var state = m.code.initial(copy(state0), copy(params), scenario);
    Object.keys(state0).forEach(function (k) {
      if (state[k] !== state0[k]) throw fail("SimError", "the model's initial state changes the declared opening value of " + k);
    });
    return state;
  }
  function openingOf(decl, state) {
    var opening = {}, floors = { cash: null };
    decl.state.forEach(function (x) {
      if (x.books) {
        opening[x.books] = state[x.id];
        if (x.books === "cash") floors.cash = x.min;
      }
    });
    return [opening, floors];
  }
  function checkInts(x, where) {
    if (typeof x === "number") {
      if (!Number.isInteger(x)) throw fail("SimError", where + ": a fraction (" + x + "); every quantity is a whole number");
      if (Math.abs(x) >= LIMIT) throw fail("SimError", where + ": " + x + " is beyond the size this core computes exactly (2**50)");
    } else if (Array.isArray(x)) x.forEach(function (v, i) { checkInts(v, where + "[" + i + "]"); });
    else if (isObj(x)) Object.keys(x).forEach(function (k) { checkInts(x[k], where + "." + k); });
  }
  function logError(found) { return fail("LogError", "the decision log cannot be replayed:\n  " + found.join("\n  "), found); }

  // A run, from the log's scenario, luck pattern and decisions (a default log when none is given). opts: overrides
  // (assumption values), pattern (another luck pattern), exp (an experience), entries (decisions in the model's
  // periods, in place of the log's), typed (the learner's own figures). An experience is refused without its entries
  // (it runs with its chapters' plans: runExperience, or replay with the experience), and so is a luck pattern asked of
  // a model that has no luck.
  function run(m, log, opts) {
    opts = opts || {};
    var decl = m.decl, entries = opts.entries;
    if (opts.exp && !entries)
      throw fail("SimError", "an experience runs with its chapters' plans as well as the log: use runExperience, or replay with the experience");
    if (opts.pattern !== undefined && opts.pattern !== null && !(decl.streams || []).length)
      throw fail("SimError", m.name + " has no luck, so it has no luck pattern to run on (pattern " + repr(opts.pattern) + " was asked)");
    log = log || defaultLog(m);
    if (!entries) {
      var found = logProblems(m, log, opts.exp);
      if (found.length) throw logError(found);
      entries = log.decisions.map(function (e) { return [periodOf(e[0], opts.exp), e[1], e[2]]; });
    }
    var seed = opts.pattern === undefined || opts.pattern === null ? log.seed : opts.pattern;
    if ((decl.streams || []).length && !(isWhole(seed) && seed >= 1 && seed <= m.luck.patterns))
      throw fail("SimError", "luck pattern " + repr(seed) + " is outside the table's 1 to " + m.luck.patterns);
    var scenario = m.scenario(log.scenario), typed = opts.typed;
    if (typed && Object.keys(typed).length && decl.own_figures !== true) throw fail("SimError", "this model offers no own-figures mode");
    var params = paramsOf(decl, opts.overrides, typed), state = initialState(m, params, scenario);
    var ob = openingOf(decl, state), periods = [];
    for (var t = 1; t <= decl.period.count; t++) {
      var dec = decisionsInForce(decl, entries, t), dr = drawsFor(m, seed, t);
      var res = m.code.step(copy(state), copy(params), copy(dec), copy(dr[0]), t);
      state = res[0];
      var txs = res[1], events = res[2];
      checkInts(state, "period " + t + " state");
      checkInts(txs, "period " + t + " transactions");
      events.forEach(function (e) {
        if (!(isObj(e) && sortedKeys(e).join() === "kind,origin,values" && ["scheduled", "random", "decision"].indexOf(e.origin) >= 0 &&
            typeof e.kind === "string" && isObj(e.values)))
          throw fail("SimError", "period " + t + ": an event is {kind, origin (scheduled, random or decision), values}: " + repr(e));
        checkInts(e.values, "period " + t + " event " + e.kind);
      });
      (state.pending || []).forEach(function (item) {
        if (item.due <= t) throw fail("SimError", "period " + t + ": a scheduled " + item.tx.type + " due in period " + item.due + " was not released");
      });
      periods.push({ t: t, label: decl.period.label.split("{t}").join(String(t)), decisions: dec, draws: dr[0], luck: dr[1],
        transactions: txs, events: events, state: state });
    }
    var checked = check(ob[0], periods.map(function (p) { return p.transactions; }), ob[1]), figures = checked[1];
    if (checked[0].length) throw fail("SimError", "the run breaks invariants of the model:\n  " + checked[0].join("\n  "));
    periods.forEach(function (p, i) {
      var fig = figures.periods[i];
      decl.state.forEach(function (x) {
        var v = p.state[x.id], b = x.books;
        if (!isWhole(v)) throw fail("SimError", "period " + p.t + ": state " + x.id + " is not a whole number");
        var want = !b ? v : b.indexOf("units:") === 0 ? get(fig.units, b.slice(6)) : fig.balances[b];
        if (v !== want) throw fail("SimError", "period " + p.t + ": state " + x.id + " is " + v + ", the transactions leave " + want);
        if (x.min !== null && v < x.min && b !== "cash") throw fail("SimError", "period " + p.t + ": state " + x.id + " is " + v + ", below its floor " + x.min);
      });
    });
    var result = { model: m.name, scenario: log.scenario, seed: seed, params: params, opening: ob[0], periods: periods,
      figures: figures, below_zero: figures.periods.filter(function (f) { return f.lowest !== null && f.lowest.cash < 0; })
        .map(function (f) { return f.t; }) };
    result.outputs = outputsOf(m, params, periods, figures);
    if (typed && Object.keys(typed).length) result.own_figures = true;
    return result;
  }
  function runOwnFigures(m, typed, log) { return run(m, log, { typed: copy(typed) }); }
  // The log of an experience is run as the experience runs it, so a replay gives the figures of the run that wrote it.
  function replay(m, log, exp) {
    if (exp) return api.runExperience(exp, log);
    return run(m, log);
  }

  function outputsOf(m, params, periods, figures) {
    var decl = m.decl, got = m.code.outputs(decl, params, periods, figures), out = {};
    var plain = decl.outputs.filter(function (o) { return !o.ratio; }).map(function (o) { return o.id; });
    if (sortedKeys(got).join() !== plain.slice().sort().join())
      throw fail("SimError", "the model's outputs are " + repr(sortedKeys(got)) + ", the declaration's are " + repr(plain.slice().sort()));
    decl.outputs.forEach(function (o) {
      var v;
      if (o.ratio) {
        var den = got[o.ratio.den];
        out[o.id] = den === 0 ? null : roundHalfAway(got[o.ratio.num] * (o.ratio.per || 1), den);
        return;
      }
      v = got[o.id];
      if (o.unit === "label") { if (typeof v !== "string") throw fail("SimError", "output " + o.id + " is a label (text)"); }
      else if (o.unit === "yesno") { if (v !== 0 && v !== 1) throw fail("SimError", "output " + o.id + " is 1 or 0"); }
      else if (!isWhole(v)) throw fail("SimError", "output " + o.id + " is not a whole number: " + repr(v));
      out[o.id] = v;
    });
    checkInts(out, "outputs");
    return out;
  }

  function fmtMoney(cents) {
    var c = Math.abs(cents), whole = Math.floor(c / 100), rest = c % 100;
    return (cents < 0 ? MINUS : "") + "$" + String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (rest ? "." + (rest < 10 ? "0" : "") + rest : "");
  }
  // The explanation lines of a run: each event whose kind has a template, its placeholders filled.
  function lines(m, result) {
    var ex = m.decl.explain || {}, out = [];
    result.periods.forEach(function (p) {
      p.events.forEach(function (e) {
        if (!own(ex, e.kind)) return;
        var vals = Object.assign({}, e.values, { t: p.t });
        out.push({ t: p.t, kind: e.kind, text: ex[e.kind].replace(/\{([^{}]*)\}/g, function (all, inner) {
          var i = inner.indexOf("|"), name = i < 0 ? inner : inner.slice(0, i), fmt = i < 0 ? "" : inner.slice(i + 1);
          if (!own(vals, name)) throw fail("SimError", "period " + p.t + ": the event " + e.kind + " has no value " + name + " for its explanation");
          return fmt === "money" ? fmtMoney(vals[name]) : String(vals[name]);
        }) });
      });
    });
    return out;
  }

  /* ------------------------------------------------------------------ decision logs */
  var LOG_KEYS = ["model", "scenario", "seed", "luck", "start", "decisions", "updated"];
  function defaultLog(m, scenario, updated, start) {
    scenario = scenario || "default";
    var s = m.scenario(scenario);
    if (!s) throw fail("SimError", "no scenario " + repr(scenario));
    var log = { model: m.name, scenario: scenario, seed: s.seed };
    if (s.seed) log.luck = m.decl.luck;
    log.start = start || "default";
    log.decisions = [];
    log.updated = updated || "2026-12-10";
    return log;
  }
  function validDate(x) {
    var r = typeof x === "string" && /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(x);
    if (!r) return false;
    var y = +r[1], mo = +r[2], d = +r[3], leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return y >= 1 && mo >= 1 && mo <= 12 && d >= 1 && d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  }
  // What stops a stored log from being replayed under this model (empty when it replays).
  function logProblems(m, log, exp) {
    var decl = m.decl, out = [];
    if (!isObj(log)) return ["a log is a JSON object"];
    Object.keys(log).forEach(function (k) { if (LOG_KEYS.indexOf(k) < 0) out.push("unknown key " + repr(k)); });
    ["model", "scenario", "seed", "decisions", "updated"].forEach(function (k) { if (!own(log, k)) out.push("the key " + repr(k) + " is missing"); });
    if (out.length) return out;
    if (log.model !== m.name) out.push("the log is for " + repr(log.model) + ", this model is " + m.name);
    if (!m.scenario(log.scenario)) out.push("no scenario " + repr(log.scenario));
    var seed = log.seed;
    if ((decl.streams || []).length) {
      if (!(isWhole(seed) && seed >= 1 && seed <= m.luck.patterns))
        out.push("the seed " + repr(seed) + " is outside the luck table's patterns 1 to " + m.luck.patterns);
      if (log.luck !== decl.luck) out.push("the log used the luck table " + repr(log.luck) + ", this model uses " + decl.luck);
    } else {
      if (seed !== 0) out.push("a model with no streams has seed 0");
      if (own(log, "luck")) out.push("a model with no streams names no luck table");
    }
    if (!validDate(log.updated)) out.push(repr(log.updated) + " is not a day");
    var start = own(log, "start") ? log.start : "default";
    if (start !== "default" && !(exp && typeof start === "string" && exp.chapter(start)))
      out.push("the log starts at " + repr(start) + ", which is not a chapter of this experience");
    var ds = log.decisions;
    if (!Array.isArray(ds) || ds.length > 200) return out.concat(["`decisions` is a list of at most 200 entries"]);
    ds.forEach(function (e) {
      if (!(Array.isArray(e) && e.length === 3)) { out.push(repr(e) + " is not [period, lever, value]"); return; }
      var p = e[0], lever = e[1], value = e[2], lv = typeof lever === "string" ? m.lever(lever) : null, g;
      if (exp) {
        var r = typeof p === "string" ? CHAPTER_PERIOD.exec(p) : null, ch = r ? exp.chapter(r[1]) : null;
        if (!ch || !(parseInt(r[2], 10) >= 1 && parseInt(r[2], 10) <= ch.periods)) {
          out.push(repr(p) + " is not a chapter of this experience and a period within it");
          return;
        }
        if (ch.levers.indexOf(lever) < 0) { out.push(repr(lever) + " is not open in " + ch.chapter); return; }
        g = ch.offset + parseInt(r[2], 10);
      } else {
        if (!(isWhole(p) && p >= 1 && p <= decl.period.count)) { out.push(repr(p) + " is not a period from 1 to " + decl.period.count); return; }
        g = p;
      }
      if (!lv) { out.push("no lever " + repr(lever)); return; }
      if (!leverAccepts(lv, value)) out.push(lever + " = " + repr(value) + " is outside its range or options");
      if (lv.when === "start" && g !== 1) out.push(lever + " is chosen at the start, not in period " + str(p));
    });
    return out;
  }
  // The shortest log that gives the chosen values ({period: {lever: value}}).
  function minimalLog(m, chosen, scenario, updated) {
    var log = defaultLog(m, scenario, updated), entries = [];
    for (var t = 1; t <= m.decl.period.count; t++) {
      var now = decisionsInForce(m.decl, entries, t), at = chosen[t] || {};
      sortedKeys(at).forEach(function (lever) {
        if (now[lever] !== leverValue(m.lever(lever), at[lever])) {
          if (m.lever(lever).when === "start" && t !== 1) throw fail("SimError", lever + " is chosen at the start, so it cannot change in period " + t);
          entries.push([t, lever, at[lever]]);
        }
      });
    }
    log.decisions = entries;
    return log;
  }

  /* ------------------------------------------------------------------ comparison, sensitivity, luck */
  function compare(m, results) {
    if (results.length < 2 || results.length > 3) throw fail("SimError", "a comparison shows two or three runs");
    if (results.some(function (r) { return r.scenario !== results[0].scenario || r.seed !== results[0].seed || r.model !== results[0].model; }))
      throw fail("SimError", "a comparison is made on one model, scenario and luck pattern");
    return m.decl.outputs.map(function (o) {
      var vals = results.map(function (r) { return r.outputs[o.id]; });
      return { output: o.id, label: o.label, unit: o.unit, values: vals, differences: vals.map(function (v) {
        return o.unit === "label" || v === null || vals[0] === null ? null : v - vals[0];
      }) };
    });
  }
  function keyOutputs(m) { return m.decl.outputs.filter(function (o) { return o.key; }).map(function (o) { return o.id; }); }
  function sensitivity(m, log, assumption) {
    var a = find(m.decl.assumptions, assumption);
    if (!a) throw fail("SimError", "no assumption " + repr(assumption));
    if (a.range[0] === a.range[1]) throw fail("SimError", assumption + " has a single value; it cannot be varied");
    var keys = keyOutputs(m);
    return assumptionPoints(a).map(function (v) {
      var over = {}, outs = {};
      over[assumption] = v;
      var r = run(m, log, { overrides: over });
      keys.forEach(function (k) { outs[k] = r.outputs[k]; });
      return { value: v, outputs: outs };
    });
  }
  function swings(m, log, output) {
    var rows = [];
    m.decl.assumptions.forEach(function (a, i) {
      var lo = a.range[0], hi = a.range[1];
      if (lo === hi) return;
      var at = function (v) { var o = {}; o[a.id] = v; return run(m, log, { overrides: o }).outputs[output]; };
      var l = at(lo), h = at(hi);
      rows.push({ assumption: a.id, low: lo, high: hi, at_low: l, at_high: h, swing: l === null || h === null ? null : Math.abs(h - l), _order: i });
    });
    rows.sort(function (x, y) {
      return ((x.swing === null) - (y.swing === null)) || ((y.swing || 0) - (x.swing || 0)) || (x._order - y._order);
    });
    rows.forEach(function (r) { delete r._order; });
    return rows;
  }
  function otherLuck(m, log) {
    if (!(m.decl.streams || []).length) throw fail("SimError", "a model with no streams has one outcome");
    var keys = keyOutputs(m), values = {}, rows = {};
    keys.forEach(function (k) { values[k] = []; });
    for (var pat = 1; pat <= m.luck.patterns; pat++) {
      var out = run(m, log, { pattern: pat }).outputs;
      keys.forEach(function (k) { values[k].push(out[k]); });
    }
    keys.forEach(function (k) {
      var vs = values[k], d = vs.filter(function (v) { return v !== null; }).sort(function (a, b) { return a - b; });
      rows[k] = !d.length ? null : { lowest: d[0], middle: d[Math.floor((d.length - 1) / 2)], highest: d[d.length - 1],
        patterns: vs.length, undefined: vs.length - d.length };
    });
    return rows;
  }

  /* ------------------------------------------------------------------ versions */
  var LUCK_ID = /^([a-z0-9]+(?:-[a-z0-9]+)*)@([1-9][0-9]*)$/;
  // current; replayed (an earlier version or luck table, every lever still taking its value); or held, its decisions kept.
  function logStatus(m, log, exp) {
    var held = { status: "held", decisions: isObj(log) && own(log, "decisions") ? copy(log.decisions) : [] };
    if (!isObj(log) || typeof log.model !== "string") return held;
    var at = log.model.lastIndexOf("@"), ident = at < 0 ? "" : log.model.slice(0, at), ver = at < 0 ? log.model : log.model.slice(at + 1);
    if (ident !== m.decl.model || !/^[1-9][0-9]*$/.test(ver)) return held;
    if (+ver > m.decl.version) return held;
    var older = Object.assign({}, log, { model: m.name }), luckChanged = false;
    if ((m.decl.streams || []).length && typeof log.luck === "string" && log.luck !== m.decl.luck) {
      var was = LUCK_ID.exec(log.luck), now = LUCK_ID.exec(m.decl.luck);
      if (!was || was[1] !== now[1] || +was[2] > +now[2]) return held;
      older.luck = m.decl.luck;
      luckChanged = true;
    }
    if (logProblems(m, older, exp).length) return held;
    if (+ver === m.decl.version && !luckChanged) return { status: "current" };
    return { status: "replayed", log: older };
  }

  var api = { LIMIT: LIMIT, roundHalfAway: roundHalfAway, divFloor: divFloor, divCeil: divCeil, share: share,
    equalParts: equalParts, breakEvenUnits: breakEvenUnits, TYPES: TYPES, BALANCES: BALANCES, postings: postings,
    balanced: balanced, shapeProblems: shapeProblems, stockProblems: stockProblems, txProblems: txProblems, tx: tx,
    openBooks: openBooks, post: post, statement: statement, check: check, fallDue: fallDue, schedule: schedule,
    register: register, model: model, leverValues: leverValues, leverAccepts: leverAccepts, leverValue: leverValue,
    assumptionPoints: assumptionPoints, decisionsInForce: decisionsInForce, outcome: outcome, drawsFor: drawsFor,
    paramsOf: paramsOf, run: run, replay: replay, runOwnFigures: runOwnFigures, fmtMoney: fmtMoney, lines: lines,
    defaultLog: defaultLog, logProblems: logProblems, minimalLog: minimalLog, compare: compare, sensitivity: sensitivity,
    swings: swings, otherLuck: otherLuck, logStatus: logStatus, repr: repr,
    // helpers the chapter part (simchapters.js) uses
    fail: fail, isObj: isObj, own: own, copy: copy, sortedKeys: sortedKeys, logError: logError, initialState: initialState };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else if (root && root.IBR) root.IBR.sim = api;
})(typeof window !== "undefined" ? window : this);
