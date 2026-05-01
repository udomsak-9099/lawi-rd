import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Link } from "expo-router";
import { supabase } from "@/lib/supabase";

type Paper = {
  id: string;
  code: string;
  title: string;
  stage: string;
  target_journal: string | null;
  lead_university_id: string;
  publishers?: { code: string } | null;
};

export default function Dashboard() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    setRefreshing(true);
    const { data } = await supabase
      .from("papers")
      .select("id, code, title, stage, target_journal, lead_university_id, publishers(code)")
      .order("code");
    setPapers((data ?? []) as Paper[]);
    setRefreshing(false);
  }

  useEffect(() => { load(); }, []);

  return (
    <View style={s.container}>
      <Text style={s.h1}>Papers</Text>
      <FlatList
        data={papers}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        renderItem={({ item }) => (
          <Link href={`/(app)/papers/${item.id}`} asChild>
            <Pressable style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.code}>{item.code}</Text>
                <Text style={s.title} numberOfLines={2}>{item.title}</Text>
                <Text style={s.meta}>
                  {item.target_journal ?? "—"} · {item.publishers?.code ?? "—"}
                </Text>
              </View>
              <View style={[s.badge, badgeColor(item.stage)]}>
                <Text style={s.badgeText}>{item.stage}</Text>
              </View>
            </Pressable>
          </Link>
        )}
        ItemSeparatorComponent={() => <View style={s.sep} />}
      />
    </View>
  );
}

function badgeColor(stage: string) {
  const map: Record<string, { backgroundColor: string }> = {
    outline:   { backgroundColor: "#e5e7eb" },
    draft:     { backgroundColor: "#dbeafe" },
    review:    { backgroundColor: "#fef3c7" },
    revise:    { backgroundColor: "#fed7aa" },
    final:     { backgroundColor: "#bbf7d0" },
    submitted: { backgroundColor: "#c7d2fe" },
    accepted:  { backgroundColor: "#86efac" },
    published: { backgroundColor: "#22c55e" },
    rejected:  { backgroundColor: "#fecaca" },
  };
  return map[stage] ?? map.outline;
}

const s = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  h1: { fontSize: 24, fontWeight: "700", marginBottom: 12 },
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, alignItems: "center" },
  code: { fontSize: 12, color: "#666", fontWeight: "600" },
  title: { fontSize: 15, fontWeight: "500", marginVertical: 2 },
  meta: { fontSize: 12, color: "#888" },
  sep: { height: 1, backgroundColor: "#eee" },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11, fontWeight: "600" },
});
