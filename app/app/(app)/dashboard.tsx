import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  tasks, tasksForProject, comments, users, userById, paperById, bookById,
  universities, publishers, chaptersForBook,
} from "@/lib/mock";
import { useCurrentUser, visiblePapers, visibleBooks, visibleProgrammes, canSeePaper, canSeeBook } from "@/lib/session";
import { Avatar, Badge, Card, ProgressBar, SectionHeader } from "@/components/ui";
import { Donut, HBar, Pipeline, Spark } from "@/components/charts";
import { theme } from "@/lib/theme";
import { cpm, pertExpected } from "@/lib/cpm";

const STAGE_ORDER = ["outline", "draft", "review", "revise", "final", "submitted"] as const;

const universityColor: Record<string, string> = {
  UM: "#0a84ff", KKU: "#22c55e", PSU: "#f59e0b",
  KMUTT: "#a855f7", KMITL: "#ec4899", UTCC: "#14b8a6",
};

const publisherColor: Record<string, string> = {
  elsevier: "#b91c1c", springer: "#4338ca", mdpi: "#15803d", wiley: "#c2410c",
};

export default function Dashboard() {
  const me = useCurrentUser();
  const papers = visiblePapers(me);
  const books = visibleBooks(me);
  const myProgrammes = visibleProgrammes(me);
  const today = new Date();
  const inDays = (d: string) => Math.ceil((+new Date(d) - +today) / 86400000);

  const stagePipeline = useMemo(() =>
    STAGE_ORDER.map((st) => ({
      label: st, count: papers.filter((p) => p.stage === st).length,
      color:
        st === "outline" ? "#94a3b8" :
        st === "draft" ? "#3b82f6" :
        st === "review" ? "#f59e0b" :
        st === "revise" ? "#fb923c" :
        st === "final" ? "#10b981" :
        "#7c3aed",
    })), [papers]);

  const bookPipeline = useMemo(() => {
    const stages = ["outline", "drafting", "review", "revise", "final", "submitted"] as const;
    return stages.map((st) => ({
      label: st, count: books.filter((b) => b.stage === st).length,
      color:
        st === "outline" ? "#94a3b8" :
        st === "drafting" ? "#3b82f6" :
        st === "review" ? "#f59e0b" :
        st === "revise" ? "#fb923c" :
        st === "final" ? "#10b981" :
        "#7c3aed",
    }));
  }, [books]);

  const byUniversity = useMemo(() =>
    universities.map((u) => ({
      label: u.code,
      value: papers.filter((p) => p.lead_university === u.code).length,
      color: universityColor[u.code] ?? theme.colors.textMuted,
    })).filter((s) => s.value > 0), [papers]);

  const byPublisher = useMemo(() =>
    publishers.map((p) => ({
      label: p.name,
      value: papers.filter((pp) => pp.publisher_code === p.code).length,
      color: publisherColor[p.code] ?? theme.colors.textMuted,
    })).filter((s) => s.value > 0), [papers]);

  const programmes = useMemo(() => {
    const ids = myProgrammes.map((p) => p.id);
    return ids.map((pid) => {
      // recompute closure inside memo
      const ts = tasksForProject(pid);
      const ps = papers.filter((p) => p.project_id === pid);
      const overall = ts.length === 0 ? 0 :
        ts.reduce((s, t) => s + t.percent_complete * t.weight, 0) /
        ts.reduce((s, t) => s + t.weight, 0);
      let critical = 0;
      try {
        const r = cpm(
          ts.map((t) => ({ id: t.id, duration: pertExpected(t.optimistic_days, t.most_likely_days, t.pessimistic_days) })),
          ts.flatMap((t) => t.preds.map((d) => ({ from: d.from, to: t.id, type: d.type as any, lag: d.lag }))),
        );
        critical = [...r.values()].filter((x) => x.isCritical).length;
      } catch {}
      return {
        id: pid,
        name: pid.replace("prj-", "").replace(/-/g, " "),
        paper_count: ps.length,
        task_count: ts.length,
        progress: overall,
        critical,
      };
    }).sort((a, b) => b.task_count - a.task_count);
  }, [myProgrammes]);

  const dueSoon = useMemo(() => {
    const visibleProjectIds = new Set(myProgrammes.map((p) => p.id));
    return tasks
      .filter((t) => visibleProjectIds.has(t.project_id))
      .filter((t) => t.percent_complete < 100 && inDays(t.planned_end) <= 21 && inDays(t.planned_end) >= -7)
      .sort((a, b) => +new Date(a.planned_end) - +new Date(b.planned_end))
      .slice(0, 5);
  }, [myProgrammes]);

  const recentActivity = useMemo(() => {
    const items: Array<{ id: string; type: "comment" | "stage" | "book"; date: string; user: any; text: string; href: string }> = [];
    for (const c of comments) {
      const u = userById(c.author_id);
      if (c.paper_id) {
        const p = paperById(c.paper_id);
        if (!p || !canSeePaper(me, p)) continue;
        items.push({ id: c.id, type: "comment", date: c.created_at, user: u, text: `commented on ${p.code}`, href: `/(app)/papers/${c.paper_id}` });
      } else if (c.book_id) {
        const b = bookById(c.book_id);
        if (!b || !canSeeBook(me, b)) continue;
        items.push({ id: c.id, type: "comment", date: c.created_at, user: u, text: `commented on ${b.code}`, href: `/(app)/books/${c.book_id}` });
      }
    }
    for (const p of papers.slice(0, 4)) {
      items.push({ id: `sp-${p.id}`, type: "stage", date: p.updated_at, user: userById("me"), text: `${p.code} → ${p.stage}`, href: `/(app)/papers/${p.id}` });
    }
    for (const b of books.slice(0, 4)) {
      items.push({ id: `sb-${b.id}`, type: "book", date: b.updated_at, user: userById("me"), text: `${b.code} → ${b.stage.replace("_", " ")}`, href: `/(app)/books/${b.id}` });
    }
    return items.sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 8);
  }, [me, papers, books]);

  const totalPapers = papers.length;
  const inProgress = papers.filter((p) => ["draft", "review", "revise"].includes(p.stage)).length;
  const allTasks = tasks.length;
  const allCritical = programmes.reduce((s, p) => s + p.critical, 0);
  const dueThisWeek = tasks.filter((t) => t.percent_complete < 100 && inDays(t.planned_end) >= 0 && inDays(t.planned_end) <= 7).length;
  const overall = tasks.length === 0 ? 0 :
    tasks.reduce((s, t) => s + t.percent_complete * t.weight, 0) /
    tasks.reduce((s, t) => s + t.weight, 0);
  const trend = [12, 15, 14, 18, 22, 28, 31, 35, overall];

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 32 }}>
      {/* Welcome */}
      <View style={s.welcomeRow}>
        <Avatar name={me.full_name} color={me.avatar_color} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={s.hello}>Welcome back, {me.full_name.split(" ")[0]}</Text>
          <Text style={s.dim}>{today.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</Text>
        </View>
        <Badge text={me.role.toUpperCase()} tone="primary" />
      </View>

      {/* KPI cards */}
      <View style={s.kpiRow}>
        <KpiCard icon="document-text" tone="primary" value={String(totalPapers)} label="Papers" sub={`${inProgress} in progress`} />
        <KpiCard icon="book" tone="success" value={String(books.length)} label="Books" sub={`${books.filter((b) => b.stage === "drafting").length} drafting`} />
        <KpiCard icon="git-branch" tone="primary" value={String(programmes.length)} label="Programmes" sub={`${allTasks} tasks`} />
        <KpiCard icon="flame" tone="danger" value={String(allCritical)} label="Critical tasks" sub="on critical path" />
        <KpiCard icon="time" tone="warning" value={String(dueThisWeek)} label="Due in 7 days" sub="needs attention" />
      </View>

      {/* Progress overview row */}
      <Card style={{ marginBottom: theme.spacing.md }}>
        <View style={s.overviewRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.h3}>Overall portfolio progress</Text>
            <Text style={s.dim}>weighted across all tasks in all programmes</Text>
            <View style={{ marginTop: 12 }}>
              <View style={s.overviewTop}>
                <Text style={s.overviewPct}>{overall.toFixed(0)}%</Text>
                <Spark values={trend} width={140} height={36} color={theme.colors.success} />
              </View>
              <ProgressBar percent={overall} height={8} />
            </View>
          </View>
        </View>
      </Card>

      {/* Pipelines */}
      <SectionHeader title="Paper pipeline" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        <Pipeline steps={stagePipeline} />
      </Card>

      <SectionHeader title="Book pipeline" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        <Pipeline steps={bookPipeline} />
        <View style={{ flexDirection: "row", gap: 6, marginTop: theme.spacing.sm }}>
          {books.slice(0, 6).map((b) => (
            <Link key={b.id} href={`/(app)/books/${b.id}`} asChild>
              <Pressable>
                <View style={{ width: 22, height: 30, borderRadius: 3, backgroundColor: b.cover_color, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 2, shadowOffset: { width: 1, height: 1 } }} />
              </Pressable>
            </Link>
          ))}
          <Link href="/(app)/books" asChild>
            <Pressable style={{ height: 30, paddingHorizontal: 8, justifyContent: "center" }}>
              <Text style={s.linkText}>+{books.length - 6} see all</Text>
            </Pressable>
          </Link>
        </View>
      </Card>

      {/* Two charts side by side */}
      <View style={s.chartsRow}>
        <Card style={s.chartCard}>
          <Text style={s.h3}>By university</Text>
          <View style={s.donutRow}>
            <Donut slices={byUniversity} centerLabel="papers" centerValue={totalPapers} size={120} />
            <View style={{ flex: 1, gap: 4 }}>
              {byUniversity.map((u) => (
                <View key={u.label} style={s.legendRow}>
                  <View style={[s.dot, { backgroundColor: u.color }]} />
                  <Text style={s.legendLabel}>{u.label}</Text>
                  <Text style={s.legendValue}>{u.value}</Text>
                </View>
              ))}
            </View>
          </View>
        </Card>

        <Card style={s.chartCard}>
          <Text style={s.h3}>By publisher</Text>
          <View style={s.donutRow}>
            <Donut slices={byPublisher} centerLabel="papers" centerValue={totalPapers} size={120} />
            <View style={{ flex: 1, gap: 4 }}>
              {byPublisher.map((p) => (
                <View key={p.label} style={s.legendRow}>
                  <View style={[s.dot, { backgroundColor: p.color }]} />
                  <Text style={s.legendLabel} numberOfLines={1}>{p.label}</Text>
                  <Text style={s.legendValue}>{p.value}</Text>
                </View>
              ))}
            </View>
          </View>
        </Card>
      </View>

      {/* Active programmes */}
      <SectionHeader
        title="Active programmes"
        action={
          <Link href="/(app)/schedule" asChild>
            <Pressable style={s.linkBtn}><Text style={s.linkText}>See all</Text></Pressable>
          </Link>
        }
      />
      {programmes.slice(0, 3).map((p) => (
        <Link key={p.id} href={`/(app)/projects/${p.id}/gantt`} asChild>
          <Pressable>
            <Card style={{ marginBottom: theme.spacing.sm }}>
              <View style={s.progRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.progName}>{p.name.toUpperCase()}</Text>
                  <Text style={s.progMeta}>
                    {p.paper_count} papers · {p.task_count} tasks
                    {p.critical > 0 ? ` · ${p.critical} critical` : ""}
                  </Text>
                </View>
                <Text style={[s.progPct, p.task_count === 0 && { color: theme.colors.textDim }]}>
                  {p.progress.toFixed(0)}%
                </Text>
              </View>
              <View style={{ marginTop: 8 }}>
                <ProgressBar percent={p.progress} height={5} />
              </View>
            </Card>
          </Pressable>
        </Link>
      ))}

      {/* Two-column: due-soon + activity */}
      <View style={s.twoCol}>
        <View style={s.col}>
          <SectionHeader title="Due soon" />
          <Card>
            {dueSoon.length === 0 && <Text style={s.dim}>Nothing due in the next 3 weeks.</Text>}
            {dueSoon.map((t, i) => {
              const days = inDays(t.planned_end);
              const overdue = days < 0;
              const a = t.assignee_id ? userById(t.assignee_id) : null;
              return (
                <View key={t.id} style={[s.dueRow, i === 0 && { borderTopWidth: 0 }]}>
                  {a && <Avatar name={a.full_name} color={a.avatar_color} size={26} />}
                  <View style={{ flex: 1 }}>
                    <Text style={s.dueName} numberOfLines={1}>{t.name}</Text>
                    <Text style={s.dueMeta}>
                      {overdue ? `overdue ${Math.abs(days)}d` : days === 0 ? "today" : `in ${days}d`} ·{" "}
                      {t.percent_complete}% done
                    </Text>
                  </View>
                  {overdue && <Badge text="overdue" tone="danger" />}
                </View>
              );
            })}
          </Card>
        </View>

        <View style={s.col}>
          <SectionHeader title="Recent activity" />
          <Card>
            {recentActivity.map((a, i) => (
              <Pressable
                key={a.id} onPress={() => router.push(a.href as any)}
                style={[s.actRow, i === 0 && { borderTopWidth: 0 }]}
              >
                {a.user && <Avatar name={a.user.full_name} color={a.user.avatar_color} size={26} />}
                <View style={{ flex: 1 }}>
                  <Text style={s.actText} numberOfLines={2}>
                    <Text style={s.actUser}>{a.user?.full_name ?? "—"}</Text> {a.text}
                  </Text>
                  <Text style={s.actDate}>{new Date(a.date).toLocaleDateString()}</Text>
                </View>
                <Ionicons
                  name={a.type === "comment" ? "chatbubble-outline" : a.type === "book" ? "book-outline" : "git-commit-outline"}
                  size={14} color={theme.colors.textMuted}
                />
              </Pressable>
            ))}
          </Card>
        </View>
      </View>

      {/* Quick actions */}
      <SectionHeader title="Quick actions" />
      <View style={s.quickRow}>
        <Link href="/(app)/orgchart" asChild>
          <Pressable style={s.qa}>
            <Ionicons name="people-outline" size={20} color={theme.colors.primary} />
            <Text style={s.qaLabel}>Org Chart</Text>
          </Pressable>
        </Link>
        <Link href="/(app)/library" asChild>
          <Pressable style={s.qa}>
            <Ionicons name="library-outline" size={20} color={theme.colors.primary} />
            <Text style={s.qaLabel}>Library</Text>
          </Pressable>
        </Link>
        <QuickAction icon="add-circle-outline" label="New paper" />
        <QuickAction icon="book-outline" label="New book" />
        <QuickAction icon="calendar-outline" label="New task" />
        <QuickAction icon="cloud-upload-outline" label="Sync 01_Papers" />
      </View>

      {/* Integrations summary */}
      <SectionHeader title="Integrations" />
      <Card>
        <View style={s.intRow}>
          <Pill icon="book-outline" label="Zotero" connected />
          <Pill icon="cloud-outline" label="Mendeley" connected />
          <Pill icon="logo-github" label="GitHub" connected />
          <Pill icon="hardware-chip-outline" label="MATLAB" connected />
          <Pill icon="document-text-outline" label="OnlyOffice" connected />
          <Pill icon="cube-outline" label="ORCID" />
        </View>
      </Card>
    </ScrollView>
  );
}

function KpiCard({
  icon, value, label, sub, tone,
}: { icon: any; value: string; label: string; sub: string; tone: "primary" | "success" | "danger" | "warning" }) {
  const colorMap = {
    primary: theme.colors.primary,
    success: theme.colors.success,
    danger:  theme.colors.danger,
    warning: theme.colors.warning,
  };
  const bgMap = {
    primary: theme.colors.primaryBg,
    success: "#dcfce7",
    danger:  "#fee2e2",
    warning: "#fef3c7",
  };
  return (
    <View style={s.kpi}>
      <View style={[s.kpiIconBox, { backgroundColor: bgMap[tone] }]}>
        <Ionicons name={icon} size={18} color={colorMap[tone]} />
      </View>
      <Text style={s.kpiValue}>{value}</Text>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={s.kpiSub}>{sub}</Text>
    </View>
  );
}

function QuickAction({ icon, label }: { icon: any; label: string }) {
  return (
    <Pressable style={s.qa}>
      <Ionicons name={icon} size={20} color={theme.colors.primary} />
      <Text style={s.qaLabel}>{label}</Text>
    </Pressable>
  );
}

function Pill({ icon, label, connected }: { icon: any; label: string; connected?: boolean }) {
  return (
    <View style={[s.pill, connected && s.pillConnected]}>
      <Ionicons name={icon} size={14} color={connected ? theme.colors.success : theme.colors.textMuted} />
      <Text style={[s.pillText, connected && { color: theme.colors.text }]}>{label}</Text>
      <View style={[s.pillDot, { backgroundColor: connected ? theme.colors.success : theme.colors.textDim }]} />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  welcomeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: theme.spacing.lg },
  hello: { ...theme.font.h2 },
  dim: { ...theme.font.small, color: theme.colors.textMuted },

  kpiRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.md, flexWrap: "wrap" },
  kpi: { flex: 1, minWidth: 140, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border, padding: theme.spacing.md },
  kpiIconBox: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  kpiValue: { fontSize: 26, fontWeight: "700", color: theme.colors.text },
  kpiLabel: { ...theme.font.label, color: theme.colors.text, fontWeight: "600" },
  kpiSub: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  overviewRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  overviewTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  overviewPct: { fontSize: 32, fontWeight: "700", color: theme.colors.success },
  h3: { ...theme.font.h3, color: theme.colors.text, marginBottom: 4 },

  chartsRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.md, flexWrap: "wrap" },
  chartCard: { flex: 1, minWidth: 280 },
  donutRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { ...theme.font.small, color: theme.colors.text, flex: 1 },
  legendValue: { ...theme.font.small, color: theme.colors.text, fontWeight: "700" },

  progRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  progName: { ...theme.font.h3, color: theme.colors.text, fontSize: 14 },
  progMeta: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
  progPct: { fontSize: 18, fontWeight: "700", color: theme.colors.primary },

  linkBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  linkText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },

  twoCol: { flexDirection: "row", gap: theme.spacing.md, flexWrap: "wrap" },
  col: { flex: 1, minWidth: 280 },

  dueRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.colors.border },
  dueName: { ...theme.font.body, color: theme.colors.text, fontWeight: "500" },
  dueMeta: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 1 },

  actRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.colors.border },
  actText: { ...theme.font.body, color: theme.colors.text },
  actUser: { fontWeight: "600" },
  actDate: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 1 },

  quickRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.md, flexWrap: "wrap" },
  qa: { flex: 1, minWidth: 130, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 12, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.primary },
  qaLabel: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },

  intRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, backgroundColor: theme.colors.bg, borderWidth: 1, borderColor: theme.colors.border },
  pillConnected: { backgroundColor: "#f0fdf4", borderColor: "#86efac" },
  pillText: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "500" },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
});
