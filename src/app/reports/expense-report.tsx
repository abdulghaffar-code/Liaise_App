import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';

import { DateField } from '@/components/date-field';
import { DonutChart } from '@/components/donut-chart';
import { ThemedText } from '@/components/themed-text';
import {
  Card,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterChip,
  LoadingState,
  Screen,
  SectionHeader,
  SummaryCard,
  TransactionRow,
} from '@/components/ui';
import { useAsyncData, useExpenseCategories } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { expenseTotalsByCategory, listExpenses } from '@/db/repositories/expense-repository';
import { displayDateShort, monthRange, todayISO, yearRange } from '@/utils/dates';
import { formatAmount } from '@/utils/money';

type Period = 'today' | 'month' | 'year' | 'custom' | 'all';

export default function ExpenseReportScreen() {
  const theme = useTheme();
  const categories = useExpenseCategories();
  const [period, setPeriod] = useState<Period>('month');
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [customFrom, setCustomFrom] = useState(todayISO());
  const [customTo, setCustomTo] = useState(todayISO());

  const today = todayISO();
  const dates =
    period === 'today'
      ? { start: today, end: today }
      : period === 'month'
        ? monthRange(today.slice(0, 7))
        : period === 'year'
          ? yearRange(Number(today.slice(0, 4)))
          : period === 'custom'
            ? { start: customFrom, end: customTo }
            : { start: '0000-01-01', end: '9999-12-31' };

  const report = useAsyncData(async () => {
    const [expenses, breakdown] = await Promise.all([
      listExpenses({ fromDate: dates.start, toDate: dates.end, categoryId, limit: 300 }),
      expenseTotalsByCategory(dates.start, dates.end),
    ]);
    const filteredBreakdown = categoryId
      ? breakdown.filter((b) => b.categoryId === categoryId)
      : breakdown;
    return { expenses, breakdown: filteredBreakdown };
  }, [period, categoryId, customFrom, customTo]);

  const totalMinor = report.data?.breakdown.reduce((acc, b) => acc + b.totalMinor, 0) ?? 0;

  return (
    <Screen>
      <Stack.Screen
        options={{ headerShown: true, title: 'Expense Report', headerTitleStyle: { fontWeight: '600', fontSize: 19 } }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <FilterBar>
          <FilterChip label="Today" active={period === 'today'} onPress={() => setPeriod('today')} />
          <FilterChip label="This month" active={period === 'month'} onPress={() => setPeriod('month')} />
          <FilterChip label="This year" active={period === 'year'} onPress={() => setPeriod('year')} />
          <FilterChip label="Custom" active={period === 'custom'} onPress={() => setPeriod('custom')} />
          <FilterChip label="All time" active={period === 'all'} onPress={() => setPeriod('all')} />
        </FilterBar>

        {period === 'custom' ? (
          <View style={styles.customRange}>
            <DateField label="From" value={customFrom} onChange={setCustomFrom} />
            <DateField label="To" value={customTo} onChange={setCustomTo} />
          </View>
        ) : null}

        <FilterBar>
          <FilterChip
            label="All categories"
            active={categoryId === undefined}
            onPress={() => setCategoryId(undefined)}
          />
          {categories.data?.map((c) => (
            <FilterChip
              key={c.id}
              label={c.name}
              active={categoryId === c.id}
              onPress={() => setCategoryId(categoryId === c.id ? undefined : c.id)}
            />
          ))}
        </FilterBar>

        {report.loading && !report.data ? (
          <LoadingState />
        ) : report.error ? (
          <ErrorState message={report.error} onRetry={report.reload} />
        ) : report.data ? (
          <>
            <SummaryCard label="Total Expenses" paisa={totalMinor} />

            <SectionHeader title="Category breakdown" />
            {report.data.breakdown.length === 0 ? (
              <Card>
                <EmptyState title="No expenses" message="Nothing recorded for this period." />
              </Card>
            ) : (
              <Card>
                <DonutChart
                  data={report.data.breakdown.map((b) => ({
                    label: b.categoryName ?? 'Uncategorized',
                    value: b.totalMinor,
                  }))}
                  centerLabel="Spent"
                />
              </Card>
            )}

            <SectionHeader title="Expense list" />
            {report.data.expenses.length === 0 ? (
              <Card>
                <EmptyState title="No expenses found" message="Try a different period or category." />
              </Card>
            ) : (
              report.data.expenses.map((x) => (
                <TransactionRow
                  key={x.id}
                  title={x.title}
                  subtitle={x.categoryName ?? 'Uncategorized'}
                  dateLabel={displayDateShort(x.expenseDate)}
                  amountMinor={-x.amount}
                  amountSign="auto"
                />
              ))
            )}

            {report.data.breakdown.length > 0 ? (
              <>
                <SectionHeader title="Counts by category" />
                <Card style={styles.breakdownCard}>
                  {report.data.breakdown.map((b) => (
                    <View key={String(b.categoryId ?? 'none')} style={[styles.breakdownRow, { borderBottomColor: theme.border }]}>
                      <ThemedText type="small">{b.categoryName ?? 'Uncategorized'}</ThemedText>
                      <View style={styles.breakdownRight}>
                        <ThemedText type="smallBold">{formatAmount(b.totalMinor)}</ThemedText>
                        <ThemedText type="caption" themeColor="textSecondary">
                          {b.count} {b.count === 1 ? 'item' : 'items'}
                        </ThemedText>
                      </View>
                    </View>
                  ))}
                </Card>
              </>
            ) : null}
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
  customRange: {
    gap: 4,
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
  },
  breakdownRight: {
    alignItems: 'flex-end',
  },
});
