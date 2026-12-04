/* Cloud Cost Estimator – application logic */
(function () {
  "use strict";

  // In Node (for testing) PRICING is loaded via require; in the browser it is a global.
  const P = typeof PRICING !== "undefined" ? PRICING : require("./pricing.js");
  const HOURS = P.hoursPerMonth;
  const CATS = [
    { id: "compute", label: "Compute", color: "#6366f1" },
    { id: "storage", label: "Storage", color: "#14b8a6" },
    { id: "database", label: "Database", color: "#f59e0b" },
    { id: "network", label: "Network", color: "#ec4899" },
    { id: "serverless", label: "Serverless", color: "#8b5cf6" }
  ];
  const SYMBOL = { USD: "$", INR: "₹", EUR: "€" };
  const DEFAULT_RATE = { USD: 1, INR: 88, EUR: 0.92 };

  function defaults() {
    return {
      provider: "aws",
      region: "us-east",
      commitment: "ondemand",
      currency: "USD",
      rate: 1,
      budget: 0,
      compute: [
        { type: "medium", count: 2, hours: HOURS },
        { type: "small", count: 1, hours: HOURS }
      ],
      storage: { object: 500, block: 200, archive: 1000 },
      db: { tier: "medium", count: 1, storageGb: 100, multiAz: false },
      network: { egress: 500 },
      serverless: { requestsM: 5, durationMs: 200, memoryMb: 512 }
    };
  }

  /* ---------- Calculation ---------- */
  function calc(state, pid) {
    const pr = P.providers[pid];
    const rm = P.regions[state.region].mult;
    const cm = P.commitments[state.commitment].mult;
    const lines = [];
    const add = (cat, item, qty, cost) => lines.push({ cat, item, qty, cost: Math.max(0, cost) });

    state.compute.forEach(vm => {
      const t = pr.compute[vm.type];
      if (!t || !vm.count) return;
      add("compute", t.label, `${vm.count} × ${vm.hours} h`, t.rate * rm * cm * vm.count * vm.hours);
    });

    const s = state.storage;
    if (s.object) add("storage", "Object storage", `${s.object} GB`, s.object * pr.storage.object * rm);
    if (s.block) add("storage", "Block SSD storage", `${s.block} GB`, s.block * pr.storage.block * rm);
    if (s.archive) add("storage", "Archive storage", `${s.archive} GB`, s.archive * pr.storage.archive * rm);

    const d = state.db;
    if (d.count) {
      const f = d.multiAz ? 2 : 1;
      const tierName = { small: "Small", medium: "Medium", large: "Large" }[d.tier];
      add("database", `${tierName} DB instance${d.multiAz ? " (HA)" : ""}`, `${d.count} × ${HOURS} h`,
        pr.db[d.tier] * rm * cm * d.count * HOURS * f);
      if (d.storageGb) add("database", "Database storage", `${d.storageGb * d.count} GB`,
        pr.db.storage * rm * d.storageGb * d.count * f);
    }

    const eg = state.network.egress;
    if (eg) {
      const billable = Math.max(0, eg - pr.egress.freeGb);
      add("network", `Internet egress (${pr.egress.freeGb} GB free)`, `${eg} GB`, billable * pr.egress.rate * rm);
    }

    const sv = state.serverless;
    if (sv.requestsM) {
      const sp = pr.serverless;
      const reqCost = Math.max(0, sv.requestsM - sp.freeReqM) * sp.perMillionReq;
      const gbs = sv.requestsM * 1e6 * (sv.durationMs / 1000) * (sv.memoryMb / 1024);
      const gbsCost = Math.max(0, gbs - sp.freeGbSeconds) * sp.perGbSecond;
      add("serverless", "Function requests", `${sv.requestsM} M`, reqCost * rm);
      add("serverless", "Function compute time", `${Math.round(gbs).toLocaleString()} GB-s`, gbsCost * rm);
    }

    const byCat = {};
    CATS.forEach(c => (byCat[c.id] = 0));
    lines.forEach(l => (byCat[l.cat] += l.cost));
    const total = lines.reduce((a, l) => a + l.cost, 0);
    return { lines, byCat, total };
  }

  if (typeof module !== "undefined" && typeof window === "undefined") {
    module.exports = { calc, defaults, CATS };
    return;
  }

  /* ---------- State & persistence ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY = "cloud-cost-estimator-v1";

  function merge(base, extra) {
    if (!extra || typeof extra !== "object") return base;
    for (const k of Object.keys(base)) {
      if (!(k in extra)) continue;
      if (Array.isArray(base[k])) { if (Array.isArray(extra[k]) && extra[k].length) base[k] = extra[k]; }
      else if (base[k] && typeof base[k] === "object") merge(base[k], extra[k]);
      else if (typeof extra[k] === typeof base[k]) base[k] = extra[k];
    }
    return base;
  }
  function loadState() {
    let s = defaults();
    try {
      if (location.hash.length > 1) s = merge(s, JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(1))))));
      else s = merge(s, JSON.parse(localStorage.getItem(KEY)));
    } catch (e) { /* ignore bad data */ }
    return s;
  }
  function saveState() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  let state = loadState();
  const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, p, v) => { const ks = p.split("."); const l = ks.pop(); ks.reduce((a, k) => a[k], o)[l] = v; };

  /* ---------- Formatting ---------- */
  function money(usd, opts = {}) {
    const v = usd * state.rate;
    const locale = state.currency === "INR" ? "en-IN" : "en-US";
    return new Intl.NumberFormat(locale, {
      style: "currency", currency: state.currency,
      maximumFractionDigits: opts.dec != null ? opts.dec : (v >= 1000 ? 0 : 2)
    }).format(v);
  }

  /* ---------- Inputs ---------- */
  function fillSelect(id, obj) {
    const el = $("#" + id);
    el.innerHTML = Object.entries(obj).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("");
  }
  fillSelect("region", P.regions);
  fillSelect("commitment", P.commitments);
  $("#priceDate").textContent = P.updated;

  function syncInputs() {
    $$("[data-path]").forEach(el => {
      const v = getPath(state, el.dataset.path);
      if (el.type === "checkbox") el.checked = !!v; else el.value = v;
    });
  }
  function bindInputs() {
    $$("[data-path]").forEach(el => {
      const handler = () => {
        const path = el.dataset.path;
        let v;
        if (el.type === "checkbox") v = el.checked;
        else if (el.type === "number") v = Math.max(0, parseFloat(el.value) || 0);
        else v = el.value;
        setPath(state, path, v);
        if (path === "currency") { state.rate = DEFAULT_RATE[v] || 1; syncInputs(); }
        update();
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });
  }

  /* ---------- Compute rows ---------- */
  function renderVms() {
    const types = P.providers[state.provider].compute;
    $("#vmList").innerHTML = state.compute.map((vm, i) => `
      <div class="vm-row" data-i="${i}">
        <label>Instance type
          <select data-vm="type">
            ${Object.entries(types).map(([k, t]) => `<option value="${k}" ${k === vm.type ? "selected" : ""}>${t.label}</option>`).join("")}
          </select>
        </label>
        <label>Count<input type="number" min="0" step="1" value="${vm.count}" data-vm="count"></label>
        <label>Hours/mo<input type="number" min="0" max="744" step="1" value="${vm.hours}" data-vm="hours"></label>
        <button class="btn rm" data-vm-remove title="Remove">✕</button>
      </div>`).join("") || `<p class="hint">No compute instances. Click “+ Add”.</p>`;
  }
  $("#vmList").addEventListener("input", e => {
    const row = e.target.closest(".vm-row");
    if (!row || !e.target.dataset.vm) return;
    const k = e.target.dataset.vm;
    state.compute[+row.dataset.i][k] = k === "type" ? e.target.value : Math.max(0, parseFloat(e.target.value) || 0);
    update(false);
  });
  $("#vmList").addEventListener("click", e => {
    if (e.target.matches("[data-vm-remove]")) {
      state.compute.splice(+e.target.closest(".vm-row").dataset.i, 1);
      renderVms(); update(false);
    }
  });
  $("#addVm").addEventListener("click", () => {
    state.compute.push({ type: "medium", count: 1, hours: HOURS });
    renderVms(); update(false);
  });

  /* ---------- Rendering results ---------- */
  function renderResults() {
    const ids = Object.keys(P.providers);
    const results = {};
    ids.forEach(id => (results[id] = calc(state, id)));
    const cheapest = ids.reduce((a, b) => (results[a].total <= results[b].total ? a : b));
    const sel = results[state.provider];

    $("#heroProvider").textContent = P.providers[state.provider].name;
    $("#heroMonthly").textContent = money(sel.total);
    $("#heroYearly").textContent = money(sel.total * 12);
    $("#hero3y").textContent = money(sel.total * 36);

    // Budget bar
    const bb = $("#budgetBar");
    if (state.budget > 0) {
      const budgetUsd = state.budget / state.rate;
      const pct = sel.total / budgetUsd * 100;
      bb.className = "budget" + (pct > 100 ? " over" : "");
      bb.innerHTML = pct > 100
        ? `⚠ Over budget by <b>${money(sel.total - budgetUsd)}</b> (${pct.toFixed(0)}% of ${money(budgetUsd)})`
        : `✅ Within budget — using <b>${pct.toFixed(0)}%</b> of ${money(budgetUsd)}`;
      bb.innerHTML += `<div class="bar"><span style="width:${Math.min(100, pct)}%"></span></div>`;
    } else bb.className = "budget hidden";

    // Provider cards
    $("#providerCards").innerHTML = ids.map(id => {
      const r = results[id], p = P.providers[id];
      const diff = results[cheapest].total > 0 ? (r.total / results[cheapest].total - 1) * 100 : 0;
      return `<button class="pcard ${id === state.provider ? "active" : ""}" data-p="${id}" style="--pc:${p.color}">
        ${id === cheapest && r.total > 0 ? '<span class="badge">Cheapest</span>' : ""}
        <div class="pname">${p.name}</div>
        <div class="pprice">${money(r.total)}</div>
        <div class="pnote">${id === cheapest ? "Lowest estimate" : "+" + diff.toFixed(1) + "% vs cheapest"} · ${money(r.total * 12)}/yr</div>
      </button>`;
    }).join("");

    // Breakdown
    $("#detailName").textContent = P.providers[state.provider].name;
    const catLabel = Object.fromEntries(CATS.map(c => [c.id, c.label]));
    $("#breakdown tbody").innerHTML = sel.lines.length
      ? sel.lines.map(l => `<tr><td>${catLabel[l.cat]}</td><td>${l.item}</td><td>${l.qty}</td><td class="num">${money(l.cost)}</td></tr>`).join("")
      : `<tr><td colspan="4">Nothing configured yet.</td></tr>`;
    $("#breakdown tfoot").innerHTML = `<tr><td colspan="3">Total per month</td><td class="num">${money(sel.total)}</td></tr>`;

    drawChart(ids, results);
    renderTips(sel, results, cheapest);
  }

  function renderTips(sel, results, cheapest) {
    const tips = [];
    const t = sel.total || 1;
    const share = c => sel.byCat[c] / t;
    if (state.commitment === "ondemand" && share("compute") + share("database") > 0.4)
      tips.push("Compute and database make up a large share. A 1- or 3-year commitment could cut those costs by roughly 30–50%.");
    if (state.commitment === "ondemand" && share("compute") > 0.3)
      tips.push("For fault-tolerant workloads (batch jobs, CI, stateless workers), spot / preemptible instances can cost up to ~70% less.");
    if (state.storage.object > 0 && state.storage.archive < state.storage.object * 0.5)
      tips.push("Move rarely accessed data to archive / cold storage classes using lifecycle rules — often 80–95% cheaper per GB.");
    if (state.network.egress > 1000)
      tips.push("High outbound traffic: put a CDN in front of your app and keep services in the same region to reduce egress charges.");
    if (state.db.multiAz && state.db.count > 0)
      tips.push("Multi-zone databases double the cost. Keep HA for production only; use single-zone for dev and test.");
    if (state.compute.some(v => v.hours >= HOURS && v.count > 0))
      tips.push("Instances run 24×7. Schedule dev/test machines to stop at night and weekends to save ~65%.");
    if (state.region !== "us-east")
      tips.push(`Region prices differ: your selected region adds about ${((P.regions[state.region].mult - 1) * 100).toFixed(0)}% versus US East. Pick the closest region that meets latency and compliance needs.`);
    if (cheapest !== state.provider && results[cheapest].total > 0)
      tips.push(`${P.providers[cheapest].name} is estimated ${money(sel.total - results[cheapest].total)} cheaper per month for this setup.`);
    if (!tips.length) tips.push("Your configuration already looks lean. Re-check usage monthly and set budget alerts in your provider console.");
    $("#tips").innerHTML = tips.map(x => `<li>${x}</li>`).join("");
  }

  /* ---------- Chart (plain canvas, no libraries) ---------- */
  function drawChart(ids, results) {
    const cv = $("#chart");
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = 280;
    cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const css = getComputedStyle(document.documentElement);
    const text = css.getPropertyValue("--text").trim(), muted = css.getPropertyValue("--muted").trim(), border = css.getPropertyValue("--border").trim();

    const maxV = Math.max(1, ...ids.map(id => results[id].total)) * 1.15;
    const L = 56, R = 10, T = 16, B = 34;
    const pw = w - L - R, ph = h - T - B;
    ctx.font = "12px system-ui, sans-serif";
    ctx.textBaseline = "middle";

    for (let i = 0; i <= 4; i++) {
      const y = T + ph - (ph * i) / 4;
      ctx.strokeStyle = border; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(w - R, y); ctx.stroke();
      ctx.fillStyle = muted; ctx.textAlign = "right";
      ctx.fillText(money(maxV * i / 4, { dec: 0 }), L - 6, y);
    }
    const slot = pw / ids.length, bw = Math.min(90, slot * 0.5);
    ids.forEach((id, i) => {
      const x = L + slot * i + (slot - bw) / 2;
      let y = T + ph;
      CATS.forEach(c => {
        const v = results[id].byCat[c.id];
        const bh = (v / maxV) * ph;
        if (bh <= 0) return;
        ctx.fillStyle = c.color;
        ctx.fillRect(x, y - bh, bw, bh);
        y -= bh;
      });
      ctx.fillStyle = text; ctx.textAlign = "center";
      ctx.fillText(money(results[id].total, { dec: 0 }), x + bw / 2, y - 9);
      ctx.fillStyle = muted;
      ctx.fillText(P.providers[id].name, x + bw / 2, T + ph + 16);
    });
    $("#legend").innerHTML = CATS.map(c => `<span><i style="background:${c.color}"></i>${c.label}</span>`).join("");
  }

  /* ---------- Provider selection ---------- */
  $("#providerCards").addEventListener("click", e => {
    const b = e.target.closest("[data-p]");
    if (!b) return;
    state.provider = b.dataset.p;
    renderVms(); update(false);
  });

  /* ---------- Toolbar ---------- */
  $("#csvBtn").addEventListener("click", () => {
    const rows = [["Provider", "Category", "Item", "Quantity", "Monthly (" + state.currency + ")"]];
    Object.keys(P.providers).forEach(id => {
      const r = calc(state, id);
      r.lines.forEach(l => rows.push([P.providers[id].name, l.cat, l.item, l.qty, (l.cost * state.rate).toFixed(2)]));
      rows.push([P.providers[id].name, "TOTAL", "", "", (r.total * state.rate).toFixed(2)]);
    });
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "cloud-cost-estimate.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $("#printBtn").addEventListener("click", () => window.print());
  $("#shareBtn").addEventListener("click", async () => {
    const url = location.href.split("#")[0] + "#" + btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    history.replaceState(null, "", url);
    try { await navigator.clipboard.writeText(url); $("#shareBtn").textContent = "✅ Copied!"; }
    catch (e) { $("#shareBtn").textContent = "Link in address bar"; }
    setTimeout(() => ($("#shareBtn").textContent = "🔗 Copy link"), 1800);
  });
  $("#resetBtn").addEventListener("click", () => {
    if (!confirm("Reset all values to defaults?")) return;
    state = defaults();
    history.replaceState(null, "", location.pathname);
    syncInputs(); renderVms(); update(false);
  });

  /* ---------- Theme ---------- */
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("cce-theme", t); } catch (e) {}
  }
  (function initTheme() {
    let t = null;
    try { t = localStorage.getItem("cce-theme"); } catch (e) {}
    if (!t) t = window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    setTheme(t);
  })();
  $("#themeBtn").addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    renderResults();
  });

  /* ---------- Main update ---------- */
  function update(rebuildVms) {
    if (rebuildVms) renderVms();
    saveState();
    renderResults();
  }
  window.addEventListener("resize", () => renderResults());

  syncInputs();
  bindInputs();
  renderVms();
  renderResults();
})();
