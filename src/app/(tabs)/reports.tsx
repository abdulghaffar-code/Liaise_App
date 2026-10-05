import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Link, Stack } from 'expo-router';

import {
  CalendarDayGlyph,
  CalendarMonthGlyph,
  ChevronRightGlyph,
  ReceiptGlyph,
  TrendUpGlyph,
  UsersGlyph,
} from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Card, Screen, SectionHeader } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';

type ReportHref =
  | '/reports/daily'
  | '/reports/monthly'
  | '/reports/yearly'
  | '/reports/customer'
  | '/reports/expense-report';

export default function ReportsScreen() {
  return (
    <Screen>
      <Stack.Screen
        options={{ headerShown: true, title: 'Reports', headerTitleStyle: { fontWeight: '600', fontSize: 19 } }}
      />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <SectionHeader title="Period reports" />
        <ReportCard
          href="/reports/daily"
          glyph={CalendarDayGlyph}
          tint="primary"
          title="Daily Report"
          subtitle="Business, payments, expenses and net for one day"
        />
        <ReportCard
          href="/reports/monthly"
          glyph={CalendarMonthGlyph}
          tint="accent"
          title="Monthly Report"
          subtitle="Month totals with a day-by-day breakdown"
        />
        <ReportCard
          href="/reports/yearly"
          glyph={TrendUpGlyph}
          tint="violet"
          title="Yearly Report"
          subtitle="Year totals with a month-by-month breakdown"
        />

        <SectionHeader title="Detailed reports" />
        <ReportCard
          href="/reports/customer"
          glyph={UsersGlyph}
          tint="amber"
          title="Customer Report"
          subtitle="Per-customer business, payments and outstanding"
        />
        <ReportCard
          href="/reports/expense-report"
          glyph={ReceiptGlyph}
          tint="rose"
          title="Expense Report"
          subtitle="Filter expenses by period and category"
        />
      </ScrollView>
    </Screen>
  );
}

/** Soft tinted tiles that pair with each report icon. */
const Tints = {
  primary: { bg: 'primarySoft', fg: 'primary' },
  accent: { bg: 'accentSoft', fg: 'accent' },
  violet: { bg: 'primarySoft', fg: 'primary' },
  amber: { bg: 'warningSoft', fg: 'warning' },
  rose: { bg: 'negativeSoft', fg: 'negative' },
} as const;

type TintKey = keyof typeof Tints;
type Glyph = (props: { color?: string; size?: number }) => ReactNode;

function ReportCard({
  href,
  glyph: GlyphComponent,
  tint,
  title,
  subtitle,
}: {
  href: ReportHref;
  glyph: Glyph;
  tint: TintKey;
  title: string;
  subtitle: string;
}) {
  const theme = useTheme();
  const palette = Tints[tint];
  // Pressed state in React state rather than a function style: `Link asChild`
  // spreads styles into an object, which would erase a function style.
  const [pressed, setPressed] = useState(false);
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${subtitle}`}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={{ opacity: pressed ? 0.92 : 1 }}>
        <Card style={styles.card}>
          <View style={[styles.iconTile, { backgroundColor: theme[palette.bg] }]}>
            <GlyphComponent color={theme[palette.fg]} size={22} />
          </View>
          <View style={styles.textWrap}>
            <ThemedText type="subtitle" style={styles.cardTitle}>
              {title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {subtitle}
            </ThemedText>
          </View>
          <ChevronRightGlyph color={theme.muted} size={20} />
        </Card>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: 16,
    paddingBottom: 48,
    gap: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    fontSize: 16,
  },
});