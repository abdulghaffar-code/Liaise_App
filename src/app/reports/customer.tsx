import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';

import { CustomerSelector } from '@/components/customer-selector';
import { DateField } from '@/components/date-field';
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
  TransactionRow,
} from '@/components/ui';
import { useAsyncData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { listLedgerEntries } from '@/db/repositories/ledger-repository';
import { listPayments } from '@/db/repositories/payment-repository';
import { customerTotals } from '@/db/repositories/report-repository';
import { displayDateShort, monthRange, todayISO, yearRange } from '@/utils/dates';
import { formatAmount, formatBalance, formatCurrency, formatQuantity } from '@/utils/money';

type Period = 'all' | 'month' | 'year' | 'custom';

export default function CustomerReportScreen() {
  const theme = useTheme();
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [period, setPeriod] = useState<Period>('all');
  const [customFrom, setCustomFrom] = useState(todayISO());
  const [customTo, setCustomTo] = useState(todayISO());

  const today = todayISO();
  const dates =
    period === 'month'
      ? monthRange(today.slice(0, 7))
      : period === 'year'
        ? yearRange(Number(today.slice(0, 4)))
        : period === 'custom'
          ? { start: customFrom, end: customTo }
          : undefined;

  const report = useAsyncData(async () => {
    if (customerId === null) return null;
    const [totals, entries, payments] = await Promise.all([
      customerTotals(customerId, dates?.start, dates?.end),
      listLedgerEntries({ customerId, fromDate: dates?.start, toDate: dates?.end, limit: 300 }),
      listPayments({ customerId, fromDate: dates?.start, toDate: dates?.end, limit: 300 }),
    ]);
    return { totals, entries, payments };
  }, [customerId, period, customFrom, customTo]);

  return (
    <Screen>
      <Stack.Screen
        options={{ headerShown: true, title: 'Customer Report', headerTitleStyle: { fontWeight: '600', fontSize: 19 } }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <CustomerSelector selectedId={customerId} onSelect={(c) => setCustomerId(c.id)} />

        <FilterBar>
          <FilterChip label="All time" active={period === 'all'} onPress={() => setPeriod('all')} />
          <FilterChip label="This month" active={period === 'month'} onPress={() => setPeriod('month')} />
          <FilterChip label="This year" active={period === 'year'} onPress={() => setPeriod('year')} />
          <FilterChip label="Custom" active={period === 'custom'} onPress={() => setPeriod('custom')} />
        </FilterBar>

        {period === 'custom' ? (
          <View style={styles.customRange}>
            <DateField label="From" value={customFrom} onChange={setCustomFrom} />
            <DateField label="To" value={customTo} onChange={setCustomTo} />
          </View>
        ) : null}

        {customerId === null ? (
          <Card>
            <EmptyState title="Select a customer" message="Choose a customer above to see their ledger report." />
          </Card>
        ) : report.loading && !report.data ? (
          <LoadingState />
        ) : report.error ? (
          <ErrorState message={report.error} onRetry={report.reload} />
        ) : report.data ? (
          <>
            <Card style={styles.totalsCard}>
              {dates ? <View style={styles.totalsRow}>
                <ThemedText type="small" themeColor="textSecondary">Opening balance</ThemedText>
                <ThemedText type="moneyMedium">{formatBalance(report.data.totals.openingMinor)}</ThemedText>
              </View> : null}
              <View style={styles.totalsRow}>
                <ThemedText type="small" themeColor="textSecondary">
                  Business Total
                </ThemedText>
                <ThemedText type="moneyMedium">{formatCurrency(report.data.totals.businessMinor)}</ThemedText>
              </View>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.totalsRow}>
                <ThemedText type="small" themeColor="textSecondary">
                  Payments Received
                </ThemedText>
                <ThemedText type="moneyMedium">{formatCurrency(report.data.totals.paymentsMinor)}</ThemedText>
              </View>
              <View style={[styles.divider, { backgroundColor: theme.border }]} />
              <View style={styles.totalsRow}>
                <ThemedText type="small" themeColor="textSecondary">
                  {dates ? 'Closing balance' : 'Outstanding (receivable)'}
                </ThemedText>
                <ThemedText
                  type="moneyMedium"
                  themeColor={report.data.totals.outstandingMinor < 0 ? 'positive' : 'text'}>
                  {formatBalance(report.data.totals.outstandingMinor)}
                </ThemedText>
              </View>
              {report.data.totals.outstandingMinor < 0 ? (
                <ThemedText type="small" themeColor="positive">
                  Customer has credit (advance payment)
                </ThemedText>
              ) : null}
            </Card>

            <SectionHeader title={`Entries (${report.data.totals.entryCount})`} />
            {report.data.entries.length === 0 ? (
              <Card>
                <EmptyState title="No entries" message="No business entries in this period." />
              </Card>
            ) : (
              report.data.entries.map((e) => (
                <TransactionRow
                  key={e.id}
                  title="Business entry"
                  subtitle={e.notes ?? `Rate ${formatAmount(e.rate)} × Qty ${formatQuantity(e.quantity)}`}
                  dateLabel={displayDateShort(e.entryDate)}
                  amountMinor={e.totalAmount}
                  amountSign="plain"
                />
              ))
            )}

            <SectionHeader title="Payment history" />
            {report.data.payments.length === 0 ? (
              <Card>
                <EmptyState title="No payments" message="No payments received in this period." />
              </Card>
            ) : (
              report.data.payments.map((p) => (
                <TransactionRow
                  key={p.id}
                  title="Payment received"
                  subtitle={p.notes ?? null}
                  dateLabel={displayDateShort(p.paymentDate)}
                  amountMinor={p.amount}
                  amountSign="plain"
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
  customRange: {
    gap: 4,
  },
  totalsCard: {
    gap: 10,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
