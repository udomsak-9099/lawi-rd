import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Link, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { universities, publishers, programmes, authorsOfPaper, type Paper } from "@/lib/mock";
import { useCurrentUser, visiblePapers, isEic } from "@/lib/session";
import { useDataStore } from "@/lib/store";
import { Avatar, Badge, Button, Card, Chip } from "@/components/ui";
import { theme } from "@/lib/theme";

const STAGES = ["all", "outline", "draft", "review", "revise", "final", "submitted", "accepted", "published"] as const;

export default function PapersScreen() {
  const me = useCurrentUser();
  const myPapers = visiblePapers(me);
  const addPaper = useDataStore((s) => s.addPaper);
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<typeof STAGES[number]>("all");
  const [uni, setUni] = useState<string>("all");
  const [pub, setPub] = useState<string>("all");
  const [showNew, setShowNew] = useState(false);
  const [nf, setNf] = useState({ title: "", target_journal: "", lead_university: "UTCC", publisher_code: "elsevier" as Paper["publisher_code"], project_id: programmes[0]?.id ?? "prj-co2", abstract: "" });

  const submitNew = () => {
    const paper = addPaper({
      title: nf.title.trim(),
      lead_university: nf.lead_university,
      publisher_code: nf.publisher_code,
      target_journal: nf.target_journal.trim() || "TBD",
      stage: "outline",
      abstract: nf.abstract.trim() || "Abstract pending — capture from outline.",
      keywords: [],
      authors: [{ user_id: me.id, project_role: "lead", order: 1, is_corresponding: true }],
      project_id: nf.project_id,
      updated_at: new Date().toISOString(),
    });
    setShowNew(false);
    setNf({ title: "", target_journal: "", lead_university: "UTCC", publisher_code: "elsevier", project_id: programmes[0]?.id ?? "prj-co2", abstract: "" });
    router.push(`/(app)/papers/${paper.id}` as any);
  };

  const filtered = useMemo(() => {
    return myPapers.filter((p) => {
      if (stage !== "all" && p.stage !== stage) return false;
      if (uni !== "all" && p.lead_university !== uni) return false;
      if (pub !== "all" && p.publisher_code !== pub) return false;
      if (q && !(`${p.code} ${p.title}`.toLowerCase().includes(q.toLowerCase()))) return false;
      return true;
    });
  }, [q, stage, uni, pub, myPapers]);

  const counts = {
    total: myPapers.length,
    inReview: myPapers.filter((p) => p.stage === "review").length,
    drafting: myPapers.filter((p) => p.stage === "draft").length,
    elsevier: myPapers.filter((p) => p.publisher_code === "elsevier").length,
    springer: myPapers.filter((p) => p.publisher_code === "springer").length,
  };

  return (
    <FlatList
      data={filtered}
      keyExtractor={(p) => p.id}
      contentContainerStyle={s.list}
      ListHeaderComponent={
        <View>
          <View style={s.statsRow}>
            <Stat label="Total"     value={String(counts.total)} />
            <Stat label="Drafting"  value={String(counts.drafting)} tone="primary" />
            <Stat label="In review" value={String(counts.inReview)} tone="warn" />
            <Stat label="Elsevier"  value={String(counts.elsevier)} />
            <Stat label="Springer"  value={String(counts.springer)} />
          </View>

          <View style={s.searchBox}>
            <Ionicons name="search" size={16} color={theme.colors.textMuted} />
            <TextInput
              placeholder="Search by code or title..."
              placeholderTextColor={theme.colors.textDim}
              value={q} onChangeText={setQ}
              style={s.searchInput}
            />
          </View>

          <FilterRow label="Stage">
            {STAGES.map((st) => (
              <Chip key={st} label={st} active={stage === st} onPress={() => setStage(st)} />
            ))}
          </FilterRow>

          <FilterRow label="University">
            <Chip label="all" active={uni === "all"} onPress={() => setUni("all")} />
            {universities.map((u) => (
              <Chip key={u.code} label={u.code} active={uni === u.code} onPress={() => setUni(u.code)} />
            ))}
          </FilterRow>

          <FilterRow label="Publisher">
            <Chip label="all" active={pub === "all"} onPress={() => setPub("all")} />
            {publishers.map((p) => (
              <Chip key={p.code} label={p.name} active={pub === p.code} onPress={() => setPub(p.code)} />
            ))}
          </FilterRow>

          <View style={s.headerActionsRow}>
            <Text style={s.resultCount}>{filtered.length} of {myPapers.length} papers visible to you</Text>
            <Pressable onPress={() => setShowNew((v) => !v)} style={s.newBtn}>
              <Ionicons name={showNew ? "close" : "add"} size={14} color={theme.colors.primary} />
              <Text style={s.newBtnText}>{showNew ? "Cancel" : "New paper"}</Text>
            </Pressable>
          </View>

          {showNew && (
            <Card style={{ marginBottom: theme.spacing.md }}>
              <Text style={s.formLabel}>Title</Text>
              <TextInput
                value={nf.title}
                onChangeText={(t) => setNf({ ...nf, title: t })}
                placeholder="e.g. AI for Combustion Tuning of WtE Plants"
                style={s.input}
                placeholderTextColor={theme.colors.textDim}
              />

              <Text style={s.formLabel}>Target journal</Text>
              <TextInput
                value={nf.target_journal}
                onChangeText={(t) => setNf({ ...nf, target_journal: t })}
                placeholder="e.g. Applied Energy"
                style={s.input}
                placeholderTextColor={theme.colors.textDim}
              />

              <Text style={s.formLabel}>Lead university</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
                {universities.map((u) => (
                  <Chip key={u.code} label={u.code} active={nf.lead_university === u.code} onPress={() => setNf({ ...nf, lead_university: u.code })} />
                ))}
              </ScrollView>

              <Text style={s.formLabel}>Publisher</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
                {publishers.map((p) => (
                  <Chip key={p.code} label={p.name} active={nf.publisher_code === p.code} onPress={() => setNf({ ...nf, publisher_code: p.code as any })} />
                ))}
              </ScrollView>

              <Text style={s.formLabel}>Programme</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
                {programmes.map((p) => (
                  <Chip key={p.id} label={p.name} active={nf.project_id === p.id} onPress={() => setNf({ ...nf, project_id: p.id })} />
                ))}
              </ScrollView>

              <Text style={s.formLabel}>Abstract (optional)</Text>
              <TextInput
                value={nf.abstract}
                onChangeText={(t) => setNf({ ...nf, abstract: t })}
                placeholder="One-paragraph summary"
                multiline
                style={[s.input, { minHeight: 60 }]}
                placeholderTextColor={theme.colors.textDim}
              />
              <View style={{ height: 8 }} />
              <Button label="Create paper" onPress={submitNew} disabled={!nf.title.trim()} full />
            </Card>
          )}
        </View>
      }
      renderItem={({ item }) => <PaperRow paper={item} />}
      ItemSeparatorComponent={() => <View style={{ height: theme.spacing.md }} />}
      ListEmptyComponent={<Text style={s.empty}>No papers match these filters.</Text>}
    />
  );
}

function PaperRow({ paper }: { paper: Paper }) {
  const auths = authorsOfPaper(paper.id);
  return (
    <Link href={`/(app)/papers/${paper.id}`} asChild>
      <Pressable>
        <Card>
          <View style={s.rowTop}>
            <View style={{ flex: 1 }}>
              <View style={s.codeRow}>
                <Text style={s.code}>{paper.code}</Text>
                <Badge text={paper.publisher_code} tone="publisher" />
              </View>
              <Text style={s.title} numberOfLines={2}>{paper.title}</Text>
              <Text style={s.journal}>{paper.target_journal}</Text>
            </View>
            <Badge text={paper.stage} tone="stage" />
          </View>

          <View style={s.bottomRow}>
            <View style={s.avatarStack}>
              {auths.slice(0, 4).map((a, i) => (
                <View key={a.id} style={[s.avatarWrap, { marginLeft: i === 0 ? 0 : -8 }]}>
                  <Avatar name={a.full_name} color={a.avatar_color} size={26} />
                </View>
              ))}
              {auths.length > 4 && (
                <View style={[s.avatarMore, { marginLeft: -8 }]}>
                  <Text style={s.avatarMoreText}>+{auths.length - 4}</Text>
                </View>
              )}
            </View>
            <View style={s.tags}>
              {paper.keywords.slice(0, 2).map((k) => (
                <Text key={k} style={s.tag}>#{k.replace(/\s+/g, "")}</Text>
              ))}
            </View>
          </View>
        </Card>
      </Pressable>
    </Link>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={s.filterRow}>
      <Text style={s.filterLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {children}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "primary" | "warn" }) {
  const color = tone === "primary" ? theme.colors.primary : tone === "warn" ? theme.colors.warning : theme.colors.text;
  return (
    <View style={s.stat}>
      <Text style={[s.statValue, { color }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  list: { padding: theme.spacing.lg, gap: 0, backgroundColor: theme.colors.bg },
  statsRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.lg },
  stat: { flex: 1, backgroundColor: theme.colors.surface, padding: theme.spacing.md, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border, alignItems: "center" },
  statValue: { fontSize: 20, fontWeight: "700" },
  statLabel: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.border, marginBottom: theme.spacing.md },
  searchInput: { flex: 1, height: 38, color: theme.colors.text, outlineStyle: "none" as any },

  filterRow: { marginBottom: theme.spacing.sm },
  filterLabel: { ...theme.font.label, color: theme.colors.textMuted, marginBottom: 4, textTransform: "uppercase" },
  resultCount: { ...theme.font.small, color: theme.colors.textMuted, marginTop: theme.spacing.sm, marginBottom: theme.spacing.md },

  rowTop: { flexDirection: "row", gap: theme.spacing.md, alignItems: "flex-start" },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  code: { ...theme.font.label, color: theme.colors.textMuted, fontWeight: "700" },
  title: { ...theme.font.h3, marginVertical: 2, color: theme.colors.text },
  journal: { ...theme.font.small, color: theme.colors.textMuted, fontStyle: "italic" },

  bottomRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: theme.spacing.md },
  avatarStack: { flexDirection: "row" },
  avatarWrap: { borderWidth: 2, borderColor: "#fff", borderRadius: 999 },
  avatarMore: { width: 26, height: 26, borderRadius: 13, backgroundColor: theme.colors.border, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  avatarMoreText: { ...theme.font.small, fontWeight: "700", color: theme.colors.text },
  tags: { flexDirection: "row", gap: 6 },
  tag: { ...theme.font.small, color: theme.colors.textMuted },

  empty: { textAlign: "center", color: theme.colors.textMuted, marginTop: 40 },

  headerActionsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: theme.spacing.sm, marginBottom: theme.spacing.md },
  newBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary },
  newBtnText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },
  formLabel: { ...theme.font.label, color: theme.colors.textMuted, marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: 8, fontSize: 14, color: theme.colors.text, marginBottom: 4 },
});
