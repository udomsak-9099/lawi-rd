// EIC operations data: things the dashboard surfaces — alerts, programme
// health, aging, workload — derived from live store data so the dashboard
// reads like a morning stand-up for the editor-in-chief.
import {
  users, programmes, userById,
  type Paper, type Book, type Task, type Comment, type User, type Programme,
} from "./mock";
import { useDataStore } from "./store";

const liveData = () => {
  const s = useDataStore.getState();
  return { papers: s.papers, books: s.books, comments: s.comments, tasks: s.tasks };
};

const DAY = 86_400_000;

export const today = new Date();

/** Days since timestamp (positive = past). */
export function daysSince(d: string | Date): number {
  return Math.floor((+today - +new Date(d)) / DAY);
}
export function daysUntil(d: string | Date): number {
  return Math.ceil((+new Date(d) - +today) / DAY);
}

// ───────────────────── Action-required alerts ─────────────────────────────

export type Alert = {
  id: string;
  level: "danger" | "warning" | "info";
  icon: string;
  title: string;
  detail: string;
  href?: string;
};

// Heuristics: paper stuck in review for > 14 days, unresolved comments,
// books with no editor, papers without target_journal, critical path tasks
// near due with low progress.
const STAGE_AGE_LIMIT: Record<string, number> = {
  outline: 60, draft: 45, review: 14, revise: 21, final: 7, submitted: 90,
};

export function eicAlerts(): Alert[] {
  const { papers, books, comments, tasks } = liveData();
  const out: Alert[] = [];

  // Papers stuck in current stage
  for (const p of papers) {
    const limit = STAGE_AGE_LIMIT[p.stage];
    if (!limit) continue;
    const age = daysSince(p.updated_at);
    if (age > limit) {
      out.push({
        id: `stuck-${p.id}`,
        level: age > limit * 1.5 ? "danger" : "warning",
        icon: "hourglass-outline",
        title: `${p.code} stuck in ${p.stage}`,
        detail: `${age} days since last update (limit ${limit}d)`,
        href: `/(app)/papers/${p.id}`,
      });
    }
  }

  // Submissions in journal review for too long (per Editorial Manager journey)
  // Average peer review for Q1 energy journals ≈ 6-10 weeks; flag at > 56 days.
  for (const p of papers) {
    if (!p.journal_status || !p.submitted_at) continue;
    const reviewDays = daysSince(p.submitted_at);
    const isActive = ["with_editor", "under_review", "decision_pending", "being_processed"].includes(p.journal_status);
    if (isActive && reviewDays > 56) {
      out.push({
        id: `subm-stuck-${p.id}`,
        level: reviewDays > 90 ? "danger" : "warning",
        icon: "paper-plane-outline",
        title: `${p.code} at journal for ${reviewDays}d`,
        detail: `${p.target_journal} · ${p.journal_status.replace(/_/g, " ")} — consider chasing the editor`,
        href: `/(app)/papers/${p.id}`,
      });
    }
    // Decision sitting unanswered
    if (p.journal_status === "revision_requested" && p.decision_at) {
      const since = daysSince(p.decision_at);
      if (since > 14) {
        out.push({
          id: `rev-pending-${p.id}`,
          level: since > 30 ? "danger" : "warning",
          icon: "create-outline",
          title: `${p.code} revision due`,
          detail: `${since} days since the editor asked for a revision`,
          href: `/(app)/papers/${p.id}`,
        });
      }
    }
  }

  // Unresolved comments
  const unresolved = comments.filter((c) => !c.resolved);
  if (unresolved.length > 0) {
    out.push({
      id: "unresolved-comments",
      level: unresolved.length > 5 ? "warning" : "info",
      icon: "chatbubble-ellipses-outline",
      title: `${unresolved.length} unresolved comments`,
      detail: "across active papers and books — review and resolve",
    });
  }

  // Tasks past due that are still incomplete
  const overdueTasks = tasks.filter((t) => t.percent_complete < 100 && daysUntil(t.planned_end) < 0);
  if (overdueTasks.length > 0) {
    out.push({
      id: "overdue-tasks",
      level: "danger",
      icon: "alert-circle-outline",
      title: `${overdueTasks.length} overdue task${overdueTasks.length === 1 ? "" : "s"}`,
      detail: overdueTasks.slice(0, 2).map((t) => t.name).join(" · ") + (overdueTasks.length > 2 ? "…" : ""),
      href: `/(app)/schedule`,
    });
  }

  // Critical path tasks with < 50% progress that are due in < 14 days
  const criticalAtRisk = tasks.filter(
    (t) => t.percent_complete < 50 && daysUntil(t.planned_end) >= 0 && daysUntil(t.planned_end) <= 14,
  );
  if (criticalAtRisk.length > 0) {
    out.push({
      id: "crit-at-risk",
      level: "warning",
      icon: "flame-outline",
      title: `${criticalAtRisk.length} task${criticalAtRisk.length === 1 ? "" : "s"} at risk`,
      detail: "less than 50% complete with < 2 weeks remaining",
      href: `/(app)/schedule`,
    });
  }

  // Books without an editor
  const noEditor = books.filter((b) => b.editor_ids.length === 0);
  if (noEditor.length > 0) {
    out.push({
      id: "no-editor",
      level: "warning",
      icon: "person-add-outline",
      title: `${noEditor.length} book${noEditor.length === 1 ? "" : "s"} missing an editor`,
      detail: noEditor.map((b) => b.code).join(", "),
    });
  }

  // Papers without target journal set
  const noJournal = papers.filter((p) => !p.target_journal || p.target_journal.trim() === "");
  if (noJournal.length > 0) {
    out.push({
      id: "no-journal",
      level: "info",
      icon: "journal-outline",
      title: `${noJournal.length} paper${noJournal.length === 1 ? "" : "s"} without target journal`,
      detail: "pick a journal before locking the manuscript template",
    });
  }

  // Sort: danger first, then warning, then info
  const order = { danger: 0, warning: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]).slice(0, 8);
}

// ───────────────────── Programme health ───────────────────────────────────

export type ProgrammeHealth = {
  programme: Programme;
  paperCount: number;
  bookCount: number;
  taskCount: number;
  progress: number;        // weighted % of all tasks
  variance: number;        // actual - planned at today
  criticalCount: number;
  risk: "ok" | "warn" | "risk";
  nextMilestoneDays: number | null;
  nextMilestoneLabel: string | null;
};

export function programmeHealth(): ProgrammeHealth[] {
  const { papers, books, tasks } = liveData();
  return programmes.map((p) => {
    const ps = papers.filter((x) => x.project_id === p.id);
    const bs = books.filter((x) => x.project_id === p.id);
    const ts = tasks.filter((x) => x.project_id === p.id);

    const totalWeight = ts.reduce((s, t) => s + t.weight, 0) || 1;
    const progress = ts.reduce((s, t) => s + t.percent_complete * t.weight, 0) / totalWeight;

    // Planned progress at today (linear interpolation across project span)
    const ds = ts.map((t) => +new Date(t.planned_start));
    const de = ts.map((t) => +new Date(t.planned_end));
    let plannedAtToday = 0;
    if (ts.length > 0) {
      const min = Math.min(...ds), max = Math.max(...de);
      const todayMs = +today;
      plannedAtToday = ts.reduce((sum, t) => {
        const ts0 = +new Date(t.planned_start);
        const te0 = +new Date(t.planned_end);
        const dur = Math.max(1, te0 - ts0);
        const elapsed = Math.max(0, Math.min(1, (todayMs - ts0) / dur));
        return sum + t.weight * 100 * elapsed;
      }, 0) / totalWeight;
    }

    const variance = progress - plannedAtToday;
    const criticalCount = ts.filter((t) => t.percent_complete === 0 && daysUntil(t.planned_end) < 21).length;

    let risk: ProgrammeHealth["risk"] = "ok";
    if (variance < -10 || criticalCount >= 3) risk = "risk";
    else if (variance < -3 || criticalCount >= 1) risk = "warn";

    // Next milestone = first incomplete task with earliest end date
    const incomplete = ts.filter((t) => t.percent_complete < 100).sort((a, b) => +new Date(a.planned_end) - +new Date(b.planned_end));
    const next = incomplete[0];
    const nextMilestoneDays = next ? daysUntil(next.planned_end) : null;
    const nextMilestoneLabel = next?.name ?? null;

    return {
      programme: p,
      paperCount: ps.length, bookCount: bs.length, taskCount: ts.length,
      progress, variance, criticalCount, risk,
      nextMilestoneDays, nextMilestoneLabel,
    };
  });
}

// ───────────────────── Stage aging ────────────────────────────────────────

export function paperStageAging() {
  const { papers } = liveData();
  const stages = ["outline", "draft", "review", "revise", "final", "submitted"] as const;
  return stages.map((st) => {
    const xs = papers.filter((p) => p.stage === st);
    const ages = xs.map((p) => daysSince(p.updated_at));
    const avg = ages.length === 0 ? 0 : ages.reduce((a, b) => a + b, 0) / ages.length;
    const limit = STAGE_AGE_LIMIT[st] ?? 999;
    const overdue = xs.filter((p) => daysSince(p.updated_at) > limit).length;
    return { stage: st, count: xs.length, avgAge: avg, overdue };
  });
}

// ───────────────────── Upcoming submissions ───────────────────────────────

export function upcomingSubmissions() {
  const { papers, books } = liveData();
  // Map books with target_pubdate (e.g. '2027-Q1') and papers near final stage
  const now = today;
  const items: { id: string; kind: "paper" | "book"; code: string; title: string; when: string; daysOut: number; href: string }[] = [];

  for (const b of books) {
    if (!b.target_pubdate) continue;
    const m = /(\d{4})-Q([1-4])/.exec(b.target_pubdate);
    if (!m) continue;
    const year = +m[1], q = +m[2];
    const month = (q - 1) * 3 + 1;
    const target = new Date(year, month - 1, 15);
    items.push({
      id: b.id, kind: "book", code: b.code, title: b.title,
      when: b.target_pubdate, daysOut: Math.floor((+target - +now) / DAY),
      href: `/(app)/books/${b.id}`,
    });
  }

  // Papers in review/revise: estimate submission ~30 days out
  for (const p of papers) {
    if (p.stage !== "review" && p.stage !== "revise" && p.stage !== "final") continue;
    items.push({
      id: p.id, kind: "paper", code: p.code, title: p.title,
      when: p.stage === "final" ? "ready to submit" : `~30d (in ${p.stage})`,
      daysOut: p.stage === "final" ? 7 : 30,
      href: `/(app)/papers/${p.id}`,
    });
  }

  return items.sort((a, b) => a.daysOut - b.daysOut).slice(0, 6);
}

// ───────────────────── Team workload ──────────────────────────────────────

export type TeamLoad = {
  user: User;
  papers: number;
  books: number;
  leadCount: number;     // programmes / papers they lead
  taskLoad: number;      // open tasks assigned + their weight
};

export function teamWorkload(): TeamLoad[] {
  const { papers, books, tasks } = liveData();
  return users.map((u) => {
    const ps = papers.filter((p) => p.authors.some((a) => a.user_id === u.id));
    const bs = books.filter((b) => b.editor_ids.includes(u.id) || b.contributor_ids.includes(u.id));
    const leadCount =
      programmes.filter((p) => p.lead_id === u.id).length +
      papers.filter((p) => p.authors.some((a) => a.user_id === u.id && a.project_role === "lead")).length;
    const myTasks = tasks.filter((t) => t.assignee_id === u.id && t.percent_complete < 100);
    const taskLoad = myTasks.reduce((s, t) => s + t.weight, 0);
    return { user: u, papers: ps.length, books: bs.length, leadCount, taskLoad };
  }).sort((a, b) => (b.papers + b.books + b.taskLoad) - (a.papers + a.books + a.taskLoad));
}
