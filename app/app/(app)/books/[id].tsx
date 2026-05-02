import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, Linking } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  bookById, editorsOfBook, contributorsOfBook, chaptersForBook, userById, programmeById,
} from "@/lib/mock";
import { useDataStore } from "@/lib/store";
import { useCurrentUser, canSeeBook } from "@/lib/session";
import { safeBack } from "@/lib/nav";
import { Avatar, Badge, Button, Card, ProgressBar, SectionHeader, StatRow } from "@/components/ui";
import { theme } from "@/lib/theme";

const TABS = ["Overview", "Chapters", "Team", "Schedule", "Comments", "GitHub"] as const;

export default function BookDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = id ? bookById(id) : undefined;
  const me = useCurrentUser();
  const [tab, setTab] = useState<typeof TABS[number]>("Overview");

  if (!book) return <View style={s.empty}><Text>Book not found.</Text></View>;
  if (!canSeeBook(me, book)) return (
    <View style={s.empty}>
      <Ionicons name="lock-closed" size={32} color={theme.colors.textDim} />
      <Text style={[s.title, { marginTop: 12 }]}>Access denied</Text>
      <Text style={{ color: theme.colors.textMuted, textAlign: "center", marginTop: 4, paddingHorizontal: 32 }}>
        You're not an editor or contributor of this book. Only the EIC and listed members can view it.
      </Text>
      <Pressable onPress={() => safeBack("/(app)/books")} style={{ marginTop: 16 }}>
        <Text style={{ color: theme.colors.primary, fontWeight: "600" }}>Go back</Text>
      </Pressable>
    </View>
  );

  const editors = editorsOfBook(book.id);
  const contributors = contributorsOfBook(book.id);
  const chapters = chaptersForBook(book.id);
  const programme = programmeById(book.project_id);
  const liveComments = useDataStore((s) => s.comments);
  const comments = liveComments.filter((c) => c.book_id === book.id);
  const addComment = useDataStore((s) => s.addComment);
  const resolveComment = useDataStore((s) => s.resolveComment);
  const [newComment, setNewComment] = useState("");

  const completedCh = chapters.filter((c) => c.status === "complete" || c.status === "final").length;
  const completePct = chapters.length === 0 ? 0 : 100 * (completedCh / chapters.length);
  const totalWords = chapters.reduce((sum, c) => sum + (c.word_count ?? 0), 0);
  const totalPages = chapters.reduce((sum, c) => sum + (c.page_count ?? 0), 0);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={s.header}>
        <Pressable onPress={() => safeBack("/(app)/books")} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Books</Text>
        </Pressable>

        <View style={s.coverRow}>
          <View style={[s.cover, { backgroundColor: book.cover_color }]}>
            <Text style={s.coverCode}>{book.code.replace("Book-", "")}</Text>
            <View style={s.coverBars}>
              <View style={s.coverBar} />
              <View style={[s.coverBar, { opacity: 0.6 }]} />
              <View style={[s.coverBar, { opacity: 0.4 }]} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <View style={s.codeRow}>
              <Text style={s.code}>{book.code}</Text>
              <Badge text={book.publisher_code} tone="publisher" />
              <Badge text={book.stage.replace("_", " ")} tone="stage" />
            </View>
            <Text style={s.title}>{book.title}</Text>
            {book.subtitle && <Text style={s.subtitle}>{book.subtitle}</Text>}
            {book.series && <Text style={s.series}>{book.series}</Text>}
          </View>
        </View>
      </View>

      <View style={s.tabs}>
        {TABS.map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[s.tab, tab === t && s.tabActive]}>
            <Text style={[s.tabText, tab === t && s.tabTextActive]}>{t}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.body}>
        {tab === "Overview" && (
          <>
            <Card>
              <Text style={s.h3}>Abstract</Text>
              <Text style={s.bodyText}>{book.abstract}</Text>
              <View style={s.tagRow}>
                {book.keywords.map((k) => (
                  <View key={k} style={s.kwTag}><Text style={s.kwTagText}>{k}</Text></View>
                ))}
              </View>
            </Card>

            <Card style={{ marginTop: theme.spacing.md }}>
              <Text style={s.h3}>Production status</Text>
              <View style={{ marginVertical: theme.spacing.sm }}>
                <View style={s.metricsTop}>
                  <Text style={s.bodyText}>Chapters complete</Text>
                  <Text style={s.bodyTextBold}>{completedCh} / {chapters.length} ({completePct.toFixed(0)}%)</Text>
                </View>
                <ProgressBar percent={completePct} height={8} />
              </View>
              <StatRow label="Target pages"      value={`~${book.target_pages}`} />
              <StatRow label="Pages drafted"     value={String(totalPages)} />
              <StatRow label="Words drafted"     value={totalWords.toLocaleString()} />
              <StatRow label="Editors"           value={String(editors.length)} />
              <StatRow label="Contributors"      value={String(contributors.length)} />
              {book.target_pubdate && <StatRow label="Target publication" value={book.target_pubdate} />}
              {book.edition && <StatRow label="Edition" value={`${book.edition}`} />}
              {book.isbn && <StatRow label="ISBN" value={book.isbn} />}
              {programme && <StatRow label="Research programme" value={programme.name} />}
            </Card>
          </>
        )}

        {tab === "Chapters" && (
          <Card>
            <Text style={s.h3}>{chapters.length} chapters</Text>
            {chapters.map((ch) => {
              const lead = userById(ch.lead_author_id);
              const statusColor =
                ch.status === "complete" || ch.status === "final" ? theme.colors.success :
                ch.status === "drafting" ? theme.colors.primary :
                ch.status === "in_review" ? theme.colors.warning :
                theme.colors.textDim;
              return (
                <View key={ch.id} style={s.chapterRow}>
                  <Text style={s.chapterNum}>{ch.number}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={s.chapterTitle}>{ch.title}</Text>
                    <View style={s.chapterMeta}>
                      {lead && <Text style={s.chapterMetaText}>{lead.full_name}</Text>}
                      {ch.page_count && <Text style={s.chapterMetaText}>· {ch.page_count}p</Text>}
                      {ch.word_count && <Text style={s.chapterMetaText}>· {ch.word_count.toLocaleString()} words</Text>}
                    </View>
                  </View>
                  <View style={[s.chStatus, { backgroundColor: statusColor + "22" }]}>
                    <Text style={[s.chStatusText, { color: statusColor }]}>{ch.status.replace("_", " ")}</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        )}

        {tab === "Team" && (
          <>
            <Card>
              <Text style={s.h3}>Editors ({editors.length})</Text>
              {editors.map((u) => (
                <View key={u.id} style={s.personRow}>
                  <Avatar name={u.full_name} color={u.avatar_color} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.personName}>{u.full_name}</Text>
                    <Text style={s.personMeta}>{u.role} · {u.university_code}</Text>
                  </View>
                  <Badge text="Editor" tone="primary" />
                </View>
              ))}
            </Card>
            <Card style={{ marginTop: theme.spacing.md }}>
              <Text style={s.h3}>Contributors ({contributors.length})</Text>
              {contributors.map((u) => (
                <View key={u.id} style={s.personRow}>
                  <Avatar name={u.full_name} color={u.avatar_color} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.personName}>{u.full_name}</Text>
                    <Text style={s.personMeta}>{u.role} · {u.university_code}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}

        {tab === "Schedule" && programme && (
          <Card>
            <Text style={s.h3}>Linked to {programme.name}</Text>
            <Text style={s.bodyTextMuted}>This book shares the schedule of its research programme.</Text>
            <View style={{ height: 12 }} />
            <Button label="Open Gantt + Critical Path" onPress={() => router.push(`/(app)/projects/${programme.id}/gantt`)} full />
            <View style={{ height: 8 }} />
            <Button label="Open S-Curve" variant="ghost" onPress={() => router.push(`/(app)/projects/${programme.id}/scurve`)} full />
          </Card>
        )}

        {tab === "Comments" && (
          <>
            <Card>
              <Text style={s.h3}>{comments.length} comments</Text>
              {comments.length === 0 && <Text style={s.bodyTextMuted}>No comments yet.</Text>}
              {comments.map((c) => {
                const u = userById(c.author_id);
                const ch = c.chapter_id ? chapters.find((x) => x.id === c.chapter_id) : null;
                return (
                  <View key={c.id} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      {u && <Avatar name={u.full_name} color={u.avatar_color} size={28} />}
                      <Text style={s.bodyTextBold}>{u?.full_name ?? "User"}</Text>
                      {ch && <Badge text={`Ch.${ch.number}`} tone="primary" />}
                      {c.resolved && <Badge text="resolved" />}
                      <Text style={[s.bodyTextMuted, { marginLeft: "auto" }]}>{new Date(c.created_at).toLocaleDateString()}</Text>
                    </View>
                    <Text style={[s.bodyText, { marginTop: 6, marginLeft: 36 }]}>{c.body}</Text>
                    <View style={{ flexDirection: "row", gap: 6, marginTop: 6, marginLeft: 36 }}>
                      <Pressable onPress={() => resolveComment(c.id, !c.resolved)} style={s.commentAction}>
                        <Ionicons name={c.resolved ? "refresh-outline" : "checkmark-done-outline"} size={12} color={theme.colors.primary} />
                        <Text style={s.commentActionText}>{c.resolved ? "Reopen" : "Resolve"}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </Card>
            <Card style={{ marginTop: theme.spacing.md }}>
              <Text style={s.h3}>Add comment</Text>
              <TextInput
                multiline
                placeholder="Write a comment..."
                placeholderTextColor={theme.colors.textDim}
                value={newComment}
                onChangeText={setNewComment}
                style={s.commentInput}
              />
              <View style={{ height: 8 }} />
              <Button
                label="Post comment"
                onPress={() => {
                  if (!newComment.trim()) return;
                  addComment({ book_id: book.id, author_id: me.id, body: newComment.trim() });
                  setNewComment("");
                }}
                disabled={!newComment.trim()}
              />
            </Card>
          </>
        )}

        {tab === "GitHub" && (
          <Card>
            <Text style={s.h3}>GitHub</Text>
            {book.github_repo_url ? (
              <>
                <Pressable onPress={() => Linking.openURL(book.github_repo_url!)} style={s.repoBox}>
                  <Ionicons name="logo-github" size={20} color={theme.colors.text} />
                  <Text style={s.repoUrl}>{book.github_repo_url.replace("https://github.com/", "")}</Text>
                </Pressable>
                <View style={{ height: 12 }} />
                <Text style={s.bodyTextMuted}>Source repo for chapter LaTeX/MD files, MATLAB labs, and figures.</Text>
              </>
            ) : (
              <>
                <Text style={s.bodyTextMuted}>No GitHub repo linked yet.</Text>
                <View style={{ height: 8 }} />
                <Button label="Link a repo" variant="ghost" />
              </>
            )}
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  empty: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  back: { flexDirection: "row", alignItems: "center", marginLeft: -4, marginBottom: 12 },

  coverRow: { flexDirection: "row", gap: theme.spacing.md, alignItems: "flex-start" },
  cover: { width: 64, height: 88, borderRadius: 6, alignItems: "center", justifyContent: "center", padding: 8, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 2, height: 3 } },
  coverCode: { ...theme.font.label, color: "#fff", fontWeight: "700" },
  coverBars: { position: "absolute", bottom: 8, gap: 3, alignItems: "center" },
  coverBar: { height: 2, width: 38, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.7)" },

  codeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4, flexWrap: "wrap" },
  code: { ...theme.font.label, color: theme.colors.textMuted, fontWeight: "700" },
  title: { ...theme.font.h2, color: theme.colors.text, marginTop: 2 },
  subtitle: { ...theme.font.body, color: theme.colors.text, fontStyle: "italic", marginTop: 4 },
  series: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  tabs: { flexDirection: "row", backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  tab: { flex: 1, paddingVertical: 12, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: { borderBottomColor: theme.colors.primary },
  tabText: { ...theme.font.label, color: theme.colors.textMuted },
  tabTextActive: { color: theme.colors.primary, fontWeight: "700" },

  body: { padding: theme.spacing.lg },
  h3: { ...theme.font.h3, marginBottom: 8 },
  bodyText: { ...theme.font.body, color: theme.colors.text, lineHeight: 20 },
  bodyTextBold: { ...theme.font.body, color: theme.colors.text, fontWeight: "600" },
  bodyTextMuted: { ...theme.font.body, color: theme.colors.textMuted },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: theme.spacing.md },
  kwTag: { backgroundColor: theme.colors.bg, borderRadius: theme.radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  kwTagText: { ...theme.font.small, color: theme.colors.text },

  metricsTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },

  chapterRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border },
  chapterNum: { width: 28, ...theme.font.h3, color: theme.colors.textMuted, textAlign: "center" },
  chapterTitle: { ...theme.font.body, color: theme.colors.text, fontWeight: "500" },
  chapterMeta: { flexDirection: "row", gap: 4, marginTop: 2, flexWrap: "wrap" },
  chapterMetaText: { ...theme.font.small, color: theme.colors.textMuted },
  chStatus: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: theme.radius.full },
  chStatusText: { ...theme.font.small, fontWeight: "600" },

  personRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  personName: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  personMeta: { ...theme.font.small, color: theme.colors.textMuted },

  repoBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, backgroundColor: theme.colors.bg, borderRadius: theme.radius.md },
  repoUrl: { ...theme.font.body, fontFamily: "monospace" as any, color: theme.colors.text },
  commentInput: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: 10, minHeight: 70, color: theme.colors.text },
  commentAction: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary, alignSelf: "flex-start" },
  commentActionText: { ...theme.font.small, color: theme.colors.primary, fontWeight: "600", fontSize: 11 },
});
