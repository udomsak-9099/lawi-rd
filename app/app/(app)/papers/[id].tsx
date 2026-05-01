import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, Linking } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  paperById, authorsOfPaper, paperAuthorsWithRoles, projectRoleLabel,
  docsForPaper, commentsForPaper, userById,
  tasksForProject, universityByCode, publisherByCode,
  type DocumentItem, type PaperSection,
} from "@/lib/mock";
import { useCurrentUser, canSeePaper } from "@/lib/session";
import { Avatar, Badge, Button, Card, ProgressBar, SectionHeader, StatRow } from "@/components/ui";
import { theme } from "@/lib/theme";

const TABS = ["Overview", "Documents", "Schedule", "Comments", "GitHub"] as const;

export default function PaperDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const paper = id ? paperById(id) : undefined;
  const me = useCurrentUser();
  const [tab, setTab] = useState<typeof TABS[number]>("Overview");
  const [newComment, setNewComment] = useState("");

  if (!paper) return <View style={s.empty}><Text>Paper not found.</Text></View>;
  if (!canSeePaper(me, paper)) return (
    <View style={s.empty}>
      <Ionicons name="lock-closed" size={32} color={theme.colors.textDim} />
      <Text style={[s.title, { marginTop: 12 }]}>Access denied</Text>
      <Text style={{ color: theme.colors.textMuted, textAlign: "center", marginTop: 4, paddingHorizontal: 32 }}>
        You're not listed as an author on this paper. Only the EIC and listed authors can view it.
      </Text>
      <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
        <Text style={{ color: theme.colors.primary, fontWeight: "600" }}>Go back</Text>
      </Pressable>
    </View>
  );

  const auths = authorsOfPaper(paper.id);
  const authorsWithRoles = paperAuthorsWithRoles(paper.id);
  const docs = docsForPaper(paper.id);
  const comm = commentsForPaper(paper.id);
  const tasks = tasksForProject(paper.project_id);
  const overall = tasks.length === 0 ? 0 :
    tasks.reduce((sum, t) => sum + t.percent_complete * t.weight, 0) /
    tasks.reduce((sum, t) => sum + t.weight, 0);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Papers</Text>
        </Pressable>
        <View style={s.codeRow}>
          <Text style={s.code}>{paper.code}</Text>
          <Badge text={paper.publisher_code} tone="publisher" />
          <Badge text={paper.stage} tone="stage" />
        </View>
        <Text style={s.title}>{paper.title}</Text>
        <Text style={s.subtitle}>
          Target: {paper.target_journal} · Lead: {universityByCode(paper.lead_university)?.name}
        </Text>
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
              <Text style={s.bodyText}>{paper.abstract}</Text>
              <View style={s.tagRow}>
                {paper.keywords.map((k) => (
                  <View key={k} style={s.kwTag}><Text style={s.kwTagText}>{k}</Text></View>
                ))}
              </View>
            </Card>

            {paper.sections?.map((sec, i) => (
              <SectionCard key={i} section={sec} index={i} />
            ))}

            <Card style={{ marginTop: theme.spacing.md }}>
              <Text style={s.h3}>Authors</Text>
              {authorsWithRoles.map((a) => (
                <View key={a.user_id} style={s.authorRow}>
                  <Avatar name={a.user.full_name} color={a.user.avatar_color} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.authorName}>{a.user.full_name}</Text>
                    <Text style={s.authorMeta}>{a.user.university_code}{a.user.affiliations?.length ? ` · ${a.user.affiliations.join(" · ")}` : ""}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Badge text={projectRoleLabel[a.project_role]} tone={a.project_role === "lead" ? "primary" : "neutral"} />
                    {a.is_corresponding && <Text style={s.correspondingText}>corresponding</Text>}
                  </View>
                </View>
              ))}
            </Card>

            <Card style={{ marginTop: theme.spacing.md }}>
              <Text style={s.h3}>Project metrics</Text>
              <View style={{ marginVertical: theme.spacing.sm }}>
                <View style={s.metricsTop}>
                  <Text style={s.bodyText}>Overall progress</Text>
                  <Text style={s.bodyTextBold}>{overall.toFixed(0)}%</Text>
                </View>
                <ProgressBar percent={overall} height={8} />
              </View>
              <StatRow label="Tasks" value={String(tasks.length)} />
              <StatRow label="Tasks completed" value={String(tasks.filter((t) => t.percent_complete === 100).length)} />
              <StatRow label="Documents" value={String(docs.length)} />
              <StatRow label="Comments" value={String(comm.length)} />
              <StatRow label="Last updated" value={new Date(paper.updated_at).toLocaleDateString()} />
              {paper.matric_no && <StatRow label="Matric no." value={paper.matric_no} />}
              {paper.source_attachment && <StatRow label="Source attachment" value={paper.source_attachment} />}
            </Card>
          </>
        )}

        {tab === "Documents" && <DocumentsTab docs={docs} />}

        {tab === "Schedule" && (
          <Card>
            <Text style={s.h3}>Schedule for this project</Text>
            <Text style={s.bodyTextMuted}>
              {tasks.length} tasks across the “{paper.project_id.replace("prj-", "")}” programme.
            </Text>
            <View style={{ height: 12 }} />
            <Button label="Open Gantt + Critical Path" onPress={() => router.push(`/(app)/projects/${paper.project_id}/gantt`)} full />
            <View style={{ height: 8 }} />
            <Button label="Open S-Curve" variant="ghost" onPress={() => router.push(`/(app)/projects/${paper.project_id}/scurve`)} full />
          </Card>
        )}

        {tab === "Comments" && (
          <>
            <Card>
              <SectionHeader title={`${comm.length} comments`} />
              {comm.length === 0 && <Text style={s.bodyTextMuted}>No comments yet.</Text>}
              {comm.map((c) => {
                const u = userById(c.author_id);
                return (
                  <View key={c.id} style={s.comment}>
                    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                      {u && <Avatar name={u.full_name} color={u.avatar_color} size={28} />}
                      <Text style={s.bodyTextBold}>{u?.full_name ?? "User"}</Text>
                      {c.resolved && <Badge text="resolved" tone="primary" />}
                      <Text style={[s.bodyTextMuted, { marginLeft: "auto" }]}>
                        {new Date(c.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={[s.bodyText, { marginTop: 6, marginLeft: 36 }]}>{c.body}</Text>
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
                value={newComment} onChangeText={setNewComment}
                style={s.commentInput}
              />
              <View style={{ height: 8 }} />
              <Button label="Post" onPress={() => setNewComment("")} disabled={!newComment.trim()} />
            </Card>
          </>
        )}

        {tab === "GitHub" && (
          <Card>
            <Text style={s.h3}>GitHub</Text>
            {paper.github_repo_url ? (
              <>
                <Pressable onPress={() => Linking.openURL(paper.github_repo_url!)} style={s.repoBox}>
                  <Ionicons name="logo-github" size={20} color={theme.colors.text} />
                  <Text style={s.repoUrl}>{paper.github_repo_url.replace("https://github.com/", "")}</Text>
                </Pressable>
                <View style={{ height: 12 }} />
                <Text style={s.bodyTextMuted}>Linked repo for this paper. Webhook events appear in the timeline once backend is wired.</Text>
                <View style={s.repoStats}>
                  <Stat label="Commits" value="48" />
                  <Stat label="Open PRs" value="2" />
                  <Stat label="Releases" value="3" />
                  <Stat label="Last push" value="2d" />
                </View>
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

function SectionCard({ section, index }: { section: PaperSection; index: number }) {
  return (
    <Card style={{ marginTop: theme.spacing.md }}>
      <View style={s.sectionHead}>
        <View style={s.sectionNum}><Text style={s.sectionNumText}>{index + 1}</Text></View>
        <Text style={s.h3}>{section.title}</Text>
      </View>
      {section.body && <Text style={s.bodyText}>{section.body}</Text>}

      {section.items && section.items.length > 0 && (
        <View style={{ marginTop: section.body ? 8 : 0, gap: 8 }}>
          {section.items.map((it, i) => (
            <View key={i} style={s.bulletRow}>
              <View style={s.bulletDot}><Text style={s.bulletDotText}>{i + 1}</Text></View>
              <Text style={[s.bodyText, { flex: 1 }]}>{it}</Text>
            </View>
          ))}
        </View>
      )}

      {section.equations && section.equations.length > 0 && (
        <View style={{ marginTop: 8, gap: 6 }}>
          {section.equations.map((eq, i) => (
            <View key={i} style={s.equationBox}>
              <Text style={s.equationLabel}>{eq.label}</Text>
              <Text style={s.equationExpr}>{eq.expression}</Text>
            </View>
          ))}
        </View>
      )}

      {section.highlights && section.highlights.length > 0 && (
        <View style={s.kpiGrid}>
          {section.highlights.map((h, i) => (
            <View key={i} style={s.kpiCell}>
              <Text style={s.kpiValue}>{h.value}<Text style={s.kpiUnit}>{h.unit ? ` ${h.unit}` : ""}</Text></Text>
              <Text style={s.kpiLabel}>{h.label}</Text>
            </View>
          ))}
        </View>
      )}

      {section.source && (
        <Text style={s.sectionSource}>{section.source}</Text>
      )}
    </Card>
  );
}

function DocumentsTab({ docs }: { docs: DocumentItem[] }) {
  const groups = useMemo(() => {
    const cats = ["word", "matlab", "refs", "figures", "data", "other"] as const;
    return cats.map((cat) => ({ cat, items: docs.filter((d) => d.category === cat) }))
      .filter((g) => g.items.length > 0);
  }, [docs]);

  const iconFor = (cat: string) =>
    cat === "word" ? "document-text" :
    cat === "matlab" ? "code-slash" :
    cat === "refs" ? "library" :
    cat === "figures" ? "image" :
    cat === "data" ? "stats-chart" : "file-tray";

  return (
    <Card>
      {groups.map((g, gi) => (
        <View key={g.cat} style={{ marginBottom: gi === groups.length - 1 ? 0 : theme.spacing.lg }}>
          <View style={s.docHeader}>
            <Ionicons name={iconFor(g.cat) as any} size={16} color={theme.colors.textMuted} />
            <Text style={s.docHeaderText}>{g.cat.toUpperCase()}</Text>
            <Text style={s.bodyTextMuted}>{g.items.length}</Text>
          </View>
          {g.items.map((d) => (
            <Pressable key={d.id} style={s.docRow}>
              <Ionicons name="document-outline" size={16} color={theme.colors.textMuted} />
              <Text style={[s.bodyText, { flex: 1 }]} numberOfLines={1}>{d.filename}</Text>
              <Text style={s.bodyTextMuted}>{(d.size_bytes / 1024).toFixed(0)} KB</Text>
              <Text style={s.bodyTextMuted}>v{d.version}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.statBox}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  empty: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { padding: theme.spacing.lg, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  back: { flexDirection: "row", alignItems: "center", marginBottom: 8, marginLeft: -4 },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  code: { ...theme.font.label, color: theme.colors.textMuted, fontWeight: "700" },
  title: { ...theme.font.h2, color: theme.colors.text, marginTop: 4 },
  subtitle: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 4 },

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

  authorRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  authorName: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  authorMeta: { ...theme.font.small, color: theme.colors.textMuted },
  correspondingText: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 10 },

  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  sectionNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: theme.colors.primaryBg, alignItems: "center", justifyContent: "center" },
  sectionNumText: { ...theme.font.small, color: theme.colors.primary, fontWeight: "700" },

  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  bulletDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: theme.colors.bg, alignItems: "center", justifyContent: "center", marginTop: 2 },
  bulletDotText: { ...theme.font.small, color: theme.colors.text, fontWeight: "700", fontSize: 10 },

  equationBox: { backgroundColor: theme.colors.bg, padding: 10, borderRadius: theme.radius.sm, borderLeftWidth: 3, borderLeftColor: theme.colors.primary },
  equationLabel: { ...theme.font.small, color: theme.colors.textMuted, marginBottom: 2 },
  equationExpr: { ...theme.font.body, color: theme.colors.text, fontFamily: "monospace" as any, fontSize: 13 },

  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  kpiCell: { flexBasis: "48%", flexGrow: 1, backgroundColor: theme.colors.bg, padding: 10, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border },
  kpiValue: { fontSize: 18, fontWeight: "700", color: theme.colors.text },
  kpiUnit: { fontSize: 12, fontWeight: "500", color: theme.colors.textMuted },
  kpiLabel: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  sectionSource: { ...theme.font.small, color: theme.colors.textMuted, fontStyle: "italic", marginTop: 8 },

  metricsTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },

  comment: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border },
  commentInput: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: 10, minHeight: 70, color: theme.colors.text },

  docHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  docHeaderText: { ...theme.font.label, fontWeight: "700", color: theme.colors.text, flex: 1 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingLeft: 22 },

  repoBox: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, backgroundColor: theme.colors.bg, borderRadius: theme.radius.md },
  repoUrl: { ...theme.font.body, fontFamily: "monospace" as any, color: theme.colors.text },
  repoStats: { flexDirection: "row", gap: 8, marginTop: theme.spacing.lg },
  statBox: { flex: 1, alignItems: "center", padding: 8, backgroundColor: theme.colors.bg, borderRadius: theme.radius.md },
  statValue: { fontSize: 18, fontWeight: "700", color: theme.colors.text },
  statLabel: { ...theme.font.small, color: theme.colors.textMuted },
});
