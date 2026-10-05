import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';

import { DateField } from '@/components/date-field';
import { ThemedText } from '@/components/themed-text';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionHeader,
  SummaryCard,
  TransactionRow,
} from '@/components/ui';
import { useAsyncData } from '@/hooks/use-app-data';
import { listExpenses } from '@/db/repositories/expense-repository';
import { listLedgerEntries } from '@/db/repositories/ledger-repository';
import { listPayments } from '@/db/repositories/payment-repository';
import { dailyTotals } from '@/db/repositories/report-repository';
import { displayDate, displayDateShort, todayISO } from '@/utils/dates';

export default function DailyReportScreen() {
  const [date, setDate] = useState(todayISO());

  const report = useAsyncData(async () => {
    const [totals, entries, payments, expenses] = await Promise.all([
      dailyTotals(date),
      listLedgerEntries({ fromDate: date, toDate: date, limit: 300 }),
      listPayments({ fromDate: date, toDate: date, limit: 300 }),
      listExpenses({ fromDate: date, toDate: date, limit: 300 }),
    ]);
    return { totals, entries, payments, expenses };
  }, [date]);

  return (
    <Screen>
      <Stack.Screen
        options={{ headerShown: true, title: 'Daily Report', headerTitleStyle: { fontWeight: '600', fontSize: 19 } }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <DateField label="Report date" value={date} onChange={setDate} />

        {report.loading && !report.data ? (
          <LoadingState />
        ) : report.error ? (
          <ErrorState message={report.error} onRetry={report.reload} />
        ) : report.data ? (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              {displayDate(date)}
            </ThemedText>

            <View style={styles.grid}>
              <SummaryCard label="Gross Business" paisa={report.data.totals.businessMinor} />
              <SummaryCard label="Payments Received" paisa={report.data.totals.paymentsMinor} />
              <SummaryCard label="Expenses" paisa={report.data.totals.expensesMinor} />
              <SummaryCard label="Net Business Result" paisa={report.data.totals.netMinor} sign="auto" />
              <SummaryCard label="Customer Entries" value={String(report.data.totals.entryCount)} />
            </View>

            <SectionHeader title="Customer entries" />
            {report.data.entries.length === 0 ? (
              <Card>
                <EmptyState title="No entries for this date" message="Business done on this day will appear here." />
              </Card>
            ) : (
              report.data.entries.map((e) => (
                <TransactionRow
                  key={e.id}
                  title={e.customerName}
                  subtitle={e.notes ?? 'Business entry'}
                  dateLabel={displayDateShort(e.entryDate)}
                  amountMinor={e.totalAmount}
                  amountSign="plain"
                />
              ))
            )}

            <SectionHeader title="Payments" />
            {report.data.payments.length === 0 ? (
              <Card>
                <EmptyState title="No payments for this date" message="Payments received on this day will appear here." />
              </Card>
            ) : (
              report.data.payments.map((p) => (
                <TransactionRow
                  key={p.id}
                  title={p.customerName}
                  subtitle={p.notes ?? 'Payment received'}
                  dateLabel={displayDateShort(p.paymentDate)}
                  amountMinor={p.amount}
                  amountSign="plain"
                />
              ))
            )}

            <SectionHeader title="Expenses" />
            {report.data.expenses.length === 0 ? (
              <Card>
                <EmptyState title="No expenses for this date" message="Expenses recorded on this day will appear here." />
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
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});
