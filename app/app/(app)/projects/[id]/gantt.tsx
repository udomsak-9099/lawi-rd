import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { safeBack } from "@/lib/nav";
import { Ionicons } from "@expo/vector-icons";
import { tasksForProject, userById, type Task } from "@/lib/mock";
import { Avatar, Badge, Card } from "@/components/ui";
import { theme } from "@/lib/theme";
import { cpm, pertExpected, pertVariance, type DepType } from "@/lib/cpm";

export default function GanttScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tasks = id ? tasksForProject(id) : [];
  const [selected, setSelected] = useState<string | null>(null);

  const cpmResult = useMemo(() => {
    if (tasks.length === 0) return null;
    const taskIn = tasks.map((t) => ({
      id: t.id,
      duration: pertExpected(t.optimistic_days, t.most_likely_days, t.pessimistic_days),
    }));
    const depIn = tasks.flatMap((t) =>
      t.preds.map((d) => ({ from: d.from, to: t.id, type: d.type as DepType, lag: d.lag })),
    );
    try { return cpm(taskIn, depIn); } catch { return null; }
  }, [tasks]);

  if (tasks.length === 0) {
    return (
      <View style={s.empty}>
        <Ionicons name="bar-chart-outline" size={32} color={theme.colors.textDim} />
        <Text style={s.emptyText}>No tasks in this programme yet.</Text>
      </View>
    );
  }

  const minStart = Math.min(...tasks.map((t) => +new Date(t.planned_start)));
  const maxEnd = Math.max(...tasks.map((t) => +new Date(t.planned_end)));
  const spanDays = Math.max(1, (maxEnd - minStart) / 86400000);
  const projectDuration = cpmResult ? Math.max(...[...cpmResult.values()].map((t) => t.ef)) : 0;
  const criticalCount = cpmResult ? [...cpmResult.values()].filter((t) => t.isCritical).length : 0;

  const sel = selected ? tasks.find((t) => t.id === selected) : null;
  const selCpm = selected && cpmResult ? cpmResult.get(selected) : null;

  return (
    <ScrollView style={s.container}>
      <View style={s.header}>
        <Pressable onPress={() => safeBack("/(app)/schedule")} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Schedule</Text>
        </Pressable>
        <Text style={s.title}>Gantt + Critical Path</Text>
        <Text style={s.subtitle}>{tasks.length} tasks · {criticalCount} critical · ~{projectDuration.toFixed(0)} days</Text>
      </View>

      <View style={s.summaryRow}>
        <SummaryStat label="Tasks" value={String(tasks.length)} />
        <SummaryStat label="Critical" value={String(criticalCount)} tone="danger" />
        <SummaryStat label="Done" value={String(tasks.filter((t) => t.percent_complete === 100).length)} tone="success" />
        <SummaryStat label="Duration" value={`${projectDuration.toFixed(0)}d`} />
      </View>

      <View style={s.legend}>
        <LegendDot color={theme.colors.critical} label="Critical" />
        <LegendDot color={theme.colors.primary} label="Normal" />
        <LegendDot color={theme.colors.border} label="Float (slack)" />
      </View>

      <View style={s.gantt}>
        <View style={s.dateAxis}>
          <Text style={s.axisDate}>{new Date(minStart).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</Text>
          <Text style={s.axisDate}>{new Date(maxEnd).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</Text>
        </View>

        {tasks.map((t) => {
          const startDays = (+new Date(t.planned_start) - minStart) / 86400000;
          const dur = pertExpected(t.optimistic_days, t.most_likely_days, t.pessimistic_days);
          const left = (startDays / spanDays) * 100;
          const width = (dur / spanDays) * 100;
          const r = cpmResult?.get(t.id);
          const critical = r?.isCritical ?? false;
          const assignee = t.assignee_id ? userById(t.assignee_id) : null;
          const isSel = selected === t.id;
          return (
            <Pressable key={t.id} onPress={() => setSelected(isSel ? null : t.id)} style={[s.taskRow, isSel && s.taskRowSelected]}>
              <View style={s.taskLabel}>
                {assignee && <Avatar name={assignee.full_name} color={assignee.avatar_color} size={20} />}
                <Text style={s.taskName} numberOfLines={1}>{t.name}</Text>
              </View>
              <View style={s.barTrack}>
                <View style={[
                  s.bar,
                  { left: `${left}%`, width: `${Math.max(width, 0.5)}%` },
                  critical ? s.barCritical : s.barNormal,
                ]}>
                  <View style={[s.barProgress, { width: `${t.percent_complete}%` }]} />
                </View>
              </View>
              <View style={s.taskRight}>
                {critical ? (
                  <Ionicons name="flame" size={14} color={theme.colors.critical} />
                ) : (
                  <Text style={s.floatText}>{r ? `${r.totalFloat.toFixed(0)}d` : ""}</Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>

      {sel && selCpm && <TaskDetail task={sel} cpm={selCpm} />}

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function TaskDetail({ task, cpm }: { task: Task; cpm: any }) {
  const te = pertExpected(task.optimistic_days, task.most_likely_days, task.pessimistic_days);
  const sigma = Math.sqrt(pertVariance(task.optimistic_days, task.pessimistic_days));
  const assignee = task.assignee_id ? userById(task.assignee_id) : null;
  return (
    <Card style={{ margin: theme.spacing.lg }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 6 }}>
        <Text style={s.detailTitle}>{task.name}</Text>
        {cpm.isCritical && <Badge text="critical" tone="danger" />}
      </View>
      {assignee && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Avatar name={assignee.full_name} color={assignee.avatar_color} size={24} />
          <Text style={s.metaText}>{assignee.full_name}</Text>
        </View>
      )}
      <View style={s.detailGrid}>
        <DetailCell label="PERT te"          value={`${te.toFixed(1)} d`} />
        <DetailCell label="PERT σ"           value={`${sigma.toFixed(1)} d`} />
        <DetailCell label="Optimistic (o)"   value={`${task.optimistic_days} d`} />
        <DetailCell label="Most likely (m)"  value={`${task.most_likely_days} d`} />
        <DetailCell label="Pessimistic (p)"  value={`${task.pessimistic_days} d`} />
        <DetailCell label="% Complete"       value={`${task.percent_complete}%`} />
        <DetailCell label="Early Start"      value={`day ${cpm.es.toFixed(0)}`} />
        <DetailCell label="Early Finish"     value={`day ${cpm.ef.toFixed(0)}`} />
        <DetailCell label="Late Start"       value={`day ${cpm.ls.toFixed(0)}`} />
        <DetailCell label="Late Finish"      value={`day ${cpm.lf.toFixed(0)}`} />
        <DetailCell label="Total float"      value={`${cpm.totalFloat.toFixed(0)} d`} />
        <DetailCell label="Free float"       value={`${cpm.freeFloat.toFixed(0)} d`} />
      </View>
    </Card>
  );
}

function DetailCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.detailCell}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={s.detailValue}>{value}</Text>
    </View>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: string; tone?: "danger" | "success" }) {
  const color = tone === "danger" ? theme.colors.danger : tone === "success" ? theme.colors.success : theme.colors.text;
  return (
    <View style={s.summaryStat}>
      <Text style={[s.summaryValue, { color }]}>{value}</Text>
      <Text style={s.summaryLabel}>{label}</Text>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text style={s.legendText}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  emptyText: { color: theme.colors.textMuted },
  header: { padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  back: { flexDirection: "row", alignItems: "center", marginLeft: -4, marginBottom: 8 },
  title: { ...theme.font.h2, color: theme.colors.text },
  subtitle: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  summaryRow: { flexDirection: "row", gap: theme.spacing.sm, padding: theme.spacing.lg },
  summaryStat: { flex: 1, alignItems: "center", padding: theme.spacing.md, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border },
  summaryValue: { fontSize: 20, fontWeight: "700" },
  summaryLabel: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  legend: { flexDirection: "row", gap: 16, paddingHorizontal: theme.spacing.lg, marginBottom: theme.spacing.sm },
  legendText: { ...theme.font.small, color: theme.colors.textMuted },

  gantt: { backgroundColor: theme.colors.surface, marginHorizontal: theme.spacing.lg, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border, padding: theme.spacing.md },
  dateAxis: { flexDirection: "row", justifyContent: "space-between", paddingLeft: 140, paddingRight: 50, marginBottom: 6 },
  axisDate: { ...theme.font.small, color: theme.colors.textMuted },

  taskRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6, borderRadius: theme.radius.sm, paddingHorizontal: 4 },
  taskRowSelected: { backgroundColor: theme.colors.primaryBg },
  taskLabel: { width: 140, flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 8 },
  taskName: { ...theme.font.label, color: theme.colors.text, flex: 1 },
  barTrack: { flex: 1, height: 18, backgroundColor: theme.colors.border, borderRadius: 4, position: "relative", overflow: "hidden" },
  bar: { position: "absolute", top: 0, height: 18, borderRadius: 3, overflow: "hidden" },
  barCritical: { backgroundColor: theme.colors.critical },
  barNormal: { backgroundColor: theme.colors.primary },
  barProgress: { backgroundColor: "rgba(255,255,255,0.35)", height: 18 },
  taskRight: { width: 50, alignItems: "flex-end", paddingLeft: 8 },
  floatText: { ...theme.font.small, color: theme.colors.textMuted },

  detailTitle: { ...theme.font.h3, flex: 1 },
  metaText: { ...theme.font.body, color: theme.colors.text },
  detailGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },
  detailCell: { width: "50%", paddingVertical: 4 },
  detailLabel: { ...theme.font.small, color: theme.colors.textMuted },
  detailValue: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
});
