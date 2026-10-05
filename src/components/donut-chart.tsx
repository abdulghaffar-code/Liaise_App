import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { ChartColors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatAmount } from '@/utils/money';

export interface DonutSlice {
  label: string;
  value: number;
  /** Optional explicit color; falls back to the categorical chart palette. */
  color?: string;
}

/**
 * DonutChart — circular breakdown of positive values.
 * Renders a full ring (track) plus proportional slices, a centered total,
 * and a legend. Amounts are paisa integers.
 */
export function DonutChart({
  data,
  size = 168,
  thickness = 22,
  centerLabel = 'Total',
  legend = true,
}: {
  data: DonutSlice[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  legend?: boolean;
}) {
  const theme = useTheme();
  const slices = data.filter((d) => d.value > 0);
  const total = slices.reduce((sum, d) => sum + d.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const arcLength = (value: number) => (total > 0 ? (value / total) * circumference : 0);

  // Precompute arc lengths/offsets without mutating render-scoped state.
  // An SVG circle path starts at 3 o'clock, so we shift every dash by a quarter
  // turn to start the ring at 12 o'clock. This works identically on native and
  // web (a `rotation` transform on <G> is silently dropped by react-native-svg
  // on web).
  const QUARTER_TURN = circumference / 4;

  const arcs = slices.map((slice, index) => {
    const length = arcLength(slice.value);
    const gap = slices.length > 1 ? Math.min(2.5, length * 0.08) : 0;
    const visible = Math.max(length - gap, 1);
    const before = slices.slice(0, index).reduce((sum, s) => sum + arcLength(s.value), 0);
    return {
      key: slice.label,
      color: slice.color ?? ChartColors[index % ChartColors.length],
      visible,
      dashOffset: -(before + QUARTER_TURN),
    };
  });

  return (
    <View style={styles.wrap}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={theme.backgroundSunken} strokeWidth={thickness}
          />
          {arcs.map((arc) => (
            <Circle
              key={arc.key}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={arc.color} strokeWidth={thickness} strokeDasharray={`${arc.visible} ${circumference - arc.visible}`} strokeDashoffset={arc.dashOffset} strokeLinecap="butt"
            />
          ))}
        </Svg>
        <View style={[styles.center, { width: size, height: size }]}>
          <ThemedText type="caption" themeColor="textSecondary">
            {centerLabel}
          </ThemedText>
          <ThemedText style={styles.centerValue}>{formatAmount(total)}</ThemedText>
        </View>
      </View>

      {legend && slices.length > 0 ? (
        <View style={styles.legend}>
          {slices.map((slice, index) => {
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            return (
              <View key={slice.label} style={styles.legendRow}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: slice.color ?? ChartColors[index % ChartColors.length] },
                  ]}
                />
                <ThemedText type="small" numberOfLines={1} style={styles.legendLabel}>
                  {slice.label}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {pct}%
                </ThemedText>
                <ThemedText type="smallBold" style={styles.legendValue}>
                  {formatAmount(slice.value)}
                </ThemedText>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  centerValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  legend: {
    flex: 1,
    minWidth: 170,
    gap: 8,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    flex: 1,
  },
  legendValue: {
    minWidth: 72,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
