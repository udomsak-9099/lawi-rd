import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { bibItems } from "@/lib/mock";
import { Badge, Button, Card, Chip, SectionHeader } from "@/components/ui";
import { theme } from "@/lib/theme";

export default function LibraryScreen() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "zotero" | "mendeley" | "pdf">("all");
  const [doi, setDoi] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const filtered = useMemo(() => {
    return bibItems.filter((b) => {
      if (filter === "zotero" && !b.in_zotero) return false;
      if (filter === "mendeley" && !b.in_mendeley) return false;
      if (filter === "pdf" && !b.pdf) return false;
      if (q) {
        const hay = `${b.title} ${b.journal} ${b.authors.map((a) => a.family).join(" ")}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }, [q, filter]);

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <View style={s.statusRow}>
        <StatusCard icon="cloud-done-outline" label="Zotero" status="connected" detail={`${bibItems.filter((b) => b.in_zotero).length} items`} primary />
        <StatusCard icon="cloud-outline" label="Mendeley" status="connected" detail={`${bibItems.filter((b) => b.in_mendeley).length} items`} />
      </View>

      <View style={s.searchBox}>
        <Ionicons name="search" size={16} color={theme.colors.textMuted} />
        <TextInput
          placeholder="Search by title, author, journal..."
          placeholderTextColor={theme.colors.textDim}
          value={q} onChangeText={setQ}
          style={s.searchInput}
        />
      </View>

      <View style={s.filterRow}>
        <Chip label={`All (${bibItems.length})`} active={filter === "all"} onPress={() => setFilter("all")} />
        <Chip label="Zotero" active={filter === "zotero"} onPress={() => setFilter("zotero")} />
        <Chip label="Mendeley" active={filter === "mendeley"} onPress={() => setFilter("mendeley")} />
        <Chip label="With PDF" active={filter === "pdf"} onPress={() => setFilter("pdf")} />
      </View>

      <SectionHeader
        title={`${filtered.length} references`}
        action={
          <Pressable onPress={() => setShowAdd((v) => !v)} style={s.addBtn}>
            <Ionicons name={showAdd ? "close" : "add"} size={16} color={theme.colors.primary} />
            <Text style={s.addBtnText}>{showAdd ? "Cancel" : "Add by DOI"}</Text>
          </Pressable>
        }
      />

      {showAdd && (
        <Card style={{ marginBottom: theme.spacing.md }}>
          <Text style={s.formLabel}>DOI</Text>
          <TextInput value={doi} onChangeText={setDoi} placeholder="10.1016/j.fuel.2024.12345" style={s.input} placeholderTextColor={theme.colors.textDim} autoCapitalize="none" />
          <Text style={s.hint}>Crossref will fetch metadata, then sync to Zotero + Mendeley.</Text>
          <View style={{ height: 8 }} />
          <Button label="Fetch from Crossref (mock)" onPress={() => { setShowAdd(false); setDoi(""); }} disabled={!doi.trim()} />
        </Card>
      )}

      {filtered.map((b) => (
        <Card key={b.id} style={{ marginBottom: theme.spacing.sm }}>
          <Text style={s.bibTitle}>{b.title}</Text>
          <Text style={s.bibAuthors}>
            {b.authors.map((a) => `${a.family}, ${a.given}`).join("; ")} ({b.year})
          </Text>
          <Text style={s.bibJournal}>{b.journal}</Text>
          <View style={s.bibTags}>
            <Text style={s.doi}>doi: {b.doi}</Text>
            {b.pdf && <Badge text="PDF" tone="primary" />}
            {b.in_zotero && <Badge text="Zotero" tone="primary" />}
            {b.in_mendeley && <Badge text="Mendeley" />}
          </View>
        </Card>
      ))}

      {filtered.length === 0 && <Text style={s.empty}>No references match.</Text>}
    </ScrollView>
  );
}

function StatusCard({
  icon, label, status, detail, primary,
}: { icon: any; label: string; status: string; detail: string; primary?: boolean }) {
  return (
    <View style={[s.statusCard, primary && { borderColor: theme.colors.primary }]}>
      <Ionicons name={icon} size={18} color={primary ? theme.colors.primary : theme.colors.textMuted} />
      <View style={{ flex: 1 }}>
        <Text style={s.statusLabel}>{label}{primary ? " (primary)" : ""}</Text>
        <Text style={s.statusDetail}>{status} · {detail}</Text>
      </View>
      <View style={[s.statusDot, { backgroundColor: theme.colors.success }]} />
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  content: { padding: theme.spacing.lg },
  statusRow: { flexDirection: "row", gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  statusCard: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, padding: theme.spacing.md, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border },
  statusLabel: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  statusDetail: { ...theme.font.small, color: theme.colors.textMuted },
  statusDot: { width: 8, height: 8, borderRadius: 4 },

  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.border, marginBottom: theme.spacing.md },
  searchInput: { flex: 1, height: 38, color: theme.colors.text, outlineStyle: "none" as any },

  filterRow: { flexDirection: "row", gap: 6, marginBottom: theme.spacing.md, flexWrap: "wrap" },

  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.primary },
  addBtnText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },

  formLabel: { ...theme.font.label, color: theme.colors.textMuted, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: 10, color: theme.colors.text, fontFamily: "monospace" as any },
  hint: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 6 },

  bibTitle: { ...theme.font.body, fontWeight: "600", color: theme.colors.text, marginBottom: 2 },
  bibAuthors: { ...theme.font.small, color: theme.colors.text, marginBottom: 2 },
  bibJournal: { ...theme.font.small, color: theme.colors.textMuted, fontStyle: "italic" },
  bibTags: { flexDirection: "row", gap: 6, marginTop: 8, alignItems: "center", flexWrap: "wrap" },
  doi: { ...theme.font.small, color: theme.colors.textMuted, fontFamily: "monospace" as any },
  empty: { textAlign: "center", color: theme.colors.textMuted, marginTop: 24 },
});
