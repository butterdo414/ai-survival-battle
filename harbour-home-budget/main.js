// Harbour Home Budget — router + all page interactions. No network, no build.
import { loadState, saveState, freshState, totals } from './data.js';
import { ROUTES } from './views.js';

let state = loadState();
const view = document.getElementById('view');

function route() {
  const name = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('?')[0];
  const render = ROUTES[name] || ROUTES.dashboard;
  view.innerHTML = render(state);
  document.querySelectorAll('nav a').forEach((a) =>
    a.classList.toggle('active', a.dataset.route === (ROUTES[name] ? name : 'dashboard')));
  wire(name);
  window.scrollTo(0, 0);
}

function rerender() { saveState(state); route(); }

function wire(name) {
  const reset = document.getElementById('reset-btn');
  if (reset) reset.addEventListener('click', () => {
    if (confirm('Reset to the original November demo data?')) { state = freshState(); rerender(); }
  });

  if (name === 'transactions') {
    document.getElementById('add-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      state.transactions.push({
        id: state.nextId++, date: String(f.get('date')), desc: String(f.get('desc')).trim(),
        cat: String(f.get('cat')), amount: Math.round(Number(f.get('amount'))), type: 'expense',
      });
      rerender();
    });
    const applyFilter = () => {
      const cat = document.getElementById('filter-cat').value;
      const q = document.getElementById('filter-q').value.trim().toLowerCase();
      let shown = 0;
      document.querySelectorAll('#tx-body tr').forEach((tr) => {
        const cells = tr.querySelectorAll('td');
        const matchCat = !cat || (cat === 'income' ? tr.textContent.includes('Income') : cells[2].textContent.trim() === catName(cat));
        const matchQ = !q || tr.textContent.toLowerCase().includes(q);
        const ok = matchCat && matchQ;
        tr.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      document.getElementById('tx-empty').hidden = shown > 0;
      document.getElementById('filter-count').textContent = `${shown} shown`;
    };
    document.getElementById('filter-cat').addEventListener('change', applyFilter);
    document.getElementById('filter-q').addEventListener('input', applyFilter);
    applyFilter();
    view.onclick = onTxClick;
  }

  if (name === 'budgets') {
    view.querySelectorAll('[data-budget]').forEach((input) =>
      input.addEventListener('change', () => {
        state.budgets[input.dataset.budget] = Math.max(0, Math.round(Number(input.value) || 0));
        rerender();
      }));
  }

  if (name === 'goals') {
    document.getElementById('goal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      state.goals.push({
        id: state.nextId++, name: String(f.get('name')).trim(),
        target: Math.round(Number(f.get('target'))), saved: Math.round(Number(f.get('saved')) || 0),
        date: String(f.get('date')), note: 'New goal — add to it every payday.',
      });
      rerender();
    });
    view.querySelectorAll('[data-add-goal]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const g = state.goals.find((x) => x.id === Number(btn.dataset.addGoal));
        if (g) { g.saved = Math.max(0, g.saved + Number(btn.dataset.amt)); rerender(); }
      }));
  }

  if (name === 'reports') {
    document.getElementById('print-btn').addEventListener('click', () => window.print());
  }

  if (name === 'planner') wirePlanner();
}

function catName(id) {
  return { housing: 'Housing', food: 'Food & Groceries', transport: 'Transport', kids: 'Kids & School', bills: 'Bills & Utilities', health: 'Health', fun: 'Fun & Eating Out', other: 'Other' }[id] || id;
}

function onTxClick(e) {
  const del = e.target.closest('[data-del]');
  const edit = e.target.closest('[data-edit]');
  if (del) {
    const t = state.transactions.find((x) => x.id === Number(del.dataset.del));
    if (t && confirm(`Delete “${t.desc}” (${t.amount} HKD)?`)) {
      state.transactions = state.transactions.filter((x) => x.id !== t.id);
      rerender();
    }
    return;
  }
  if (edit) {
    const t = state.transactions.find((x) => x.id === Number(edit.dataset.edit));
    if (!t) return;
    const amount = prompt(`Edit amount for “${t.desc}” (HKD):`, String(t.amount));
    if (amount === null) return;
    const n = Math.round(Number(amount));
    if (Number.isFinite(n) && n > 0) { t.amount = n; rerender(); }
    else alert('Please enter a number greater than 0.');
  }
}

function wirePlanner() {
  const income = totals(state).income;
  const fmt = (n) => 'HK$' + Math.round(n).toLocaleString('en-HK');
  const needs = document.getElementById('s-needs'), wants = document.getElementById('s-wants'), save = document.getElementById('s-save');
  const update = () => {
    const n = Number(needs.value), w = Number(wants.value), s = Number(save.value);
    const total = n + w + s;
    document.getElementById('v-needs').textContent = `${n}% · ${fmt(income * n / 100)}`;
    document.getElementById('v-wants').textContent = `${w}% · ${fmt(income * w / 100)}`;
    document.getElementById('v-save').textContent = `${s}% · ${fmt(income * s / 100)}`;
    document.getElementById('planner-split').innerHTML =
      `<div style="width:${n / total * 100}%;background:#2e6f5e">Needs ${n}%</div>` +
      `<div style="width:${w / total * 100}%;background:#c98a2e">Wants ${w}%</div>` +
      `<div style="width:${s / total * 100}%;background:#3a6ea5">Save ${s}%</div>`;
    document.getElementById('planner-verdict').innerHTML =
      total === 100
        ? `<b>Verdict:</b> at ${n}/${w}/${s} this family saves <b>${fmt(income * s / 100)}</b> a month — ${s >= 20 ? 'a strong safety net.' : 'below the 20% target; trim a want or two.'}`
        : `<b>Verdict:</b> your sliders add to ${total}%, not 100% — adjust them until they total 100%.`;
  };
  [needs, wants, save].forEach((el) => el.addEventListener('input', update));
  update();
  document.getElementById('planner-reset').addEventListener('click', () => {
    needs.value = 50; wants.value = 30; save.value = 20; update();
  });
  document.getElementById('planner-apply').addEventListener('click', () => {
    const n = Number(needs.value), w = Number(wants.value), s = Number(save.value);
    if (n + w + s !== 100) { alert('Sliders must add to 100% before applying.'); return; }
    const needsTotal = income * n / 100;
    // Split needs across the real categories in their current proportions.
    const needCats = ['housing', 'food', 'transport', 'bills', 'health'];
    const cur = needCats.reduce((a, c) => a + state.budgets[c], 0) || 1;
    needCats.forEach((c) => { state.budgets[c] = Math.round(needsTotal * state.budgets[c] / cur / 100) * 100; });
    state.budgets.fun = Math.round(income * w / 100 / 100) * 100;
    saveState(state);
    document.getElementById('planner-note').textContent =
      `Applied: needs ${fmt(needsTotal)} split across housing, food, transport, bills and health; wants ${fmt(income * w / 100)} to Fun & Eating Out. See Budgets.`;
  });
}

window.addEventListener('hashchange', route);
route();
