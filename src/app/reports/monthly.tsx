import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';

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
import { dailyBreakdownForMonth, monthlyTotals } from '@/db/repositories/report-repository';
import { currentMonthISO } from '@/utils/dates';
import { formatAmount } from '@/utils/money';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function MonthlyReportScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ month?: string }>();
  const initialMonth =
    params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : currentMonthISO();
  const [month, setMonth] = useState(initialMonth);
  const [year, monthNum] = month.split('-').map(Number);

  const report = useAsyncData(async () => {
    const from = `${month}-01`;
    const to = `${month}-31`;
    const [totals, breakdown, categories] = await Promise.all([
      monthlyTotals(month),
      dailyBreakdownForMonth(month),
      expenseTotalsByCategory(from, to),
    ]);
    return { totals, breakdown, categories };
  }, [month]);

  function shiftMonth(delta: number) {
    const d = new Date(year, monthNum - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  return (
    <Screen>
      <Stack.Screen
        options={{ headerShown: true, title: 'Monthly Report', headerTitleStyle: { fontWeight: '600', fontSize: 19 } }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.monthNav, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <Pressable onPress={() => shiftMonth(-1)} style={styles.monthNavBtn} accessibilityLabel="Previous month">
            <ChevronLeftGlyph color={theme.primary} size={20} />
          </Pressable>
          <ThemedText type="subtitle">
            {MONTH_NAMES[monthNum - 1]} {year}
          </ThemedText>
          <Pressable onPress={() => shiftMonth(1)} style={styles.monthNavBtn} accessibilityLabel="Next month">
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
              <SummaryCard label="Payments Received" paisa={report.data.totals.paymentsMinor} />
              <SummaryCard label="Total Expenses" paisa={report.data.totals.expensesMinor} />
              <SummaryCard label="Net Business Result" paisa={report.data.totals.netMinor} sign="auto" />
            </View>

            <SectionHeader title="Expenses by category" />
            <Card>
              {report.data.categories.length === 0 ? (
                <EmptyState title="No expenses this month" message="Category breakdown will appear here." />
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

            <SectionHeader title="Daily breakdown" />
            {report.data.breakdown.length === 0 ? (
              <Card>
                <EmptyState title="No activity this month" message="Days with business or expenses will appear here." />
              </Card>
            ) : (
              <Card style={styles.breakdownCard}>
                {report.data.breakdown.map((row) => (
                  <View key={row.day} style={[styles.breakdownRow, { borderBottomColor: theme.border }]}>
                    <ThemedText type="small" style={styles.dayLabel}>
                      {row.day.slice(8)} {MONTH_NAMES[monthNum - 1]}
                    </ThemedText>
                    <View style={styles.breakdownAmounts}>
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
                  </View>
                ))}
              </Card>
            )}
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
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  monthNavBtn: {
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
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  dayLabel: {
    width: 66,
  },
  breakdownAmounts: {
    flexDirection: 'row',
    gap: 14,
  },
});
