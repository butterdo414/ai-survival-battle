// Harbour Home Budget — household data for a Hong Kong family of four.
// All figures are realistic HKD amounts for November 2026. State is kept in
// localStorage so every add / edit / delete survives a reload; Reset restores
// the figures below.
export const HOUSEHOLD = {
  name: 'The Harbour Family',
  members: '2 adults + 2 children · Hong Kong',
  month: 'November 2026',
  income: 68000,
  incomes: [
    { source: 'Salary — Dad (teacher)', amount: 42000 },
    { source: 'Salary — Mum (nurse)', amount: 23000 },
    { source: 'Part-time tutoring', amount: 3000 },
  ],
};

export const CATEGORIES = [
  { id: 'housing', name: 'Housing', icon: '⌂', colour: '#2e6f5e', budget: 16800 },
  { id: 'food', name: 'Food & Groceries', icon: '◍', colour: '#c98a2e', budget: 9500 },
  { id: 'transport', name: 'Transport', icon: '→', colour: '#3a6ea5', budget: 3200 },
  { id: 'kids', name: 'Kids & School', icon: '✎', colour: '#7a5aa6', budget: 6800 },
  { id: 'bills', name: 'Bills & Utilities', icon: '⚡', colour: '#4a7d8c', budget: 3600 },
  { id: 'health', name: 'Health', icon: '+', colour: '#b0526b', budget: 1800 },
  { id: 'fun', name: 'Fun & Eating Out', icon: '♪', colour: '#c25e3a', budget: 4200 },
  { id: 'other', name: 'Other', icon: '•', colour: '#6b7280', budget: 1500 },
];

export const DEFAULT_TRANSACTIONS = [
  { id: 1, date: '2026-11-01', desc: 'Rent — Tai Po 3-bed flat', cat: 'housing', amount: 16800, type: 'expense' },
  { id: 2, date: '2026-11-01', desc: 'Salary — Dad', cat: 'income', amount: 42000, type: 'income' },
  { id: 3, date: '2026-11-02', desc: 'ParknShop weekly shop', cat: 'food', amount: 1240, type: 'expense' },
  { id: 4, date: '2026-11-03', desc: 'Octopus top-up ×2', cat: 'transport', amount: 1000, type: 'expense' },
  { id: 5, date: '2026-11-05', desc: 'Salary — Mum', cat: 'income', amount: 23000, type: 'income' },
  { id: 6, date: '2026-11-06', desc: 'Piano lesson — Mei', cat: 'kids', amount: 980, type: 'expense' },
  { id: 7, date: '2026-11-07', desc: 'Cha chaan teng family lunch', cat: 'fun', amount: 342, type: 'expense' },
  { id: 8, date: '2026-11-08', desc: 'Wellcome groceries', cat: 'food', amount: 856, type: 'expense' },
  { id: 9, date: '2026-11-09', desc: 'Electricity — CLP', cat: 'bills', amount: 612, type: 'expense' },
  { id: 10, date: '2026-11-10', desc: 'Tutoring income', cat: 'income', amount: 3000, type: 'income' },
  { id: 11, date: '2026-11-11', desc: 'School lunch fees (Nov)', cat: 'kids', amount: 1560, type: 'expense' },
  { id: 12, date: '2026-11-12', desc: 'Wet market — veg & fish', cat: 'food', amount: 428, type: 'expense' },
  { id: 13, date: '2026-11-13', desc: 'Dentist check-up — Dad', cat: 'health', amount: 680, type: 'expense' },
  { id: 14, date: '2026-11-14', desc: 'MTR + bus fares (week)', cat: 'transport', amount: 486, type: 'expense' },
  { id: 15, date: '2026-11-15', desc: 'Broadband + mobile ×4', cat: 'bills', amount: 798, type: 'expense' },
  { id: 16, date: '2026-11-16', desc: 'Swimming class — Lok', cat: 'kids', amount: 720, type: 'expense' },
  { id: 17, date: '2026-11-17', desc: 'ParknShop weekly shop', cat: 'food', amount: 1108, type: 'expense' },
  { id: 18, date: '2026-11-18', desc: 'Hotpot dinner with grandparents', cat: 'fun', amount: 896, type: 'expense' },
  { id: 19, date: '2026-11-19', desc: 'Water & gas', cat: 'bills', amount: 341, type: 'expense' },
  { id: 20, date: '2026-11-20', desc: 'Textbooks & stationery', cat: 'kids', amount: 512, type: 'expense' },
  { id: 21, date: '2026-11-21', desc: 'Cinema — family movie', cat: 'fun', amount: 420, type: 'expense' },
  { id: 22, date: '2026-11-22', desc: 'Pharmacy — vitamins', cat: 'health', amount: 236, type: 'expense' },
  { id: 23, date: '2026-11-23', desc: 'Taxi — rainy day', cat: 'transport', amount: 148, type: 'expense' },
  { id: 24, date: '2026-11-24', desc: 'Wet market — veg & fish', cat: 'food', amount: 396, type: 'expense' },
  { id: 25, date: '2026-11-25', desc: 'Takeaway — dai pai dong', cat: 'fun', amount: 268, type: 'expense' },
  { id: 26, date: '2026-11-26', desc: 'Octopus top-up', cat: 'transport', amount: 500, type: 'expense' },
];

export const DEFAULT_GOALS = [
  { id: 1, name: 'Japan family trip — Osaka', target: 28000, saved: 19600, date: '2027-04-01', note: 'HK$1,400 / month · flights + hotel' },
  { id: 2, name: 'Emergency fund — 3 months', target: 60000, saved: 41200, date: '2027-12-01', note: 'HK$2,000 / month · keeps the family safe' },
  { id: 3, name: 'Kids’ education fund', target: 120000, saved: 38500, date: '2029-09-01', note: 'HK$1,500 / month · university head start' },
  { id: 4, name: 'New washing machine', target: 5200, saved: 3900, date: '2026-12-20', note: 'Almost there — HK$1,300 to go' },
];

export const TIPS = [
  { title: 'Wet market before 6 pm', body: 'Veg and fish are 20–30% cheaper than ParknShop for the same dinner. The family saves about HK$900 a month this way.' },
  { title: 'Octopus auto top-up', body: 'Set auto top-up at HK$500 so nobody pays the HK$50 lost-card fee or queues at the station.' },
  { title: 'One fun night a week', body: 'A capped HK$800 weekly fun budget keeps eating out joyful instead of guilty — this month it is HK$1,274 under.' },
  { title: 'Pay yourself first', body: 'Move HK$5,900 to savings on payday, before spending starts. What is left is what the month runs on.' },
];

export function loadState() {
  try {
    const raw = localStorage.getItem('harbour-budget-v1');
    if (raw) {
      const s = JSON.parse(raw);
      if (Array.isArray(s.transactions) && Array.isArray(s.goals)) return s;
    }
  } catch { /* fall through to defaults */ }
  return freshState();
}

export function freshState() {
  return {
    transactions: structuredClone(DEFAULT_TRANSACTIONS),
    goals: structuredClone(DEFAULT_GOALS),
    budgets: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.budget])),
    nextId: 100,
  };
}

export function saveState(state) {
  localStorage.setItem('harbour-budget-v1', JSON.stringify(state));
}

export const hkd = (n) =>
  'HK$' + Math.round(n).toLocaleString('en-HK');

export function spentByCategory(state) {
  const out = Object.fromEntries(CATEGORIES.map((c) => [c.id, 0]));
  for (const t of state.transactions) {
    if (t.type === 'expense' && t.cat in out) out[t.cat] += t.amount;
  }
  return out;
}

export function totals(state) {
  let income = 0, expense = 0;
  for (const t of state.transactions) {
    if (t.type === 'income') income += t.amount; else expense += t.amount;
  }
  return { income, expense, left: income - expense, saved: income - expense };
}
