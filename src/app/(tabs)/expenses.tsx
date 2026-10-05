import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Link, Stack, router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import {
  Card,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterChip,
  HeaderAddButton,
  LoadingState,
  MoneyText,
  Screen,
  SelectInput,
  TransactionRow,
} from '@/components/ui';
import { useAsyncData, useExpenseCategories } from '@/hooks/use-app-data';
import { listExpenses, sumExpenses } from '@/db/repositories/expense-repository';
import { displayDateShort, monthRange, todayISO } from '@/utils/dates';

type Range = 'today' | 'month' | 'all';

/** Sentinel for the "no category filter" option inside SelectInput. */
const ALL_CATEGORIES = 0;

export default function ExpensesScreen() {
  const [range, setRange] = useState<Range>('month');
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const categories = useExpenseCategories();

  const today = todayISO();
  const month = monthRange(today.slice(0, 7));

  const expenses = useAsyncData(() => {
    const dates =
      range === 'today'
        ? { fromDate: today, toDate: today }
        : range === 'month'
          ? { fromDate: month.start, toDate: month.end }
          : {};
    return listExpenses({ ...dates, categoryId, limit: 300 });
  }, [range, categoryId]);

  const totals = useAsyncData(() => {
    const dates =
      range === 'today'
        ? { fromDate: today, toDate: today }
        : range === 'month'
          ? { fromDate: month.start, toDate: month.end }
          : { fromDate: '0000-01-01', toDate: '9999-12-31' };
    return sumExpenses(dates.fromDate, dates.toDate, categoryId);
  }, [range, categoryId]);

  const selectedCategory = categories.data?.find((c) => c.id === categoryId)?.name;

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Expenses',
          headerTitleStyle: { fontWeight: '600', fontSize: 19 },
          headerRight: () => <HeaderAddButton href="/expense/form" label="Add expense" />,
        }}
      />
      <View style={styles.body}>
        <FilterBar>
          <FilterChip label="Today" active={range === 'today'} onPress={() => setRange('today')} />
          <FilterChip label="This month" active={range === 'month'} onPress={() => setRange('month')} />
          <FilterChip label="All time" active={range === 'all'} onPress={() => setRange('all')} />
        </FilterBar>

        <SelectInput
          label="Category"
          options={[
            { label: 'All categories', value: ALL_CATEGORIES },
            ...(categories.data ?? []).map((c) => ({ label: c.name, value: c.id })),
          ]}
          value={categoryId ?? ALL_CATEGORIES}
          onChange={(value) => setCategoryId(value === ALL_CATEGORIES ? undefined : value)}
          placeholder="All categories"
        />

        <Card style={styles.totalCard}>
          <View>
            <ThemedText type="caption" themeColor="textSecondary">
              {selectedCategory ? `Total · ${selectedCategory}` : 'Total expenses'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {range === 'today' ? 'Today' : range === 'month' ? 'This month' : 'All time'}
            </ThemedText>
          </View>
          <MoneyText paisa={totals.data ?? 0} size="medium" />
        </Card>

        {expenses.loading && !expenses.data ? (
          <LoadingState />
        ) : expenses.error ? (
          <ErrorState message={expenses.error} onRetry={expenses.reload} />
        ) : !expenses.data || expenses.data.length === 0 ? (
          <EmptyState
            title="No expenses found"
            message={
              categoryId !== undefined
                ? 'Nothing recorded in this category for the selected period.'
                : 'Record your first expense to track where money goes.'
            }
            action={
              <Link href="/expense/form" asChild>
                <Pressable style={styles.cta}>
                  <ThemedText type="smallBold" themeColor="primary">
                    + Expense
                  </ThemedText>
                </Pressable>
              </Link>
            }
          />
        ) : (
          <FlatList
            data={expenses.data}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TransactionRow
                title={item.title}
                subtitle={item.categoryName ?? 'Uncategorized'}
                dateLabel={displayDateShort(item.expenseDate)}
                amountMinor={-item.amount}
                amountSign="auto"
                onPress={() => router.push(`/expense/form?editId=${item.id}`)}
              />
            )}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    padding: 16,
  },
  totalCard: {
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  list: {
    paddingBottom: 48,
  },
  cta: {
    padding: 8,
  },
});
