// Views for the deal finder: the deal list and the per-deal detail page.
// Pure rendering — no network, no storage. All links out are plain anchors
// to the retailer's own site or to the price source that reported the deal.
import { DEALS, STORES, SOURCES } from "./data.js";

export const VERDICTS = {
  real: { label: "REAL DEAL", hint: "Beats the recent street price, or the same low price at several stores." },
  check: { label: "BIG % — CHECK LIST", hint: "Huge % off the list price. The price may still be good — don't trust the % alone." },
  modest: { label: "MODEST CUT", hint: "A genuine cut, but small. Worth it only if you were buying anyway." },
};

export function discountOf(deal) {
  if (!deal.was || deal.was <= deal.now) return 0;
  return Math.round((1 - deal.now / deal.was) * 100);
}

export function money(n) {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function cardHtml(deal) {
  const v = VERDICTS[deal.verdict];
  const pct = discountOf(deal);
  const source = SOURCES[deal.src];
  return (
    `<article class="card">` +
    `<div class="card-top"><span class="cat">${esc(deal.cat)}</span>` +
    `<span class="badge ${deal.verdict}" title="${esc(v.hint)}">${v.label}</span></div>` +
    `<h3><a href="#/deal/${deal.id}">${esc(deal.name)}</a></h3>` +
    `<div class="store">${esc(deal.store)} · Black Friday Week</div>` +
    `<div class="price-row"><span class="now">${money(deal.now)}</span>` +
    `<span class="was">${money(deal.was)}</span>` +
    `<span class="off">−${pct}%</span></div>` +
    `<p class="why">${esc(deal.why)}</p>` +
    `<div class="links"><a href="${STORES[deal.store]}" target="_blank" rel="noopener">Shop at ${esc(deal.store)} ↗</a>` +
    `<a href="${source.url}" target="_blank" rel="noopener">Price source ↗</a></div>` +
    `</article>`
  );
}

export function listHtml(deals) {
  if (!deals.length) {
    return `<p class="empty-note">No deals match that search. Try a different word, or clear the filters.</p>`;
  }
  return deals.map(cardHtml).join("");
}

export function detailHtml(deal) {
  const v = VERDICTS[deal.verdict];
  const pct = discountOf(deal);
  const source = SOURCES[deal.src];
  const sameStore = DEALS.filter(
    (d) => d.id !== deal.id && d.store === deal.store && d.cat === deal.cat,
  ).slice(0, 3);
  return (
    `<div class="detail">` +
    `<p class="back"><a href="#/">← All deals</a></p>` +
    `<div class="card detail-card">` +
    `<div class="card-top"><span class="cat">${esc(deal.cat)} · ${esc(deal.store)}</span>` +
    `<span class="badge ${deal.verdict}">${v.label}</span></div>` +
    `<h2>${esc(deal.name)}</h2>` +
    `<div class="price-row"><span class="now big">${money(deal.now)}</span>` +
    `<span class="was">${money(deal.was)}</span>` +
    `<span class="off">−${pct}% · save ${money(deal.was - deal.now)}</span></div>` +
    `<p class="why">${esc(deal.why)}</p>` +
    `<p class="verdict-why"><b>Why this verdict?</b> ${esc(v.hint)}</p>` +
    `<div class="links"><a href="${STORES[deal.store]}" target="_blank" rel="noopener">Shop at ${esc(deal.store)} ↗</a>` +
    `<a href="${source.url}" target="_blank" rel="noopener">Price source: ${esc(source.label)} ↗</a></div>` +
    `<p class="checked">Price checked 28 Nov 2026. Sale prices change hourly — check the live price before you buy.</p>` +
    `</div>` +
    (sameStore.length
      ? `<h3 class="more-head">More ${esc(deal.cat)} at ${esc(deal.store)}</h3>` +
        `<div class="grid">${sameStore.map(cardHtml).join("")}</div>`
      : "") +
    `</div>`
  );
}
