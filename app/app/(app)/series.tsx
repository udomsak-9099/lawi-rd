import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { safeBack } from "@/lib/nav";
import { Ionicons } from "@expo/vector-icons";
import { publishers } from "@/lib/mock";
import { useCurrentUser, visibleBooks } from "@/lib/session";
import { Badge, Card, ProgressBar, SectionHeader } from "@/components/ui";
import { theme } from "@/lib/theme";

export default function SeriesScreen() {
  const me = useCurrentUser();
  const books = visibleBooks(me);
  const grouped = useMemo(() => {
    const map = new Map<string, { series: string; publisher: string; books: typeof books }>();
    for (const b of books) {
      const key = b.series ?? "(no series)";
      if (!map.has(key)) map.set(key, { series: key, publisher: b.publisher_code, books: [] as any });
      map.get(key)!.books.push(b);
    }
    return [...map.values()].sort((a, b) => b.books.length - a.books.length);
  }, [books]);

  const byPublisher = useMemo(() => {
    return publishers.map((pub) => ({
      ...pub,
      seriesCount: new Set(books.filter((b) => b.publisher_code === pub.code && b.series).map((b) => b.series)).size,
      bookCount: books.filter((b) => b.publisher_code === pub.code).length,
    })).filter((p) => p.bookCount > 0);
  }, [books]);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 32 }}>
      <View style={s.header}>
        <Pressable onPress={() => safeBack("/(app)/books")} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Books</Text>
        </Pressable>
        <Text style={s.title}>Book series</Text>
        <Text style={s.subtitle}>{grouped.length} series across {byPublisher.length} publishers · {books.length} books</Text>
      </View>

      <SectionHeader title="By publisher" />
      <View style={s.pubRow}>
        {byPublisher.map((p) => (
          <Card key={p.code} style={s.pubCard}>
            <Text style={s.pubName}>{p.name}</Text>
            <Text style={s.pubMeta}>{p.bookCount} books · {p.seriesCount} series</Text>
          </Card>
        ))}
      </View>

      <SectionHeader title="Series" />
      {grouped.map((g) => {
        const completePct = 100 * (g.books.filter((b) => b.stage === "final" || b.stage === "submitted" || b.stage === "in_press" || b.stage === "published").length / g.books.length);
        return (
          <Card key={g.series} style={{ marginBottom: theme.spacing.md }}>
            <View style={s.seriesHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.seriesName}>{g.series}</Text>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                  <Badge text={g.publisher} tone="publisher" />
                  <Badge text={`${g.books.length} books`} />
                </View>
              </View>
            </View>

            <View style={{ marginTop: 10 }}>
              <View style={s.pctRow}>
                <Text style={s.dim}>Series progress</Text>
                <Text style={s.pct}>{completePct.toFixed(0)}%</Text>
              </View>
              <ProgressBar percent={completePct} height={5} />
            </View>

            <View style={s.bookRow}>
              {g.books.map((b) => (
                <Link key={b.id} href={`/(app)/books/${b.id}`} asChild>
                  <Pressable>
                    <View style={[s.spine, { backgroundColor: b.cover_color }]}>
                      <Text style={s.spineCode}>{b.code.replace("Book-", "")}</Text>
                    </View>
                    <Text style={s.spineTitle} numberOfLines={2}>{b.title}</Text>
                    <Text style={s.spineStage}>{b.stage.replace("_", " ")}</Text>
                  </Pressable>
                </Link>
              ))}
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  header: { paddingBottom: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.border, marginBottom: theme.spacing.md },
  back: { flexDirection: "row", alignItems: "center", marginLeft: -4, marginBottom: 8 },
  title: { ...theme.font.h2, color: theme.colors.text },
  subtitle: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  pubRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.md, flexWrap: "wrap" },
  pubCard: { flex: 1, minWidth: 150 },
  pubName: { ...theme.font.h3, color: theme.colors.text },
  pubMeta: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  seriesHeader: { flexDirection: "row", alignItems: "flex-start" },
  seriesName: { ...theme.font.h3, color: theme.colors.text },

  pctRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  pct: { ...theme.font.label, fontWeight: "700", color: theme.colors.primary },
  dim: { ...theme.font.small, color: theme.colors.textMuted },

  bookRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: theme.spacing.md },
  spine: { width: 56, height: 80, borderRadius: 4, alignItems: "center", justifyContent: "center", padding: 6, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 1, height: 2 } },
  spineCode: { color: "#fff", fontWeight: "700" },
  spineTitle: { ...theme.font.small, color: theme.colors.text, width: 90, marginTop: 6 },
  spineStage: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 10, width: 90 },
});
