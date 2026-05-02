import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, Linking } from "react-native";
import Svg, { Polygon, Line, Defs, Marker, Path } from "react-native-svg";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  paperById, authorsOfPaper, paperAuthorsWithRoles, projectRoleLabel,
  docsForPaper, userById,
  tasksForProject, universityByCode, publisherByCode,
  referencesOfPaper, formatVancouverAuthors,
  journalStatusLabel, JOURNAL_FLOW,
  type DocumentItem, type PaperSection, type Paper, type BibItem,
  type FlowNode, type FlowDiagram, type JournalStatus,
} from "@/lib/mock";
import { useDataStore } from "@/lib/store";
import { useCurrentUser, canSeePaper } from "@/lib/session";
import { safeBack } from "@/lib/nav";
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
      <Pressable onPress={() => safeBack("/(app)/papers")} style={{ marginTop: 16 }}>
        <Text style={{ color: theme.colors.primary, fontWeight: "600" }}>Go back</Text>
      </Pressable>
    </View>
  );

  // Live data: store-backed papers / comments / tasks override the static mock
  // so edits persist in localStorage.
  const livePapers = useDataStore((s) => s.papers);
  const liveComments = useDataStore((s) => s.comments);
  const liveTasks = useDataStore((s) => s.tasks);
  const livePaper = livePapers.find((p) => p.id === paper.id) ?? paper;
  const auths = authorsOfPaper(paper.id);
  const authorsWithRoles = paperAuthorsWithRoles(paper.id);
  const docs = docsForPaper(paper.id);
  const comm = liveComments.filter((c) => c.paper_id === paper.id);
  const tasks = liveTasks.filter((t) => t.project_id === paper.project_id);
  const refs = referencesOfPaper(paper.id);

  const addComment = useDataStore((s) => s.addComment);
  const resolveComment = useDataStore((s) => s.resolveComment);
  const setPaperStage = useDataStore((s) => s.setPaperStage);
  const setJournalStatus = useDataStore((s) => s.setJournalStatus);
  const recordSubmission = useDataStore((s) => s.recordSubmission);
  const overall = tasks.length === 0 ? 0 :
    tasks.reduce((sum, t) => sum + t.percent_complete * t.weight, 0) /
    tasks.reduce((sum, t) => sum + t.weight, 0);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={s.heroOuter}>
        <View style={s.heroInner}>
          <Pressable onPress={() => safeBack("/(app)/papers")} style={s.back}>
            <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
            <Text style={{ color: theme.colors.primary }}>Papers</Text>
          </Pressable>

          <View style={s.heroChips}>
            <Text style={s.heroCode}>{paper.code}</Text>
            <View style={s.dotSep} />
            <Badge text={publisherByCode(paper.publisher_code)?.name ?? paper.publisher_code} tone="publisher" />
            <Badge text={livePaper.stage} tone="stage" />
            <StageAdvanceButton stage={livePaper.stage} onAdvance={(next) => setPaperStage(paper.id, next)} onRevert={(prev) => setPaperStage(paper.id, prev)} />
          </View>

          <Text style={s.heroTitle}>{paper.title}</Text>

          <View style={s.heroMetaRow}>
            <View style={s.heroMetaCell}>
              <Ionicons name="journal-outline" size={14} color={theme.colors.textMuted} />
              <Text style={s.heroMetaText} numberOfLines={1}>{paper.target_journal}</Text>
            </View>
            <View style={s.heroMetaCell}>
              <Ionicons name="business-outline" size={14} color={theme.colors.textMuted} />
              <Text style={s.heroMetaText} numberOfLines={1}>{universityByCode(paper.lead_university)?.name ?? paper.lead_university}</Text>
            </View>
          </View>

          <View style={s.heroBottom}>
            <View style={s.heroAvatars}>
              {auths.slice(0, 5).map((a, i) => (
                <View key={a.id} style={[s.heroAvatarWrap, { marginLeft: i === 0 ? 0 : -8, zIndex: 5 - i }]}>
                  <Avatar name={a.full_name} color={a.avatar_color} size={28} />
                </View>
              ))}
              <Text style={s.heroAuthorCount}>{auths.length} authors</Text>
            </View>
            <Text style={s.heroDate}>{new Date(paper.updated_at).toLocaleDateString()}</Text>
          </View>

          {/* Stage pipeline */}
          <StagePipeline current={livePaper.stage} />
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
            <View style={s.abstractCard}>
              <View style={s.abstractHead}>
                <View style={s.abstractIconBox}>
                  <Ionicons name="document-text-outline" size={16} color={theme.colors.primary} />
                </View>
                <Text style={s.abstractTitle}>Abstract</Text>
              </View>
              <Text style={s.abstractBody}>{paper.abstract}</Text>
              <View style={s.tagRow}>
                {paper.keywords.map((k) => (
                  <View key={k} style={s.kwTag}>
                    <Text style={s.kwTagText}>#{k.replace(/\s+/g, "")}</Text>
                  </View>
                ))}
              </View>
            </View>

            {paper.sections?.map((sec, i) => (
              <SectionCard key={i} section={sec} index={i} />
            ))}

            {(refs.length > 0 || paper.citation_ids !== undefined || paper.reference_style) && (
              <ReferencesCard
                references={refs}
                style={paper.reference_style ?? "vancouver"}
                index={(paper.sections?.length ?? 0) + 1}
              />
            )}

            <View style={[s.authorsCard, { marginTop: theme.spacing.md }]}>
              <View style={s.abstractHead}>
                <View style={s.abstractIconBox}>
                  <Ionicons name="people-outline" size={16} color={theme.colors.primary} />
                </View>
                <Text style={s.abstractTitle}>Authors · {authorsWithRoles.length}</Text>
              </View>
              {authorsWithRoles.map((a, i) => (
                <View key={a.user_id} style={[s.authorRow, i === 0 && { borderTopWidth: 0 }]}>
                  <View style={s.authorOrderWrap}>
                    <Text style={s.authorOrder}>{a.order}</Text>
                  </View>
                  <Avatar name={a.user.full_name} color={a.user.avatar_color} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.authorName}>{a.user.full_name}</Text>
                    <Text style={s.authorMeta} numberOfLines={1}>
                      {a.user.university_code}{a.user.affiliations?.length ? ` · ${a.user.affiliations.join(" · ")}` : ""}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 3 }}>
                    <Badge text={projectRoleLabel[a.project_role]} tone={a.project_role === "lead" ? "primary" : "neutral"} />
                    {a.is_corresponding && (
                      <View style={s.correspondingPill}>
                        <Ionicons name="mail-outline" size={10} color={theme.colors.warning} />
                        <Text style={s.correspondingText}>corresponding</Text>
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </View>

            <SubmissionTrackerCard
              paper={livePaper}
              onSetStatus={(st, note) => setJournalStatus(paper.id, st, note)}
              onRecord={(input) => recordSubmission(paper.id, input)}
            />

            <View style={[s.metricsCard, { marginTop: theme.spacing.md }]}>
              <View style={s.abstractHead}>
                <View style={s.abstractIconBox}>
                  <Ionicons name="analytics-outline" size={16} color={theme.colors.primary} />
                </View>
                <Text style={s.abstractTitle}>Project metrics</Text>
              </View>

              <View style={s.progressHero}>
                <View style={{ flex: 1 }}>
                  <Text style={s.metricsLabel}>Overall progress</Text>
                  <View style={{ marginTop: 6 }}>
                    <ProgressBar percent={overall} height={8} />
                  </View>
                </View>
                <Text style={s.progressBigValue}>{overall.toFixed(0)}%</Text>
              </View>

              <View style={s.metricsGrid}>
                <MetricCell icon="checkbox-outline" label="Tasks"      value={String(tasks.length)} />
                <MetricCell icon="checkmark-done-outline" label="Done" value={String(tasks.filter((t) => t.percent_complete === 100).length)} />
                <MetricCell icon="document-outline" label="Documents" value={String(docs.length)} />
                <MetricCell icon="chatbubbles-outline" label="Comments" value={String(comm.length)} />
              </View>

              <View style={s.metricsFooter}>
                <View style={s.metricFooterRow}>
                  <Ionicons name="calendar-outline" size={13} color={theme.colors.textMuted} />
                  <Text style={s.metricFooterLabel}>Last updated</Text>
                  <Text style={s.metricFooterValue}>{new Date(paper.updated_at).toLocaleDateString()}</Text>
                </View>
                {paper.matric_no && (
                  <View style={s.metricFooterRow}>
                    <Ionicons name="card-outline" size={13} color={theme.colors.textMuted} />
                    <Text style={s.metricFooterLabel}>Matric no.</Text>
                    <Text style={s.metricFooterValue}>{paper.matric_no}</Text>
                  </View>
                )}
                {paper.source_attachment && (
                  <View style={s.metricFooterRow}>
                    <Ionicons name="attach-outline" size={13} color={theme.colors.textMuted} />
                    <Text style={s.metricFooterLabel}>Source</Text>
                    <Text style={[s.metricFooterValue, { fontFamily: "monospace" as any }]} numberOfLines={1}>{paper.source_attachment}</Text>
                  </View>
                )}
              </View>
            </View>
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
                    <View style={{ flexDirection: "row", gap: 6, marginTop: 6, marginLeft: 36 }}>
                      <Pressable onPress={() => resolveComment(c.id, !c.resolved)} style={s.commentAction}>
                        <Ionicons
                          name={c.resolved ? "refresh-outline" : "checkmark-done-outline"}
                          size={12}
                          color={theme.colors.primary}
                        />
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
                value={newComment} onChangeText={setNewComment}
                style={s.commentInput}
              />
              <View style={{ height: 8 }} />
              <Button
                label="Post comment"
                onPress={() => {
                  if (!newComment.trim()) return;
                  addComment({ paper_id: paper.id, author_id: me.id, body: newComment.trim() });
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

function ReferencesCard({
  references, style, index,
}: { references: BibItem[]; style: "vancouver" | "apa" | "ieee" | "harvard"; index: number }) {
  const ACCENT = "#475569"; // slate
  const ACCENT_BG = "#f1f5f9";
  const inZotero  = references.filter((r) => r.in_zotero).length;
  const inMendeley = references.filter((r) => r.in_mendeley).length;
  const withPdf   = references.filter((r) => r.pdf).length;

  return (
    <View style={[s.sectionCardOuter, { marginTop: theme.spacing.md }]}>
      <View style={[s.sectionAccent, { backgroundColor: ACCENT }]} />
      <View style={s.sectionCardInner}>
        <View style={s.sectionHead}>
          <View style={[s.sectionIconBox, { backgroundColor: ACCENT_BG }]}>
            <Ionicons name="library-outline" size={18} color={ACCENT} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.sectionStep}>SECTION {index} · {style.toUpperCase()}</Text>
            <Text style={s.sectionTitle}>References ({references.length})</Text>
          </View>
        </View>

        {references.length > 0 ? (
          <>
            <View style={s.refStatsRow}>
              <View style={s.refStat}>
                <Ionicons name="book-outline" size={12} color={ACCENT} />
                <Text style={s.refStatText}>{inZotero} in Zotero</Text>
              </View>
              <View style={s.refStat}>
                <Ionicons name="cloud-outline" size={12} color={theme.colors.textMuted} />
                <Text style={s.refStatText}>{inMendeley} in Mendeley</Text>
              </View>
              <View style={s.refStat}>
                <Ionicons name="document-attach-outline" size={12} color={theme.colors.textMuted} />
                <Text style={s.refStatText}>{withPdf} with PDF</Text>
              </View>
            </View>

            <View style={{ marginTop: 6, gap: 10 }}>
              {references.map((r, i) => (
                <ReferenceRow key={r.id} ref_={r} index={i + 1} accent={ACCENT} />
              ))}
            </View>
          </>
        ) : (
          <View style={s.refEmptyState}>
            <View style={[s.refEmptyIcon, { backgroundColor: ACCENT_BG }]}>
              <Ionicons name="library-outline" size={22} color={ACCENT} />
            </View>
            <Text style={s.refEmptyTitle}>No references cited yet</Text>
            <Text style={s.refEmptyBody}>
              Citation style is set to <Text style={{ fontWeight: "700" }}>{style.toUpperCase()}</Text>.
              Add references from your Zotero or Mendeley library, paste a DOI to fetch metadata,
              or import a BibTeX file to populate this section.
            </Text>
            <View style={s.refEmptyHint}>
              <Ionicons name="information-circle-outline" size={12} color={theme.colors.textMuted} />
              <Text style={s.refEmptyHintText}>This pptx did not specify references yet.</Text>
            </View>
          </View>
        )}

        <View style={s.refFooter}>
          <Pressable style={s.refFooterBtn}>
            <Ionicons name="download-outline" size={14} color={theme.colors.primary} />
            <Text style={s.refFooterBtnText}>Export BibTeX</Text>
          </Pressable>
          <Pressable style={s.refFooterBtn}>
            <Ionicons name="add-circle-outline" size={14} color={theme.colors.primary} />
            <Text style={s.refFooterBtnText}>Add citation</Text>
          </Pressable>
          <Pressable style={s.refFooterBtn}>
            <Ionicons name="sync-outline" size={14} color={theme.colors.primary} />
            <Text style={s.refFooterBtnText}>Sync Zotero</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function ReferenceRow({ ref_, index, accent }: { ref_: BibItem; index: number; accent: string }) {
  const authors = formatVancouverAuthors(ref_.authors ?? []);
  const vol = ref_.volume ? `;${ref_.volume}${ref_.issue ? `(${ref_.issue})` : ""}` : "";
  const pp = ref_.pages ? `:${ref_.pages}` : "";
  return (
    <View style={s.refRow}>
      <View style={[s.refNumBox, { backgroundColor: accent }]}>
        <Text style={s.refNumText}>{index}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.refText}>
          {authors}. <Text style={s.refTitleText}>{ref_.title}</Text>. <Text style={s.refJournalText}>{ref_.journal}</Text> {ref_.year}{vol}{pp}.
        </Text>
        <View style={s.refMetaRow}>
          {ref_.doi && (
            <Pressable onPress={() => Linking.openURL(`https://doi.org/${ref_.doi}`)} style={s.refDoiPill}>
              <Ionicons name="link-outline" size={11} color={theme.colors.primary} />
              <Text style={s.refDoiText}>{ref_.doi}</Text>
            </Pressable>
          )}
          {ref_.pdf && (
            <View style={s.refTagPill}>
              <Ionicons name="document-attach-outline" size={10} color={theme.colors.success} />
              <Text style={[s.refTagText, { color: theme.colors.success }]}>PDF</Text>
            </View>
          )}
          {ref_.in_zotero && (
            <View style={[s.refTagPill, { backgroundColor: theme.colors.primaryBg }]}>
              <Ionicons name="book-outline" size={10} color={theme.colors.primary} />
              <Text style={[s.refTagText, { color: theme.colors.primary }]}>Zotero</Text>
            </View>
          )}
          {ref_.in_mendeley && (
            <View style={s.refTagPill}>
              <Text style={[s.refTagText, { color: theme.colors.textMuted }]}>Mendeley</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function SubmissionTrackerCard({
  paper, onSetStatus, onRecord,
}: {
  paper: Paper;
  onSetStatus: (status: JournalStatus, note?: string) => void;
  onRecord: (input: { submission_id: string; submission_portal?: string; submitted_at?: string }) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [submId, setSubmId] = useState(paper.submission_id ?? "");
  const [portal, setPortal] = useState(paper.submission_portal ?? "editorial-manager");
  const [note, setNote] = useState(paper.decision_note ?? "");

  const isPreSubmit = !paper.journal_status && paper.stage !== "submitted" && paper.stage !== "accepted" && paper.stage !== "published" && paper.stage !== "rejected";
  const status = paper.journal_status;
  const flowIdx = status ? JOURNAL_FLOW.indexOf(status) : -1;
  const submittedDate = paper.submitted_at ? new Date(paper.submitted_at) : null;
  const decisionDate  = paper.decision_at  ? new Date(paper.decision_at)  : null;
  const daysSinceSubm = submittedDate ? Math.floor((Date.now() - +submittedDate) / 86_400_000) : null;
  const daysSinceDec  = decisionDate  ? Math.floor((Date.now() - +decisionDate ) / 86_400_000) : null;

  // Quick-pick statuses by category
  const quickStates: { group: string; states: JournalStatus[] }[] = [
    { group: "Editorial",   states: ["being_processed", "with_editor", "under_review", "decision_pending"] },
    { group: "Author side", states: ["sent_back", "incomplete", "revising", "resubmitted"] },
    { group: "Decision",    states: ["accepted", "revision_requested", "declined"] },
    { group: "Production",  states: ["in_production", "production_completed", "published"] },
  ];

  return (
    <View style={[s.metricsCard, { marginTop: theme.spacing.md, borderColor: status ? "#7c3aed" : theme.colors.border }]}>
      <View style={s.abstractHead}>
        <View style={[s.abstractIconBox, { backgroundColor: "#ede9fe" }]}>
          <Ionicons name="paper-plane-outline" size={16} color="#7c3aed" />
        </View>
        <Text style={s.abstractTitle}>Submission tracker</Text>
        {status && <Badge text={journalStatusLabel[status]} tone="primary" />}
      </View>

      {isPreSubmit ? (
        <>
          <Text style={s.bodyTextMuted}>
            Not yet submitted to a journal. When the manuscript is ready, click below to record the submission.
          </Text>
          <View style={{ height: 8 }} />
          <Button
            label={`Submit to ${paper.target_journal}`}
            onPress={() => setEditing(true)}
            full
          />
          {editing && (
            <View style={{ marginTop: 10, gap: 8 }}>
              <Text style={s.formLabel}>Manuscript ID (from portal)</Text>
              <TextInput
                value={submId}
                onChangeText={setSubmId}
                placeholder="e.g. APEN-D-26-04521"
                style={s.commentInput}
                placeholderTextColor={theme.colors.textDim}
              />
              <Text style={s.formLabel}>Portal</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {["editorial-manager", "snapp", "scholarone"].map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => setPortal(p)}
                    style={[
                      { paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: portal === p ? "#7c3aed" : theme.colors.surface },
                    ]}
                  >
                    <Text style={{ ...theme.font.label, color: portal === p ? "#fff" : theme.colors.textMuted, fontWeight: "600" }}>{p}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" onPress={() => setEditing(false)} full /></View>
                <View style={{ flex: 1 }}><Button label="Record submission" onPress={() => { onRecord({ submission_id: submId.trim() || "TBD", submission_portal: portal }); setEditing(false); }} full /></View>
              </View>
            </View>
          )}
        </>
      ) : (
        <>
          {/* Submission metadata */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 6 }}>
            {paper.submission_id && (
              <View style={s.subMetaCell}>
                <Text style={s.subMetaLabel}>Manuscript ID</Text>
                <Text style={s.subMetaValue}>{paper.submission_id}</Text>
              </View>
            )}
            {paper.submission_portal && (
              <View style={s.subMetaCell}>
                <Text style={s.subMetaLabel}>Portal</Text>
                <Text style={s.subMetaValue}>{paper.submission_portal}</Text>
              </View>
            )}
            {submittedDate && (
              <View style={s.subMetaCell}>
                <Text style={s.subMetaLabel}>Submitted</Text>
                <Text style={s.subMetaValue}>{submittedDate.toLocaleDateString()} <Text style={s.subMetaSub}>({daysSinceSubm}d ago)</Text></Text>
              </View>
            )}
            {decisionDate && (
              <View style={s.subMetaCell}>
                <Text style={s.subMetaLabel}>Last decision</Text>
                <Text style={s.subMetaValue}>{decisionDate.toLocaleDateString()} <Text style={s.subMetaSub}>({daysSinceDec}d ago)</Text></Text>
              </View>
            )}
          </View>

          {paper.decision_note && (
            <View style={s.decisionNote}>
              <Ionicons name="chatbox-ellipses-outline" size={12} color="#7c3aed" />
              <Text style={s.decisionNoteText}>{paper.decision_note}</Text>
            </View>
          )}

          {/* Journey */}
          <View style={s.journeyWrap}>
            <Text style={s.formLabel}>Submission journey</Text>
            <View style={s.journeyTrack}>
              {JOURNAL_FLOW.map((st, i) => {
                const past = flowIdx > i;
                const cur = flowIdx === i;
                return (
                  <View key={st} style={s.journeyStep}>
                    <View style={[
                      s.journeyDot,
                      past && { backgroundColor: theme.colors.success },
                      cur && { backgroundColor: "#7c3aed", borderColor: "#ede9fe", borderWidth: 3 },
                      !past && !cur && { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1.5 },
                    ]}>
                      {past && <Ionicons name="checkmark" size={9} color="#fff" />}
                    </View>
                    <Text style={[
                      s.journeyLabel,
                      cur && { color: "#7c3aed", fontWeight: "700" },
                    ]} numberOfLines={2}>{journalStatusLabel[st]}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Quick set buttons */}
          <Pressable onPress={() => setExpanded((v) => !v)} style={s.expandRow}>
            <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={14} color="#7c3aed" />
            <Text style={s.expandText}>{expanded ? "Hide" : "Update status"}</Text>
          </Pressable>

          {expanded && (
            <View style={{ marginTop: 6, gap: 8 }}>
              {quickStates.map((g) => (
                <View key={g.group}>
                  <Text style={s.subMetaLabel}>{g.group}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                    {g.states.map((st) => (
                      <Pressable
                        key={st}
                        onPress={() => onSetStatus(st)}
                        style={[
                          s.quickStateBtn,
                          status === st && { backgroundColor: "#7c3aed", borderColor: "#7c3aed" },
                        ]}
                      >
                        <Text style={[s.quickStateText, status === st && { color: "#fff" }]}>
                          {journalStatusLabel[st]}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}

              <View style={{ marginTop: 6 }}>
                <Text style={s.subMetaLabel}>Decision note (optional)</Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="e.g. Reviewer 2 asked for sensitivity analysis"
                  multiline
                  style={[s.commentInput, { minHeight: 50, marginTop: 4 }]}
                  placeholderTextColor={theme.colors.textDim}
                />
                <View style={{ height: 6 }} />
                <Button
                  label="Save note with current status"
                  variant="ghost"
                  onPress={() => status && onSetStatus(status, note)}
                  disabled={!status || !note.trim()}
                />
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );
}

function MetricCell({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={s.metricCell}>
      <Ionicons name={icon} size={16} color={theme.colors.textMuted} />
      <Text style={s.metricCellValue}>{value}</Text>
      <Text style={s.metricCellLabel}>{label}</Text>
    </View>
  );
}

// ─── Flow diagram (vertical methodology flowchart) ────────────────────────
function FlowDiagramView({ flow, accent, accentBg }: { flow: FlowDiagram; accent: string; accentBg: string }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const total = flow.nodes.length;
  const decisions = flow.nodes.filter((n) => n.type === "decision").length;
  const subflows = flow.nodes.filter((n) => n.type === "subflow").length;

  return (
    <View style={s.flowOuter}>
      <View style={s.flowHeader}>
        <View style={[s.flowHeaderIcon, { backgroundColor: accent }]}>
          <Ionicons name="git-network-outline" size={14} color="#fff" />
        </View>
        <Text style={s.flowHeaderTitle}>Process flow</Text>
        <Text style={s.flowHeaderMeta}>
          {total} steps · {decisions} decision{decisions === 1 ? "" : "s"}
          {subflows > 0 ? ` · ${subflows} sub-process` : ""}
        </Text>
      </View>

      <View style={s.flowList}>
        {flow.nodes.map((node, idx) => {
          const isLast = idx === flow.nodes.length - 1;
          return (
            <View key={node.id}>
              <FlowBlock
                node={node}
                accent={accent}
                accentBg={accentBg}
                expanded={!!expanded[node.id]}
                onToggle={() => setExpanded((e) => ({ ...e, [node.id]: !e[node.id] }))}
                stepNum={idx + 1}
              />
              {!isLast && <FlowConnector accent={accent} />}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function FlowConnector({ accent, height = 28 }: { accent: string; height?: number }) {
  return (
    <View style={{ alignItems: "center" }}>
      <Svg width={20} height={height}>
        <Line x1={10} y1={0} x2={10} y2={height - 7} stroke={accent} strokeWidth={2.5} strokeLinecap="round" />
        <Polygon points={`5,${height - 8} 15,${height - 8} 10,${height - 1}`} fill={accent} />
      </Svg>
    </View>
  );
}

// All flow blocks share the same width and inner padding (uniform 'step card').
function FlowBlock({
  node, accent, accentBg, expanded, onToggle, stepNum,
}: { node: FlowNode; accent: string; accentBg: string; expanded: boolean; onToggle: () => void; stepNum: number }) {
  const isTerminal = node.type === "start" || node.type === "end";
  const isDecision = node.type === "decision";
  const isSubflow  = node.type === "subflow";

  const typeLabel =
    node.type === "start" ? "START" :
    node.type === "end" ? "END" :
    node.type === "subflow" ? "SUB-PROCESS" :
    node.type === "decision" ? "DECISION" :
    "PROCESS";

  const defaultIcon =
    node.type === "start"    ? "play-circle" :
    node.type === "end"      ? "stop-circle" :
    node.type === "subflow"  ? "layers-outline" :
    node.type === "decision" ? "help-circle" :
    "ellipse-outline";

  return (
    <View>
      <Pressable onPress={onToggle} style={({ pressed }) => [
        s.flowCard,
        {
          borderColor: accent,
          backgroundColor: pressed ? accentBg : theme.colors.surface,
          borderLeftWidth: isTerminal ? 4 : 2,
          borderStyle: isSubflow ? "dashed" : "solid",
        },
      ]}>
        <View style={s.flowStepCol}>
          <Text style={s.flowStepLabel}>STEP {stepNum}</Text>
          <View style={[s.flowSymbolBox, { backgroundColor: accentBg, borderColor: accent }]}>
            <Ionicons name={(node.icon ?? defaultIcon) as any} size={20} color={accent} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.flowTypeLabel, { color: accent }]}>{typeLabel}</Text>
          <Text style={s.flowCardTitle}>{node.label}</Text>
          {isDecision && node.criteria && node.criteria.length > 0 && !expanded && (
            <Text style={s.flowSubText} numberOfLines={1}>
              {node.criteria.length} criteria · tap to view
            </Text>
          )}
          {isSubflow && !expanded && (
            <Text style={s.flowSubText} numberOfLines={1}>
              {node.expansion.length} inner steps · tap to zoom in
            </Text>
          )}
          {!isDecision && !isSubflow && node.description && !expanded && (
            <Text style={s.flowSubText} numberOfLines={1}>{node.description}</Text>
          )}
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-forward"}
          size={18}
          color={theme.colors.textMuted}
        />
      </Pressable>

      {expanded && (
        <View style={[s.flowDetail, { borderColor: accent, backgroundColor: accentBg + "33" }]}>
          {node.description && <Text style={s.flowDetailBody}>{node.description}</Text>}

          {/* Inputs / Outputs / Equations */}
          {(node.inputs?.length || node.outputs?.length || node.related_equations?.length) ? (
            <View style={s.flowDetailMetaGrid}>
              {node.inputs && node.inputs.length > 0 && (
                <View style={s.flowDetailMetaCol}>
                  <View style={s.flowDetailMetaHead}>
                    <Ionicons name="arrow-down-circle-outline" size={12} color={accent} />
                    <Text style={[s.flowDetailMetaTitle, { color: accent }]}>Inputs</Text>
                  </View>
                  {node.inputs.map((i, k) => (
                    <Text key={k} style={s.flowDetailMetaItem}>• {i}</Text>
                  ))}
                </View>
              )}
              {node.outputs && node.outputs.length > 0 && (
                <View style={s.flowDetailMetaCol}>
                  <View style={s.flowDetailMetaHead}>
                    <Ionicons name="arrow-up-circle-outline" size={12} color={accent} />
                    <Text style={[s.flowDetailMetaTitle, { color: accent }]}>Outputs</Text>
                  </View>
                  {node.outputs.map((o, k) => (
                    <Text key={k} style={s.flowDetailMetaItem}>• {o}</Text>
                  ))}
                </View>
              )}
              {node.related_equations && node.related_equations.length > 0 && (
                <View style={s.flowDetailMetaCol}>
                  <View style={s.flowDetailMetaHead}>
                    <Ionicons name="calculator-outline" size={12} color={accent} />
                    <Text style={[s.flowDetailMetaTitle, { color: accent }]}>Linked equations</Text>
                  </View>
                  {node.related_equations.map((e, k) => (
                    <Text key={k} style={s.flowDetailMetaItem}>• {e}</Text>
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {/* Step-specific equations grouped by 'group' */}
          {node.equations && node.equations.length > 0 && (
            <View style={{ marginTop: 12 }}>
              {Object.entries(
                node.equations.reduce<Record<string, typeof node.equations>>((acc, eq) => {
                  const g = eq.group ?? "Equations";
                  (acc[g] = acc[g] ?? []).push(eq);
                  return acc;
                }, {}),
              ).map(([group, eqs], gi) => (
                <View key={gi} style={{ marginBottom: 10 }}>
                  <View style={s.flowEqGroupHead}>
                    <View style={[s.flowEqGroupBar, { backgroundColor: accent }]} />
                    <Text style={[s.flowEqGroupTitle, { color: accent }]}>{group}</Text>
                    {eqs.length > 1 && (
                      <Text style={s.flowEqGroupCount}>{eqs.length}</Text>
                    )}
                  </View>
                  <View style={{ gap: 8 }}>
                    {eqs.map((eq, i) => (
                      <View key={i} style={[s.flowEqBox, { borderLeftColor: accent }]}>
                        {eq.label && (
                          <Text style={s.flowEqLabel}>{eq.label}</Text>
                        )}
                        <Text style={s.flowEqExpr}>{eq.expression}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Decision criteria */}
          {isDecision && node.criteria && node.criteria.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <View style={s.flowDetailMetaHead}>
                <Ionicons name="checkmark-done-outline" size={12} color={accent} />
                <Text style={[s.flowDetailMetaTitle, { color: accent }]}>Pass criteria</Text>
              </View>
              {node.criteria.map((c, k) => (
                <Text key={k} style={s.flowDetailMetaItem}>• {c}</Text>
              ))}
            </View>
          )}

          {/* Decision branches */}
          {isDecision && (
            <View style={[s.flowBranchesWrap, { marginTop: 10 }]}>
              {node.branches.map((b, i) => {
                const tone = b.loop ? theme.colors.danger : theme.colors.success;
                const toneBg = b.loop ? "#fef2f2" : "#f0fdf4";
                return (
                  <View
                    key={i}
                    style={[s.flowBranchTarget, { borderColor: tone, backgroundColor: toneBg, borderLeftWidth: 4 }]}
                  >
                    <View style={[s.flowBranchKey, { backgroundColor: tone, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, minWidth: 38 }]}>
                      <Text style={s.flowBranchKeyText}>{b.label}</Text>
                    </View>
                    <Ionicons
                      name={b.loop ? "arrow-undo-outline" : "checkmark-circle"}
                      size={14}
                      color={tone}
                    />
                    <Text style={[s.flowBranchTargetText, { color: tone }]}>
                      {b.loop ? `loop back to "${b.to}"` : `continue to "${b.to}"`}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Sub-flow inner steps as their own cards */}
          {isSubflow && (
            <View style={{ marginTop: 8, gap: 0 }}>
              <View style={s.flowDetailMetaHead}>
                <Ionicons name="search-outline" size={12} color={accent} />
                <Text style={[s.flowDetailMetaTitle, { color: accent }]}>Inner flow</Text>
              </View>
              <View style={{ height: 6 }} />
              <NestedFlowList nodes={node.expansion} accent={accent} accentBg={accentBg} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function NestedFlowList({ nodes, accent, accentBg }: { nodes: FlowNode[]; accent: string; accentBg: string }) {
  const [innerExpanded, setInnerExpanded] = useState<Record<string, boolean>>({});
  return (
    <View>
      {nodes.map((node, idx) => {
        const isLast = idx === nodes.length - 1;
        return (
          <View key={node.id}>
            <FlowBlock
              node={node}
              accent={accent}
              accentBg={accentBg}
              expanded={!!innerExpanded[node.id]}
              onToggle={() => setInnerExpanded((e) => ({ ...e, [node.id]: !e[node.id] }))}
              stepNum={idx + 1}
            />
            {!isLast && <FlowConnector accent={accent} height={20} />}
          </View>
        );
      })}
    </View>
  );
}

// Section visual theme: pick icon + accent color based on section title keyword.
function sectionTheme(title: string): { icon: any; color: string; bg: string } {
  const t = title.toLowerCase();
  if (t.includes("intro"))                      return { icon: "book-outline",          color: "#0a84ff", bg: "#dbeafe" };
  if (t.includes("problem"))                    return { icon: "warning-outline",       color: "#dc2626", bg: "#fee2e2" };
  if (t.includes("objective") || t.includes("goal")) return { icon: "flag-outline",     color: "#f59e0b", bg: "#fef3c7" };
  if (t.includes("method") || t.includes("approach")) return { icon: "construct-outline", color: "#7c3aed", bg: "#ede9fe" };
  if (t.includes("result") || t.includes("output") || t.includes("finding"))
                                                return { icon: "stats-chart-outline",   color: "#10b981", bg: "#d1fae5" };
  if (t.includes("future") || t.includes("next")) return { icon: "rocket-outline",      color: "#0891b2", bg: "#cffafe" };
  if (t.includes("conclusion") || t.includes("summary")) return { icon: "checkmark-done-outline", color: "#059669", bg: "#d1fae5" };
  if (t.includes("reference") || t.includes("citation")) return { icon: "link-outline", color: "#6b7280", bg: "#f3f4f6" };
  return { icon: "albums-outline", color: theme.colors.primary, bg: theme.colors.primaryBg };
}

function kpiIcon(label: string): any {
  const t = label.toLowerCase();
  if (t.includes("efficiency"))            return "speedometer-outline";
  if (t.includes("primary air"))           return "compass-outline";
  if (t.includes("secondary air"))         return "compass-outline";
  if (t.includes("o₂") || t.includes("o2") || t.includes("oxygen")) return "leaf-outline";
  if (t.includes("steam"))                 return "water-outline";
  if (t.includes("heat") || t.includes("temp")) return "thermometer-outline";
  return "stats-chart-outline";
}

function SectionCard({ section, index }: { section: PaperSection; index: number }) {
  const theming = sectionTheme(section.title);
  return (
    <View style={[s.sectionCardOuter, { marginTop: theme.spacing.md }]}>
      <View style={[s.sectionAccent, { backgroundColor: theming.color }]} />
      <View style={s.sectionCardInner}>
        <View style={s.sectionHead}>
          <View style={[s.sectionIconBox, { backgroundColor: theming.bg }]}>
            <Ionicons name={theming.icon} size={18} color={theming.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.sectionStep}>SECTION {index + 1}</Text>
            <Text style={s.sectionTitle}>{section.title}</Text>
          </View>
        </View>

        {section.body && <Text style={s.sectionBody}>{section.body}</Text>}

        {section.items && section.items.length > 0 && (
          <View style={{ marginTop: section.body ? 12 : 0, gap: 10 }}>
            {section.items.map((it, i) => (
              <View key={i} style={s.bulletRow}>
                <View style={[s.bulletNum, { backgroundColor: theming.color }]}>
                  <Text style={s.bulletNumText}>{i + 1}</Text>
                </View>
                <Text style={[s.bulletItemText, { flex: 1 }]}>{it}</Text>
              </View>
            ))}
          </View>
        )}

        {section.flow && (
          <View style={{ marginTop: 14 }}>
            <FlowDiagramView flow={section.flow} accent={theming.color} accentBg={theming.bg} />
          </View>
        )}

        {section.equations && section.equations.length > 0 && (
          <View style={{ marginTop: 12, gap: 8 }}>
            {section.equations.map((eq, i) => (
              <View key={i} style={[s.equationBox, { borderLeftColor: theming.color }]}>
                <View style={s.equationHead}>
                  <View style={[s.equationDot, { backgroundColor: theming.color }]} />
                  <Text style={s.equationLabel}>{eq.label}</Text>
                </View>
                <Text style={s.equationExpr}>{eq.expression}</Text>
              </View>
            ))}
          </View>
        )}

        {section.highlights && section.highlights.length > 0 && (
          <View style={s.kpiGrid}>
            {section.highlights.map((h, i) => (
              <View key={i} style={s.kpiCell}>
                <View style={[s.kpiIconBubble, { backgroundColor: theming.bg }]}>
                  <Ionicons name={kpiIcon(h.label)} size={14} color={theming.color} />
                </View>
                <View style={s.kpiValueRow}>
                  <Text style={s.kpiValue}>{h.value}</Text>
                  {h.unit && <Text style={s.kpiUnit}>{h.unit}</Text>}
                </View>
                <Text style={s.kpiLabel}>{h.label}</Text>
                <View style={[s.kpiAccent, { backgroundColor: theming.color }]} />
              </View>
            ))}
          </View>
        )}

        {section.source && (
          <View style={s.sectionSourceRow}>
            <Ionicons name="link-outline" size={12} color={theme.colors.textMuted} />
            <Text style={s.sectionSource}>{section.source}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const STAGE_ORDER: Paper["stage"][] = ["outline", "draft", "review", "revise", "final", "submitted", "published"];

function StageAdvanceButton({
  stage, onAdvance, onRevert,
}: { stage: Paper["stage"]; onAdvance: (next: Paper["stage"]) => void; onRevert: (prev: Paper["stage"]) => void }) {
  const idx = STAGE_ORDER.indexOf(stage);
  const next = idx >= 0 && idx < STAGE_ORDER.length - 1 ? STAGE_ORDER[idx + 1] : null;
  const prev = idx > 0 ? STAGE_ORDER[idx - 1] : null;
  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {prev && (
        <Pressable
          onPress={() => onRevert(prev)}
          style={({ pressed }) => [
            { paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: pressed ? theme.colors.bg : "transparent", flexDirection: "row", alignItems: "center", gap: 3 },
          ]}
        >
          <Ionicons name="arrow-back" size={11} color={theme.colors.textMuted} />
          <Text style={{ ...theme.font.small, color: theme.colors.textMuted, fontWeight: "600", fontSize: 10 }}>{prev}</Text>
        </Pressable>
      )}
      {next && (
        <Pressable
          onPress={() => onAdvance(next)}
          style={({ pressed }) => [
            { paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.full, backgroundColor: pressed ? "#1d6fe6" : theme.colors.primary, flexDirection: "row", alignItems: "center", gap: 3 },
          ]}
        >
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 10 }}>→ {next}</Text>
        </Pressable>
      )}
    </View>
  );
}
function StagePipeline({ current }: { current: Paper["stage"] }) {
  if (current === "rejected" || current === "accepted") {
    return null; // edge cases — could be handled separately
  }
  const idx = STAGE_ORDER.indexOf(current);
  return (
    <View style={s.pipelineWrap}>
      {STAGE_ORDER.map((st, i) => {
        const isPast = i < idx;
        const isCurrent = i === idx;
        return (
          <View key={st} style={{ flex: 1, alignItems: "center" }}>
            <View style={s.pipelineBarRow}>
              <View style={[s.pipelineBar, i === 0 && { opacity: 0 }, (isPast || isCurrent) ? s.pipelineBarFilled : null]} />
              <View
                style={[
                  s.pipelineNode,
                  isPast ? s.pipelineNodePast :
                  isCurrent ? s.pipelineNodeCurrent :
                  s.pipelineNodeFuture,
                ]}
              >
                {isPast && <Ionicons name="checkmark" size={11} color="#fff" />}
                {isCurrent && <View style={s.pipelineNodePulse} />}
              </View>
              <View style={[s.pipelineBar, i === STAGE_ORDER.length - 1 && { opacity: 0 }, isPast ? s.pipelineBarFilled : null]} />
            </View>
            <Text style={[s.pipelineLabel, isCurrent && s.pipelineLabelCurrent]} numberOfLines={1}>
              {st}
            </Text>
          </View>
        );
      })}
    </View>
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

  // ── Hero header ─────────────────────────────────
  heroOuter: { backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  heroInner: { padding: theme.spacing.lg, gap: 8 },
  heroChips: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" },
  heroCode: { ...theme.font.label, color: theme.colors.textMuted, fontWeight: "700", letterSpacing: 0.5 },
  dotSep: { width: 3, height: 3, borderRadius: 2, backgroundColor: theme.colors.textDim },
  heroTitle: { fontSize: 24, fontWeight: "800", color: theme.colors.text, lineHeight: 30, marginTop: 6 },
  heroMetaRow: { flexDirection: "row", gap: 16, flexWrap: "wrap", marginTop: 8 },
  heroMetaCell: { flexDirection: "row", alignItems: "center", gap: 4 },
  heroMetaText: { ...theme.font.small, color: theme.colors.textMuted },
  heroBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: theme.spacing.md },
  heroAvatars: { flexDirection: "row", alignItems: "center" },
  heroAvatarWrap: { borderWidth: 2, borderColor: theme.colors.surface, borderRadius: 999 },
  heroAuthorCount: { ...theme.font.small, color: theme.colors.textMuted, marginLeft: 8 },
  heroDate: { ...theme.font.small, color: theme.colors.textDim },

  // ── Stage pipeline ──────────────────────────────
  pipelineWrap: { flexDirection: "row", marginTop: theme.spacing.md, marginBottom: 4 },
  pipelineBarRow: { flexDirection: "row", alignItems: "center", width: "100%", height: 18 },
  pipelineBar: { flex: 1, height: 2, backgroundColor: theme.colors.border },
  pipelineBarFilled: { backgroundColor: theme.colors.success },
  pipelineNode: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  pipelineNodePast: { backgroundColor: theme.colors.success },
  pipelineNodeCurrent: { backgroundColor: theme.colors.primary, borderWidth: 3, borderColor: theme.colors.primaryBg },
  pipelineNodeFuture: { backgroundColor: theme.colors.surface, borderWidth: 1.5, borderColor: theme.colors.border },
  pipelineNodePulse: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#fff" },
  pipelineLabel: { ...theme.font.small, color: theme.colors.textDim, marginTop: 4, fontSize: 10 },
  pipelineLabelCurrent: { color: theme.colors.primary, fontWeight: "700" },

  // ── Abstract / Authors / Metrics card heads ─────
  abstractCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, borderWidth: 1, borderColor: theme.colors.border },
  authorsCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, borderWidth: 1, borderColor: theme.colors.border },
  metricsCard: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, borderWidth: 1, borderColor: theme.colors.border },
  abstractHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  abstractIconBox: { width: 28, height: 28, borderRadius: 8, backgroundColor: theme.colors.primaryBg, alignItems: "center", justifyContent: "center" },
  abstractTitle: { fontSize: 16, fontWeight: "700", color: theme.colors.text },
  abstractBody: { ...theme.font.body, color: theme.colors.text, lineHeight: 22 },

  // ── Authors row ─────────────────────────────────
  authorRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border },
  authorOrderWrap: { width: 22, alignItems: "center" },
  authorOrder: { ...theme.font.small, color: theme.colors.textDim, fontWeight: "700" },
  authorName: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  authorMeta: { ...theme.font.small, color: theme.colors.textMuted },
  correspondingPill: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#fef3c7", paddingHorizontal: 6, paddingVertical: 2, borderRadius: theme.radius.full },
  correspondingText: { ...theme.font.small, color: theme.colors.warning, fontSize: 10, fontWeight: "600" },

  // ── Section card ────────────────────────────────
  sectionCardOuter: { flexDirection: "row", backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border, overflow: "hidden" },
  sectionAccent: { width: 4 },
  sectionCardInner: { flex: 1, padding: theme.spacing.lg },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  sectionIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sectionStep: { ...theme.font.small, color: theme.colors.textDim, fontWeight: "700", letterSpacing: 0.6, fontSize: 10 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: theme.colors.text },
  sectionBody: { ...theme.font.body, color: theme.colors.text, lineHeight: 22, marginTop: 4 },
  sectionSourceRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 12 },
  sectionSource: { ...theme.font.small, color: theme.colors.textMuted, fontStyle: "italic" },

  // ── Numbered items ──────────────────────────────
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  bulletNum: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", marginTop: 1 },
  bulletNumText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  bulletItemText: { ...theme.font.body, color: theme.colors.text, lineHeight: 22 },

  // ── Flow diagram ────────────────────────────────
  flowOuter: { backgroundColor: theme.colors.bg, padding: 16, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border },
  flowHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  flowHeaderIcon: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  flowHeaderTitle: { ...theme.font.body, fontWeight: "700", color: theme.colors.text },
  flowHeaderMeta: { ...theme.font.small, color: theme.colors.textMuted, marginLeft: "auto" },
  flowList: { alignItems: "stretch", gap: 0 },

  // Uniform clickable step card
  flowCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 12, paddingVertical: 12, minHeight: 76,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md, borderWidth: 1.5,
  },
  flowStepCol: { alignItems: "center", gap: 4, width: 56 },
  flowStepLabel: { ...theme.font.small, color: theme.colors.textDim, fontSize: 9, fontWeight: "700", letterSpacing: 0.4 },
  flowSymbolBox: {
    width: 40, height: 40, borderRadius: theme.radius.md,
    alignItems: "center", justifyContent: "center", borderWidth: 1.5,
  },
  flowTypeLabel: {
    ...theme.font.small, fontSize: 9, fontWeight: "700",
    letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 2,
  },
  flowCardTitle: { ...theme.font.body, fontWeight: "700", color: theme.colors.text },
  flowSubText: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 3, fontSize: 11 },

  flowDetail: {
    marginTop: -2, marginLeft: 22, marginRight: 4,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: theme.radius.md,
    borderWidth: 1, borderTopLeftRadius: 0,
  },
  flowDetailBody: { ...theme.font.body, color: theme.colors.text, lineHeight: 20, fontSize: 13 },
  flowDetailMetaGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 },
  flowDetailMetaCol: { flexBasis: 130, flexGrow: 1, minWidth: 130 },
  flowDetailMetaHead: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 4 },
  flowDetailMetaTitle: {
    ...theme.font.small, fontSize: 9, fontWeight: "700",
    letterSpacing: 0.5, textTransform: "uppercase",
  },
  flowDetailMetaItem: { ...theme.font.small, color: theme.colors.text, lineHeight: 18, fontSize: 12 },

  flowEqGroupHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  flowEqGroupBar: { width: 3, height: 14, borderRadius: 2 },
  flowEqGroupTitle: { ...theme.font.small, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5, fontSize: 11 },
  flowEqGroupCount: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 10 },
  flowEqBox: {
    backgroundColor: theme.colors.surface, padding: 10, borderRadius: theme.radius.sm,
    borderLeftWidth: 3, borderWidth: 1, borderColor: theme.colors.border,
  },
  flowEqLabel: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "600", marginBottom: 4, fontSize: 11 },
  flowEqExpr: { color: theme.colors.text, fontFamily: "monospace" as any, fontSize: 12.5, lineHeight: 19 },

  flowBranchesWrap: { gap: 6 },
  flowBranchTarget: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 10, paddingVertical: 8,
    borderRadius: theme.radius.sm, borderWidth: 1,
  },
  flowBranchKey: { alignItems: "center", justifyContent: "center" },
  flowBranchKeyText: { color: "#fff", fontWeight: "800", fontSize: 11 },
  flowBranchTargetText: { ...theme.font.small, fontWeight: "600", flex: 1 },

  // ── Equations ───────────────────────────────────
  equationBox: { backgroundColor: theme.colors.bg, padding: 12, borderRadius: theme.radius.md, borderLeftWidth: 4, borderLeftColor: theme.colors.primary },
  equationHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  equationDot: { width: 6, height: 6, borderRadius: 3 },
  equationLabel: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, fontSize: 10 },
  equationExpr: { color: theme.colors.text, fontFamily: "monospace" as any, fontSize: 13.5, lineHeight: 20 },

  // ── KPI grid ────────────────────────────────────
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  kpiCell: { flexBasis: "47%", flexGrow: 1, backgroundColor: theme.colors.surface, padding: 12, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border, position: "relative", overflow: "hidden" },
  kpiIconBubble: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  kpiValueRow: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  kpiValue: { fontSize: 22, fontWeight: "800", color: theme.colors.text },
  kpiUnit: { fontSize: 12, fontWeight: "500", color: theme.colors.textMuted },
  kpiLabel: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
  kpiAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3 },

  // ── References card ─────────────────────────────
  refStatsRow: { flexDirection: "row", gap: 10, paddingTop: 4, paddingBottom: 12, flexWrap: "wrap" },
  refStat: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#f1f5f9", paddingHorizontal: 8, paddingVertical: 4, borderRadius: theme.radius.full },
  refStatText: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 11, fontWeight: "500" },
  refRow: { flexDirection: "row", gap: 10, paddingVertical: 6, alignItems: "flex-start" },
  refNumBox: { minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 4, alignItems: "center", justifyContent: "center", marginTop: 1 },
  refNumText: { color: "#fff", fontWeight: "700", fontSize: 11 },
  refText: { ...theme.font.body, color: theme.colors.text, lineHeight: 20, fontSize: 13.5 },
  refTitleText: { fontWeight: "600", color: theme.colors.text },
  refJournalText: { fontStyle: "italic", color: theme.colors.text },
  refMetaRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 6, alignItems: "center" },
  refDoiPill: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: theme.radius.sm, backgroundColor: theme.colors.primaryBg },
  refDoiText: { ...theme.font.small, color: theme.colors.primary, fontFamily: "monospace" as any, fontSize: 10 },
  refTagPill: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: theme.radius.full, backgroundColor: theme.colors.bg },
  refTagText: { ...theme.font.small, fontSize: 10, fontWeight: "600" },
  refFooter: { flexDirection: "row", gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border, flexWrap: "wrap" },
  refFooterBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary },
  refFooterBtnText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },
  refEmptyState: { alignItems: "center", paddingVertical: 16, paddingHorizontal: 8, gap: 8 },
  refEmptyIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  refEmptyTitle: { ...theme.font.h3, color: theme.colors.text, fontSize: 15 },
  refEmptyBody: { ...theme.font.body, color: theme.colors.textMuted, textAlign: "center", lineHeight: 20, fontSize: 13 },
  refEmptyHint: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: theme.colors.bg, borderRadius: theme.radius.full },
  refEmptyHintText: { ...theme.font.small, color: theme.colors.textMuted, fontStyle: "italic" },

  // ── Project metrics card ────────────────────────
  progressHero: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 8, marginBottom: 8 },
  progressBigValue: { fontSize: 30, fontWeight: "800", color: theme.colors.success },
  metricsLabel: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, fontSize: 10 },
  metricsGrid: { flexDirection: "row", gap: 8, marginTop: 4 },
  metricCell: { flex: 1, alignItems: "center", paddingVertical: 12, paddingHorizontal: 6, backgroundColor: theme.colors.bg, borderRadius: theme.radius.md, gap: 4 },
  metricCellValue: { fontSize: 18, fontWeight: "700", color: theme.colors.text },
  metricCellLabel: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 10 },
  metricsFooter: { marginTop: 12, gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  metricFooterRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metricFooterLabel: { ...theme.font.small, color: theme.colors.textMuted, flex: 1 },
  metricFooterValue: { ...theme.font.small, color: theme.colors.text, fontWeight: "600" },

  // ── Submission tracker ──────────────────────────
  subMetaCell: { minWidth: 120, paddingVertical: 4 },
  subMetaLabel: { ...theme.font.small, fontSize: 9, fontWeight: "700", color: theme.colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5 },
  subMetaValue: { ...theme.font.body, color: theme.colors.text, fontWeight: "600", marginTop: 2 },
  subMetaSub: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "400" },
  decisionNote: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: 10, padding: 10, backgroundColor: "#ede9fe", borderRadius: theme.radius.md, borderLeftWidth: 3, borderLeftColor: "#7c3aed" },
  decisionNoteText: { ...theme.font.small, color: theme.colors.text, flex: 1, lineHeight: 18 },
  journeyWrap: { marginTop: 14 },
  journeyTrack: { flexDirection: "row", marginTop: 8, gap: 0 },
  journeyStep: { flex: 1, alignItems: "center", gap: 4 },
  journeyDot: { width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  journeyLabel: { ...theme.font.small, fontSize: 9, color: theme.colors.textMuted, textAlign: "center", lineHeight: 11 },
  expandRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 12, paddingVertical: 6 },
  expandText: { ...theme.font.label, color: "#7c3aed", fontWeight: "700" },
  quickStateBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  quickStateText: { ...theme.font.small, color: theme.colors.text, fontWeight: "600", fontSize: 11 },

  comment: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border },
  commentInput: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: 10, minHeight: 70, color: theme.colors.text },
  commentAction: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary },
  commentActionText: { ...theme.font.small, color: theme.colors.primary, fontWeight: "600", fontSize: 11 },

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
