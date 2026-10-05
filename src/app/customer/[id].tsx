import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import {
  Card,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterChip,
  LoadingState,
  Screen,
  TransactionRow,
} from '@/components/ui';
import { getCustomerWithSummary } from '@/db/repositories/customer-repository';
import { listLedgerEntries } from '@/db/repositories/ledger-repository';
import { listPayments } from '@/db/repositories/payment-repository';
import { displayDateShort, monthRange, todayISO, yearRange } from '@/utils/dates';
import { formatAmount, formatCurrency, formatQuantity } from '@/utils/money';
import { countLabel, initialsOf } from '@/utils/format';
import { useAsyncData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';

type Range = 'all' | 'month' | 'year';

interface HistoryRow {
  key: string;
  kind: 'entry' | 'payment';
  id: number;
  dateISO: string;
  title: string;
  subtitle: string | null;
  amountMinor: number;
  editHref: string;
}

export default function CustomerDetailScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const customerId = params.id ? Number(params.id) : null;
  const [range, setRange] = useState<Range>('all');

  const summary = useAsyncData(
    () => (customerId === null ? Promise.resolve(null) : getCustomerWithSummary(customerId)),
    [customerId],
  );

  const history = useAsyncData(async (): Promise<HistoryRow[]> => {
    if (customerId === null) return [];
    const today = todayISO();
    const dates =
      range === 'month'
        ? monthRange(today.slice(0, 7))
        : range === 'year'
          ? yearRange(Number(today.slice(0, 4)))
          : undefined;
    const [entries, payments] = await Promise.all([
      listLedgerEntries({ customerId, fromDate: dates?.start, toDate: dates?.end, limit: 400 }),
      listPayments({ customerId, fromDate: dates?.start, toDate: dates?.end, limit: 400 }),
    ]);
    const rows: HistoryRow[] = [
      ...entries.map((e) => ({
        key: `e-${e.id}`,
        kind: 'entry' as const,
        id: e.id,
        dateISO: e.entryDate,
        title: 'Business entry',
        subtitle: e.notes ?? `Rate ${formatAmount(e.rate)} × Qty ${formatQuantity(e.quantity)}`,
        amountMinor: e.totalAmount,
        editHref: `/entry/form?editId=${e.id}`,
      })),
      ...payments.map((p) => ({
        key: `p-${p.id}`,
        kind: 'payment' as const,
        id: p.id,
        dateISO: p.paymentDate,
        title: 'Payment received',
        subtitle: p.notes ?? null,
        amountMinor: -p.amount,
        editHref: `/payment/form?editId=${p.id}`,
      })),
    ];
    return rows.sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }, [customerId, range]);

  if (summary.loading && !summary.data) return <LoadingState label="Loading customer…" />;
  if (summary.error) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: true, title: 'Customer' }} />
        <ErrorState message={summary.error} onRetry={summary.reload} />
      </Screen>
    );
  }
  if (!summary.data) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: true, title: 'Customer' }} />
        <EmptyState title="Customer not found" message="It may have been removed." />
      </Screen>
    );
  }

  const { customer, businessMinor, paidMinor, outstandingMinor, entryCount } = summary.data;
  const hasCredit = outstandingMinor < 0;

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: customer.name,
          headerTitleStyle: { fontWeight: '600', fontSize: 19 },
        }}
      />

      <FlatList
        data={history.data ?? []}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <Card style={styles.summaryCard}>
              <View style={styles.identityRow}>
                <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                  <ThemedText style={[styles.avatarText, { color: theme.primary }]}>
                    {initialsOf(customer.name)}
                  </ThemedText>
                </View>
                <View style={styles.identityMain}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {customer.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {countLabel(entryCount, 'entry', 'entries')}
                    {customer.phone ? ` · ${customer.phone}` : ''}
                  </ThemedText>
                </View>
                {!customer.isActive ? (
                  <View style={[styles.archivedBadge, { borderColor: theme.borderStrong }]}>
                    <ThemedText type="caption" themeColor="textSecondary">
                      archived
                    </ThemedText>
                  </View>
                ) : null}
              </View>

              <View style={styles.statRow}>
                <View style={styles.stat}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    Total Business
                  </ThemedText>
                  <ThemedText type="moneyMedium">{formatCurrency(businessMinor)}</ThemedText>
                </View>
                <View style={styles.stat}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    Payments
                  </ThemedText>
                  <ThemedText type="moneyMedium">{formatCurrency(paidMinor)}</ThemedText>
                </View>
              </View>

              <View style={[styles.outstandingBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
                <ThemedText type="caption" themeColor="textSecondary">
                  Outstanding (receivable)
                </ThemedText>
                <ThemedText
                  type="moneyLarge"
                  themeColor={hasCredit ? 'positive' : 'text'}>
                  {formatCurrency(outstandingMinor)}
                </ThemedText>
                {hasCredit ? (
                  <ThemedText type="small" themeColor="positive">
                    Customer has credit (advance payment)
                  </ThemedText>
                ) : null}
              </View>

              {customer.address ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {customer.address}
                </ThemedText>
              ) : null}
            </Card>

            <FilterBar>
              <FilterChip label="All time" active={range === 'all'} onPress={() => setRange('all')} />
              <FilterChip label="This month" active={range === 'month'} onPress={() => setRange('month')} />
              <FilterChip label="This year" active={range === 'year'} onPress={() => setRange('year')} />
            </FilterBar>

            <ThemedText type="caption" themeColor="textSecondary" style={styles.historyLabel}>
              Transaction history
            </ThemedText>
          </View>
        }
        renderItem={({ item }: { item: HistoryRow }) => (
          <TransactionRow
            title={item.title}
            subtitle={item.subtitle}
            dateLabel={displayDateShort(item.dateISO)}
            amountMinor={item.amountMinor}
            amountSign="auto"
            onPress={() => router.push(item.editHref as never)}
          />
        )}
        ListEmptyComponent={
          history.loading ? (
            <LoadingState />
          ) : (
            <Card>
              <EmptyState
                title="No transactions"
                message="No entries or payments for this period yet."
              />
            </Card>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
    paddingBottom: 48,
  },
  summaryCard: {
    gap: 14,
    marginBottom: 12,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '600',
  },
  identityMain: {
    flex: 1,
    gap: 2,
  },
  archivedBadge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statRow: {
    flexDirection: 'row',
    gap: 12,
  },
  stat: {
    flex: 1,
    gap: 3,
  },
  outstandingBox: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 3,
  },
  historyLabel: {
    marginTop: 4,
    marginBottom: 2,
  },
});
