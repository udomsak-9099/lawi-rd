import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { theme } from "@/lib/theme";

export type Slice = { label: string; value: number; color: string };

export function Donut({
  slices, size = 140, stroke = 22, centerLabel, centerValue,
}: { slices: Slice[]; size?: number; stroke?: number; centerLabel?: string; centerValue?: string | number }) {
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} fill="transparent" stroke={theme.colors.border} strokeWidth={stroke} />
          {slices.map((s, i) => {
            const len = (s.value / total) * c;
            const dash = `${len} ${c - len}`;
            const dashOffset = -offset;
            offset += len;
            return (
              <Circle
                key={i} cx={size / 2} cy={size / 2} r={r} fill="transparent"
                stroke={s.color} strokeWidth={stroke}
                strokeDasharray={dash} strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
            );
          })}
        </G>
      </Svg>
      <View style={{ position: "absolute", alignItems: "center" }}>
        <Text style={{ fontSize: 22, fontWeight: "700", color: theme.colors.text }}>{centerValue ?? total}</Text>
        {centerLabel && <Text style={{ ...theme.font.small, color: theme.colors.textMuted }}>{centerLabel}</Text>}
      </View>
    </View>
  );
}

export function HBar({
  data, max, height = 14, width = 200,
}: { data: Slice[]; max?: number; height?: number; width?: number }) {
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ gap: 6 }}>
      {data.map((d) => (
        <View key={d.label} style={s.hbarRow}>
          <Text style={s.hbarLabel} numberOfLines={1}>{d.label}</Text>
          <View style={[s.hbarTrack, { height, width }]}>
            <View style={[s.hbarFill, { width: `${(d.value / m) * 100}%`, height, backgroundColor: d.color }]} />
          </View>
          <Text style={s.hbarValue}>{d.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function Pipeline({
  steps,
}: { steps: { label: string; count: number; color: string }[] }) {
  // Horizontal funnel/pipeline visualization for paper stages
  const total = steps.reduce((s, x) => s + x.count, 0) || 1;
  return (
    <View>
      <View style={s.pipelineRow}>
        {steps.map((step, i) => {
          const w = 100 / steps.length;
          return (
            <View key={step.label} style={[s.pipelineCell, { width: `${w}%` }]}>
              <View style={[s.pipelineBar, { backgroundColor: step.color, opacity: step.count === 0 ? 0.25 : 1 }]}>
                <Text style={[s.pipelineCount, { color: step.count === 0 ? theme.colors.textMuted : "#fff" }]}>
                  {step.count}
                </Text>
              </View>
              <Text style={s.pipelineLabel} numberOfLines={1}>{step.label}</Text>
              {i < steps.length - 1 && <View style={s.pipelineArrow} />}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function Spark({
  values, width = 120, height = 36, color = theme.colors.primary,
}: { values: number[]; width?: number; height?: number; color?: string }) {
  if (values.length === 0) return <View style={{ width, height }} />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const step = width / Math.max(1, values.length - 1);
  const points = values.map((v, i) => {
    const x = i * step;
    const y = height - ((v - min) / span) * height;
    return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
  const last = values[values.length - 1];
  const lastY = height - ((last - min) / span) * height;
  return (
    <Svg width={width} height={height}>
      <Path d={points} stroke={color} strokeWidth={2} fill="none" />
      <Circle cx={width} cy={lastY} r={2.5} fill={color} />
    </Svg>
  );
}

const s = StyleSheet.create({
  hbarRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  hbarLabel: { ...theme.font.label, color: theme.colors.text, width: 70 },
  hbarTrack: { backgroundColor: theme.colors.border, borderRadius: theme.radius.sm, overflow: "hidden" },
  hbarFill: { borderRadius: theme.radius.sm },
  hbarValue: { ...theme.font.label, color: theme.colors.text, width: 26, textAlign: "right", fontWeight: "600" },

  pipelineRow: { flexDirection: "row", alignItems: "flex-start", marginVertical: 4 },
  pipelineCell: { alignItems: "center", position: "relative" },
  pipelineBar: { width: "85%", paddingVertical: 12, borderRadius: theme.radius.sm, alignItems: "center", justifyContent: "center" },
  pipelineCount: { fontSize: 18, fontWeight: "700" },
  pipelineLabel: { ...theme.font.small, color: theme.colors.textMuted, marginTop: 6, textTransform: "uppercase" },
  pipelineArrow: { position: "absolute", right: -3, top: 14, width: 6, height: 0, borderTopWidth: 6, borderBottomWidth: 6, borderLeftWidth: 6, borderTopColor: "transparent", borderBottomColor: "transparent", borderLeftColor: theme.colors.border },
});
