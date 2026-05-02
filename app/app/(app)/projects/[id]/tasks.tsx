import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { safeBack } from "@/lib/nav";
import { Ionicons } from "@expo/vector-icons";
import { userById } from "@/lib/mock";
import { useDataStore } from "@/lib/store";
import { Avatar, Badge, Button, Card, ProgressBar, SectionHeader } from "@/components/ui";
import { theme } from "@/lib/theme";
import { pertExpected, pertVariance } from "@/lib/cpm";

export default function TasksScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const allTasks = useDataStore((s) => s.tasks);
  const setTaskProgress = useDataStore((s) => s.setTaskProgress);
  const addTask = useDataStore((s) => s.addTask);
  const deleteTask = useDataStore((s) => s.deleteTask);
  const tasks = id ? allTasks.filter((t) => t.project_id === id) : [];

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [o, setO] = useState(""); const [m, setM] = useState(""); const [p, setP] = useState("");
  const [days, setDays] = useState("14");

  const handleAdd = () => {
    const oo = +o || 1, mm = +m || 1, pp = +p || 1;
    const dur = pertExpected(oo, mm, pp);
    const start = new Date();
    const end = new Date(+start + Math.ceil(dur) * 86_400_000);
    addTask({
      project_id: id!,
      name: name.trim(),
      planned_start: start.toISOString().slice(0, 10),
      planned_end: end.toISOString().slice(0, 10),
      optimistic_days: oo,
      most_likely_days: mm,
      pessimistic_days: pp,
      percent_complete: 0,
      weight: 1,
      preds: [],
    });
    setShowAdd(false); setName(""); setO(""); setM(""); setP("");
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={s.header}>
        <Pressable onPress={() => safeBack("/(app)/schedule")} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Schedule</Text>
        </Pressable>
        <Text style={s.title}>Tasks</Text>
        <Text style={s.subtitle}>{tasks.length} tasks · WBS · PERT 3-point estimates</Text>
      </View>

      <View style={s.body}>
        <SectionHeader
          title="WBS"
          action={
            <Pressable onPress={() => setShowAdd((v) => !v)} style={s.addBtn}>
              <Ionicons name={showAdd ? "close" : "add"} size={16} color={theme.colors.primary} />
              <Text style={s.addBtnText}>{showAdd ? "Cancel" : "Add task"}</Text>
            </Pressable>
          }
        />

        {showAdd && (
          <Card style={{ marginBottom: theme.spacing.md }}>
            <Text style={s.formLabel}>Task name</Text>
            <TextInput value={name} onChangeText={setName} placeholder="e.g. Manuscript revision" style={s.input} placeholderTextColor={theme.colors.textDim} />
            <Text style={s.formLabel}>PERT (days)</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              <TextInput value={o} onChangeText={setO} placeholder="optimistic"  keyboardType="numeric" style={[s.input, { flex: 1 }]} placeholderTextColor={theme.colors.textDim} />
              <TextInput value={m} onChangeText={setM} placeholder="most likely" keyboardType="numeric" style={[s.input, { flex: 1 }]} placeholderTextColor={theme.colors.textDim} />
              <TextInput value={p} onChangeText={setP} placeholder="pessimistic" keyboardType="numeric" style={[s.input, { flex: 1 }]} placeholderTextColor={theme.colors.textDim} />
            </View>
            {o && m && p ? (
              <Text style={s.pertHint}>
                te = {pertExpected(+o, +m, +p).toFixed(1)} d · σ = {Math.sqrt(pertVariance(+o, +p)).toFixed(1)} d
              </Text>
            ) : null}
            <View style={{ height: 8 }} />
            <Button label="Add task" onPress={handleAdd} disabled={!name.trim() || !o || !m || !p} />
          </Card>
        )}

        {tasks.map((t) => {
          const te = pertExpected(t.optimistic_days, t.most_likely_days, t.pessimistic_days);
          const a = t.assignee_id ? userById(t.assignee_id) : null;
          return (
            <Card key={t.id} style={{ marginBottom: theme.spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.taskName}>{t.name}</Text>
                  <Text style={s.taskMeta}>
                    {new Date(t.planned_start).toLocaleDateString()} → {new Date(t.planned_end).toLocaleDateString()} · te {te.toFixed(0)}d
                  </Text>
                </View>
                {a && <Avatar name={a.full_name} color={a.avatar_color} size={28} />}
                <Pressable onPress={() => deleteTask(t.id)} style={s.deleteBtn}>
                  <Ionicons name="trash-outline" size={14} color={theme.colors.danger} />
                </Pressable>
              </View>
              <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <ProgressBar percent={t.percent_complete} height={5} />
                </View>
                <Text style={s.pct}>{t.percent_complete}%</Text>
                {t.preds.length > 0 && <Badge text={`${t.preds.length} dep`} tone="primary" />}
              </View>

              {/* Quick progress controls */}
              <View style={s.quickRow}>
                <Pressable onPress={() => setTaskProgress(t.id, Math.max(0, t.percent_complete - 25))} style={s.quickBtn}>
                  <Ionicons name="remove" size={12} color={theme.colors.text} />
                  <Text style={s.quickBtnText}>−25%</Text>
                </Pressable>
                {[0, 25, 50, 75, 100].map((v) => (
                  <Pressable
                    key={v}
                    onPress={() => setTaskProgress(t.id, v)}
                    style={[s.quickBtn, t.percent_complete === v && { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]}
                  >
                    <Text style={[s.quickBtnText, t.percent_complete === v && { color: "#fff" }]}>{v}%</Text>
                  </Pressable>
                ))}
                <Pressable onPress={() => setTaskProgress(t.id, Math.min(100, t.percent_complete + 25))} style={s.quickBtn}>
                  <Ionicons name="add" size={12} color={theme.colors.text} />
                  <Text style={s.quickBtnText}>+25%</Text>
                </Pressable>
              </View>
            </Card>
          );
        })}

        {tasks.length === 0 && (
          <Card>
            <Text style={s.taskMeta}>No tasks yet. Click + Add task to create one.</Text>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  header: { padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  back: { flexDirection: "row", alignItems: "center", marginLeft: -4, marginBottom: 8 },
  title: { ...theme.font.h2 },
  subtitle: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
  body: { padding: theme.spacing.lg },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary },
  addBtnText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },
  formLabel: { ...theme.font.label, color: theme.colors.textMuted, marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: 8, fontSize: 14, color: theme.colors.text },
  pertHint: { ...theme.font.small, color: theme.colors.primary, marginTop: 6 },
  taskName: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  taskMeta: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
  pct: { ...theme.font.label, fontWeight: "600", width: 40, textAlign: "right", color: theme.colors.text },
  deleteBtn: { padding: 6, borderRadius: theme.radius.sm },
  quickRow: { flexDirection: "row", gap: 4, marginTop: 10, flexWrap: "wrap" },
  quickBtn: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 8, paddingVertical: 4, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  quickBtnText: { ...theme.font.small, color: theme.colors.text, fontWeight: "600", fontSize: 11 },
});
