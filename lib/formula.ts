// Safe formula engine (no eval). Used by the spreadsheet editor and the Word table formulas.
export type CellValue = string | number | boolean | null;
export type Resolver = {
  get: (sheet: string | null, col: number, row: number) => CellValue;
};

export const colToIndex = (s: string) => s.toUpperCase().split("").reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const indexToCol = (n: number) => { let s = ""; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const addr = (c: number, r: number) => indexToCol(c) + (r + 1);

type Tok = { t: "num" | "str" | "id" | "ref" | "op" | "(" | ")" | "," | "end"; v: string };
const REF = /^(?:(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_.]*))!)?\$?([A-Za-z]{1,3})\$?(\d+)(?::\$?([A-Za-z]{1,3})\$?(\d+))?/;

function tokenize(src: string): Tok[] {
  const out: Tok[] = []; let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') { let j = i + 1, s = ""; while (j < src.length) { if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; } s += src[j++]; } out.push({ t: "str", v: s }); i = j + 1; continue; }
    const rest = src.slice(i);
    const m = REF.exec(rest);
    if (m && !/^[A-Za-z]/.test(rest.slice(m[0].length)[0] ?? "") && (rest[m[0].length] !== "(")) { out.push({ t: "ref", v: m[0] }); i += m[0].length; continue; }
    const n = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest);
    if (n) { out.push({ t: "num", v: n[0] }); i += n[0].length; continue; }
    const id = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest);
    if (id) { out.push({ t: "id", v: id[0] }); i += id[0].length; continue; }
    const two = rest.slice(0, 2);
    if (["<=", ">=", "<>"].includes(two)) { out.push({ t: "op", v: two }); i += 2; continue; }
    if ("+-*/^&=<>%".includes(ch)) { out.push({ t: "op", v: ch }); i++; continue; }
    if (ch === "(") { out.push({ t: "(", v: ch }); i++; continue; }
    if (ch === ")") { out.push({ t: ")", v: ch }); i++; continue; }
    if (ch === "," || ch === ";") { out.push({ t: ",", v: "," }); i++; continue; }
    throw new Error("#NAME?");
  }
  out.push({ t: "end", v: "" });
  return out;
}

type Range = { range: true; vals: CellValue[]; cols: number; rows: number };
type V = CellValue | Range;
const isRange = (v: V): v is Range => typeof v === "object" && v !== null && (v as Range).range === true;

const num = (v: V): number => {
  if (isRange(v)) v = v.vals[0] ?? null;
  if (v === null || v === "") return 0;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return v;
  const n = Number(v); if (Number.isNaN(n)) throw new Error("#VALUE!"); return n;
};
const str = (v: V): string => { if (isRange(v)) v = v.vals[0] ?? null; return v === null ? "" : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v); };
const flat = (args: V[]): CellValue[] => args.flatMap(a => isRange(a) ? a.vals : [a]);
const nums = (args: V[]): number[] => args.flatMap(a => isRange(a) ? a.vals.filter(x => typeof x === "number") as number[] : [num(a)]);
const truthy = (v: V) => { const x = isRange(v) ? v.vals[0] : v; return typeof x === "string" ? x.toUpperCase() === "TRUE" : !!x; };

function matcher(crit: V): (v: CellValue) => boolean {
  const c = isRange(crit) ? crit.vals[0] : crit;
  if (typeof c === "string") {
    const m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(c)!; const op = m[1] || "="; const rhs = m[2]; const rn = Number(rhs);
    return v => {
      const useNum = rhs !== "" && !Number.isNaN(rn) && typeof v === "number";
      const a: string | number = useNum ? (v as number) : String(v ?? "").toLowerCase(); const b: string | number = useNum ? rn : rhs.toLowerCase();
      switch (op) { case "=": return a === b; case "<>": return a !== b; case "<": return a < b; case ">": return a > b; case "<=": return a <= b; default: return a >= b; }
    };
  }
  return v => v === c;
}

const FN: Record<string, (a: V[]) => V> = {
  SUM: a => nums(a).reduce((x, y) => x + y, 0),
  AVERAGE: a => { const n = nums(a); if (!n.length) throw new Error("#DIV/0!"); return n.reduce((x, y) => x + y, 0) / n.length; },
  MIN: a => Math.min(...nums(a), ...(nums(a).length ? [] : [0])),
  MAX: a => Math.max(...nums(a), ...(nums(a).length ? [] : [0])),
  COUNT: a => flat(a).filter(x => typeof x === "number").length,
  COUNTA: a => flat(a).filter(x => x !== null && x !== "").length,
  PRODUCT: a => nums(a).reduce((x, y) => x * y, 1),
  ROUND: a => { const p = 10 ** (a[1] === undefined ? 0 : num(a[1])); return Math.round((num(a[0]) + Number.EPSILON) * p) / p; },
  ROUNDUP: a => { const p = 10 ** (a[1] === undefined ? 0 : num(a[1])); const v = num(a[0]); return (v < 0 ? -Math.ceil(-v * p) : Math.ceil(v * p)) / p; },
  ROUNDDOWN: a => { const p = 10 ** (a[1] === undefined ? 0 : num(a[1])); return Math.trunc(num(a[0]) * p) / p; },
  INT: a => Math.floor(num(a[0])), ABS: a => Math.abs(num(a[0])),
  SQRT: a => { const v = num(a[0]); if (v < 0) throw new Error("#NUM!"); return Math.sqrt(v); },
  POWER: a => num(a[0]) ** num(a[1]), MOD: a => { const d = num(a[1]); if (!d) throw new Error("#DIV/0!"); return num(a[0]) - d * Math.floor(num(a[0]) / d); },
  CEILING: a => { const s = a[1] === undefined ? 1 : num(a[1]); return s ? Math.ceil(num(a[0]) / s) * s : 0; },
  FLOOR: a => { const s = a[1] === undefined ? 1 : num(a[1]); return s ? Math.floor(num(a[0]) / s) * s : 0; },
  PI: () => Math.PI, EXP: a => Math.exp(num(a[0])), LN: a => Math.log(num(a[0])), LOG10: a => Math.log10(num(a[0])),
  IF: a => (truthy(a[0]) ? (a[1] ?? true) : (a[2] ?? false)) as V,
  IFERROR: a => a[0],
  AND: a => flat(a).every(x => truthy(x)), OR: a => flat(a).some(x => truthy(x)), NOT: a => !truthy(a[0]),
  CONCAT: a => flat(a).map(x => str(x)).join(""), CONCATENATE: a => flat(a).map(x => str(x)).join(""),
  LEN: a => str(a[0]).length, UPPER: a => str(a[0]).toUpperCase(), LOWER: a => str(a[0]).toLowerCase(), TRIM: a => str(a[0]).trim().replace(/\s+/g, " "),
  LEFT: a => str(a[0]).slice(0, a[1] === undefined ? 1 : num(a[1])), RIGHT: a => { const s = str(a[0]); const n = a[1] === undefined ? 1 : num(a[1]); return n ? s.slice(-n) : ""; },
  MID: a => str(a[0]).substr(num(a[1]) - 1, num(a[2])),
  TODAY: () => new Date().toISOString().slice(0, 10), NOW: () => new Date().toLocaleString(),
  SUMIF: a => { const r = a[0] as Range, m = matcher(a[1]), s = (a[2] ?? a[0]) as Range; return r.vals.reduce((t: number, v, i) => m(v) && typeof s.vals[i] === "number" ? t + (s.vals[i] as number) : t, 0); },
  COUNTIF: a => (a[0] as Range).vals.filter(matcher(a[1])).length,
  AVERAGEIF: a => { const r = a[0] as Range, m = matcher(a[1]), s = (a[2] ?? a[0]) as Range; const p = r.vals.map((v, i) => (m(v) ? s.vals[i] : null)).filter((x): x is number => typeof x === "number"); if (!p.length) throw new Error("#DIV/0!"); return p.reduce((x, y) => x + y, 0) / p.length; },
  MEDIAN: a => { const n = nums(a).sort((x, y) => x - y); if (!n.length) throw new Error("#NUM!"); const h = n.length >> 1; return n.length % 2 ? n[h] : (n[h - 1] + n[h]) / 2; },
  VLOOKUP: a => { const t = a[1] as Range; const k = isRange(a[0]) ? a[0].vals[0] : a[0]; const ci = num(a[2]) - 1; for (let r = 0; r < t.rows; r++) { const key = t.vals[r * t.cols]; if (key === k || (typeof key === "string" && typeof k === "string" && key.toLowerCase() === k.toLowerCase())) return t.vals[r * t.cols + ci] ?? null; } throw new Error("#N/A"); },
};
export const FUNCTION_NAMES = Object.keys(FN).sort();

export function evaluate(src: string, res: Resolver, currentSheet: string | null = null): CellValue {
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p]; const next = () => toks[p++];
  const refVal = (text: string): V => {
    const m = REF.exec(text)!; const sheet = m[1] ?? m[2] ?? currentSheet; const c1 = colToIndex(m[3]), r1 = +m[4] - 1;
    if (!m[5]) return res.get(sheet, c1, r1);
    const c2 = colToIndex(m[5]), r2 = +m[6] - 1; const [ca, cb] = [Math.min(c1, c2), Math.max(c1, c2)], [ra, rb] = [Math.min(r1, r2), Math.max(r1, r2)];
    if ((cb - ca + 1) * (rb - ra + 1) > 250000) throw new Error("#VALUE!");
    const vals: CellValue[] = []; for (let r = ra; r <= rb; r++) for (let c = ca; c <= cb; c++) vals.push(res.get(sheet, c, r));
    return { range: true, vals, cols: cb - ca + 1, rows: rb - ra + 1 };
  };
  const cmp = (a: V, b: V, op: string): boolean => {
    const x = isRange(a) ? a.vals[0] ?? null : a, y = isRange(b) ? b.vals[0] ?? null : b;
    const both = typeof x === "number" && typeof y === "number"; const l = both ? x : String(x ?? "").toLowerCase(), r = both ? y : String(y ?? "").toLowerCase();
    return op === "=" ? l === r : op === "<>" ? l !== r : op === "<" ? l < r : op === ">" ? l > r : op === "<=" ? l <= r : l >= r;
  };
  function expr(): V { return compare(); }
  function compare(): V { let l = concat(); while (peek().t === "op" && ["=", "<>", "<", ">", "<=", ">="].includes(peek().v)) { const op = next().v; l = cmp(l, concat(), op); } return l; }
  function concat(): V { let l = add(); while (peek().t === "op" && peek().v === "&") { next(); l = str(l) + str(add()); } return l; }
  function add(): V { let l = mul(); while (peek().t === "op" && (peek().v === "+" || peek().v === "-")) { const op = next().v; const r = mul(); l = op === "+" ? num(l) + num(r) : num(l) - num(r); } return l; }
  function mul(): V { let l = pow(); while (peek().t === "op" && (peek().v === "*" || peek().v === "/")) { const op = next().v; const r = pow(); if (op === "/") { const d = num(r); if (d === 0) throw new Error("#DIV/0!"); l = num(l) / d; } else l = num(l) * num(r); } return l; }
  function pow(): V { let l = unary(); while (peek().t === "op" && peek().v === "^") { next(); l = num(l) ** num(unary()); } return l; }
  function unary(): V { if (peek().t === "op" && (peek().v === "-" || peek().v === "+")) { const op = next().v; const v = num(unary()); return op === "-" ? -v : v; } return postfix(); }
  function postfix(): V { let v = primary(); while (peek().t === "op" && peek().v === "%") { next(); v = num(v) / 100; } return v; }
  function primary(): V {
    const t = next();
    if (t.t === "num") return Number(t.v);
    if (t.t === "str") return t.v;
    if (t.t === "ref") return refVal(t.v);
    if (t.t === "(") { const v = expr(); if (next().t !== ")") throw new Error("#ERROR!"); return v; }
    if (t.t === "id") {
      const name = t.v.toUpperCase();
      if (peek().t === "(") {
        next(); const args: V[] = []; const rawStart = p;
        if (name === "IFERROR") {
          // evaluate lazily so errors in arg 1 can be caught
          let depth = 0; let q = p; const parts: number[][] = [[p]];
          for (; q < toks.length; q++) { const k = toks[q].t; if (k === "(") depth++; else if (k === ")") { if (depth === 0) break; depth--; } else if (k === "," && depth === 0) parts.push([q + 1]); }
          const saved = p; let first: V; try { first = expr(); } catch (e) { p = saved; first = null; let d = 0; while (p < q && !(d === 0 && toks[p].t === ",")) { if (toks[p].t === "(") d++; if (toks[p].t === ")") d--; p++; } if (toks[p].t === ",") { p++; const alt = expr(); if (next().t !== ")") throw new Error("#ERROR!"); return alt; } }
          if (peek().t === ",") { next(); expr(); } if (next().t !== ")") throw new Error("#ERROR!"); void rawStart; return first;
        }
        if (peek().t !== ")") { args.push(expr()); while (peek().t === ",") { next(); args.push(expr()); } }
        if (next().t !== ")") throw new Error("#ERROR!");
        const f = FN[name]; if (!f) throw new Error("#NAME?"); return f(args);
      }
      if (name === "TRUE") return true; if (name === "FALSE") return false;
      throw new Error("#NAME?");
    }
    throw new Error("#ERROR!");
  }
  const out = expr(); if (peek().t !== "end") throw new Error("#ERROR!");
  const r = isRange(out) ? out.vals[0] ?? null : out;
  if (typeof r === "number" && !Number.isFinite(r)) throw new Error("#NUM!");
  return r;
}

export function parseInput(raw: string): CellValue {
  const s = raw.trim(); if (s === "") return null;
  if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s)) return Number(s);
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return Number(s.replace(/,/g, ""));
  if (/^true$/i.test(s)) return true; if (/^false$/i.test(s)) return false;
  return raw;
}

export const errMsg = (e: unknown) => (e instanceof Error && e.message.startsWith("#") ? e.message : "#ERROR!");
export function shiftFormula(f: string, dc: number, dr: number): string {
  return f.replace(/(\$?)([A-Z]{1,3})(\$?)(\d+)/g, (m, ca, c, ra, r, off, all) => {
    if (off > 0 && /[A-Za-z0-9_]/.test(all[off - 1])) return m;
    return `${ca}${ca ? c : indexToCol(Math.max(0, colToIndex(c) + dc))}${ra}${ra ? r : Math.max(1, +r + dr)}`;
  });
}
