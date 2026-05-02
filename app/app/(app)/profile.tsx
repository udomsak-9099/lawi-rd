import { Pressable, ScrollView, StyleSheet, Text, View, Switch } from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { users, universityByCode, papers, books } from "@/lib/mock";
import { useSession, useCurrentUser, isEic, visiblePapers, visibleBooks } from "@/lib/session";
import { useDataStore } from "@/lib/store";
import { Avatar, Badge, Button, Card, SectionHeader } from "@/components/ui";
import { theme } from "@/lib/theme";

export default function ProfileScreen() {
  const me = useCurrentUser();
  const { userId, setUserId } = useSession();
  const resetDemoData = useDataStore((s) => s.resetDemoData);
  const [zoteroAuto, setZoteroAuto] = useState(true);
  const [mendeleyMirror, setMendeleyMirror] = useState(true);
  const [matlabFallback, setMatlabFallback] = useState(false);
  const [notifyOnComment, setNotifyOnComment] = useState(true);
  const [resetConfirm, setResetConfirm] = useState(false);

  const myPapers = visiblePapers(me);
  const myBooks  = visibleBooks(me);
  const editingCount   = myBooks.filter((b) => b.editor_ids.includes(me.id)).length;
  const contributingCount = myBooks.filter((b) => b.contributor_ids.includes(me.id) && !b.editor_ids.includes(me.id)).length;

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 32 }}>
      <Card>
        <View style={s.profileRow}>
          <Avatar name={me.full_name} color={me.avatar_color} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{me.full_name}</Text>
            <Text style={s.email}>{me.email}</Text>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              <Badge text={me.role.toUpperCase()} tone="primary" />
              <Badge text={universityByCode(me.university_code)?.code ?? me.university_code} />
              {me.affiliations?.map((a) => <Badge key={a} text={a} tone="primary" />)}
            </View>
          </View>
        </View>
      </Card>

      <SectionHeader title="View as" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        <Text style={s.viewAsHint}>
          Switch persona to see what each user can access. EIC sees everything;
          researchers see only papers and books they're listed on.
        </Text>
        <View style={s.personaRow}>
          {users.map((u) => {
            const active = userId === u.id;
            return (
              <Pressable key={u.id} onPress={() => setUserId(u.id)} style={[s.persona, active && s.personaActive]}>
                <Avatar name={u.full_name} color={u.avatar_color} size={28} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.personaName, active && { color: theme.colors.primary }]} numberOfLines={1}>{u.full_name}</Text>
                  <Text style={s.personaRole}>{u.role}{isEic(u) ? " · sees all" : ""}</Text>
                </View>
                {active && <Ionicons name="checkmark-circle" size={16} color={theme.colors.primary} />}
              </Pressable>
            );
          })}
        </View>
      </Card>

      <SectionHeader
        title="My publications"
        action={
          <Link href="/(app)/publications" asChild>
            <Pressable style={s.linkBtn}><Text style={s.linkText}>See all</Text></Pressable>
          </Link>
        }
      />
      <View style={s.miniRow}>
        <MiniStat label="Papers" value={String(myPapers.length)} sub={`${myPapers.filter((p) => p.stage === "review").length} in review`} />
        <MiniStat label="Books" value={String(myBooks.length)} sub={`${editingCount} editor · ${contributingCount} contrib`} />
      </View>
      <View style={[s.miniRow, { marginTop: 0 }]}>
        <MiniStat label="Drafting" value={String(myPapers.filter((p) => p.stage === "draft").length + myBooks.filter((b) => b.stage === "drafting").length)} />
        <MiniStat label="Outline" value={String(myPapers.filter((p) => p.stage === "outline").length + myBooks.filter((b) => b.stage === "outline").length)} />
        <MiniStat label="In review" value={String(myPapers.filter((p) => p.stage === "review").length + myBooks.filter((b) => b.stage === "review").length)} />
      </View>

      <SectionHeader title="Integrations" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        <IntegrationRow
          icon="book-outline" title="Zotero" detail="primary citation manager · 8 items"
          status="connected" actionLabel="Disconnect"
        />
        <IntegrationRow
          icon="cloud-outline" title="Mendeley" detail="mirror sync · 7 items"
          status="connected" actionLabel="Disconnect"
        />
        <IntegrationRow
          icon="logo-github" title="GitHub" detail="3 repos linked to papers"
          status="connected" actionLabel="Manage"
        />
        <IntegrationRow
          icon="cube-outline" title="ORCID" detail="not linked"
          status="disconnected" actionLabel="Connect"
        />
        <IntegrationRow
          icon="hardware-chip-outline" title="MATLAB" detail="UTCC + LAWI license servers"
          status="connected" actionLabel="Settings"
        />
        <IntegrationRow
          icon="document-text-outline" title="OnlyOffice" detail="word co-edit · self-hosted"
          status="connected" actionLabel="Settings"
        />
      </Card>

      <SectionHeader title="Filesystem sync" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        <View style={s.syncRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.itemTitle}>EIC sync agent</Text>
            <Text style={s.itemMeta}>Watches Documents/Work in Process/01_Papers/</Text>
            <Text style={s.itemMetaDim}>Last sync: 2 minutes ago · 13 papers · 65 documents</Text>
          </View>
          <Badge text="active" tone="primary" />
        </View>
      </Card>

      <SectionHeader title="Preferences" />
      <Card style={{ marginBottom: theme.spacing.md }}>
        <Toggle
          label="Auto-sync Zotero every 15 minutes"
          value={zoteroAuto} onChange={setZoteroAuto}
        />
        <Toggle
          label="Mirror new citations to Mendeley"
          value={mendeleyMirror} onChange={setMendeleyMirror}
        />
        <Toggle
          label="Use Octave fallback when MATLAB unavailable"
          value={matlabFallback} onChange={setMatlabFallback}
        />
        <Toggle
          label="Notify me when someone comments on my papers"
          value={notifyOnComment} onChange={setNotifyOnComment}
        />
      </Card>

      <SectionHeader title="Account" />
      <Card>
        <RowItem icon="key-outline" label="Change password" />
        <RowItem icon="shield-checkmark-outline" label="Two-factor authentication" />
        <RowItem icon="download-outline" label="Export my data (JSON + ZIP)" />
        <View style={{ height: 8 }} />
        <Button label="Sign out" variant="ghost" full />
      </Card>

      <SectionHeader title="Demo data" />
      <Card>
        <Text style={s.viewAsHint}>
          All edits (comments, stage transitions, task progress, new tasks) are saved to your browser's local storage.
          Reset to start over with the original mock dataset.
        </Text>
        <View style={{ height: 8 }} />
        {!resetConfirm ? (
          <Button label="Reset demo data" variant="ghost" onPress={() => setResetConfirm(true)} full />
        ) : (
          <View style={{ gap: 6 }}>
            <Text style={[s.viewAsHint, { color: theme.colors.danger, fontWeight: "600" }]}>
              This will clear all your edits and reload the original dataset. Continue?
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" onPress={() => setResetConfirm(false)} full /></View>
              <View style={{ flex: 1 }}><Button label="Yes, reset" variant="danger" onPress={() => { resetDemoData(); setResetConfirm(false); }} full /></View>
            </View>
          </View>
        )}
      </Card>

      <Text style={s.footer}>LAWI R&D · v0.1.0 (frontend preview)</Text>
    </ScrollView>
  );
}

function IntegrationRow({
  icon, title, detail, status, actionLabel,
}: { icon: any; title: string; detail: string; status: "connected" | "disconnected"; actionLabel: string }) {
  return (
    <View style={s.integrationRow}>
      <Ionicons name={icon} size={20} color={theme.colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={s.itemTitle}>{title}</Text>
        <Text style={s.itemMeta}>{detail}</Text>
      </View>
      <View style={[s.statusDot, { backgroundColor: status === "connected" ? theme.colors.success : theme.colors.textDim }]} />
      <Text style={s.actionText}>{actionLabel}</Text>
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.toggleRow}>
      <Text style={[s.itemTitle, { flex: 1 }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.colors.primary }} />
    </View>
  );
}

function RowItem({ icon, label }: { icon: any; label: string }) {
  return (
    <View style={s.integrationRow}>
      <Ionicons name={icon} size={18} color={theme.colors.text} />
      <Text style={[s.itemTitle, { flex: 1 }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={theme.colors.textDim} />
    </View>
  );
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={s.miniStat}>
      <Text style={s.miniValue}>{value}</Text>
      <Text style={s.miniLabel}>{label}</Text>
      {sub && <Text style={s.miniSub}>{sub}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg },
  profileRow: { flexDirection: "row", gap: 16, alignItems: "center" },
  name: { ...theme.font.h2, color: theme.colors.text },
  email: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },

  miniRow: { flexDirection: "row", gap: theme.spacing.sm, marginVertical: theme.spacing.md },
  miniStat: { flex: 1, alignItems: "center", padding: theme.spacing.md, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border },
  miniValue: { fontSize: 20, fontWeight: "700", color: theme.colors.text },
  miniLabel: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 2 },
  miniSub: { ...theme.font.small, color: theme.colors.textDim, fontSize: 10, marginTop: 1, textAlign: "center" },
  viewAsHint: { ...theme.font.small, color: theme.colors.textMuted, marginBottom: 8 },
  personaRow: { gap: 4 },
  persona: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderRadius: theme.radius.md },
  personaActive: { backgroundColor: theme.colors.primaryBg },
  personaName: { ...theme.font.body, fontWeight: "500", color: theme.colors.text },
  personaRole: { ...theme.font.small, color: theme.colors.textMuted },
  linkBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  linkText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },

  integrationRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border },
  itemTitle: { ...theme.font.body, fontWeight: "500", color: theme.colors.text },
  itemMeta: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 1 },
  itemMetaDim: { ...theme.font.small, color: theme.colors.textDim, marginTop: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  actionText: { ...theme.font.label, color: theme.colors.primary, fontWeight: "600" },

  toggleRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.colors.border },

  syncRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  footer: { textAlign: "center", color: theme.colors.textDim, marginTop: theme.spacing.xl, ...theme.font.small },
});
