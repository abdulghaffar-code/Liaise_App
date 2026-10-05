import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DashboardMetric } from '@/components/dashboard-metric';
import { DeleteAllData } from '@/components/delete-all-data';
import { DonutChart } from '@/components/donut-chart';
import { LogoLockup } from '@/components/logo';
import { formatCurrency } from '@/utils/money';
import { ThemedText } from '@/components/themed-text';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionHeader,
  SecondaryButton,
  TransactionRow,
} from '@/components/ui';
import { useAsyncData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import {
  dailyTotals,
  monthlyTotals,
  recentActivity,
  type ActivityItem,
} from '@/db/repositories/report-repository';
import { expenseTotalsByCategory } from '@/db/repositories/expense-repository';
import { countActiveCustomers, totalOutstandingMinor } from '@/db/repositories/customer-repository';
import { currentMonthISO, displayDate, displayDateShort, monthRange, todayISO } from '@/utils/dates';
import { initialsOf } from '@/utils/format';
import { BrandColors, Shadows } from '@/constants/theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function DashboardScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = todayISO();
  const month = currentMonthISO();

  const dashboard = useAsyncData(async () => {
    const range = monthRange(month);
    const [todayTotals, monthTotals, outstanding, activeCustomers, activity, monthExpenses] =
      await Promise.all([
        dailyTotals(today),
        monthlyTotals(month),
        totalOutstandingMinor(),
        countActiveCustomers(),
        recentActivity(10),
        expenseTotalsByCategory(range.start, range.end),
      ]);
    return { todayTotals, monthTotals, outstanding, activeCustomers, activity, monthExpenses };
  }, [today, month]);

  if (dashboard.loading && !dashboard.data) return <LoadingState label="Loading dashboard…" />;
  if (dashboard.error) return <ErrorState message={dashboard.error} onRetry={dashboard.reload} />;
  if (!dashboard.data) return null;

  const { todayTotals, monthTotals, outstanding, activeCustomers, activity, monthExpenses } = dashboard.data;
  const [year, monthNum] = month.split('-');
  const monthLabelText = `${MONTHS[Number(monthNum) - 1]} ${year}`;
  const chartData = monthExpenses.map((e) => ({
    label: e.categoryName ?? 'Uncategorized',
    value: e.totalMinor,
  }));

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Lace',
          headerTitleStyle: { fontWeight: '600', fontSize: 19 },
        }}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: theme.hero }]}>
          <View style={[styles.heroGlow, { backgroundColor: theme.primary }]} />
          <View style={styles.heroTop}>
            <LogoLockup size={40} color={theme.heroText} subtitleColor={theme.heroSubtle} />
            <View style={[styles.dateBadge, { backgroundColor: theme.heroAlt, borderColor: theme.heroBorder }]}>
              <ThemedText style={[styles.dateBadgeText, { color: theme.heroText }]}>
                {displayDate(today)}
              </ThemedText>
            </View>
          </View>
          <View style={[styles.heroDivider, { backgroundColor: theme.heroBorder }]} />
          <ThemedText style={[styles.heroLabel, { color: theme.heroSubtle }]}>
            TODAY&apos;S BUSINESS
          </ThemedText>
          <ThemedText style={[styles.heroAmount, { color: theme.heroText }]}>
            {formatCurrency(todayTotals.businessMinor)}
          </ThemedText>
          <ThemedText style={[styles.heroCaption, { color: theme.heroSubtle }]}>
            Net today {formatCurrency(todayTotals.netMinor)} · {todayTotals.entryCount} entries
          </ThemedText>
        </View>

        <SectionHeader title="Today" />
        <View style={styles.grid}>
          <DashboardMetric label="Expenses" value={formatCurrency(todayTotals.expensesMinor)} tone="rose" />
          <DashboardMetric
            label="Net"
            value={formatCurrency(todayTotals.netMinor)}
            tone={todayTotals.netMinor < 0 ? 'rose' : 'teal'}
          />
          <DashboardMetric label="Payments" value={formatCurrency(todayTotals.paymentsMinor)} tone="blue" />
          <DashboardMetric label="Outstanding" value={formatCurrency(outstanding)} tone="amber" />
        </View>

        <SectionHeader title="Expenses by category · this month" />
        <Card>
          {chartData.length === 0 ? (
            <EmptyState
              title="No expenses this month"
              message="Record an expense to see the monthly breakdown here."
            />
          ) : (
            <DonutChart data={chartData} centerLabel="Spent" />
          )}
        <View style={[styles.monthHeader, { borderTopColor: theme.border }]}>
          <ThemedText type="smallBold">This Month</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{monthLabelText}</ThemedText>
        </View>
        <View style={styles.grid}>
          <DashboardMetric label="Business" value={formatCurrency(monthTotals.businessMinor)} tone="blue" />
          <DashboardMetric label="Expenses" value={formatCurrency(monthTotals.expensesMinor)} tone="rose" />
          <DashboardMetric
            label="Net result"
            value={formatCurrency(monthTotals.netMinor)}
            tone={monthTotals.netMinor < 0 ? 'rose' : 'teal'}
          />
          <DashboardMetric label="Active customers" value={String(activeCustomers)} tone="violet" />
        </View>
        </Card>

        {__DEV__ && activity.length === 0 ? (
          <SecondaryButton
            label="Load sample data (dev)"
            onPress={async () => {
              const { seedDevelopmentData } = await import('@/db/dev-seed');
              await seedDevelopmentData();
              dashboard.reload();
            }}
          />
        ) : null}

        <SectionHeader title="Recent activity" />
        {activity.length === 0 ? (
          <Card>
            <EmptyState
              title="No activity yet"
              message="Add a customer, then create your first entry or expense to see it here."
            />
          </Card>
        ) : (
          <View>
            {activity.map((item: ActivityItem) => (
              <TransactionRow
                key={`${item.type}-${item.id}`}
                title={item.title}
                subtitle={
                  item.type === 'entry'
                    ? 'Business entry'
                    : item.type === 'payment'
                      ? 'Payment received'
                      : 'Expense'
                }
                dateLabel={displayDateShort(item.dateISO)}
                amountMinor={item.amountMinor}
                amountSign="auto"
                initials={initialsOf(item.title)}
              />
            ))}
          </View>
        )}
        <DeleteAllData />
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add entry"
        onPress={() => router.push('/entry/form')}
        style={({ pressed }) => [
          styles.floatingAdd,
          { bottom: insets.bottom + 74, backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 },
        ]}>
        <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={BrandColors.onDark} size={24} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 120,
    width: '100%',
    maxWidth: 1000,
    alignSelf: 'center',
    gap: 4,
  },
  hero: {
    borderRadius: 22,
    padding: 20,
    gap: 6,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    top: -70,
    right: -50,
    width: 180,
    height: 180,
    borderRadius: 90,
    opacity: 0.35,
  },
  heroTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateBadge: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dateBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  heroDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
  },
  heroAmount: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  heroCaption: {
    fontSize: 12,
    lineHeight: 18,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 20,
    paddingTop: 20,
    marginBottom: 14,
  },
  floatingAdd: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.fab,
  },
});
