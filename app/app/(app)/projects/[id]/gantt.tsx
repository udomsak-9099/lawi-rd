import { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import { cpm, pertExpected, type DepType } from "@/lib/cpm";

type Task = {
  id: string; name: string; planned_start: string; planned_end: string;
  optimistic_days: number | null; most_likely_days: number | null; pessimistic_days: number | null;
  planned_duration_days: number | null;
};
type Dep = { id: number; predecessor_id: string; successor_id: string; dep_type: DepType; lag_days: number };

export default function GanttScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [deps, setDeps] = useState<Dep[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [t, d] = await Promise.all([
        supabase.from("tasks").select("*").eq("project_id", id).order("planned_start"),
        supabase.from("task_dependencies").select(`
          id, predecessor_id, successor_id, dep_type, lag_days,
          predecessor:tasks!task_dependencies_predecessor_id_fkey!inner(project_id)
        `).eq("predecessor.project_id", id),
      ]);
      setTasks((t.data ?? []) as Task[]);
      setDeps((d.data ?? []) as Dep[]);
      setLoading(false);
    })();
  }, [id]);

  const cpmResult = useMemo(() => {
    if (!tasks.length) return null;
    const taskIn = tasks.map((t) => ({
      id: t.id,
      duration: pertDuration(t),
    }));
    const depIn = deps.map((d) => ({
      from: d.predecessor_id, to: d.successor_id, type: d.dep_type, lag: Number(d.lag_days),
    }));
    try { return cpm(taskIn, depIn); } catch { return null; }
  }, [tasks, deps]);

  if (loading) return <View style={s.center}><ActivityIndicator /></View>;
  if (tasks.length === 0)
    return <View style={s.center}><Text>No tasks. Add WBS items to see Gantt + CPM.</Text></View>;

  const minStart = Math.min(...tasks.map((t) => +new Date(t.planned_start)));
  const maxEnd = Math.max(...tasks.map((t) => +new Date(t.planned_end)));
  const span = Math.max(1, (maxEnd - minStart) / 86400000);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 16 }}>
      <Text style={s.h1}>Schedule</Text>
      <Text style={s.dim}>Gantt + Critical Path Method (red = critical, gray = float)</Text>
      <View style={s.gantt}>
        {tasks.map((t) => {
          const startDays = (+new Date(t.planned_start) - minStart) / 86400000;
          const dur = pertDuration(t);
          const left = (startDays / span) * 100;
          const width = (dur / span) * 100;
          const r = cpmResult?.get(t.id);
          const critical = r?.isCritical ?? false;
          return (
            <View key={t.id} style={s.row}>
              <Text style={s.label} numberOfLines={1}>{t.name}</Text>
              <View style={s.barTrack}>
                <View style={[
                  s.bar,
                  { left: `${left}%`, width: `${Math.max(width, 0.5)}%` },
                  critical ? s.barCritical : s.barNormal,
                ]} />
              </View>
              <Text style={s.float}>
                {r ? (critical ? "★" : `TF ${r.totalFloat.toFixed(0)}d`) : ""}
              </Text>
            </View>
          );
        })}
      </View>

      <Text style={s.h2}>CPM summary</Text>
      {cpmResult ? (
        <Text style={s.dim}>
          Project duration: {Math.max(...[...cpmResult.values()].map((t) => t.ef)).toFixed(0)} days ·{" "}
          Critical tasks: {[...cpmResult.values()].filter((t) => t.isCritical).length} /{" "}
          {cpmResult.size}
        </Text>
      ) : <Text style={s.dim}>Could not compute CPM (cycle in dependencies?)</Text>}
    </ScrollView>
  );
}

function pertDuration(t: Task): number {
  if (t.optimistic_days != null && t.most_likely_days != null && t.pessimistic_days != null) {
    return pertExpected(Number(t.optimistic_days), Number(t.most_likely_days), Number(t.pessimistic_days));
  }
  if (t.planned_duration_days) return Number(t.planned_duration_days);
  if (t.planned_start && t.planned_end) {
    return (+new Date(t.planned_end) - +new Date(t.planned_start)) / 86400000;
  }
  return 1;
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 22, fontWeight: "700" },
  h2: { fontSize: 16, fontWeight: "700", marginTop: 16 },
  dim: { color: "#888", fontSize: 12 },
  gantt: { marginTop: 12 },
  row: { flexDirection: "row", alignItems: "center", marginVertical: 4, gap: 8 },
  label: { width: 130, fontSize: 12 },
  barTrack: { flex: 1, height: 18, backgroundColor: "#f3f4f6", borderRadius: 4, position: "relative" },
  bar: { position: "absolute", top: 2, height: 14, borderRadius: 3 },
  barCritical: { backgroundColor: "#ef4444" },
  barNormal: { backgroundColor: "#0a84ff" },
  float: { width: 50, fontSize: 11, color: "#666", textAlign: "right" },
});
