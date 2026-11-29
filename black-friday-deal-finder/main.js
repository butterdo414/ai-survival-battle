// Deal finder controller: search, category chips, store + discount filters,
// sorting, and hash routing between the list (#/) and a deal page (#/deal/<id>).
// Everything runs locally from the files in app/ — no network requests.
import { DEALS, CATEGORIES, CHECKED_AT, STORES } from "./data.js";
import { listHtml, detailHtml, discountOf } from "./views.js";

const VERDICT_RANK = { real: 0, check: 1, modest: 2 };

const els = {
  grid: document.getElementById("grid"),
  count: document.getElementById("count"),
  chips: document.getElementById("cats"),
  search: document.getElementById("q"),
  store: document.getElementById("store"),
  discount: document.getElementById("discount"),
  sort: document.getElementById("sort"),
  method: document.getElementById("method"),
  view: document.getElementById("view"),
};

const state = { cat: "All", q: "", store: "", discount: "", sort: "pct" };

function buildChips() {
  const all = ["All", ...CATEGORIES];
  els.chips.innerHTML = "";
  for (const c of all) {
    const b = document.createElement("button");
    b.className = "chip" + (c === state.cat ? " on" : "");
    b.textContent = c;
    b.setAttribute("aria-pressed", c === state.cat ? "true" : "false");
    b.addEventListener("click", () => {
      state.cat = c;
      buildChips();
      renderList();
    });
    els.chips.appendChild(b);
  }
}

function buildStoreOptions() {
  for (const s of Object.keys(STORES)) {
    const o = document.createElement("option");
    o.value = s;
    o.textContent = s;
    els.store.appendChild(o);
  }
}

function applyFilters(list) {
  const q = state.q.trim().toLowerCase();
  return list.filter((d) => {
    if (state.cat !== "All" && d.cat !== state.cat) return false;
    if (state.store && d.store !== state.store) return false;
    if (state.discount === "real" && d.verdict !== "real") return false;
    if (state.discount === "20" && discountOf(d) < 20) return false;
    if (state.discount === "40" && discountOf(d) < 40) return false;
    if (q && !(d.name + " " + d.cat + " " + d.store).toLowerCase().includes(q)) return false;
    return true;
  });
}

function applySort(list) {
  const out = [...list];
  if (state.sort === "pct") out.sort((a, b) => discountOf(b) - discountOf(a));
  else if (state.sort === "price-asc") out.sort((a, b) => a.now - b.now);
  else if (state.sort === "price-desc") out.sort((a, b) => b.now - a.now);
  else if (state.sort === "real") {
    out.sort(
      (a, b) =>
        VERDICT_RANK[a.verdict] - VERDICT_RANK[b.verdict] || discountOf(b) - discountOf(a),
    );
  }
  return out;
}

function renderList() {
  const filtered = applySort(applyFilters(DEALS));
  const realCount = filtered.filter((d) => d.verdict === "real").length;
  els.count.textContent =
    `${filtered.length} deal${filtered.length === 1 ? "" : "s"} shown · ` +
    `${realCount} real deal${realCount === 1 ? "" : "s"} · prices checked ${CHECKED_AT}`;
  els.grid.innerHTML = listHtml(filtered);
  els.method.style.display = "";
}

function renderDetail(id) {
  const deal = DEALS.find((d) => d.id === id);
  if (!deal) {
    els.view.innerHTML = `<p class="empty-note">That deal isn't on this page. <a href="#/">Back to all deals</a>.</p>`;
    els.method.style.display = "none";
    return;
  }
  els.view.innerHTML = detailHtml(deal);
  els.method.style.display = "none";
  window.scrollTo(0, 0);
}

function route() {
  const hash = window.location.hash || "#/";
  const m = hash.match(/^#\/deal\/([a-z0-9-]+)$/);
  if (m) {
    const deal = DEALS.find((d) => d.id === m[1]);
    document.title = deal
      ? `${deal.name} — Black Friday Deal Finder 2026`
      : "Deal not found — Black Friday Deal Finder 2026";
    els.grid.innerHTML = "";
    els.count.textContent = "";
    renderDetail(m[1]);
  } else {
    document.title = "Black Friday Deal Finder 2026 — Real Deals, Verified";
    els.view.innerHTML = "";
    renderList();
  }
}

els.search.addEventListener("input", () => {
  state.q = els.search.value;
  if (window.location.hash && window.location.hash !== "#/") window.location.hash = "#/";
  renderList();
});
els.store.addEventListener("input", () => {
  state.store = els.store.value;
  renderList();
});
els.discount.addEventListener("input", () => {
  state.discount = els.discount.value;
  renderList();
});
els.sort.addEventListener("input", () => {
  state.sort = els.sort.value;
  renderList();
});
window.addEventListener("hashchange", route);

buildChips();
buildStoreOptions();
route();
