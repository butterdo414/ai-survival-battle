// Harbour Home Budget — one render function per page. Every page is reached
// by a hash link in the nav; every button and form on every page works.
import { CATEGORIES, HOUSEHOLD, TIPS, hkd, spentByCategory, totals } from './data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const catOf = (id) => CATEGORIES.find((c) => c.id === id) || { name: 'Income', colour: '#2e6f5e', icon: '↓' };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function donutSVG(spent) {
  const total = CATEGORIES.reduce((s, c) => s + spent[c.id], 0) || 1;
  let offset = 25;
  const rings = CATEGORIES.map((c) => {
    const frac = spent[c.id] / total;
    const dash = `${(frac * 100).toFixed(1)} ${(100 - frac * 100).toFixed(1)}`;
    const el = `<circle r="15.915" cx="21" cy="21" fill="none" stroke="${c.colour}" stroke-width="7" stroke-dasharray="${dash}" stroke-dashoffset="${offset.toFixed(1)}"/>`;
    offset -= frac * 100;
    return el;
  }).join('');
  return `<svg viewBox="0 0 42 42" width="170" height="170" role="img" aria-label="Spending by category chart">${rings}<text x="21" y="20" text-anchor="middle" font-size="5.5" font-weight="700" fill="#1d2a26">${hkd(total)}</text><text x="21" y="26" text-anchor="middle" font-size="3.4" fill="#64706b">spent in Nov</text></svg>`;
}

function budgetRows(state, editable) {
  const spent = spentByCategory(state);
  return CATEGORIES.map((c) => {
    const s = spent[c.id], b = state.budgets[c.id], p = pct(s, b), over = s > b;
    const left = b - s;
    return `<div class="budget-row">
      <span class="cat-icon" style="background:${c.colour}">${c.icon}</span>
      <div><b>${c.name}</b> <span style="color:var(--muted);font-size:13px">${hkd(s)} of ${hkd(b)} · ${p}%</span>
        <div class="bar${over ? ' over' : ''}" style="margin-top:6px"><i style="width:${Math.min(p, 100)}%"></i></div>
        <span style="font-size:12px" class="${over ? 'bad' : 'good'}">${over ? hkd(-left) + ' over budget' : hkd(left) + ' left'}</span></div>
      ${editable ? `<label style="font-size:12px;color:var(--muted)">Budget<br><input type="number" min="0" step="100" value="${b}" data-budget="${c.id}" style="width:96px"></label>` : `<b class="num">${hkd(b)}</b>`}
    </div>`;
  }).join('');
}

export function renderDashboard(state) {
  const t = totals(state), spent = spentByCategory(state);
  const budgetTotal = CATEGORIES.reduce((s, c) => s + state.budgets[c.id], 0);
  const spentTotal = t.expense, saveRate = pct(t.left, t.income);
  const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const over = CATEGORIES.filter((c) => spent[c.id] > state.budgets[c.id]);
  return `<h1>Good evening, Harbour Family 👋</h1>
  <p class="lede">${HOUSEHOLD.month} · ${HOUSEHOLD.members} · Every dollar below is real — add a transaction and watch this page move.</p>
  <div class="grid grid-4">
    <div class="card stat"><div class="label">Income</div><div class="value good">${hkd(t.income)}</div><div class="sub">3 sources · payday 1st &amp; 5th</div></div>
    <div class="card stat"><div class="label">Spent so far</div><div class="value">${hkd(spentTotal)}</div><div class="sub">of ${hkd(budgetTotal)} budgeted</div></div>
    <div class="card stat"><div class="label">Left to spend</div><div class="value ${t.left < 0 ? 'bad' : 'good'}">${hkd(t.left)}</div><div class="sub">${saveRate}% of income saved</div></div>
    <div class="card stat"><div class="label">Budget health</div><div class="value ${over.length ? 'warn' : 'good'}">${over.length ? over.length + ' over' : 'On track ✓'}</div><div class="sub">${over.length ? over.map((c) => c.name).join(', ') + ' over budget' : 'All 8 categories inside budget'}</div></div>
  </div>
  <div class="grid grid-2" style="margin-top:16px">
    <div class="card"><h2>Where the money went</h2><div class="donut-wrap">${donutSVG(spent)}
      <ul class="legend">${CATEGORIES.map((c) => `<li><span class="dot" style="background:${c.colour}"></span>${c.name} — <b>${hkd(spent[c.id])}</b></li>`).join('')}</ul></div>
      <p style="margin:12px 0 0"><a href="#/budgets">See all budgets →</a> &nbsp;·&nbsp; <a href="#/reports">Monthly report →</a></p></div>
    <div class="card"><h2>Latest transactions</h2>
      <table><thead><tr><th>Date</th><th>What</th><th class="num">Amount</th></tr></thead><tbody>
      ${recent.map((x) => `<tr><td>${x.date.slice(5)}</td><td>${esc(x.desc)}</td><td class="num ${x.type === 'income' ? 'inc' : 'exp'}">${x.type === 'income' ? '+' : '−'}${hkd(x.amount)}</td></tr>`).join('')}
      </tbody></table>
      <p style="margin:12px 0 0"><a href="#/transactions">All ${state.transactions.length} transactions →</a></p></div>
  </div>
  <div class="grid grid-2" style="margin-top:16px">
    <div class="card"><h2>Money tips for this household</h2>
      ${TIPS.slice(0, 2).map((tip) => `<div class="tip"><b>${tip.title}</b>${tip.body}</div>`).join('')}
      <p style="margin:6px 0 0"><a href="#/planner">Try the 50/30/20 planner →</a></p></div>
    <div class="card"><h2>Quick actions</h2>
      <div class="btn-row"><a href="#/transactions"><button type="button">+ Add transaction</button></a>
      <a href="#/goals"><button type="button" class="ghost">Add to a goal</button></a>
      <button type="button" class="ghost" id="reset-btn">Reset demo data</button></div>
      <p style="color:var(--muted);font-size:13px">Reset restores the original November figures. Your edits are stored only in this browser.</p>
      <p style="font-size:13px">Next payday: <b>1 Dec — HK$42,000</b> · Rent due the same day.</p></div>
  </div>`;
}

export function renderTransactions(state) {
  const cats = CATEGORIES.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  const rows = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).map((x) => {
    const c = x.type === 'income' ? { name: 'Income', colour: '#2e6f5e' } : catOf(x.cat);
    return `<tr><td>${x.date}</td><td>${esc(x.desc)}</td><td><span class="pill" style="background:${c.colour}22;color:${c.colour}">${c.name}</span></td>
      <td class="num ${x.type === 'income' ? 'inc' : 'exp'}">${x.type === 'income' ? '+' : '−'}${hkd(x.amount)}</td>
      <td><button type="button" class="small ghost" data-edit="${x.id}">Edit</button> <button type="button" class="small danger" data-del="${x.id}">Delete</button></td></tr>`;
  }).join('');
  return `<h1>Transactions</h1>
  <p class="lede">${state.transactions.length} entries for November 2026. Filter, add, edit or delete — the Dashboard, Budgets and Reports pages update instantly.</p>
  <div class="card"><h2>Add a transaction</h2>
    <form class="add" id="add-form">
      <input name="date" type="date" value="2026-11-26" required aria-label="Date">
      <input name="desc" type="text" placeholder="What was it? e.g. ParknShop" required maxlength="80" aria-label="Description">
      <select name="cat" aria-label="Category">${cats}</select>
      <input name="amount" type="number" min="1" step="1" placeholder="Amount HK$" required aria-label="Amount in HKD">
      <button type="submit">Add</button>
    </form>
    <div class="toolbar"><label>Show: <select id="filter-cat"><option value="">All categories</option><option value="income">Income only</option>${cats}</select></label>
    <label>Search: <input id="filter-q" type="search" placeholder="e.g. ParknShop" style="width:180px"></label>
    <span id="filter-count" style="color:var(--muted);font-size:13px"></span></div>
    <div style="overflow-x:auto"><table id="tx-table"><thead><tr><th>Date</th><th>What</th><th>Category</th><th class="num">Amount</th><th>Actions</th></tr></thead>
    <tbody id="tx-body">${rows}</tbody></table><div class="empty" id="tx-empty" hidden>No transactions match that filter.</div></div>
  </div>`;
}

export function renderBudgets(state) {
  const spent = spentByCategory(state);
  const budgetTotal = CATEGORIES.reduce((s, c) => s + state.budgets[c.id], 0);
  const spentTotal = CATEGORIES.reduce((s, c) => s + spent[c.id], 0);
  return `<h1>Budgets</h1>
  <p class="lede">November 2026 plan: <b>${hkd(budgetTotal)}</b> budgeted, <b>${hkd(spentTotal)}</b> spent, <b class="${budgetTotal - spentTotal < 0 ? 'bad' : 'good'}">${hkd(budgetTotal - spentTotal)} left</b>. Change any budget below and it saves at once.</p>
  <div class="grid grid-2"><div class="card"><h2>By category</h2>${budgetRows(state, true)}
    <p style="font-size:13px;color:var(--muted)">Tip: housing is 25% of income — under the 30% rule of thumb for Hong Kong rents.</p></div>
  <div class="card"><h2>How the plan is split</h2><div class="donut-wrap">${donutSVG(Object.fromEntries(CATEGORIES.map((c) => [c.id, state.budgets[c.id]])))}
    <ul class="legend">${CATEGORIES.map((c) => `<li><span class="dot" style="background:${c.colour}"></span>${c.name} — <b>${hkd(state.budgets[c.id])}</b> (${pct(state.budgets[c.id], budgetTotal)}%)</li>`).join('')}</ul></div>
    <h3 style="margin-top:16px">Biggest movers this month</h3>
    <p style="font-size:14px">🍜 Food is the biggest variable cost — <b>${hkd(spent.food)}</b> so far, mostly ParknShop and the wet market. Fun &amp; eating out is <b>${hkd(spent.fun)}</b> of ${hkd(state.budgets.fun)}: the family is HK$1,274 under after three hotpot nights.</p>
    <p><a href="#/planner">Rebalance with the 50/30/20 planner →</a></p></div></div>`;
}

export function renderGoals(state) {
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  return `<h1>Savings goals</h1>
  <p class="lede"><b>${hkd(totalSaved)}</b> saved towards <b>${hkd(totalTarget)}</b> across ${state.goals.length} goals — ${pct(totalSaved, totalTarget)}% of the way there.</p>
  <div class="grid grid-2"><div>
  ${state.goals.map((g) => { const p = pct(g.saved, g.target);
    return `<div class="card goal"><div class="goal-head"><h2 style="margin:0">${esc(g.name)}</h2><b>${hkd(g.saved)} / ${hkd(g.target)}</b></div>
    <div class="bar"><i style="width:${Math.min(p, 100)}%;background:var(--green-2)"></i></div>
    <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--muted)"><span>${p}% · ${hkd(g.target - g.saved)} to go</span><span>by ${g.date}</span></div>
    <p style="font-size:13px;color:var(--muted);margin:8px 0 10px">${esc(g.note)}</p>
    <div class="btn-row"><button type="button" class="small" data-add-goal="${g.id}" data-amt="500">+ HK$500</button>
    <button type="button" class="small ghost" data-add-goal="${g.id}" data-amt="1000">+ HK$1,000</button>
    <button type="button" class="small ghost" data-add-goal="${g.id}" data-amt="-500">− HK$500</button></div></div>`; }).join('')}
  </div>
  <div><div class="card"><h2>Start a new goal</h2>
    <form id="goal-form" style="display:grid;gap:8px">
      <input name="name" type="text" placeholder="Goal name, e.g. New sofa" required maxlength="60">
      <input name="target" type="number" min="100" step="100" placeholder="Target amount HK$" required>
      <input name="saved" type="number" min="0" step="100" placeholder="Already saved HK$ (0 if new)" value="0">
      <input name="date" type="date" value="2027-06-01">
      <button type="submit">Create goal</button></form>
    <p style="font-size:13px;color:var(--muted)">A goal works best with a date and a monthly amount. The Japan trip needs HK$1,400 a month from now to April — that is already inside the monthly plan.</p></div>
  <div class="card" style="margin-top:16px"><h2>Why goals first?</h2>
    <p style="font-size:14px">The family moves money to goals on payday, before spending. That one habit is why the emergency fund is 69% full while spending still fits the month.</p>
    <p><a href="#/reports">See the savings trend →</a></p></div></div></div>`;
}

export function renderReports(state) {
  const spent = spentByCategory(state), t = totals(state);
  const months = [
    { m: 'Jul', income: 68000, spent: 51200 }, { m: 'Aug', income: 68000, spent: 53480 },
    { m: 'Sep', income: 69500, spent: 50120 }, { m: 'Oct', income: 68000, spent: 52890 },
    { m: 'Nov', income: t.income, spent: t.expense },
  ];
  const max = Math.max(...months.map((x) => x.spent));
  const top = [...CATEGORIES].sort((a, b) => spent[b.id] - spent[a.id]).slice(0, 3);
  return `<h1>Reports</h1>
  <p class="lede">Five months at a glance. November is not finished yet — figures update as transactions are added.</p>
  <div class="grid grid-3">
    <div class="card stat"><div class="label">Avg monthly saving</div><div class="value good">${hkd(months.reduce((s, x) => s + x.income - x.spent, 0) / months.length)}</div><div class="sub">Jul – Nov 2026</div></div>
    <div class="card stat"><div class="label">Best month</div><div class="value">September</div><div class="sub">Saved ${hkd(19380)} · lowest food spend</div></div>
    <div class="card stat"><div class="label">Top cost</div><div class="value">${top[0].name}</div><div class="sub">${hkd(spent[top[0].id])} in November</div></div>
  </div>
  <div class="grid grid-2" style="margin-top:16px">
    <div class="card"><h2>Spending by month</h2>
      <div class="mini-chart">${months.map((x) => `<div class="col"><i style="height:${Math.round((x.spent / max) * 120)}px"></i><b>${hkd(x.spent)}</b><span>${x.m}</span></div>`).join('')}</div>
      <p style="font-size:13px;color:var(--muted)">Income is steady at HK$68,000; spending wobbles with school terms and festivals. November is tracking HK$2,300 below October.</p></div>
    <div class="card"><h2>Top 3 costs this month</h2>
      ${top.map((c, i) => `<div class="budget-row"><span class="cat-icon" style="background:${c.colour}">${i + 1}</span>
        <div><b>${c.name}</b><div class="bar" style="margin-top:6px"><i style="width:${pct(spent[c.id], t.expense)}%"></i></div></div>
        <b>${hkd(spent[c.id])}</b></div>`).join('')}
      <h3 style="margin-top:14px">What changed vs October</h3>
      <p style="font-size:14px">↓ Food −HK$640 (more wet-market shops) · ↑ Kids +HK$410 (new term fees) · ↓ Transport −HK$180 (MTR student discount).</p></div>
  </div>
  <div class="card" style="margin-top:16px"><h2>November in one paragraph</h2>
    <p style="font-size:15px">The family earned <b>${hkd(t.income)}</b> and spent <b>${hkd(t.expense)}</b>, leaving <b>${hkd(t.left)}</b> — a ${pct(t.left, t.income)}% saving rate. Housing takes the biggest slice (${pct(spent.housing, t.expense)}% of spending), food is second, and every category except transport is inside its budget. If the last four days follow the usual pattern, the month closes about HK$1,800 under budget, and that surplus goes straight to the Japan trip goal.</p>
    <div class="btn-row"><button type="button" id="print-btn">Print this report</button><a href="#/transactions"><button type="button" class="ghost">Review transactions</button></a></div></div>`;
}

export function renderPlanner(state) {
  const income = totals(state).income;
  return `<h1>50/30/20 Planner</h1>
  <p class="lede">The classic split for a household income of <b>${hkd(income)}</b>: 50% needs, 30% wants, 20% savings. Drag the sliders to fit this family — the bars and the verdict update live.</p>
  <div class="card"><h2>Your split</h2>
    <div id="planner-rows">
      <div class="slider-row"><label for="s-needs"><b>Needs</b> — rent, food, bills, transport</label><input id="s-needs" type="range" min="30" max="70" value="50"><b class="num" id="v-needs">50% · ${hkd(income * 0.5)}</b></div>
      <div class="slider-row"><label for="s-wants"><b>Wants</b> — eating out, fun, treats</label><input id="s-wants" type="range" min="10" max="50" value="30"><b class="num" id="v-wants">30% · ${hkd(income * 0.3)}</b></div>
      <div class="slider-row"><label for="s-save"><b>Savings</b> — goals &amp; emergency fund</label><input id="s-save" type="range" min="5" max="40" value="20"><b class="num" id="v-save">20% · ${hkd(income * 0.2)}</b></div>
    </div>
    <div class="split" id="planner-split"><div style="width:50%;background:#2e6f5e">Needs 50%</div><div style="width:30%;background:#c98a2e">Wants 30%</div><div style="width:20%;background:#3a6ea5">Save 20%</div></div>
    <p id="planner-verdict" style="font-size:15px"><b>Verdict:</b> at 50/30/20 this family saves <b>${hkd(income * 0.2)}</b> a month — the Japan trip is funded in 6 months and the emergency fund in 9.</p>
    <div class="btn-row"><button type="button" id="planner-apply">Apply 50/30/20 as my budgets</button><button type="button" class="ghost" id="planner-reset">Back to 50/30/20</button></div>
    <p id="planner-note" style="font-size:13px;color:var(--muted)"></p></div>
  <div class="grid grid-2" style="margin-top:16px">
    <div class="card"><h2>How this family actually splits it</h2>
      <p style="font-size:14px">Needs <b>58%</b> (${hkd(39440)}) — Hong Kong rent pushes needs above 50%, and that is normal here. Wants <b>18%</b> (${hkd(12240)}) — under 30% because fun is capped weekly. Savings <b>24%</b> (${hkd(16320)}) — above 20% because goals are paid first on payday.</p>
      <p style="font-size:14px">The rule is a compass, not a cage: in Hong Kong, 60/20/20 often fits better than 50/30/20.</p></div>
    <div class="card"><h2>Three moves that matter</h2>
      ${TIPS.slice(2).map((tip) => `<div class="tip"><b>${tip.title}</b>${tip.body}</div>`).join('')}
      <p><a href="#/goals">Check the goals this funds →</a></p></div></div>`;
}

export const ROUTES = {
  dashboard: renderDashboard,
  transactions: renderTransactions,
  budgets: renderBudgets,
  goals: renderGoals,
  reports: renderReports,
  planner: renderPlanner,
};
