import { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useLocalSearchParams, Link } from "expo-router";
import { supabase } from "@/lib/supabase";

export default function PaperDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [paper, setPaper] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      supabase.from("papers")
        .select("*, publishers(code,name), universities!papers_lead_university_id_fkey(code,name)")
        .eq("id", id).single(),
      supabase.from("documents")
        .select("*").eq("paper_id", id).eq("is_current", true).order("category"),
      supabase.from("comments")
        .select("*, profiles(full_name)").eq("paper_id", id).order("created_at", { ascending: false }),
    ]).then(([p, d, c]) => {
      setPaper(p.data); setDocs(d.data ?? []); setComments(c.data ?? []);
    });
  }, [id]);

  if (!paper) return <View style={s.container}><Text>Loading...</Text></View>;

  const grouped = ["word", "matlab", "refs", "figures", "data", "other"].map((cat) => ({
    cat, items: docs.filter((d) => d.category === cat),
  }));

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text style={s.code}>{paper.code}</Text>
      <Text style={s.title}>{paper.title}</Text>
      <View style={s.metaRow}>
        <Text style={s.meta}>Stage: <Text style={s.b}>{paper.stage}</Text></Text>
        <Text style={s.meta}>Journal: <Text style={s.b}>{paper.target_journal ?? "—"}</Text></Text>
        <Text style={s.meta}>Publisher: <Text style={s.b}>{paper.publishers?.name ?? "—"}</Text></Text>
      </View>

      {paper.github_repo_url ? (
        <Text style={s.link}>GitHub: {paper.github_repo_url}</Text>
      ) : null}

      <Text style={s.h2}>Documents</Text>
      {grouped.map((g) => g.items.length === 0 ? null : (
        <View key={g.cat} style={s.docGroup}>
          <Text style={s.h3}>{g.cat}</Text>
          {g.items.map((d) => (
            <Pressable key={d.id} style={s.docRow}>
              <Text>{d.filename}</Text>
              <Text style={s.dim}>v{d.version}</Text>
            </Pressable>
          ))}
        </View>
      ))}

      <Text style={s.h2}>Comments</Text>
      {comments.length === 0 ? <Text style={s.dim}>No comments yet.</Text> : null}
      {comments.map((c) => (
        <View key={c.id} style={s.comment}>
          <Text style={s.b}>{c.profiles?.full_name ?? "User"}</Text>
          <Text>{c.body}</Text>
          <Text style={s.dim}>{new Date(c.created_at).toLocaleString()}</Text>
        </View>
      ))}

      <Link href={`/(app)/projects/${paper.project_id}/scurve`} asChild>
        <Pressable style={s.btn}><Text style={s.btnText}>View S-Curve</Text></Pressable>
      </Link>
      <Link href={`/(app)/projects/${paper.project_id}/gantt`} asChild>
        <Pressable style={s.btn}><Text style={s.btnText}>View Gantt + Critical Path</Text></Pressable>
      </Link>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  code: { color: "#666", fontWeight: "600" },
  title: { fontSize: 22, fontWeight: "700" },
  metaRow: { gap: 4 },
  meta: { fontSize: 13, color: "#444" },
  b: { fontWeight: "600", color: "#000" },
  h2: { fontSize: 18, fontWeight: "700", marginTop: 12 },
  h3: { fontSize: 14, fontWeight: "600", textTransform: "uppercase", color: "#666", marginBottom: 4 },
  docGroup: { marginVertical: 4 },
  docRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  link: { color: "#0a84ff" },
  dim: { color: "#888", fontSize: 12 },
  comment: { paddingVertical: 8, borderTopWidth: 1, borderColor: "#eee" },
  btn: { backgroundColor: "#0a84ff", padding: 12, borderRadius: 8, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "600" },
});
