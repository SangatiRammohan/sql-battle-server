// Compares results, not query text, so any correct way of writing the query passes.
const norm = (v) => (v === null ? 'n' : typeof v === 'number' ? '#' + (Math.round(v * 1e4) / 1e4 + 0) : 's' + v);

function* permutations(n, used = []) {
  if (used.length === n) { yield used; return; }
  for (let i = 0; i < n; i++) if (!used.includes(i)) yield* permutations(n, [...used, i]);
}

export function sameResult(got, want, ordered, fixedCols = false) {
  if (!got || !want || got.error || want.error) return false;
  const n = want.columns.length;
  if (got.columns.length !== n || got.rows.length !== want.rows.length) return false;
  const key = (rows, p) => {
    const a = rows.map((r) => p.map((i) => norm(r[i])).join('\u0001'));
    return (ordered ? a : a.sort()).join('\u0002');
  };
  const id = [...Array(n).keys()];
  const target = key(want.rows, id);
  if (key(got.rows, id) === target) return true;
  if (n > 5 || fixedCols) return false;
  for (const p of permutations(n)) if (key(got.rows, p) === target) return true; // columns in another order are fine
  return false;
}
