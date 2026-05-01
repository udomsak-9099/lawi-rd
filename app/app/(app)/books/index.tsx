import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
// Pressable already imported
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { publishers, editorsOfBook, chaptersForBook, type Book } from "@/lib/mock";
import { useCurrentUser, visibleBooks } from "@/lib/session";
import { Avatar, Badge, Button, Card, Chip, ProgressBar } from "@/components/ui";
import { theme } from "@/lib/theme";

const STAGES = ["all", "outline", "drafting", "review", "revise", "final", "submitted", "in_press", "published"] as const;

export default function BooksScreen() {
  const me = useCurrentUser();
  const myBooks = visibleBooks(me);
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<typeof STAGES[number]>("all");
  const [pub, setPub] = useState<string>("all");

  const filtered = useMemo(() => myBooks.filter((b) => {
    if (stage !== "all" && b.stage !== stage) return false;
    if (pub !== "all" && b.publisher_code !== pub) return false;
    if (q && !(`${b.code} ${b.title} ${b.subtitle ?? ""} ${b.series ?? ""}`.toLowerCase().includes(q.toLowerCase()))) return false;
    return true;
  }), [q, stage, pub, myBooks]);

  const counts = {
    total: myBooks.length,
    drafting: myBooks.filter((b) => b.stage === "drafting").length,
    review: myBooks.filter((b) => b.stage === "review").length,
    elsevier: myBooks.filter((b) => b.publisher_code === "elsevier").length,
    springer: myBooks.filter((b) => b.publisher_code === "springer").length,
  };

  return (
    <FlatList
      data={filtered}
      keyExtractor={(b) => b.id}
      contentContainerStyle={s.list}
      ListHeaderComponent={
        <View>
          <View style={s.statsRow}>
            <Stat label="Books"      value={String(counts.total)} />
            <Stat label="Drafting"   value={String(counts.drafting)} tone="primary" />
            <Stat label="In review"  value={String(counts.review)}   tone="warn" />
            <Stat label="Elsevier"   value={String(counts.elsevier)} />
            <Stat label="Springer"   value={String(counts.springer)} />
          </View>

          <View style={s.searchBox}>
            <Ionicons name="search" size={16} color={theme.colors.textMuted} />
            <TextInput
              placeholder="Search title, subtitle, series..."
              placeholderTextColor={theme.colors.textDim}
              value={q} onChangeText={setQ}
              style={s.searchInput}
            />
          </View>

          <FilterRow label="Stage">
            {STAGES.map((st) => (
              <Chip key={st} label={st.replace("_", " ")} active={stage === st} onPress={() => setStage(st)} />
            ))}
          </FilterRow>
          <FilterRow label="Publisher">
            <Chip label="all" active={pub === "all"} onPress={() => setPub("all")} />
            {publishers.map((p) => (
              <Chip key={p.code} label={p.name} active={pub === p.code} onPress={() => setPub(p.code)} />
            ))}
          </FilterRow>

          <View style={s.headerActions}>
            <Text style={s.resultCount}>{filtered.length} of {myBooks.length} books visible to you</Text>
            <Link href="/(app)/series" asChild>
              <Pressable style={s.seriesLink}>
                <Ionicons name="albums-outline" size={14} color={theme.colors.primary} />
                <Text style={s.seriesLinkText}>Browse by series</Text>
              </Pressable>
            </Link>
          </View>
        </View>
      }
      renderItem={({ item }) => <BookRow book={item} />}
      ItemSeparatorComponent={() => <View style={{ height: theme.spacing.md }} />}
      ListEmptyComponent={<Text style={s.empty}>No books match these filters.</Text>}
    />
  );
}

function BookRow({ book }: { book: Book }) {
  const editors = editorsOfBook(book.id);
  const chapters = chaptersForBook(book.id);
  const completePct = chapters.length === 0 ? 0 :
    100 * (chapters.filter((c) => c.status === "complete" || c.status === "final").length / chapters.length);

  return (
    <Link href={`/(app)/books/${book.id}`} asChild>
      <Pressable>
        <Card>
          <View style={s.rowTop}>
            {/* Book spine visualization */}
            <View style={[s.spine, { backgroundColor: book.cover_color }]}>
              <Text style={s.spineCode}>{book.code.replace("Book-", "")}</Text>
              <View style={s.spineBars}>
                <View style={[s.spineBar, { backgroundColor: "rgba(255,255,255,0.4)" }]} />
                <View style={[s.spineBar, { backgroundColor: "rgba(255,255,255,0.25)" }]} />
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <View style={s.codeRow}>
                <Text style={s.code}>{book.code}</Text>
                <Badge text={book.publisher_code} tone="publisher" />
                <Badge text={book.stage.replace("_", " ")} tone="stage" />
              </View>
              <Text style={s.title} numberOfLines={2}>{book.title}</Text>
              {book.subtitle && <Text style={s.subtitle} numberOfLines={1}>{book.subtitle}</Text>}
              {book.series && <Text style={s.series}>{book.series}</Text>}
              <View style={s.meta}>
                <Text style={s.metaText}>{chapters.length} ch</Text>
                <Text style={s.metaText}>·</Text>
                <Text style={s.metaText}>~{book.target_pages} pages</Text>
                {book.target_pubdate && <>
                  <Text style={s.metaText}>·</Text>
                  <Text style={s.metaText}>pub {book.target_pubdate}</Text>
                </>}
              </View>
            </View>
          </View>

          <View style={{ marginTop: 10 }}>
            <View style={s.pctRow}>
              <Text style={s.metaText}>Chapters complete</Text>
              <Text style={s.pct}>{completePct.toFixed(0)}%</Text>
            </View>
            <ProgressBar percent={completePct} height={5} />
          </View>

          <View style={s.bottomRow}>
            <View style={s.avatarStack}>
              {editors.slice(0, 4).map((a, i) => (
                <View key={a.id} style={[s.avatarWrap, { marginLeft: i === 0 ? 0 : -8 }]}>
                  <Avatar name={a.full_name} color={a.avatar_color} size={24} />
                </View>
              ))}
              <Text style={[s.metaText, { marginLeft: 8 }]}>
                {editors.length} editor{editors.length === 1 ? "" : "s"}
              </Text>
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
  list: { padding: theme.spacing.lg, backgroundColor: theme.colors.bg },
  statsRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.lg },
  stat: { flex: 1, backgroundColor: theme.colors.surface, padding: theme.spacing.md, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border, alignItems: "center" },
  statValue: { fontSize: 20, fontWeight: "700" },
  statLabel: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.border, marginBottom: theme.spacing.md },
  searchInput: { flex: 1, height: 38, color: theme.colors.text, outlineStyle: "none" as any },

  filterRow: { marginBottom: theme.spacing.sm },
  filterLabel: { ...theme.font.label, color: theme.colors.textMuted, marginBottom: 4, textTransform: "uppercase" },
  resultCount: { ...theme.font.small, color: theme.colors.textMuted },
  headerActions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: theme.spacing.sm, marginBottom: theme.spacing.md },
  seriesLink: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary },
  seriesLinkText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },

  rowTop: { flexDirection: "row", gap: theme.spacing.md, alignItems: "flex-start" },
  spine: { width: 48, height: 64, borderRadius: 4, alignItems: "center", justifyContent: "center", padding: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 1, height: 2 } },
  spineCode: { ...theme.font.label, color: "#fff", fontWeight: "700" },
  spineBars: { position: "absolute", bottom: 6, gap: 2 },
  spineBar: { height: 1.5, width: 28, borderRadius: 1 },

  codeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2, flexWrap: "wrap" },
  code: { ...theme.font.label, color: theme.colors.textMuted, fontWeight: "700" },
  title: { ...theme.font.h3, marginVertical: 2, color: theme.colors.text },
  subtitle: { ...theme.font.small, color: theme.colors.text, fontStyle: "italic" },
  series: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  meta: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  metaText: { ...theme.font.small, color: theme.colors.textMuted },

  pctRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  pct: { ...theme.font.label, fontWeight: "700", color: theme.colors.primary },

  bottomRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: theme.spacing.md },
  avatarStack: { flexDirection: "row", alignItems: "center" },
  avatarWrap: { borderWidth: 2, borderColor: "#fff", borderRadius: 999 },

  empty: { textAlign: "center", color: theme.colors.textMuted, marginTop: 40 },
});
