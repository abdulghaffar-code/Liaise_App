import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';

import { ChevronLeftGlyph, ChevronRightGlyph } from '@/components/icons';
import { DonutChart } from '@/components/donut-chart';
import { ThemedText } from '@/components/themed-text';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionHeader,
  SummaryCard,
} from '@/components/ui';
import { useAsyncData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { expenseTotalsByCategory } from '@/db/repositories/expense-repository';
import { monthlyBreakdownForYear, yearlyTotals } from '@/db/repositories/report-repository';
import { currentYear, yearRange } from '@/utils/dates';
import { formatAmount } from '@/utils/money';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function YearlyReportScreen() {
  const theme = useTheme();
  const [year, setYear] = useState(currentYear());

  const report = useAsyncData(async () => {
    const range = yearRange(year);
    const [totals, breakdown, categories] = await Promise.all([
      yearlyTotals(year),
      monthlyBreakdownForYear(year),
      expenseTotalsByCategory(range.start, range.end),
    ]);
    return { totals, breakdown, categories };
  }, [year]);

  return (
    <Screen>
      <Stack.Screen
        options={{ headerShown: true, title: 'Yearly Report', headerTitleStyle: { fontWeight: '600', fontSize: 19 } }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.yearNav, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <Pressable onPress={() => setYear(year - 1)} style={styles.yearNavBtn} accessibilityLabel="Previous year">
            <ChevronLeftGlyph color={theme.primary} size={20} />
          </Pressable>
          <ThemedText type="subtitle">{year}</ThemedText>
          <Pressable onPress={() => setYear(year + 1)} style={styles.yearNavBtn} accessibilityLabel="Next year">
            <ChevronRightGlyph color={theme.primary} size={20} />
          </Pressable>
        </View>

        {report.loading && !report.data ? (
          <LoadingState />
        ) : report.error ? (
          <ErrorState message={report.error} onRetry={report.reload} />
        ) : report.data ? (
          <>
            <View style={styles.grid}>
              <SummaryCard label="Total Business" paisa={report.data.totals.businessMinor} />
              <SummaryCard label="Total Payments" paisa={report.data.totals.paymentsMinor} />
              <SummaryCard label="Total Expenses" paisa={report.data.totals.expensesMinor} />
              <SummaryCard label="Net Business Result" paisa={report.data.totals.netMinor} sign="auto" />
            </View>

            <SectionHeader title="Expenses by category" />
            <Card>
              {report.data.categories.length === 0 ? (
                <EmptyState title="No expenses this year" message="Category breakdown will appear here." />
              ) : (
                <DonutChart
                  data={report.data.categories.map((c) => ({
                    label: c.categoryName ?? 'Uncategorized',
                    value: c.totalMinor,
                  }))}
                  centerLabel="Spent"
                />
              )}
            </Card>

            <SectionHeader title="Month by month" />
            <Card style={styles.breakdownCard}>
              {report.data.breakdown.map((row) => {
                const monthNum = Number(row.month.slice(5));
                const hasActivity =
                  row.businessMinor !== 0 || row.expensesMinor !== 0 || row.paymentsMinor !== 0;
                return (
                  <Pressable
                    key={row.month}
                    style={({ pressed }) => [
                      styles.monthRow,
                      { borderBottomColor: theme.border },
                      pressed && { opacity: 0.6 },
                    ]}
                    onPress={() => router.push(`/reports/monthly?month=${row.month}`)}>
                    <ThemedText type="small" style={styles.monthName}>
                      {MONTH_NAMES[monthNum - 1]}
                    </ThemedText>
                    {hasActivity ? (
                      <View style={styles.monthAmounts}>
                        <ThemedText type="small" themeColor="textSecondary">
                          B {formatAmount(row.businessMinor)}
                        </ThemedText>
                        <ThemedText type="small" themeColor="negative">
                          E {formatAmount(row.expensesMinor)}
                        </ThemedText>
                        <ThemedText type="smallBold" themeColor={row.netMinor < 0 ? 'negative' : 'positive'}>
                          N {formatAmount(row.netMinor)}
                        </ThemedText>
                      </View>
                    ) : (
                      <ThemedText type="small" themeColor="textSecondary">
                        —
                      </ThemedText>
                    )}
                  </Pressable>
                );
              })}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 48,
    gap: 10,
  },
  yearNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  yearNavBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  breakdownCard: {
    padding: 8,
  },
  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  monthName: {
    width: 96,
    fontWeight: '600',
  },
  monthAmounts: {
    flexDirection: 'row',
    gap: 14,
  },
});
