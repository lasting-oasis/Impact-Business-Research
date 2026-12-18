/* A lesson's simulations and its exercise with the learner's own figures, built by lesson.js (IBR.simview). Served as
   assets/simview.js after simcore.js and practice.js, only on a lesson that has one. Nothing typed here is stored. */
(function () {
  "use strict";
  var IBR = window.IBR;
  if (!IBR || !IBR.store || !IBR.RUN || !IBR.practice) return;    // a file before this did not run: lesson.js then starts nothing
  var $ = IBR.dom.$, $all = IBR.dom.$all, on = IBR.dom.on, show = IBR.dom.show, now = IBR.store.now, RUN = IBR.RUN,
    fmtMoney = IBR.fmtMoney, goalHolds = IBR.goalHolds, parseMoney = IBR.parseMoney, parseNumber = IBR.practice.parseNumber;

  function fmtOut(kind, v) {
    if (kind === "money") return fmtMoney(v);
    if (kind === "flag") return v ? "Yes" : "No";
    if (kind === "count") return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return String(v);
  }

  /* -- simulations */
  function Sim(ctx, el) {
    var id = el.getAttribute("data-item"), spec = ctx.data.items[id];
    var m = ctx.data.models[spec.model], fieldset = $(".sim-levers", el);
    var kinds = m.outputs;
    var s = { id: id, spec: spec, unlocked: false, last: null };
    var decl = {};
    m.levers.forEach(function (l) { decl[l.id] = l; });
    function reached(L, tid) { return !!ctx.liveRec(L.tasks, tid); }

    function readLevers() {
      var vals = {}, ok = true;
      $all("[data-lever]", el).forEach(function (c) {
        var lid = c.getAttribute("data-lever"), d = decl[lid], err = $("#" + c.id + "-e"), v;
        if (d.control === "yesno") v = c.checked ? 1 : 0;
        else if (d.control === "select") v = c.value;
        else {
          var n = parseNumber(c.value);
          if (n === null || n < d.min || n > d.max) {
            ok = false;
            if (err) { err.textContent = "Use un número de " + fmtMoney(d.min * 100) + " to " + fmtMoney(d.max * 100) + "."; err.hidden = false; }
            c.setAttribute("aria-invalid", "true");
            return;
          }
          v = n;
        }
        if (err) { err.hidden = true; err.textContent = ""; }
        c.removeAttribute("aria-invalid");
        vals[lid] = v;
      });
      return ok ? vals : null;
    }
    function paint(out) {
      $all("[data-out]", el).forEach(function (d) { d.textContent = fmtOut(d.getAttribute("data-kind"), out[d.getAttribute("data-out")]); });
    }
    function summary() {
      if (!s.last) return;
      var parts = [];
      $all(".sim-out.key", el).forEach(function (r) { parts.push($("dt", r).textContent + ": " + $("dd", r).textContent + "."); });
      if (s.last.below_zero) parts.push("El saldo es menor que cero.");
      $(".sim-summary", el).textContent = parts.join(" ");
    }
    // The prediction is set beside what the model shows once the levers have been in the setting its `observe_when`
    // goal names (at least once, remembered), not when some other task happens to be reached.
    s.observed = function () {
      var pv = ctx.views[spec.predict], p = pv && ctx.itemRec(spec.predict);
      if (!pv || !ctx.predictedOf(pv, p) || !pv.spec.observed) return;
      if (!p.seen && s.unlocked && s.last && pv.spec.observe_when && goalHolds(pv.spec.observe_when, kinds, s.values, s.last)) {
        ctx.mutate(function (L2) { var q = ctx.workRec(L2, spec.predict); if (q && q.h === pv.hash) q.seen = now(); });
        p = ctx.itemRec(spec.predict);
      }
      if (!p || !p.seen) return;
      var line = $(".p-observed", pv.el);
      if (!line) { line = document.createElement("p"); line.className = "p-observed"; pv.detail.parentNode.insertBefore(line, pv.detail.nextSibling); }
      line.innerHTML = "Usted predijo que " + pv.spec.bare[p.predicted] + ". In the model: " + pv.spec.observed + ".";
    };
    function tasks() {
      var L = ctx.record();
      spec.order.forEach(function (tid) {
        var li = $('[data-task="' + tid + '"]', el), st = $("[data-task-status]", li), had = reached(L, tid);
        if (!had && s.unlocked && s.last && goalHolds(spec.tasks[tid].goal, kinds, s.values, s.last)) {
          ctx.mutate(function (L2) { ctx.put(L2.tasks, tid, { h: ctx.data.hashes[tid], at: now() }); });
          had = true;
          $(".p-sim-live", el).textContent = "Tarea lograda: " + $("p", li).textContent;
          ctx.render();
        }
        st.textContent = had ? "Lograda" : "Aún no lograda";
        li.className = "p-task" + (had ? " reached" : "");
        show($(".p-task-success", li), had);
      });
      s.observed();
    }
    // Outputs follow every keystroke; tasks are checked only when a value is committed (Enter, leaving the box, a spinner,
    // a checkbox, a menu), so typing "3200" cannot reach a goal at "3", "32" or "320".
    s.update = function (commit) {
      var vals = readLevers();
      if (!vals) return;
      s.values = vals; s.last = RUN[spec.model](m.params, vals);
      paint(s.last);
      if (commit === true) tasks();
    };
    s.unlock = function () {
      s.unlocked = true; fieldset.disabled = false; show($("[data-locked]", el), false);
      s.update(true);
    };
    function defaults() {
      $all("[data-lever]", el).forEach(function (c) {
        var d = decl[c.getAttribute("data-lever")];
        if (d.control === "yesno") c.checked = !!d.default; else c.value = String(d.default);
      });
    }
    s.reset = function () {
      defaults();
      s.update(true); summary();
    };
    $all("[data-lever]", el).forEach(function (c) { on(c, "input", function () { s.update(false); }); on(c, "change", function () { s.update(true); summary(); }); });
    on($(".sim-reset", el), "click", function () { s.reset(); });
    s.refresh = function (dropped) {
      s.unlocked = false; fieldset.disabled = true; show($("[data-locked]", el), true);
      defaults();
      s.last = null; s.values = null;
      var pv = ctx.views[spec.predict], p = pv ? ctx.predictedOf(pv, ctx.itemRec(spec.predict)) : null;
      var base = {};
      m.levers.forEach(function (l) { base[l.id] = l.default; });
      paint(RUN[spec.model](m.params, base));
      $(".sim-summary", el).textContent = "";
      spec.order.forEach(function (tid) {
        var li = $('[data-task="' + tid + '"]', el);
        show($(".p-stale", li), !!(dropped && dropped.ids[tid]));
      });
      if (p) s.unlock(); else tasks();
    };
    return s;
  }

  /* -- the exercise with the learner's own figures (a transfer, or a worksheet with a computed model): nothing typed
     is ever stored */
  function Worksheet(ctx, el) {
    var id = el.getAttribute("data-item"), hash = el.getAttribute("data-hash"), spec = ctx.data.items[id];
    var t = { id: id }, fb = $(".tr-feedback", el), timer = null;
    var lines = $all(".tr-line", el), addBtn = $(".tr-add", el);
    function field(k) { return $('[data-tr="' + k + '"]', el); }
    function out(k, c) { var d = $('[data-tr-out="' + k + '"]', el); if (d) d.textContent = fmtMoney(c); }
    function compute() {
      var p = parseMoney(field("profit").value), a = parseMoney(field("start").value), b = parseMoney(field("end").value);
      var ls = [], problems = [], zero = [];
      lines.forEach(function (li, n) {
        if (li.hidden) return;
        var raw = $("[data-line-amount]", li).value;
        if (!raw.trim()) return;
        var c = parseMoney(raw);
        if (c === null || c < 0) { problems.push("Line " + (n + 1) + ": escriba un monto como 320 o 320.50 y elija una dirección."); return; }
        if (c === 0) zero.push(n + 1);
        ls.push({ amount: c, dir: $("[data-line-dir]", li).value });
      });
      if (p === null || a === null || b === null) {
        out("difference", 0); out("explained", 0); out("remainder", 0);
        return { html: "<p>Fill in the profit and the two bank balances to begin.</p>" + problems.map(function (x) { return "<p>" + x + "</p>"; }).join("") };
      }
      var r = IBR.reconcile(p, a, b, ls);
      out("difference", r.difference); out("explained", r.explained); out("remainder", r.remainder);
      var html = problems.map(function (x) { return "<p>" + x + "</p>"; }).join("");
      if (Math.abs(r.difference) < 100) {
        return { html: html + "<p>Your profit and the change in your bank balance are the same, to within a dollar, so there is nothing to explain and nothing is recorded. If you expected a difference, check your figures.</p>" };
      }
      if (zero.length) {
        html += "<p>" + (zero.length === 1 ? "Line " + zero[0] + " has" : "Lines " + zero.join(", ") + " have") +
          " un monto de cero, que no explica nada. Quite " + (zero.length === 1 ? "it" : "them") + " or type the amount; nothing is recorded until then.</p>";
      }
      if (r.recordable && !problems.length) {
        return { balanced: true, html: html + "<p>" + (spec.success_prefixed ? "" : "<strong>Balanced.</strong> ") + spec.success +
          "</p><p>This browser remembers only that a month balanced, not your figures.</p>" };
      }
      if (r.balanced) return { html: html };
      return { html: html + "<p><strong>Not balanced:</strong> " + fmtMoney(Math.abs(r.remainder)) + " sigue sin explicarse" +
        (r.remainder > 0 ? " (el efectivo es menor de lo que explican sus líneas)." : " (el efectivo es mayor de lo que explican sus líneas).") + "</p><p>" + spec.unbalanced + "</p>" };
    }
    function run() {
      var res = compute();
      fb.innerHTML = res.html;
      if (res.balanced) {
        var L = ctx.record();
        if (!ctx.liveRec(L.transfer, id)) { ctx.mutate(function (L2) { ctx.put(L2.transfer, id, { h: hash, at: now() }); }); ctx.render(); }
      }
    }
    function later() { clearTimeout(timer); timer = setTimeout(run, 500); }
    $all("input,select", el).forEach(function (c) { on(c, "input", later); on(c, "change", later); });
    on(addBtn, "click", function () {
      var next = lines.filter(function (l) { return l.hidden; })[0];
      if (!next) return;
      next.hidden = false;
      $("input", next).focus();
      if (!lines.some(function (l) { return l.hidden; })) addBtn.disabled = true;
    });
    t.refresh = function (dropped) {
      $all("input,textarea", el).forEach(function (i) { i.value = ""; });
      lines.forEach(function (l, n) { l.hidden = n >= 3; });
      if (addBtn) addBtn.disabled = false;
      out("difference", 0); out("explained", 0); out("remainder", 0);
      var L = ctx.record(), rec = ctx.liveRec(L.transfer, id);
      if (fb) {      // a stored value reaches the page as text only
        fb.textContent = "";
        if (rec) {
          var p = document.createElement("p");
          p.textContent = "Usted cuadró su propio mes el " + IBR.store.niceDate(rec.at) + ". Only that fact is remembered here, not your figures. Type new figures to try another month.";
          fb.appendChild(p);
        }
      }
    };
    return t;
  }

  IBR.simview = { Sim: Sim, Worksheet: Worksheet };
})();
