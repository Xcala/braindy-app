// Demo build only (vite --mode demo aliases 'firebase/firestore' here): the same calls the app makes, answered from an
// in-memory copy of the demo brand (seed.ts). Writes change that copy and notify listeners, so things look like they
// happen; nothing leaves the browser and a reload starts over. Only the subset of the API the app uses.
import { SEED } from './seed';

type Data = Record<string, unknown>;
const store = new Map<string, Data>(); // full doc path → data
const listeners = new Set<() => void>();
let seeded = false;
let autoId = 0;

function seed() {
  if (seeded) return;
  seeded = true;
  for (const [path, data] of Object.entries(SEED())) store.set(path, revive(data) as Data);
}
/** Seed dates are ISO strings or { $ts: ms }; turn { $ts } into Timestamps. */
function revive(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(revive);
  if (v && typeof v === 'object') {
    if ('$ts' in v) return Timestamp.fromMillis(Number((v as { $ts: number }).$ts));
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, revive(x)]));
  }
  return v;
}
const changed = () => queueMicrotask(() => listeners.forEach((f) => f()));

export class Timestamp {
  constructor(public seconds: number, public nanoseconds = 0) {}
  static now() { return Timestamp.fromMillis(Date.now()); }
  static fromMillis(ms: number) { return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6); }
  static fromDate(d: Date) { return Timestamp.fromMillis(d.getTime()); }
  toMillis() { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); }
  toDate() { return new Date(this.toMillis()); }
  isEqual(o: Timestamp) { return o?.toMillis?.() === this.toMillis(); }
  valueOf() { return String(this.toMillis()).padStart(15, '0'); }
}

// Field-value sentinels, resolved on write.
type Sentinel = { $op: 'ts' } | { $op: 'del' } | { $op: 'union' | 'remove'; v: unknown[] } | { $op: 'inc'; n: number };
export const serverTimestamp = () => ({ $op: 'ts' }) as unknown as Timestamp;
export const deleteField = () => ({ $op: 'del' }) as unknown;
export const arrayUnion = (...v: unknown[]) => ({ $op: 'union', v }) as unknown;
export const arrayRemove = (...v: unknown[]) => ({ $op: 'remove', v }) as unknown;
export const increment = (n: number) => ({ $op: 'inc', n }) as unknown;
const isOp = (v: unknown): v is Sentinel => !!v && typeof v === 'object' && '$op' in v;

function apply(prev: Data, patch: Data, dotted: boolean): Data {
  const out: Data = structuredCopy(prev);
  for (const [k, v] of Object.entries(patch)) {
    const keys = dotted ? k.split('.') : [k];
    let o = out;
    for (const key of keys.slice(0, -1)) { if (!o[key] || typeof o[key] !== 'object') o[key] = {}; o = o[key] as Data; }
    const last = keys.at(-1)!;
    if (isOp(v)) {
      const cur = o[last];
      if (v.$op === 'ts') o[last] = Timestamp.now();
      else if (v.$op === 'del') delete o[last];
      else if (v.$op === 'inc') o[last] = (Number(cur) || 0) + v.n;
      else if (v.$op === 'union') o[last] = [...new Set([...(Array.isArray(cur) ? cur : []), ...v.v])];
      else o[last] = (Array.isArray(cur) ? cur : []).filter((x) => !v.v.includes(x));
    } else if (v && typeof v === 'object' && !(v instanceof Timestamp) && !Array.isArray(v) && !dotted) {
      o[last] = apply((o[last] as Data) ?? {}, v as Data, false);
    } else o[last] = v;
  }
  return out;
}
function structuredCopy(d: Data): Data {
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v && typeof v === 'object' && !(v instanceof Timestamp) ? (Array.isArray(v) ? [...v] : structuredCopy(v as Data)) : v]));
}

// References and queries
export function getFirestore(..._a: unknown[]) { return { demo: true }; }
export function connectFirestoreEmulator(..._a: unknown[]) {}
const join = (base: unknown, segs: string[]) => [typeof base === 'object' && base && 'path' in base ? (base as { path: string }).path : '', ...segs].filter(Boolean).join('/');

export class DocumentReference {
  type = 'document' as const;
  constructor(public path: string) {}
  get id() { return this.path.split('/').at(-1)!; }
  get parent() { return new CollectionReference(this.path.split('/').slice(0, -1).join('/')); }
}
type Filter = { field: string; op: string; value: unknown };
export class Query {
  constructor(public path: string, public filters: Filter[] = [], public orders: Array<[string, string]> = [], public max = 0, public group = false) {}
  get type() { return 'query'; }
}
export class CollectionReference extends Query {
  constructor(path: string) { super(path); }
  get id() { return this.path.split('/').at(-1)!; }
  get parent() { const p = this.path.split('/').slice(0, -1); return p.length ? new DocumentReference(p.join('/')) : null; }
}
export function doc(base: unknown, ...segs: string[]) {
  if (base instanceof CollectionReference && !segs.length) return new DocumentReference(`${base.path}/demo${Date.now().toString(36)}${(autoId++).toString(36)}`);
  return new DocumentReference(join(base, segs));
}
export const collection = (base: unknown, ...segs: string[]) => new CollectionReference(join(base, segs));
export const collectionGroup = (_db: unknown, id: string) => new Query(id, [], [], 0, true);
export const where = (field: string, op: string, value: unknown) => ({ kind: 'where', field, op, value });
export const orderBy = (field: string, dir = 'asc') => ({ kind: 'order', field, dir });
export const limit = (n: number) => ({ kind: 'limit', n });
export const documentId = () => '__name__';
export function query(q: Query, ...cs: Array<{ kind: string } & Record<string, unknown>>) {
  const out = new Query(q.path, [...q.filters], [...q.orders], q.max, q.group);
  for (const c of cs) {
    if (c.kind === 'where') out.filters.push({ field: String(c.field), op: String(c.op), value: c.value });
    if (c.kind === 'order') out.orders.push([String(c.field), String(c.dir)]);
    if (c.kind === 'limit') out.max = Number(c.n);
  }
  return out;
}

// Snapshots
const pick = (d: Data, field: string, path: string): unknown => (field === '__name__' ? path.split('/').at(-1) : field.split('.').reduce<unknown>((o, k) => (o as Data)?.[k], d));
const cmpVal = (a: unknown) => (a instanceof Timestamp ? a.toMillis() : a);
export class DocumentSnapshot {
  constructor(public ref: DocumentReference, private d: Data | undefined) {}
  get id() { return this.ref.id; }
  exists() { return this.d !== undefined; }
  data() { return this.d ? structuredCopy(this.d) : undefined; }
  get(field: string) { return this.d ? pick(this.d, field, this.ref.path) : undefined; }
  metadata = { hasPendingWrites: false, fromCache: false };
}
export class QuerySnapshot {
  metadata = { hasPendingWrites: false, fromCache: false };
  constructor(public docs: DocumentSnapshot[], private prev: string[]) {}
  get size() { return this.docs.length; }
  get empty() { return !this.docs.length; }
  forEach(f: (d: DocumentSnapshot) => void) { this.docs.forEach(f); }
  docChanges() { return this.docs.filter((d) => !this.prev.includes(d.ref.path)).map((d, i) => ({ type: 'added', doc: d, newIndex: i, oldIndex: -1 })); }
}
function match(d: Data, path: string, f: Filter) {
  const v = cmpVal(pick(d, f.field, path)), x = cmpVal(f.value instanceof DocumentReference ? f.value.id : f.value);
  switch (f.op) {
    case '==': return v === x;
    case '!=': return v !== x && v !== undefined;
    case '<': return (v as number) < (x as number);
    case '<=': return (v as number) <= (x as number);
    case '>': return (v as number) > (x as number);
    case '>=': return (v as number) >= (x as number);
    case 'in': return (x as unknown[]).map(cmpVal).includes(v);
    case 'not-in': return !(x as unknown[]).map(cmpVal).includes(v);
    case 'array-contains': return Array.isArray(v) && v.includes(x);
    case 'array-contains-any': return Array.isArray(v) && (x as unknown[]).some((y) => v.includes(y));
    default: return true;
  }
}
function run(q: Query): DocumentSnapshot[] {
  seed();
  const depth = q.path.split('/').length + 1;
  let rows = [...store.entries()].filter(([p]) => {
    const parts = p.split('/');
    return q.group ? parts.length % 2 === 0 && parts.at(-2) === q.path : parts.length === depth && p.startsWith(`${q.path}/`);
  }).filter(([p, d]) => q.filters.every((f) => match(d, p, f)));
  for (const [field, dir] of [...q.orders].reverse()) {
    rows = rows.filter(([p, d]) => pick(d, field, p) !== undefined).sort(([pa, a], [pb, b]) => {
      const x = cmpVal(pick(a, field, pa)) as number, y = cmpVal(pick(b, field, pb)) as number;
      return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'desc' ? -1 : 1);
    });
  }
  if (q.max) rows = rows.slice(0, q.max);
  return rows.map(([p, d]) => new DocumentSnapshot(new DocumentReference(p), d));
}
const one = (r: DocumentReference) => { seed(); return new DocumentSnapshot(r, store.get(r.path)); };

export async function getDoc(r: DocumentReference) { return one(r); }
export async function getDocs(q: Query) { return new QuerySnapshot(run(q), []); }
export async function getCountFromServer(q: Query) { const n = run(q).length; return { data: () => ({ count: n }) }; }
export const getDocFromServer = getDoc;
export const getDocsFromServer = getDocs;

export function onSnapshot(target: DocumentReference | Query, ...rest: unknown[]) {
  const fns = rest.filter((x) => typeof x === 'function') as Array<(x: unknown) => void>;
  const obs = rest.find((x) => x && typeof x === 'object' && 'next' in (x as object)) as { next?: (x: unknown) => void } | undefined;
  const next = fns[0] ?? obs?.next ?? (() => undefined);
  let prev: string[] = [];
  const emit = () => {
    if (target instanceof DocumentReference) next(one(target));
    else { const docs = run(target); next(new QuerySnapshot(docs, prev)); prev = docs.map((d) => d.ref.path); }
  };
  queueMicrotask(emit);
  listeners.add(emit);
  return () => { listeners.delete(emit); };
}

// Writes
export async function setDoc(r: DocumentReference, data: Data, opts?: { merge?: boolean }) {
  seed();
  store.set(r.path, apply(opts?.merge ? store.get(r.path) ?? {} : {}, data, false));
  changed();
}
export async function updateDoc(r: DocumentReference, data: Data | string, ...more: unknown[]) {
  seed();
  const patch: Data = typeof data === 'string' ? { [data]: more[0] } : data;
  store.set(r.path, apply(store.get(r.path) ?? {}, patch, true));
  changed();
}
export async function addDoc(c: CollectionReference, data: Data) { const r = doc(c); await setDoc(r, data); return r; }
export async function deleteDoc(r: DocumentReference) { store.delete(r.path); changed(); }
export function writeBatch(_db?: unknown) {
  const ops: Array<() => Promise<void>> = [];
  return {
    set(r: DocumentReference, d: Data, o?: { merge?: boolean }) { ops.push(() => setDoc(r, d, o)); return this; },
    update(r: DocumentReference, d: Data) { ops.push(() => updateDoc(r, d)); return this; },
    delete(r: DocumentReference) { ops.push(() => deleteDoc(r)); return this; },
    async commit() { for (const op of ops) await op(); },
  };
}
export async function runTransaction<T>(_db: unknown, fn: (tx: unknown) => Promise<T>) {
  const b = writeBatch();
  const tx = { get: getDoc, set: b.set.bind(b), update: b.update.bind(b), delete: b.delete.bind(b) };
  const out = await fn(tx);
  await b.commit();
  return out;
}

// Types the app imports (type-only at runtime).
export type DocumentData = Data;
export type Unsubscribe = () => void;
export type FirestoreError = Error & { code: string };
export type QueryDocumentSnapshot<T = Data> = DocumentSnapshot & { data(): T };
export type QueryConstraint = ReturnType<typeof where>;
export type FieldValue = unknown;
export type Firestore = ReturnType<typeof getFirestore>;
export type WhereFilterOp = string;
export type SnapshotOptions = Record<string, unknown>;
export type WithFieldValue<T> = T;
export type PartialWithFieldValue<T> = Partial<T>;
export type UpdateData<T> = Partial<T>;

/** For the demo's fake API (api.ts): read and write the same in-memory copy. */
export const demoStore = {
  get: (path: string) => { seed(); return store.get(path); },
  list: (col: string) => run(new Query(col)).map((d) => ({ id: d.id, ...(d.data() as Data) })),
  set: (path: string, data: Data, merge = true) => setDoc(new DocumentReference(path), data, { merge }),
  update: (path: string, data: Data) => updateDoc(new DocumentReference(path), data),
};
