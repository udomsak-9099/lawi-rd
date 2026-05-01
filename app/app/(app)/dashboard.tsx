import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  comments, users, userById, paperById, bookById, universities, publishers,
} from "@/lib/mock";
import {
  useCurrentUser, visiblePapers, visibleBooks, visibleProgrammes, canSeePaper, canSeeBook,
} from "@/lib/session";
import {
  eicAlerts, programmeHealth, paperStageAging, upcomingSubmissions, teamWorkload,
  daysSince, daysUntil,
} from "@/lib/dashboard";
import { Avatar, Badge, Card, ProgressBar, SectionHeader } from "@/components/ui";
import { Donut, Spark } from "@/components/charts";
import { theme } from "@/lib/theme";

const universityColor: Record<string, string> = {
  UM: "#0a84ff", KKU: "#22c55e", PSU: "#f59e0b",
  KMUTT: "#a855f7", KMITL: "#ec4899", UTCC: "#14b8a6", LAWI: "#06b6d4",
};

export default function Dashboard() {
  const me = useCurrentUser();
  const today = new Date();

  const papers = visiblePapers(me);
  const books = visibleBooks(me);
  const myProgrammes = visibleProgrammes(me);

  const alerts = useMemo(() => eicAlerts(), []);
  const health = useMemo(() => programmeHealth().filter((h) => myProgrammes.some((p) => p.id === h.programme.id)), [myProgrammes]);
  const aging = useMemo(() => paperStageAging(), []);
  const submissions = useMemo(() => upcomingSubmissions().filter((it) =>
    it.kind === "paper" ? canSeePaper(me, paperById(it.id)!) : canSeeBook(me, bookById(it.id)!),
  ), [me]);
  const workload = useMemo(() => teamWorkload().slice(0, 6), []);

  const inProgress = papers.filter((p) => ["draft", "review", "revise"].includes(p.stage)).length;
  const inReview = papers.filter((p) => p.stage === "review").length;
  const overall = useMemo(() => {
    const all = health.flatMap((h) => Array(h.taskCount).fill(h.progress));
    return all.length === 0 ? 0 : all.reduce((a, b) => a + b, 0) / all.length;
  }, [health]);
  const trend = [12, 15, 14, 18, 22, 28, 31, 35, overall];

  const submissionsThisQ = books.filter((b) => b.stage === "submitted" || b.stage === "in_press").length
    + papers.filter((p) => p.stage === "submitted").length;

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 32 }}>
      {/* Welcome bar */}
      <View style={s.welcomeBar}>
        <Avatar name={me.full_name} color={me.avatar_color} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={s.helloSm}>Welcome back, {me.full_name.split(" ")[0]}</Text>
          <Text style={s.dim}>{today.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</Text>
        </View>
        <Badge text={me.role.toUpperCase()} tone="primary" />
      </View>

      {/* ── 1. Action required ── */}
      {alerts.length > 0 && (
        <View style={s.alertCard}>
          <View style={s.alertHead}>
            <View style={[s.alertHeadIcon, { backgroundColor: "#fef2f2" }]}>
              <Ionicons name="alert-circle" size={18} color={theme.colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.alertTitle}>Action required</Text>
              <Text style={s.dim}>{alerts.length} item{alerts.length === 1 ? "" : "s"} need your attention</Text>
            </View>
          </View>
          <View style={{ marginTop: 4 }}>
            {alerts.map((a) => {
              const tone =
                a.level === "danger" ? { bg: "#fef2f2", border: theme.colors.danger, color: theme.colors.danger } :
                a.level === "warning" ? { bg: "#fffbeb", border: theme.colors.warning, color: theme.colors.warning } :
                { bg: "#eff6ff", border: theme.colors.primary, color: theme.colors.primary };
              const inner = (
                <View style={[s.alertRow, { borderLeftColor: tone.border, backgroundColor: tone.bg }]}>
                  <Ionicons name={a.icon as any} size={16} color={tone.color} />
                  <View style={{ flex: 1 }}>
                    <Text style={[s.alertRowTitle, { color: tone.color }]}>{a.title}</Text>
                    <Text style={s.alertRowDetail}>{a.detail}</Text>
                  </View>
                  {a.href && <Ionicons name="chevron-forward" size={14} color={tone.color} />}
                </View>
              );
              return a.href
                ? <Link key={a.id} href={a.href as any} asChild><Pressable>{inner}</Pressable></Link>
                : <View key={a.id}>{inner}</View>;
            })}
          </View>
        </View>
      )}

      {/* ── 2. KPIs (compact + sub-stats) ── */}
      <View style={s.kpiRow}>
        <Kpi tone="primary" icon="document-text" big={String(papers.length)} label="Papers" sub={`${inProgress} active · ${inReview} in review`} />
        <Kpi tone="success" icon="book"          big={String(books.length)}  label="Books"  sub={`${books.filter((b) => b.stage === "drafting").length} drafting`} />
        <Kpi tone="warning" icon="paper-plane"   big={String(submissionsThisQ)} label="Submitted" sub={"this quarter"} />
        <Kpi tone="danger"  icon="flame"         big={String(health.reduce((s, h) => s + h.criticalCount, 0))} label="At-risk tasks" sub={"critical path attention"} />
      </View>

      {/* ── 3. Overall portfolio progress + trend ── */}
      <Card style={{ marginBottom: theme.spacing.md }}>
        <View style={s.portfolioRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.h3}>Portfolio progress</Text>
            <Text style={s.dim}>weighted across all visible programmes</Text>
            <View style={{ marginTop: 8 }}>
              <ProgressBar percent={overall} height={8} />
            </View>
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            <Text style={s.bigPct}>{overall.toFixed(0)}%</Text>
            <Spark values={trend} width={120} height={28} color={theme.colors.success} />
          </View>
        </View>
      </Card>

      {/* ── 4. Programme health board ── */}
      <SectionHeader title="Programme health" action={<Link href="/(app)/schedule" asChild><Pressable><Text style={s.linkText}>See schedule</Text></Pressable></Link>} />
      <View style={{ gap: 8, marginBottom: theme.spacing.md }}>
        {health.map((h) => {
          const riskTone =
            h.risk === "risk" ? { color: theme.colors.danger, bg: "#fef2f2", label: "AT RISK" } :
            h.risk === "warn" ? { color: theme.colors.warning, bg: "#fffbeb", label: "WATCH" } :
            { color: theme.colors.success, bg: "#f0fdf4", label: "ON TRACK" };
          return (
            <Link key={h.programme.id} href={`/(app)/projects/${h.programme.id}/gantt`} asChild>
              <Pressable>
                <View style={s.healthRow}>
                  <View style={[s.healthDot, { backgroundColor: h.programme.color }]} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={s.healthTopRow}>
                      <Text style={s.healthName}>{h.programme.name}</Text>
                      <View style={[s.healthBadge, { backgroundColor: riskTone.bg }]}>
                        <Text style={[s.healthBadgeText, { color: riskTone.color }]}>{riskTone.label}</Text>
                      </View>
                    </View>
                    <View style={s.healthMeta}>
                      <Text style={s.dim}>{h.paperCount}p · {h.bookCount}b · {h.taskCount}t</Text>
                      <Text style={[s.healthVar, h.variance >= 0 ? { color: theme.colors.success } : { color: theme.colors.danger }]}>
                        {h.variance >= 0 ? "+" : ""}{h.variance.toFixed(1)}% vs plan
                      </Text>
                      {h.nextMilestoneDays !== null && (
                        <Text style={s.dim} numberOfLines={1}>
                          • next: {h.nextMilestoneLabel} ({h.nextMilestoneDays >= 0 ? `in ${h.nextMilestoneDays}d` : `overdue ${-h.nextMilestoneDays}d`})
                        </Text>
                      )}
                    </View>
                    <View style={{ marginTop: 4 }}>
                      <ProgressBar percent={h.progress} height={5} />
                    </View>
                  </View>
                  <Text style={s.healthPct}>{h.progress.toFixed(0)}%</Text>
                </View>
              </Pressable>
            </Link>
          );
        })}
      </View>

      {/* ── 5. Pipeline aging ── */}
      <SectionHeader title="Paper pipeline · aging" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        <View style={s.agingRow}>
          {aging.map((a) => (
            <View key={a.stage} style={s.agingCell}>
              <Text style={[s.agingCount, a.overdue > 0 && { color: theme.colors.danger }]}>{a.count}</Text>
              <Text style={s.agingStage}>{a.stage}</Text>
              <Text style={s.agingAvg}>{a.count === 0 ? "—" : `avg ${a.avgAge.toFixed(0)}d`}</Text>
              {a.overdue > 0 && (
                <View style={s.agingOverdue}>
                  <Ionicons name="warning" size={9} color={theme.colors.danger} />
                  <Text style={s.agingOverdueText}>{a.overdue} overdue</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      </Card>

      {/* ── 6. Upcoming submissions ── */}
      <SectionHeader title="Upcoming submissions" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        {submissions.length === 0 && <Text style={s.dim}>Nothing scheduled in the next quarter.</Text>}
        {submissions.map((it, i) => (
          <Link key={it.id + it.kind} href={it.href as any} asChild>
            <Pressable>
              <View style={[s.submissionRow, i === 0 && { borderTopWidth: 0 }]}>
                <View style={[s.submissionTimeBox, it.daysOut < 14 ? { backgroundColor: "#fffbeb", borderColor: theme.colors.warning } : { borderColor: theme.colors.border }]}>
                  <Text style={[s.submissionTimeBig, it.daysOut < 14 && { color: theme.colors.warning }]}>
                    {it.daysOut < 0 ? "OVD" : `${it.daysOut}d`}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={s.submissionCode}>{it.code}</Text>
                    <View style={[s.submissionType, { backgroundColor: it.kind === "paper" ? theme.colors.primaryBg : "#dcfce7" }]}>
                      <Text style={[s.submissionTypeText, { color: it.kind === "paper" ? theme.colors.primary : theme.colors.success }]}>{it.kind}</Text>
                    </View>
                  </View>
                  <Text style={s.submissionTitle} numberOfLines={1}>{it.title}</Text>
                  <Text style={s.dim}>{it.when}</Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color={theme.colors.textMuted} />
              </View>
            </Pressable>
          </Link>
        ))}
      </Card>

      {/* ── 7. Team workload + activity ── */}
      <View style={s.twoCol}>
        <View style={s.col}>
          <SectionHeader title="Team workload" />
          <Card>
            {workload.map((w, i) => (
              <View key={w.user.id} style={[s.workRow, i === 0 && { borderTopWidth: 0 }]}>
                <Avatar name={w.user.full_name} color={w.user.avatar_color} size={28} />
                <View style={{ flex: 1 }}>
                  <Text style={s.workName} numberOfLines={1}>{w.user.full_name}</Text>
                  <Text style={s.dim}>{w.user.role} · {w.user.university_code}</Text>
                </View>
                <View style={s.workChips}>
                  <View style={s.workChip}>
                    <Ionicons name="document-text-outline" size={11} color={theme.colors.textMuted} />
                    <Text style={s.workChipText}>{w.papers}</Text>
                  </View>
                  <View style={s.workChip}>
                    <Ionicons name="book-outline" size={11} color={theme.colors.textMuted} />
                    <Text style={s.workChipText}>{w.books}</Text>
                  </View>
                  {w.leadCount > 0 && (
                    <View style={[s.workChip, { backgroundColor: theme.colors.primaryBg }]}>
                      <Ionicons name="star" size={11} color={theme.colors.primary} />
                      <Text style={[s.workChipText, { color: theme.colors.primary }]}>{w.leadCount}</Text>
                    </View>
                  )}
                </View>
              </View>
            ))}
          </Card>
        </View>

        <View style={s.col}>
          <SectionHeader title="Recent activity" />
          <Card>
            {comments.slice(0, 5).map((c, i) => {
              const u = userById(c.author_id);
              const target = c.paper_id ? paperById(c.paper_id) : c.book_id ? bookById(c.book_id) : null;
              const code = c.paper_id ? paperById(c.paper_id)?.code : c.book_id ? bookById(c.book_id)?.code : "";
              const href = c.paper_id ? `/(app)/papers/${c.paper_id}` : c.book_id ? `/(app)/books/${c.book_id}` : "#";
              if (!target) return null;
              return (
                <Link key={c.id} href={href as any} asChild>
                  <Pressable>
                    <View style={[s.actRow, i === 0 && { borderTopWidth: 0 }]}>
                      {u && <Avatar name={u.full_name} color={u.avatar_color} size={26} />}
                      <View style={{ flex: 1 }}>
                        <Text style={s.actText} numberOfLines={2}>
                          <Text style={s.actUser}>{u?.full_name ?? "—"}</Text> on <Text style={s.actCode}>{code}</Text>
                        </Text>
                        <Text style={s.actDate}>{daysSince(c.created_at)}d ago{c.resolved ? " · resolved" : ""}</Text>
                      </View>
                      <Ionicons name="chatbubble-outline" size={14} color={theme.colors.textMuted} />
                    </View>
                  </Pressable>
                </Link>
              );
            })}
          </Card>
        </View>
      </View>

      {/* ── 8. Distribution donuts (compact bottom) ── */}
      <SectionHeader title="Portfolio mix" />
      <View style={s.distRow}>
        <Card style={s.distCard}>
          <Text style={s.distTitle}>By university</Text>
          <View style={s.distRowInner}>
            <Donut size={84} centerLabel="papers" centerValue={papers.length} slices={
              universities.map((u) => ({
                label: u.code,
                value: papers.filter((p) => p.lead_university === u.code).length,
                color: universityColor[u.code] ?? theme.colors.textMuted,
              })).filter((s) => s.value > 0)
            } />
            <View style={{ flex: 1, gap: 2 }}>
              {universities.map((u) => {
                const v = papers.filter((p) => p.lead_university === u.code).length;
                if (v === 0) return null;
                return (
                  <View key={u.code} style={s.legendRow}>
                    <View style={[s.legendDot, { backgroundColor: universityColor[u.code] ?? theme.colors.textMuted }]} />
                    <Text style={s.legendLabel}>{u.code}</Text>
                    <Text style={s.legendValue}>{v}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </Card>
        <Card style={s.distCard}>
          <Text style={s.distTitle}>By publisher</Text>
          <View style={s.distRowInner}>
            <Donut size={84} centerLabel="papers" centerValue={papers.length} slices={
              publishers.map((p) => ({
                label: p.name,
                value: papers.filter((pp) => pp.publisher_code === p.code).length,
                color: p.code === "elsevier" ? "#b91c1c" : p.code === "springer" ? "#4338ca" : p.code === "mdpi" ? "#15803d" : "#c2410c",
              })).filter((s) => s.value > 0)
            } />
            <View style={{ flex: 1, gap: 2 }}>
              {publishers.map((p) => {
                const v = papers.filter((pp) => pp.publisher_code === p.code).length;
                if (v === 0) return null;
                return (
                  <View key={p.code} style={s.legendRow}>
                    <View style={[s.legendDot, { backgroundColor: p.code === "elsevier" ? "#b91c1c" : p.code === "springer" ? "#4338ca" : p.code === "mdpi" ? "#15803d" : "#c2410c" }]} />
                    <Text style={s.legendLabel} numberOfLines={1}>{p.name}</Text>
                    <Text style={s.legendValue}>{v}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </Card>
      </View>

      {/* ── 9. Quick actions ── */}
      <SectionHeader title="Quick actions" />
      <View style={s.quickRow}>
        <Link href="/(app)/orgchart" asChild>
          <Pressable style={s.qa}>
            <Ionicons name="people-outline" size={16} color={theme.colors.primary} />
            <Text style={s.qaLabel}>Org Chart</Text>
          </Pressable>
        </Link>
        <Link href="/(app)/library" asChild>
          <Pressable style={s.qa}>
            <Ionicons name="library-outline" size={16} color={theme.colors.primary} />
            <Text style={s.qaLabel}>Library</Text>
          </Pressable>
        </Link>
        <Link href="/(app)/publications" asChild>
          <Pressable style={s.qa}>
            <Ionicons name="albums-outline" size={16} color={theme.colors.primary} />
            <Text style={s.qaLabel}>My Publications</Text>
          </Pressable>
        </Link>
      </View>
    </ScrollView>
  );
}

function Kpi({ icon, big, label, sub, tone }: { icon: any; big: string; label: string; sub: string; tone: "primary" | "success" | "warning" | "danger" }) {
  const colorMap = {
    primary: { color: theme.colors.primary, bg: theme.colors.primaryBg },
    success: { color: theme.colors.success, bg: "#dcfce7" },
    warning: { color: theme.colors.warning, bg: "#fef3c7" },
    danger:  { color: theme.colors.danger,  bg: "#fee2e2" },
  };
  const c = colorMap[tone];
  return (
    <View style={s.kpi}>
      <View style={[s.kpiIcon, { backgroundColor: c.bg }]}>
        <Ionicons name={icon} size={14} color={c.color} />
      </View>
      <Text style={s.kpiBig}>{big}</Text>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={s.kpiSub} numberOfLines={2}>{sub}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },

  welcomeBar: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: theme.spacing.md },
  helloSm: { ...theme.font.h3, color: theme.colors.text, fontSize: 16 },
  dim: { ...theme.font.small, color: theme.colors.textMuted },
  h3: { ...theme.font.h3 },

  // Alert card
  alertCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.danger, marginBottom: theme.spacing.md },
  alertHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  alertHeadIcon: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  alertTitle: { ...theme.font.h3, color: theme.colors.danger, fontSize: 15 },
  alertRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, marginVertical: 3, borderRadius: theme.radius.sm, borderLeftWidth: 4 },
  alertRowTitle: { ...theme.font.body, fontWeight: "700", fontSize: 13 },
  alertRowDetail: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 1, fontSize: 11 },

  // KPIs
  kpiRow: { flexDirection: "row", gap: 8, marginBottom: theme.spacing.md, flexWrap: "wrap" },
  kpi: { flex: 1, minWidth: 140, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border, padding: 12 },
  kpiIcon: { width: 26, height: 26, borderRadius: 6, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  kpiBig: { fontSize: 24, fontWeight: "800", color: theme.colors.text },
  kpiLabel: { ...theme.font.label, color: theme.colors.text, fontWeight: "600", marginTop: 1 },
  kpiSub: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2, fontSize: 11 },

  // Portfolio
  portfolioRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  bigPct: { fontSize: 28, fontWeight: "800", color: theme.colors.success },

  // Programme health
  healthRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border },
  healthDot: { width: 4, height: 36, borderRadius: 2, alignSelf: "center" },
  healthTopRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  healthName: { ...theme.font.body, fontWeight: "700", color: theme.colors.text, flex: 1 },
  healthBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.sm },
  healthBadgeText: { ...theme.font.small, fontWeight: "700", fontSize: 9, letterSpacing: 0.5 },
  healthMeta: { flexDirection: "row", gap: 6, flexWrap: "wrap", alignItems: "center" },
  healthVar: { ...theme.font.small, fontWeight: "700", fontSize: 11 },
  healthPct: { fontSize: 18, fontWeight: "700", color: theme.colors.text, width: 44, textAlign: "right" },

  // Aging
  agingRow: { flexDirection: "row", gap: 6 },
  agingCell: { flex: 1, padding: 8, alignItems: "center", backgroundColor: theme.colors.bg, borderRadius: theme.radius.sm, gap: 2 },
  agingCount: { fontSize: 18, fontWeight: "700", color: theme.colors.text },
  agingStage: { ...theme.font.small, color: theme.colors.text, fontWeight: "600", fontSize: 10, textTransform: "uppercase" },
  agingAvg: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 10 },
  agingOverdue: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 2, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4, backgroundColor: "#fef2f2" },
  agingOverdueText: { ...theme.font.small, color: theme.colors.danger, fontSize: 9, fontWeight: "700" },

  // Submissions
  submissionRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.colors.border },
  submissionTimeBox: { width: 48, paddingVertical: 6, borderRadius: theme.radius.sm, borderWidth: 1, alignItems: "center" },
  submissionTimeBig: { fontSize: 13, fontWeight: "800", color: theme.colors.text },
  submissionCode: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "700" },
  submissionType: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: theme.radius.full },
  submissionTypeText: { ...theme.font.small, fontWeight: "700", fontSize: 9 },
  submissionTitle: { ...theme.font.body, fontWeight: "600", color: theme.colors.text, marginTop: 1 },

  // Two-col workload + activity
  twoCol: { flexDirection: "row", gap: theme.spacing.md, flexWrap: "wrap", marginBottom: theme.spacing.md },
  col: { flex: 1, minWidth: 280 },
  workRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: theme.colors.border },
  workName: { ...theme.font.body, fontWeight: "600", color: theme.colors.text, fontSize: 13 },
  workChips: { flexDirection: "row", gap: 3 },
  workChip: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 6, paddingVertical: 2, borderRadius: theme.radius.full, backgroundColor: theme.colors.bg },
  workChipText: { ...theme.font.small, color: theme.colors.text, fontWeight: "700", fontSize: 11 },
  actRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: theme.colors.border },
  actText: { ...theme.font.body, color: theme.colors.text, fontSize: 12 },
  actUser: { fontWeight: "700" },
  actCode: { fontWeight: "700", color: theme.colors.primary },
  actDate: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 1, fontSize: 10 },

  // Distribution
  distRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.md, flexWrap: "wrap" },
  distCard: { flex: 1, minWidth: 280 },
  distTitle: { ...theme.font.label, fontWeight: "700", color: theme.colors.text, marginBottom: 8 },
  distRowInner: { flexDirection: "row", alignItems: "center", gap: 12 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { ...theme.font.small, color: theme.colors.text, flex: 1, fontSize: 11 },
  legendValue: { ...theme.font.small, color: theme.colors.text, fontWeight: "700", fontSize: 11 },

  linkText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },
  quickRow: { flexDirection: "row", gap: theme.spacing.sm, flexWrap: "wrap" },
  qa: { flex: 1, minWidth: 130, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 10, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.primary },
  qaLabel: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },
});
