import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { tasks, tasksForProject } from "@/lib/mock";
import { useCurrentUser, visiblePapers, visibleProgrammes } from "@/lib/session";
import { Avatar, Badge, Card, ProgressBar, SectionHeader } from "@/components/ui";
import { theme } from "@/lib/theme";
import { cpm, pertExpected } from "@/lib/cpm";

export default function ScheduleScreen() {
  const me = useCurrentUser();
  const papers = visiblePapers(me);
  const myProgrammes = visibleProgrammes(me);
  const visibleProjectIds = new Set(myProgrammes.map((p) => p.id));
  const visibleTasks = tasks.filter((t) => visibleProjectIds.has(t.project_id));

  const projects = useMemo(() => {
    const map = new Map<string, { id: string; name: string; paper_count: number; task_count: number; progress: number; critical_count: number; due: string | null }>();
    for (const p of papers) {
      if (!map.has(p.project_id)) {
        const ts = tasksForProject(p.project_id);
        const overall = ts.length === 0 ? 0 :
          ts.reduce((s, t) => s + t.percent_complete * t.weight, 0) /
          ts.reduce((s, t) => s + t.weight, 0);
        const cpmTasks = ts.map((t) => ({
          id: t.id, duration: pertExpected(t.optimistic_days, t.most_likely_days, t.pessimistic_days),
        }));
        const cpmDeps = ts.flatMap((t) => t.preds.map((d) => ({ from: d.from, to: t.id, type: d.type, lag: d.lag })));
        let crit = 0; let due: string | null = null;
        try {
          const r = cpm(cpmTasks, cpmDeps);
          crit = [...r.values()].filter((x) => x.isCritical).length;
        } catch {}
        if (ts.length) due = ts.reduce((m, t) => t.planned_end > m ? t.planned_end : m, ts[0].planned_end);

        map.set(p.project_id, {
          id: p.project_id,
          name: p.project_id.replace("prj-", "").replace(/-/g, " "),
          paper_count: 0, task_count: ts.length, progress: overall, critical_count: crit, due,
        });
      }
      map.get(p.project_id)!.paper_count++;
    }
    return [...map.values()];
  }, []);

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <SectionHeader title="My programmes" />
      {projects.map((p) => (
        <Card key={p.id} style={{ marginBottom: theme.spacing.md }}>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{p.name.toUpperCase()}</Text>
              <Text style={s.meta}>
                {p.paper_count} papers · {p.task_count} tasks{p.task_count > 0 ? ` · ${p.critical_count} critical` : ""}
              </Text>
              {p.due && <Text style={s.meta}>Due: {new Date(p.due).toLocaleDateString()}</Text>}
            </View>
            <Text style={s.pct}>{p.progress.toFixed(0)}%</Text>
          </View>
          <View style={{ marginTop: 8 }}>
            <ProgressBar percent={p.progress} height={6} />
          </View>
          <View style={s.actions}>
            <Link href={`/(app)/projects/${p.id}/gantt`} asChild>
              <Pressable style={s.actionBtn}>
                <Ionicons name="bar-chart-outline" size={14} color={theme.colors.primary} />
                <Text style={s.actionText}>Gantt + CPM</Text>
              </Pressable>
            </Link>
            <Link href={`/(app)/projects/${p.id}/scurve`} asChild>
              <Pressable style={s.actionBtn}>
                <Ionicons name="trending-up-outline" size={14} color={theme.colors.primary} />
                <Text style={s.actionText}>S-Curve</Text>
              </Pressable>
            </Link>
            <Link href={`/(app)/projects/${p.id}/tasks`} asChild>
              <Pressable style={s.actionBtn}>
                <Ionicons name="list-outline" size={14} color={theme.colors.primary} />
                <Text style={s.actionText}>Tasks</Text>
              </Pressable>
            </Link>
          </View>
        </Card>
      ))}

      <SectionHeader title="Tasks coming up" />
      <Card>
        {visibleTasks
          .filter((t) => t.percent_complete < 100)
          .sort((a, b) => +new Date(a.planned_end) - +new Date(b.planned_end))
          .slice(0, 6)
          .map((t) => (
            <View key={t.id} style={s.taskRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.taskName}>{t.name}</Text>
                <Text style={s.meta}>Due {new Date(t.planned_end).toLocaleDateString()} · weight {t.weight}</Text>
              </View>
              <Badge text={`${t.percent_complete}%`} tone={t.percent_complete > 50 ? "primary" : "neutral"} />
            </View>
          ))}
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  content: { padding: theme.spacing.lg },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { ...theme.font.h3, color: theme.colors.text },
  meta: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
  pct: { fontSize: 22, fontWeight: "700", color: theme.colors.primary },
  actions: { flexDirection: "row", gap: 8, marginTop: theme.spacing.md },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary },
  actionText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.colors.border },
  taskName: { ...theme.font.body, color: theme.colors.text },
});
