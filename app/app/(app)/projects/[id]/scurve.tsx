import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, Dimensions } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { safeBack } from "@/lib/nav";
import Svg, { Line, Path, Text as SvgText, Circle, Rect } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { tasksForProject } from "@/lib/mock";
import { Card } from "@/components/ui";
import { theme } from "@/lib/theme";
import { pertExpected } from "@/lib/cpm";

type Pt = { date: Date; pct: number };

export default function SCurveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tasks = id ? tasksForProject(id) : [];
  const today = new Date();

  // Planned curve: linear distribution per task, weighted
  const { planned, actual, dateMin, dateMax } = useMemo(() => {
    if (tasks.length === 0) return { planned: [], actual: [], dateMin: today, dateMax: today };
    const totalWeight = tasks.reduce((s, t) => s + t.weight, 0);

    const ds = tasks.map((t) => +new Date(t.planned_start));
    const de = tasks.map((t) => +new Date(t.planned_end));
    const min = new Date(Math.min(...ds));
    const max = new Date(Math.max(...de));

    const days: Date[] = [];
    for (let d = +min; d <= +max; d += 86400000) days.push(new Date(d));

    const planned: Pt[] = days.map((day) => {
      const accrued = tasks.reduce((sum, t) => {
        const ts = +new Date(t.planned_start), te = +new Date(t.planned_end);
        const dur = Math.max(1, te - ts);
        const elapsed = Math.max(0, Math.min(1, (+day - ts) / dur));
        return sum + t.weight * elapsed;
      }, 0);
      return { date: day, pct: 100 * accrued / totalWeight };
    });

    // Actual curve: at today, take percent_complete; before, scale linearly from start
    const todayMs = +today;
    const actualDays = days.filter((d) => +d <= todayMs);
    const actual: Pt[] = actualDays.map((day) => {
      const earned = tasks.reduce((sum, t) => {
        const ts = +new Date(t.planned_start);
        if (+day < ts) return sum;
        // assume actual progress was linear from start to today, capped at percent_complete
        const elapsed = Math.max(0, Math.min(1, (+day - ts) / Math.max(1, todayMs - ts)));
        const pctSoFar = t.percent_complete * elapsed;
        return sum + t.weight * (pctSoFar / 100);
      }, 0);
      return { date: day, pct: 100 * earned / totalWeight };
    });

    return { planned, actual, dateMin: min, dateMax: max };
  }, [tasks]);

  if (tasks.length === 0) {
    return (
      <View style={s.empty}>
        <Ionicons name="trending-up-outline" size={32} color={theme.colors.textDim} />
        <Text style={s.emptyText}>No tasks yet — add tasks to see the S-Curve.</Text>
      </View>
    );
  }

  const W = Dimensions.get("window").width - 32;
  const H = 240;
  const PAD_L = 36, PAD_R = 12, PAD_T = 16, PAD_B = 28;
  const plotW = W - PAD_L - PAD_R, plotH = H - PAD_T - PAD_B;
  const xScale = (d: Date) => PAD_L + ((+d - +dateMin) / Math.max(1, +dateMax - +dateMin)) * plotW;
  const yScale = (p: number) => PAD_T + (1 - p / 100) * plotH;
  const pathFor = (pts: Pt[]) =>
    pts.length === 0 ? "" :
    pts.map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(p.date).toFixed(1)} ${yScale(p.pct).toFixed(1)}`).join(" ");

  const todayX = xScale(today);
  const lastPlanned = planned[planned.length - 1]?.pct ?? 0;
  const lastActual = actual[actual.length - 1]?.pct ?? 0;
  const variance = lastActual - (planned.find((p) => +p.date >= +today)?.pct ?? lastPlanned);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={s.header}>
        <Pressable onPress={() => safeBack("/(app)/schedule")} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Schedule</Text>
        </Pressable>
        <Text style={s.title}>S-Curve</Text>
        <Text style={s.subtitle}>Planned vs Actual cumulative progress</Text>
      </View>

      <View style={s.summaryRow}>
        <SummaryStat label="Planned today" value={`${(planned.find((p) => +p.date >= +today)?.pct ?? lastPlanned).toFixed(0)}%`} />
        <SummaryStat label="Actual today" value={`${lastActual.toFixed(0)}%`} tone={variance < -5 ? "danger" : "primary"} />
        <SummaryStat label="Variance" value={`${variance >= 0 ? "+" : ""}${variance.toFixed(0)}%`} tone={variance < 0 ? "danger" : "success"} />
      </View>

      <Card style={{ margin: theme.spacing.lg, padding: theme.spacing.md }}>
        <View style={s.legend}>
          <LegendItem color={theme.colors.primary} dashed label="Planned" />
          <LegendItem color={theme.colors.success}        label="Actual" />
          <LegendItem color={theme.colors.warning}        label="Today" dashed />
        </View>
        <Svg width={W} height={H}>
          <Rect x={PAD_L} y={PAD_T} width={plotW} height={plotH} fill="#fff" />
          {[0, 25, 50, 75, 100].map((g) => (
            <Line key={g} x1={PAD_L} y1={yScale(g)} x2={PAD_L + plotW} y2={yScale(g)}
              stroke={theme.colors.border} strokeWidth={1} strokeDasharray="2,2" />
          ))}
          {[0, 25, 50, 75, 100].map((g) => (
            <SvgText key={g} x={PAD_L - 6} y={yScale(g) + 3} fontSize="10" fill={theme.colors.textMuted} textAnchor="end">
              {g}%
            </SvgText>
          ))}
          <SvgText x={PAD_L} y={H - 8} fontSize="10" fill={theme.colors.textMuted}>{dateMin.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</SvgText>
          <SvgText x={PAD_L + plotW} y={H - 8} fontSize="10" fill={theme.colors.textMuted} textAnchor="end">{dateMax.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</SvgText>

          <Path d={pathFor(planned)} stroke={theme.colors.primary} strokeWidth={2} strokeDasharray="5,3" fill="none" />
          <Path d={pathFor(actual)}  stroke={theme.colors.success} strokeWidth={2.5} fill="none" />
          {actual.length > 0 && <Circle cx={xScale(actual[actual.length - 1].date)} cy={yScale(actual[actual.length - 1].pct)} r={4} fill={theme.colors.success} />}
          {todayX >= PAD_L && todayX <= PAD_L + plotW && (
            <>
              <Line x1={todayX} y1={PAD_T} x2={todayX} y2={PAD_T + plotH} stroke={theme.colors.warning} strokeWidth={1} strokeDasharray="3,3" />
              <SvgText x={todayX} y={PAD_T - 4} fontSize="10" fill={theme.colors.warning} textAnchor="middle">today</SvgText>
            </>
          )}
        </Svg>
      </Card>

      <Card style={{ marginHorizontal: theme.spacing.lg }}>
        <Text style={s.sectionTitle}>How this is computed</Text>
        <Text style={s.bodyText}>
          Planned (blue dashed): each task contributes its <Text style={s.b}>weight × elapsed/duration</Text> day-by-day, normalized to project total.
        </Text>
        <Text style={s.bodyText}>
          Actual (green): for each day up to today, weighted earned-value across all tasks based on their reported {`% complete`}.
        </Text>
      </Card>
    </ScrollView>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: string; tone?: "danger" | "success" | "primary" }) {
  const color =
    tone === "danger" ? theme.colors.danger :
    tone === "success" ? theme.colors.success :
    tone === "primary" ? theme.colors.primary :
    theme.colors.text;
  return (
    <View style={s.summaryStat}>
      <Text style={[s.summaryValue, { color }]}>{value}</Text>
      <Text style={s.summaryLabel}>{label}</Text>
    </View>
  );
}

function LegendItem({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 18, height: 2, backgroundColor: color, opacity: dashed ? 0.6 : 1 }} />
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
  legend: { flexDirection: "row", gap: 16, marginBottom: 8 },
  legendText: { ...theme.font.small, color: theme.colors.textMuted },
  sectionTitle: { ...theme.font.h3, marginBottom: 4 },
  bodyText: { ...theme.font.body, color: theme.colors.textMuted, lineHeight: 18, marginTop: 4 },
  b: { color: theme.colors.text, fontWeight: "600" },
});
