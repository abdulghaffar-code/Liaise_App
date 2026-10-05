import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MetricTones } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function DashboardMetric({ label, value, tone = 'blue' }: {
  label: string;
  value: string;
  tone?: keyof typeof MetricTones;
}) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const colors = MetricTones[tone];
  const basis = fontScale > 1.4 || width < 340 ? '100%' : width >= 760 ? '23%' : '47%';
  return (
    <View
      style={[
        styles.card,
        { flexBasis: basis, backgroundColor: colors.background, borderColor: colors.border },
      ]}>
      <View style={[styles.accentBar, { backgroundColor: colors.accent }]} />
      <ThemedText style={[styles.label, { color: theme.textSecondary }]} numberOfLines={1}>
        {label}
      </ThemedText>
      <ThemedText style={[styles.value, { color: colors.accent }]} numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minWidth: 0,
    minHeight: 84,
    padding: 14,
    paddingLeft: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
    justifyContent: 'center',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 16,
    bottom: 16,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  value: { fontSize: 18, lineHeight: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
