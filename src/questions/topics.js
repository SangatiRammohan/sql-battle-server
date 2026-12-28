// Five topics share one shape (a main table, a parent table, an events table), so every question pattern works on each.
const P = ['Anil', 'Divya', 'Farhan', 'Meena', 'Kiran', 'Ravi', 'Sita', 'John', 'Zoya', 'Arjun', 'Dev', 'Sameer', 'Rohan', 'Asha', 'Vikram', 'Neha', 'Pooja', 'Imran', 'Lakshmi', 'Suresh', 'Teja', 'Bhavna', 'Gopal', 'Harini', 'Joseph', 'Kavya', 'Manoj', 'Nithya', 'Omkar', 'Priya', 'Rahul', 'Swathi', 'Uma', 'Varun', 'Yash', 'Charan', 'Esha', 'Tarun', 'Chitra', 'Bala'];
export const TOPICS = {
  cricket: {
    E: 'players', ent: 'player', ents: 'players', cat: 'role', cats: ['Batter', 'Bowler', 'Keeper', 'All-rounder'], n1: 'age', n1r: [19, 38, 1], n2: 'runs', n2r: [40, 980, 1], names: P,
    D: 'teams', dim: 'team', dims: 'teams', fk: 'team_id', attr: 'city', dimRows: [['Lions', 'Hyderabad'], ['Kings', 'Chennai'], ['Riders', 'Mumbai'], ['Falcons', 'Delhi'], ['Royals', 'Hyderabad'], ['Tigers', 'Kolkata']],
    V: 'innings', ev: 'innings', evs: 'innings', vfk: 'player_id', day: 'played_on', amt: 'score', amr: [4, 149, 1],
  },
  mart: {
    E: 'products', ent: 'product', ents: 'products', cat: 'category', cats: ['Grocery', 'Dairy', 'Home', 'Snacks'], n1: 'stock', n1r: [5, 60, 1], n2: 'price', n2r: [20, 900, 5],
    names: { Grocery: ['Rice', 'Oil', 'Wheat', 'Sugar', 'Salt', 'Dal', 'Tea', 'Honey'], Dairy: ['Milk', 'Curd', 'Butter', 'Paneer', 'Cheese', 'Ghee', 'Lassi', 'Cream'], Home: ['Soap', 'Mop', 'Broom', 'Bucket', 'Candle', 'Towel', 'Bulb', 'Mug'], Snacks: ['Chips', 'Murukku', 'Biscuit', 'Popcorn', 'Mixture', 'Cake', 'Samosa', 'Peanuts'] },
    D: 'suppliers', dim: 'supplier', dims: 'suppliers', fk: 'supplier_id', attr: 'city', dimRows: [['Sri Foods', 'Hyderabad'], ['Fresh Farm', 'Warangal'], ['Metro Mart', 'Chennai'], ['Daily Best', 'Pune'], ['City Stores', 'Hyderabad'], ['Green Leaf', 'Mysuru']],
    V: 'sales', ev: 'sale', evs: 'sales', vfk: 'product_id', day: 'sold_on', amt: 'quantity', amr: [1, 80, 1],
  },
  hospital: {
    E: 'patients', ent: 'patient', ents: 'patients', cat: 'ward', cats: ['Cardiology', 'Ortho', 'Neuro', 'General'], n1: 'age', n1r: [18, 80, 1], n2: 'bill', n2r: [500, 20000, 50], names: P,
    D: 'doctors', dim: 'doctor', dims: 'doctors', fk: 'doctor_id', attr: 'city', dimRows: [['Dr Rao', 'Hyderabad'], ['Dr Iyer', 'Chennai'], ['Dr Khan', 'Mumbai'], ['Dr Reddy', 'Hyderabad'], ['Dr Das', 'Kolkata'], ['Dr Mehta', 'Pune']],
    V: 'visits', ev: 'visit', evs: 'visits', vfk: 'patient_id', day: 'visited_on', amt: 'fee', amr: [200, 3000, 10],
  },
  company: {
    E: 'employees', ent: 'employee', ents: 'employees', cat: 'role', cats: ['Developer', 'Tester', 'Designer', 'Manager'], n1: 'age', n1r: [22, 58, 1], n2: 'salary', n2r: [20000, 95000, 500], names: P,
    D: 'departments', dim: 'department', dims: 'departments', fk: 'department_id', attr: 'city', dimRows: [['IT', 'Hyderabad'], ['HR', 'Bengaluru'], ['Sales', 'Mumbai'], ['Finance', 'Chennai'], ['Support', 'Hyderabad'], ['Legal', 'Delhi']],
    V: 'timesheets', ev: 'timesheet', evs: 'timesheets', vfk: 'employee_id', day: 'worked_on', amt: 'minutes', amr: [30, 540, 5],
  },
  school: {
    E: 'students', ent: 'student', ents: 'students', cat: 'section', cats: ['Red', 'Blue', 'Green', 'Yellow'], n1: 'age', n1r: [10, 17, 1], n2: 'marks', n2r: [200, 590, 1], names: P,
    D: 'teachers', dim: 'teacher', dims: 'teachers', fk: 'teacher_id', attr: 'city', dimRows: [['Ms Rani', 'Hyderabad'], ['Mr Paul', 'Vijayawada'], ['Ms Fathima', 'Guntur'], ['Mr Kumar', 'Hyderabad'], ['Ms Latha', 'Nellore'], ['Mr Singh', 'Warangal']],
    V: 'tests', ev: 'test', evs: 'tests', vfk: 'student_id', day: 'taken_on', amt: 'score', amr: [15, 100, 1],
  },
};
export const TOPIC_NAMES = Object.keys(TOPICS);

export function rngFrom(seed) {
  let a = 2166136261;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const shuffle = (a, rng) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const between = ([lo, hi, step], rng) => lo + step * Math.floor(rng() * (Math.floor((hi - lo) / step) + 1));
function unique(range, n, rng, start = []) { const s = new Set(start); while (s.size < n) s.add(between(range, rng)); return [...s]; }

// base: the visible data. The hidden copy keeps its parents and some names and values, so literals in a question still matter.
export function makeData(topic, rng, { size = 8, base = null } = {}) {
  const t = TOPICS[topic];
  const dims = base ? shuffle([...shuffle(base.dims, rng).slice(0, 3), ...shuffle(t.dimRows.filter((r) => !base.dims.includes(r)), rng).slice(0, 1)], rng) : shuffle(t.dimRows, rng).slice(0, 4);
  const live = shuffle(t.cats, rng).slice(0, rng() < 0.5 ? 3 : 4); // not every category appears each time
  const cats = Array.from({ length: size }, (_, i) => live[i < live.length ? i : Math.floor(rng() * live.length)]);
  const used = new Set();
  const keep = base ? shuffle(base.ents, rng).slice(0, 5) : [];
  const ents = shuffle(cats, rng).map((cat, i) => {
    const k = keep[i];
    if (k && Array.isArray(t.names)) { used.add(k.name); return { name: k.name, cat }; }
    if (k) { used.add(k.name); return { name: k.name, cat: k.cat }; }
    const pool = (Array.isArray(t.names) ? t.names : t.names[cat]).filter((n) => !used.has(n) && !keep.some((x) => x.name === n));
    const name = pool[Math.floor(rng() * pool.length)];
    used.add(name);
    return { name, cat };
  });
  const n2 = shuffle(unique(t.n2r, size, rng, keep.map((k) => k.n2)), rng);
  const lonely = Math.floor(rng() * dims.length); // one parent has no rows
  ents.forEach((e, i) => {
    e.id = i + 1; e.n2 = n2[i]; e.n1 = i < 3 && base ? base.ents[i].n1 : between(t.n1r, rng);
    do e.fk = 1 + Math.floor(rng() * dims.length); while (e.fk === lonely + 1);
  });
  const active = shuffle(ents, rng).slice(0, Math.max(3, size - 2 - Math.floor(rng() * 2)));
  const count = Math.round(size * 1.4);
  const am = shuffle(unique(t.amr, count, rng, base ? base.evs.slice(0, 4).map((v) => v.amt) : []), rng);
  const evs = am.map((amt, i) => ({ id: i + 1, e: active[i < active.length ? i : Math.floor(rng() * active.length)].id, amt }));
  const order = shuffle(evs.map((v) => v.e), rng);
  evs.forEach((v, i) => { v.e = order[i]; v.day = new Date(Date.UTC(2026, 0, 3 + i * 9 + Math.floor(rng() * 7))).toISOString().slice(0, 10); });
  return { dims, ents, evs };
}

export function toTables(topic, d, need) {
  const t = TOPICS[topic];
  const all = {
    E: { name: t.E, columns: [['id', 'INTEGER'], ['name', 'TEXT'], [t.cat, 'TEXT'], [t.n1, 'INTEGER'], [t.n2, 'INTEGER'], [t.fk, 'INTEGER']], rows: d.ents.map((e) => [e.id, e.name, e.cat, e.n1, e.n2, e.fk]) },
    D: { name: t.D, columns: [['id', 'INTEGER'], ['name', 'TEXT'], [t.attr, 'TEXT']], rows: d.dims.map((r, i) => [i + 1, ...r]) },
    V: { name: t.V, columns: [['id', 'INTEGER'], [t.vfk, 'INTEGER'], [t.day, 'TEXT'], [t.amt, 'INTEGER']], rows: d.evs.map((v) => [v.id, v.e, v.day, v.amt]) },
  };
  return [...need].map((k) => ({ ...all[k], columns: all[k].columns.map(([name, type]) => ({ name, type })) }));
}
