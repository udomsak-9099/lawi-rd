import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { safeBack } from "@/lib/nav";
import { Ionicons } from "@expo/vector-icons";
import { users, publisherByCode } from "@/lib/mock";
import { useCurrentUser, isEic, visiblePapers, visibleBooks } from "@/lib/session";
import { Avatar, Badge, Card, Chip, ProgressBar } from "@/components/ui";
import { theme } from "@/lib/theme";

type Filter = "all" | "papers" | "books" | "elsevier" | "springer";

export default function PublicationsScreen() {
  const me = useCurrentUser();
  const [filter, setFilter] = useState<Filter>("all");

  // For EIC: show items they're personally on (not the entire library)
  // For other users: same — visiblePapers already returns only items they're listed on
  const myPapers = isEic(me)
    ? visiblePapers(me).filter((p) => p.authors.some((a) => a.user_id === me.id))
    : visiblePapers(me);
  const myBooks = isEic(me)
    ? visibleBooks(me).filter((b) => b.editor_ids.includes(me.id) || b.contributor_ids.includes(me.id))
    : visibleBooks(me);

  const items = useMemo(() => {
    const all = [
      ...myPapers.map((p) => ({ kind: "paper" as const, item: p, date: p.updated_at })),
      ...myBooks.map((b) => ({ kind: "book" as const, item: b, date: b.updated_at })),
    ];
    return all
      .filter((x) => {
        if (filter === "papers") return x.kind === "paper";
        if (filter === "books") return x.kind === "book";
        if (filter === "elsevier") return (x.item as any).publisher_code === "elsevier";
        if (filter === "springer") return (x.item as any).publisher_code === "springer";
        return true;
      })
      .sort((a, b) => +new Date(b.date) - +new Date(a.date));
  }, [filter]);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 32 }}>
      <View style={s.header}>
        <Pressable onPress={() => safeBack("/(app)/profile")} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Profile</Text>
        </Pressable>
        <Text style={s.title}>My Publications</Text>
        <Text style={s.subtitle}>{myPapers.length} papers · {myBooks.length} books</Text>
      </View>

      <View style={s.filterRow}>
        <Chip label={`All (${myPapers.length + myBooks.length})`} active={filter === "all"} onPress={() => setFilter("all")} />
        <Chip label={`Papers (${myPapers.length})`} active={filter === "papers"} onPress={() => setFilter("papers")} />
        <Chip label={`Books (${myBooks.length})`} active={filter === "books"} onPress={() => setFilter("books")} />
        <Chip label="Elsevier" active={filter === "elsevier"} onPress={() => setFilter("elsevier")} />
        <Chip label="Springer" active={filter === "springer"} onPress={() => setFilter("springer")} />
      </View>

      {items.map(({ kind, item }) =>
        kind === "paper" ? (
          <Link key={`p-${item.id}`} href={`/(app)/papers/${item.id}`} asChild>
            <Pressable>
              <Card style={{ marginBottom: theme.spacing.sm }}>
                <View style={s.row}>
                  <View style={[s.iconBox, { backgroundColor: "#dbeafe" }]}>
                    <Ionicons name="document-text" size={18} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.codeRow}>
                      <Text style={s.code}>{item.code}</Text>
                      <Badge text="paper" tone="primary" />
                      <Badge text={item.publisher_code} tone="publisher" />
                      <Badge text={item.stage} tone="stage" />
                    </View>
                    <Text style={s.titleText} numberOfLines={2}>{item.title}</Text>
                    <Text style={s.metaText}>{item.target_journal}</Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          </Link>
        ) : (
          <Link key={`b-${item.id}`} href={`/(app)/books/${item.id}`} asChild>
            <Pressable>
              <Card style={{ marginBottom: theme.spacing.sm }}>
                <View style={s.row}>
                  <View style={[s.spine, { backgroundColor: item.cover_color }]}>
                    <Text style={s.spineText}>{item.code.replace("Book-", "")}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.codeRow}>
                      <Text style={s.code}>{item.code}</Text>
                      <Badge text={item.editor_ids.includes("me") ? "editor" : "contributor"} tone="primary" />
                      <Badge text={item.publisher_code} tone="publisher" />
                      <Badge text={item.stage.replace("_", " ")} tone="stage" />
                    </View>
                    <Text style={s.titleText} numberOfLines={2}>{item.title}</Text>
                    <Text style={s.metaText}>{item.series ?? "—"}</Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          </Link>
        ),
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  header: { paddingBottom: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.border, marginBottom: theme.spacing.md },
  back: { flexDirection: "row", alignItems: "center", marginLeft: -4, marginBottom: 8 },
  title: { ...theme.font.h2, color: theme.colors.text },
  subtitle: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  filterRow: { flexDirection: "row", gap: 6, marginBottom: theme.spacing.md, flexWrap: "wrap" },

  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  iconBox: { width: 44, height: 44, borderRadius: theme.radius.md, alignItems: "center", justifyContent: "center" },
  spine: { width: 36, height: 48, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  spineText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  codeRow: { flexDirection: "row", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 4 },
  code: { ...theme.font.label, color: theme.colors.textMuted, fontWeight: "700" },
  titleText: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  metaText: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
});
