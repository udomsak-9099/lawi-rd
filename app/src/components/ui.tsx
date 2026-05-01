import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { theme } from "@/lib/theme";

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Badge({
  text, tone = "neutral", style,
}: { text: string; tone?: "neutral" | "stage" | "publisher" | "primary" | "danger"; style?: ViewStyle }) {
  let bg = theme.colors.border, fg = theme.colors.text;
  if (tone === "stage" && theme.stage[text])         { bg = theme.stage[text].bg;     fg = theme.stage[text].fg; }
  if (tone === "publisher" && theme.publisher[text]) { bg = theme.publisher[text].bg; fg = theme.publisher[text].fg; }
  if (tone === "primary") { bg = theme.colors.primaryBg; fg = theme.colors.primary; }
  if (tone === "danger")  { bg = "#fee2e2"; fg = theme.colors.danger; }
  return (
    <View style={[s.badge, { backgroundColor: bg }, style]}>
      <Text style={[s.badgeText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function Button({
  label, onPress, variant = "primary", disabled, full,
}: { label: string; onPress?: () => void; variant?: "primary" | "ghost" | "danger"; disabled?: boolean; full?: boolean }) {
  const map = {
    primary: { bg: theme.colors.primary, fg: "#fff", border: "transparent" },
    ghost:   { bg: "#fff", fg: theme.colors.primary, border: theme.colors.primary },
    danger:  { bg: theme.colors.danger, fg: "#fff", border: "transparent" },
  };
  const c = map[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: c.bg, borderColor: c.border, borderWidth: variant === "ghost" ? 1 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1, alignSelf: full ? "stretch" : "flex-start" },
      ]}
    >
      <Text style={[s.btnText, { color: c.fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[s.avatarText, { fontSize: size * 0.4 }]}>{initials}</Text>
    </View>
  );
}

export function Chip({
  label, active, onPress,
}: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]}>
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.statRow}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statValue}>{value}</Text>
    </View>
  );
}

export function ProgressBar({ percent, height = 6 }: { percent: number; height?: number }) {
  return (
    <View style={[s.progressTrack, { height }]}>
      <View style={[s.progressFill, { height, width: `${Math.max(0, Math.min(100, percent))}%` }]} />
    </View>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={s.sectionHeader}>
      <Text style={s.sectionTitle}>{title}</Text>
      {action}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1, borderColor: theme.colors.border,
    padding: theme.spacing.lg,
  },
  badge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.full, alignSelf: "flex-start",
  },
  badgeText: { ...theme.font.small, fontWeight: "600" },
  btn: {
    paddingHorizontal: theme.spacing.lg, paddingVertical: 10,
    borderRadius: theme.radius.md, alignItems: "center", justifyContent: "center",
  },
  btnText: { ...theme.font.body, fontWeight: "600" },
  avatar: { alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700" },
  chip: {
    paddingHorizontal: theme.spacing.md, paddingVertical: 6,
    borderRadius: theme.radius.full, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { ...theme.font.label, color: theme.colors.text },
  chipTextActive: { color: "#fff" },
  statRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  statLabel: { ...theme.font.body, color: theme.colors.textMuted },
  statValue: { ...theme.font.body, fontWeight: "600", color: theme.colors.text },
  progressTrack: { backgroundColor: theme.colors.border, borderRadius: theme.radius.full, overflow: "hidden" },
  progressFill: { backgroundColor: theme.colors.primary, borderRadius: theme.radius.full },
  sectionHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginBottom: theme.spacing.md, marginTop: theme.spacing.sm,
  },
  sectionTitle: { ...theme.font.h3 },
});
