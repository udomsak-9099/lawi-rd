// CPM (Critical Path Method) — forward + backward pass on a task graph.
// Pure function so it can run client-side or server-side.
//
// Inputs: tasks (id, duration, [predecessors]) — durations may come from PERT te.
// Outputs: ES, EF, LS, LF, TF (total float), FF (free float), is_critical for each task.
//
// PERT helper: pertExpected(o, m, p) = (o + 4m + p) / 6
//             pertVariance(o, p) = ((p - o) / 6) ^ 2

export type DepType = "FS" | "SS" | "FF" | "SF";
export interface Dep { from: string; to: string; type: DepType; lag: number }
export interface TaskIn {
  id: string;
  duration: number;          // days
  preds?: Dep[];
}
export interface TaskOut {
  id: string;
  duration: number;
  es: number; ef: number;
  ls: number; lf: number;
  totalFloat: number;
  freeFloat: number;
  isCritical: boolean;
}

export const pertExpected = (o: number, m: number, p: number) => (o + 4 * m + p) / 6;
export const pertVariance = (o: number, p: number) => Math.pow((p - o) / 6, 2);

export function cpm(tasks: TaskIn[], deps: Dep[]): Map<string, TaskOut> {
  // adjacency
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const incoming = new Map<string, Dep[]>();
  const outgoing = new Map<string, Dep[]>();
  for (const t of tasks) { incoming.set(t.id, []); outgoing.set(t.id, []); }
  for (const d of deps) {
    incoming.get(d.to)?.push(d);
    outgoing.get(d.from)?.push(d);
  }

  // topological order
  const order: string[] = [];
  const inDeg = new Map(tasks.map((t) => [t.id, incoming.get(t.id)!.length]));
  const queue = tasks.filter((t) => inDeg.get(t.id) === 0).map((t) => t.id);
  while (queue.length) {
    const n = queue.shift()!;
    order.push(n);
    for (const d of outgoing.get(n) ?? []) {
      inDeg.set(d.to, inDeg.get(d.to)! - 1);
      if (inDeg.get(d.to) === 0) queue.push(d.to);
    }
  }
  if (order.length !== tasks.length) throw new Error("Cycle detected in task dependencies");

  const out = new Map<string, TaskOut>();
  for (const t of tasks) {
    out.set(t.id, {
      id: t.id, duration: t.duration,
      es: 0, ef: 0, ls: 0, lf: 0,
      totalFloat: 0, freeFloat: 0, isCritical: false,
    });
  }

  // forward pass
  for (const id of order) {
    const t = out.get(id)!;
    let es = 0;
    for (const d of incoming.get(id) ?? []) {
      const p = out.get(d.from)!;
      const startCandidate =
        d.type === "FS" ? p.ef + d.lag :
        d.type === "SS" ? p.es + d.lag :
        d.type === "FF" ? p.ef + d.lag - t.duration :
        /* SF */          p.es + d.lag - t.duration;
      if (startCandidate > es) es = startCandidate;
    }
    t.es = es;
    t.ef = es + t.duration;
  }

  // project end = max EF
  const projectEnd = Math.max(...[...out.values()].map((t) => t.ef));

  // backward pass
  for (const id of [...order].reverse()) {
    const t = out.get(id)!;
    const succs = outgoing.get(id) ?? [];
    let lf = succs.length === 0 ? projectEnd : Number.POSITIVE_INFINITY;
    for (const d of succs) {
      const s = out.get(d.to)!;
      const finishCandidate =
        d.type === "FS" ? s.ls - d.lag :
        d.type === "SS" ? s.ls - d.lag + t.duration :
        d.type === "FF" ? s.lf - d.lag :
        /* SF */          s.lf - d.lag + t.duration;
      if (finishCandidate < lf) lf = finishCandidate;
    }
    t.lf = lf;
    t.ls = lf - t.duration;
    t.totalFloat = t.ls - t.es;
    t.isCritical = t.totalFloat === 0;
  }

  // free float = min(ES of successors) - EF
  for (const t of out.values()) {
    const succs = outgoing.get(t.id) ?? [];
    if (succs.length === 0) { t.freeFloat = projectEnd - t.ef; continue; }
    const earliestSucc = Math.min(...succs.map((d) => out.get(d.to)!.es - d.lag));
    t.freeFloat = Math.max(0, earliestSucc - t.ef);
  }

  return out;
}
