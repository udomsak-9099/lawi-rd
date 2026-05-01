import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Dimensions } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { VictoryChart, VictoryLine, VictoryAxis, VictoryLegend, VictoryTheme } from "victory-native";
import { supabase } from "@/lib/supabase";

type Point = { as_of: string; cum_percent: number };

export default function SCurveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [planned, setPlanned] = useState<Point[]>([]);
  const [actual, setActual] = useState<Point[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      // Pick latest baseline
      const { data: bl } = await supabase
        .from("baselines").select("id").eq("project_id", id)
        .order("baseline_date", { ascending: false }).limit(1).maybeSingle();

      const [p, a] = await Promise.all([
        bl ? supabase.rpc("scurve_planned", { p_project_id: id, p_baseline_id: bl.id })
           : Promise.resolve({ data: [] as Point[] }),
        supabase.rpc("scurve_actual", { p_project_id: id }),
      ]);
      setPlanned((p.data ?? []) as Point[]);
      setActual((a.data ?? []) as Point[]);
      setLoading(false);
    })();
  }, [id]);

  if (loading) return <View style={s.center}><ActivityIndicator /></View>;

  const w = Dimensions.get("window").width - 32;
  const fmt = (p: Point) => ({ x: new Date(p.as_of), y: Number(p.cum_percent) });

  return (
    <View style={s.container}>
      <Text style={s.h1}>S-Curve</Text>
      <Text style={s.dim}>Planned vs Actual cumulative progress (%)</Text>
      <VictoryChart theme={VictoryTheme.material} width={w} scale={{ x: "time" }}>
        <VictoryAxis fixLabelOverlap />
        <VictoryAxis dependentAxis tickFormat={(t) => `${t}%`} />
        <VictoryLegend
          x={20} y={0} orientation="horizontal" gutter={20}
          data={[
            { name: "Planned", symbol: { fill: "#0a84ff" } },
            { name: "Actual",  symbol: { fill: "#22c55e" } },
          ]}
        />
        {planned.length ? (
          <VictoryLine
            data={planned.map(fmt)} interpolation="monotoneX"
            style={{ data: { stroke: "#0a84ff", strokeDasharray: "4,4" } }}
          />
        ) : null}
        {actual.length ? (
          <VictoryLine
            data={actual.map(fmt)} interpolation="monotoneX"
            style={{ data: { stroke: "#22c55e" } }}
          />
        ) : null}
      </VictoryChart>
      {planned.length === 0 && actual.length === 0 ? (
        <Text style={s.dim}>No baseline or progress data yet. Add tasks → snapshot baseline → log progress.</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 22, fontWeight: "700" },
  dim: { color: "#888", fontSize: 12, marginBottom: 8 },
});
