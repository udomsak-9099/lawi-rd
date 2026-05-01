import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, router } from "expo-router";
import { safeBack } from "@/lib/nav";
import { Ionicons } from "@expo/vector-icons";
import {
  programmes as allProgrammes, papers as allPapers, books as allBooks,
  users, userById, universityByCode, authorsOfPaper,
  type User, type Paper, type Book,
} from "@/lib/mock";
import { useCurrentUser, visiblePapers, visibleBooks, visibleProgrammes, isEic } from "@/lib/session";
import { Avatar, Badge, Card, Chip, SectionHeader } from "@/components/ui";
import { theme } from "@/lib/theme";

export default function OrgChartScreen() {
  const me = useCurrentUser();
  const papers = visiblePapers(me);
  const books = visibleBooks(me);
  const programmes = visibleProgrammes(me);
  const [view, setView] = useState<"tree" | "matrix">("tree");

  const stats = useMemo(() => {
    const allAuthorIds = new Set<string>();
    papers.forEach((p) => p.authors.forEach((a) => allAuthorIds.add(a.user_id)));
    books.forEach((b) => [...b.editor_ids, ...b.contributor_ids].forEach((id) => allAuthorIds.add(id)));
    return {
      researchers: allAuthorIds.size,
      papers: papers.length,
      books: books.length,
      programmes: programmes.length,
      universities: new Set(programmes.map((p) => p.lead_university)).size,
    };
  }, [papers, books, programmes]);

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 32 }}>
      <View style={s.header}>
        <Pressable onPress={() => safeBack("/(app)/dashboard")} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={theme.colors.primary} />
          <Text style={{ color: theme.colors.primary }}>Dashboard</Text>
        </Pressable>
        <Text style={s.title}>Research Org Chart</Text>
        <Text style={s.subtitle}>{stats.researchers} researchers · {stats.programmes} programmes · {stats.papers} papers · {stats.books} books · {stats.universities} universities</Text>
      </View>

      <View style={s.viewToggle}>
        <Chip label="Tree view"   active={view === "tree"}   onPress={() => setView("tree")} />
        <Chip label="Matrix view" active={view === "matrix"} onPress={() => setView("matrix")} />
      </View>

      {view === "tree"
        ? <TreeView me={me} programmes={programmes} papers={papers} books={books} />
        : <MatrixView me={me} programmes={programmes} papers={papers} books={books} />}
    </ScrollView>
  );
}

type ChartProps = {
  me: User;
  programmes: typeof allProgrammes;
  papers: Paper[];
  books: Book[];
};

// ─────────────── Tree view: EIC → Programmes → Papers → Authors ───────────────

function TreeView({ me, programmes, papers, books }: ChartProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(programmes.map((p) => [p.id, p.id === "prj-ai-biomass"])),
  );
  const toggle = (id: string) => setExpanded((e) => ({ ...e, [id]: !e[id] }));

  return (
    <View>
      {/* Top node — current user */}
      <View style={s.eicWrapper}>
        <Card style={s.eicCard}>
          <View style={s.eicTopRow}>
            <Avatar name={me.full_name} color={me.avatar_color} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={s.eicName}>{me.full_name}</Text>
              <Text style={s.eicRole}>{isEic(me) ? "Editor-in-Chief · LAWI R&D" : `${me.role} · ${me.university_code}`}</Text>
              <View style={{ flexDirection: "row", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                <Badge text={me.role.toUpperCase()} tone="primary" />
                <Badge text={me.university_code} />
                {me.affiliations?.map((a) => <Badge key={a} text={a} tone="primary" />)}
              </View>
            </View>
          </View>
        </Card>
      </View>

      {/* Vertical connector */}
      <View style={s.vConnector} />

      {/* Horizontal branch line label */}
      <View style={s.branchLabel}>
        <Text style={s.branchLabelText}>
          {programmes.length} {programmes.length === 1 ? "PROGRAMME" : "PROGRAMMES"} VISIBLE TO YOU
        </Text>
      </View>

      {/* Programme nodes */}
      <View style={{ gap: theme.spacing.md }}>
        {programmes.map((prog) => (
          <ProgrammeNode
            key={prog.id} programme={prog}
            papers={papers.filter((p) => p.project_id === prog.id)}
            books={books.filter((b) => b.project_id === prog.id)}
            expanded={!!expanded[prog.id]} onToggle={() => toggle(prog.id)}
          />
        ))}
      </View>
      {programmes.length === 0 && (
        <Text style={{ textAlign: "center", color: theme.colors.textMuted, marginTop: 24 }}>
          You don't have access to any research programmes yet.
        </Text>
      )}
    </View>
  );
}

function ProgrammeNode({
  programme, papers: ps, books: bs, expanded, onToggle,
}: { programme: typeof allProgrammes[number]; papers: Paper[]; books: Book[]; expanded: boolean; onToggle: () => void }) {
  const lead = userById(programme.lead_id);
  const teamIds = new Set<string>();
  ps.forEach((p) => p.authors.forEach((a) => teamIds.add(a.user_id)));
  bs.forEach((b) => [...b.editor_ids, ...b.contributor_ids].forEach((id) => teamIds.add(id)));
  const team = [...teamIds].map(userById).filter(Boolean) as User[];

  return (
    <Card style={[s.progCard, { borderLeftColor: programme.color, borderLeftWidth: 4 }]}>
      <Pressable onPress={onToggle} style={s.progHeader}>
        <View style={[s.progDot, { backgroundColor: programme.color }]} />
        <View style={{ flex: 1 }}>
          <Text style={s.progName}>{programme.name}</Text>
          <Text style={s.progDesc} numberOfLines={2}>{programme.description}</Text>
          <View style={s.progMeta}>
            <Text style={s.progMetaText}>{ps.length} papers</Text>
            <Text style={s.progMetaText}>·</Text>
            <Text style={s.progMetaText}>{bs.length} books</Text>
            <Text style={s.progMetaText}>·</Text>
            <Text style={s.progMetaText}>{team.length} researchers</Text>
            <Text style={s.progMetaText}>·</Text>
            <Text style={s.progMetaText}>Lead: {programme.lead_university}</Text>
          </View>
        </View>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={20} color={theme.colors.textMuted} />
      </Pressable>

      {/* Programme lead */}
      {lead && (
        <View style={s.leadRow}>
          <View style={s.leadConnector} />
          <Avatar name={lead.full_name} color={lead.avatar_color} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={s.leadName}>{lead.full_name}</Text>
            <Text style={s.leadRole}>Programme Lead · {universityByCode(programme.lead_university)?.name ?? programme.lead_university}</Text>
          </View>
          <Badge text={lead.role.toUpperCase()} tone="primary" />
        </View>
      )}

      {expanded && (
        <View style={s.expanded}>
          {ps.length > 0 && (
            <>
              <Text style={s.subsectionTitle}>Papers ({ps.length})</Text>
              {ps.map((p) => <PaperLeaf key={p.id} paper={p} />)}
            </>
          )}

          {bs.length > 0 && (
            <>
              <Text style={[s.subsectionTitle, { marginTop: theme.spacing.md }]}>Books ({bs.length})</Text>
              {bs.map((b) => <BookLeaf key={b.id} book={b} />)}
            </>
          )}

          <Text style={[s.subsectionTitle, { marginTop: theme.spacing.md }]}>Team ({team.length})</Text>
          <View style={s.teamGrid}>
            {team.map((u) => (
              <View key={u.id} style={s.teamMember}>
                <Avatar name={u.full_name} color={u.avatar_color} size={32} />
                <View style={{ flex: 1 }}>
                  <Text style={s.teamName} numberOfLines={1}>{u.full_name}</Text>
                  <Text style={s.teamRole}>{u.role} · {u.university_code}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}
    </Card>
  );
}

function BookLeaf({ book }: { book: Book }) {
  return (
    <Link href={`/(app)/books/${book.id}`} asChild>
      <Pressable style={s.paperLeaf}>
        <View style={s.paperLeafConnector} />
        <View style={[s.bookSpineSm, { backgroundColor: book.cover_color }]}>
          <Text style={s.bookSpineSmText}>{book.code.replace("Book-", "")}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2, flexWrap: "wrap" }}>
            <Text style={s.paperCode}>{book.code}</Text>
            <Badge text={book.publisher_code} tone="publisher" />
            <Badge text={book.stage.replace("_", " ")} tone="stage" />
          </View>
          <Text style={s.paperTitle} numberOfLines={2}>{book.title}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textDim} />
      </Pressable>
    </Link>
  );
}

function PaperLeaf({ paper }: { paper: Paper }) {
  const auths = authorsOfPaper(paper.id);
  return (
    <Link href={`/(app)/papers/${paper.id}`} asChild>
      <Pressable style={s.paperLeaf}>
        <View style={s.paperLeafConnector} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 }}>
            <Text style={s.paperCode}>{paper.code}</Text>
            <Badge text={paper.publisher_code} tone="publisher" />
            <Badge text={paper.stage} tone="stage" />
          </View>
          <Text style={s.paperTitle} numberOfLines={2}>{paper.title}</Text>
          <View style={s.paperAvatars}>
            {auths.slice(0, 4).map((a, i) => (
              <View key={a.id} style={[s.avatarStackItem, { marginLeft: i === 0 ? 0 : -6 }]}>
                <Avatar name={a.full_name} color={a.avatar_color} size={20} />
              </View>
            ))}
            {auths.length > 4 && <Text style={s.moreText}>+{auths.length - 4}</Text>}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.textDim} />
      </Pressable>
    </Link>
  );
}

// ─────────────── Matrix view: rows = people, columns = programmes ───────────────

function MatrixView({ me, programmes, papers, books }: ChartProps) {
  const everyone = useMemo(() => {
    const ids = new Set<string>();
    papers.forEach((p) => p.authors.forEach((a) => ids.add(a.user_id)));
    books.forEach((b) => [...b.editor_ids, ...b.contributor_ids].forEach((a) => ids.add(a)));
    return [...ids].map(userById).filter(Boolean) as User[];
  }, [papers, books]);

  // map: userId → { programme_id → kind: "paper" | "book" | "both" }
  const userProgrammes = useMemo(() => {
    const map = new Map<string, Map<string, "paper" | "book" | "both">>();
    const note = (uid: string, pid: string, kind: "paper" | "book") => {
      if (!map.has(uid)) map.set(uid, new Map());
      const inner = map.get(uid)!;
      const cur = inner.get(pid);
      inner.set(pid, cur === undefined ? kind : cur === kind ? kind : "both");
    };
    for (const p of papers) for (const a of p.authors) note(a.user_id, p.project_id, "paper");
    for (const b of books)  for (const a of [...b.editor_ids, ...b.contributor_ids]) note(a, b.project_id, "book");
    return map;
  }, [papers, books]);

  return (
    <Card style={{ padding: 0 }}>
      <ScrollView horizontal contentContainerStyle={{ paddingBottom: 8 }}>
        <View>
          {/* header row */}
          <View style={[s.matrixRow, s.matrixHeader]}>
            <View style={s.matrixNameCell}><Text style={s.matrixHeaderText}>RESEARCHER</Text></View>
            {programmes.map((p) => (
              <View key={p.id} style={s.matrixCell}>
                <View style={[s.dotSm, { backgroundColor: p.color, alignSelf: "center" }]} />
                <Text style={s.matrixHeaderText} numberOfLines={2}>{p.name}</Text>
              </View>
            ))}
          </View>

          {everyone.map((u) => (
            <View key={u.id} style={s.matrixRow}>
              <View style={s.matrixNameCell}>
                <Avatar name={u.full_name} color={u.avatar_color} size={24} />
                <View style={{ flex: 1 }}>
                  <Text style={s.matrixName} numberOfLines={1}>{u.full_name}</Text>
                  <Text style={s.matrixSub}>{u.role} · {u.university_code}</Text>
                </View>
              </View>
              {programmes.map((prog) => {
                const isLead = prog.lead_id === u.id;
                const kind = userProgrammes.get(u.id)?.get(prog.id);
                return (
                  <View key={prog.id} style={s.matrixCell}>
                    {isLead ? (
                      <View style={[s.matrixMark, { backgroundColor: prog.color }]}>
                        <Text style={s.matrixMarkText}>L</Text>
                      </View>
                    ) : kind === "both" ? (
                      <View style={{ flexDirection: "row", gap: 3 }}>
                        <View style={[s.matrixDotSm, { backgroundColor: prog.color, opacity: 0.6 }]} />
                        <View style={[s.matrixSquareSm, { backgroundColor: prog.color, opacity: 0.6 }]} />
                      </View>
                    ) : kind === "paper" ? (
                      <View style={[s.matrixDot, { backgroundColor: prog.color, opacity: 0.4 }]} />
                    ) : kind === "book" ? (
                      <View style={[s.matrixSquare, { backgroundColor: prog.color, opacity: 0.4 }]} />
                    ) : (
                      <Text style={s.matrixEmpty}>·</Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={s.matrixLegend}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={[s.matrixMark, { backgroundColor: theme.colors.primary, width: 18, height: 18 }]}>
            <Text style={[s.matrixMarkText, { fontSize: 10 }]}>L</Text>
          </View>
          <Text style={s.matrixLegendText}>Programme lead</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={[s.matrixDot, { backgroundColor: theme.colors.primary, opacity: 0.4 }]} />
          <Text style={s.matrixLegendText}>Paper co-author</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={[s.matrixSquare, { backgroundColor: theme.colors.primary, opacity: 0.4 }]} />
          <Text style={s.matrixLegendText}>Book contributor</Text>
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  header: { paddingBottom: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.border, marginBottom: theme.spacing.md },
  back: { flexDirection: "row", alignItems: "center", marginLeft: -4, marginBottom: 8 },
  title: { ...theme.font.h2, color: theme.colors.text },
  subtitle: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  viewToggle: { flexDirection: "row", gap: 6, marginBottom: theme.spacing.md },

  // Tree view
  eicWrapper: { alignItems: "center" },
  eicCard: { borderColor: theme.colors.primary, borderWidth: 2, alignSelf: "stretch", maxWidth: 480 },
  eicTopRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  eicName: { ...theme.font.h3, color: theme.colors.text },
  eicRole: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 1 },
  vConnector: { width: 2, height: 24, backgroundColor: theme.colors.border, alignSelf: "center" },
  branchLabel: { alignSelf: "center", paddingHorizontal: 12, paddingVertical: 4, backgroundColor: theme.colors.bg, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.full, marginBottom: theme.spacing.md },
  branchLabelText: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "700", letterSpacing: 0.5 },

  progCard: {},
  progHeader: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  progDot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  progName: { ...theme.font.h3, color: theme.colors.text },
  progDesc: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
  progMeta: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  progMetaText: { ...theme.font.small, color: theme.colors.textMuted },

  leadRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  leadConnector: { width: 12, height: 1, backgroundColor: theme.colors.border, marginLeft: -2 },
  leadName: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  leadRole: { ...theme.font.small, color: theme.colors.textMuted },

  expanded: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border },
  subsectionTitle: { ...theme.font.label, color: theme.colors.textMuted, fontWeight: "700", textTransform: "uppercase", marginBottom: 8 },

  paperLeaf: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingLeft: 4 },
  paperLeafConnector: { width: 12, height: 1, backgroundColor: theme.colors.border },
  paperCode: { ...theme.font.small, color: theme.colors.textMuted, fontWeight: "700" },
  paperTitle: { ...theme.font.body, color: theme.colors.text, fontWeight: "500" },
  paperAvatars: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  avatarStackItem: { borderWidth: 2, borderColor: theme.colors.surface, borderRadius: 999 },
  moreText: { ...theme.font.small, color: theme.colors.textMuted, marginLeft: 4 },

  bookSpineSm: { width: 22, height: 28, borderRadius: 3, alignItems: "center", justifyContent: "center" },
  bookSpineSmText: { ...theme.font.small, color: "#fff", fontWeight: "700", fontSize: 10 },
  teamGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  teamMember: { width: "48%", flexDirection: "row", alignItems: "center", gap: 6, padding: 6, backgroundColor: theme.colors.bg, borderRadius: theme.radius.md },
  teamName: { ...theme.font.small, fontWeight: "600", color: theme.colors.text },
  teamRole: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 10 },

  // Matrix view
  matrixRow: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: theme.colors.border, minHeight: 44 },
  matrixHeader: { backgroundColor: theme.colors.bg },
  matrixNameCell: { flexDirection: "row", alignItems: "center", gap: 8, width: 200, paddingHorizontal: 10, paddingVertical: 8 },
  matrixCell: { width: 90, alignItems: "center", justifyContent: "center", paddingVertical: 8, gap: 4 },
  matrixHeaderText: { ...theme.font.small, fontWeight: "700", color: theme.colors.text, textAlign: "center" },
  matrixName: { ...theme.font.small, fontWeight: "600", color: theme.colors.text },
  matrixSub: { ...theme.font.small, color: theme.colors.textMuted, fontSize: 10 },
  matrixMark: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  matrixMarkText: { color: "#fff", fontWeight: "700", fontSize: 11 },
  matrixDot: { width: 12, height: 12, borderRadius: 6 },
  matrixDotSm: { width: 9, height: 9, borderRadius: 5 },
  matrixSquare: { width: 12, height: 12, borderRadius: 2 },
  matrixSquareSm: { width: 9, height: 9, borderRadius: 2 },
  matrixEmpty: { color: theme.colors.textDim },
  matrixLegend: { flexDirection: "row", gap: 16, padding: 12, borderTopWidth: 1, borderTopColor: theme.colors.border, backgroundColor: theme.colors.bg },
  matrixLegendText: { ...theme.font.small, color: theme.colors.textMuted },
  dotSm: { width: 8, height: 8, borderRadius: 4 },
});
