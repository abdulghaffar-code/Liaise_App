import { useEffect, useMemo, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ChevronRightGlyph, PencilGlyph, TrashGlyph } from '@/components/icons';
import {
  Card,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  FormInput,
  LoadingState,
  Screen,
} from '@/components/ui';
import { hexWithAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAsyncData } from '@/hooks/use-app-data';
import { listCustomers, setCustomerActive, type CustomerWithSummary } from '@/db/repositories/customer-repository';
import { notifyDataChanged } from '@/stores/data-store';
import { displayDateShort } from '@/utils/dates';
import { formatCurrency, formatQuantity, multiplyRateQuantity } from '@/utils/money';
import { countLabel, initialsOf } from '@/utils/format';

export default function CustomersScreen() {
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<CustomerWithSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const customers = useAsyncData(() => listCustomers({ search, includeArchived: true }), [search]);

  async function setCustomerArchived(id: number, active: boolean) {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      if (!await setCustomerActive(id, active)) throw new Error('Customer not found');
      setConfirmDelete(null);
      notifyDataChanged();
    } catch (error) {
      setConfirmDelete(null);
      setActionError(
        error instanceof Error ? error.message : 'Could not update customer'
      );
    } finally {
      setBusy(false);
    }
  }

  const sorted = useMemo(() => {
    if (!customers.data) return [];
    // Active first, then by most recent activity.
    return [...customers.data].sort((a, b) => {
      if (a.customer.isActive !== b.customer.isActive) return a.customer.isActive ? -1 : 1;
      return (b.lastActivityDate ?? '').localeCompare(a.lastActivityDate ?? '');
    });
  }, [customers.data]);

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Customers',
          headerTitleStyle: { fontWeight: '600', fontSize: 19 },
        }}
      />
      <View style={styles.body}>
        {actionError ? <ThemedText themeColor="negative">{actionError}</ThemedText> : null}
        <FormInput
          label="Search"
          value={search}
          onChangeText={setSearch}
          placeholder="Name or phone…"
          autoCorrect={false}
        />

        {customers.loading && !customers.data ? (
          <LoadingState />
        ) : customers.error ? (
          <ErrorState message={customers.error} onRetry={customers.reload} />
        ) : sorted.length === 0 ? (
          <EmptyState
            title={search ? 'No matches' : 'No customers yet'}
            message={
              search
                ? 'Try a different name or phone number.'
                : 'Customers are created automatically when you add an entry.'
            }
          />
        ) : (
          <FlatList
            data={sorted}
            keyExtractor={(item) => String(item.customer.id)}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <CustomerRow
                item={item}
                busy={busy}
                onEdit={() => router.push(`/customer/form?editId=${item.customer.id}`)}
                onDelete={() => setConfirmDelete(item)}
                onRestore={() => void setCustomerArchived(item.customer.id, true)}
              />
            )}
          />
        )}
      </View>

      <ConfirmationDialog
        visible={confirmDelete !== null}
        title="Delete customer?"
        message={`Remove ${confirmDelete?.customer.name ?? 'this customer'} from active customers? Entries, payments and balances will remain. You can restore the customer later.`}
        confirmLabel={busy ? 'Please wait…' : 'Delete customer'}
        destructive
        onConfirm={() => {
          if (confirmDelete) void setCustomerArchived(confirmDelete.customer.id, false);
        }}
        onCancel={() => {
          if (!busy) setConfirmDelete(null);
        }}
      />
    </Screen>
  );
}

function CustomerRow({
  item,
  busy,
  onEdit,
  onDelete,
  onRestore,
}: {
  item: CustomerWithSummary;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
}) {
  const theme = useTheme();
  const { customer } = item;
  const [open, setOpen] = useState(false);
  const [spin] = useState(() => new Animated.Value(0));
  const [reveal] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(spin, {
      toValue: open ? 1 : 0,
      duration: 160,
      useNativeDriver: true,
    }).start();
    if (open) {
      reveal.setValue(0);
      Animated.timing(reveal, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
    }
  }, [open, spin, reveal]);

  const chevronRotation = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  return (
        <Card style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${customer.name} details`}
            accessibilityState={{ expanded: open }}
            accessibilityHint="Shows entry summary"
            onPress={() => setOpen((o) => !o)}
            style={({ pressed }) => [
              styles.header,
              pressed ? { backgroundColor: theme.backgroundSunken } : null,
            ]}>
            <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
              <ThemedText style={[styles.avatarText, { color: theme.primary }]}>
                {initialsOf(customer.name)}
              </ThemedText>
            </View>
            <View style={styles.nameCol}>
              <View style={styles.nameRow}>
                <ThemedText type="default" numberOfLines={1} style={styles.name}>
                  {customer.name}
                </ThemedText>
                {!customer.isActive ? (
                  <View style={[styles.archivedBadge, { borderColor: theme.borderStrong }]}>
                    <ThemedText type="caption" themeColor="textSecondary">
                      archived
                    </ThemedText>
                  </View>
                ) : null}
              </View>
            </View>
            <ThemedText type="moneyMedium" numberOfLines={1} style={styles.amount}>
              {formatCurrency(item.businessMinor)}
            </ThemedText>
            <Animated.View style={{ transform: [{ rotate: chevronRotation }] }}>
              <ChevronRightGlyph color={open ? theme.primary : theme.muted} size={18} />
            </Animated.View>
          </Pressable>

          {/* Separate container: only this box appears below the fixed
              customer row — the row itself never reflows or shifts. */}
          {open ? (
            <Animated.View
              style={[
                styles.detailsPanel,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  opacity: reveal,
                  transform: [
                    { translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) },
                  ],
                },
              ]}>
              <View style={styles.activityRow}>
                <View
                  style={[
                    styles.activityDot,
                    { backgroundColor: item.entryCount > 0 ? theme.primary : theme.muted },
                  ]}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  {item.entryCount > 0
                    ? `${countLabel(item.entryCount, 'entry', 'entries')} · last ${displayDateShort(item.lastActivityDate ?? '')}`
                    : 'No entries yet'}
                </ThemedText>
              </View>

              {item.latestRate !== null && item.latestQuantity !== null ? (
                <View style={styles.latestBlock}>
                  <ThemedText type="caption" themeColor="muted" style={styles.sectionLabel}>
                    Latest entry
                  </ThemedText>
                  <View style={styles.statRow}>
                    <View
                      style={[
                        styles.statTile,
                        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                      ]}>
                      <ThemedText type="caption" themeColor="muted">Rate</ThemedText>
                      <ThemedText type="moneyMedium">{formatCurrency(item.latestRate)}</ThemedText>
                    </View>
                    <View
                      style={[
                        styles.statTile,
                        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                      ]}>
                      <ThemedText type="caption" themeColor="muted">Quantity</ThemedText>
                      <ThemedText type="moneyMedium">{formatQuantity(item.latestQuantity)}</ThemedText>
                    </View>
                  </View>
                  <View style={[styles.totalRow, { borderTopColor: theme.border }]}>
                    <ThemedText type="smallBold">Total</ThemedText>
                    <ThemedText type="moneyMedium" themeColor="primary">
                      {formatCurrency(multiplyRateQuantity(item.latestRate, item.latestQuantity))}
                    </ThemedText>
                  </View>
                </View>
              ) : null}

              <View style={[styles.actionsRow, { borderTopColor: theme.border }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${customer.name}`}
                  disabled={busy}
                  onPress={onEdit}
                  style={({ pressed }) => [
                    styles.actionButton,
                    {
                      backgroundColor: pressed ? theme.backgroundSunken : 'transparent',
                      borderColor: theme.border,
                      opacity: busy ? 0.5 : 1,
                    },
                  ]}>
                  <PencilGlyph color={theme.primary} size={17} />
                  <ThemedText type="small" themeColor="textSecondary">
                    Edit
                  </ThemedText>
                </Pressable>

                {customer.isActive ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${customer.name}`}
                    disabled={busy}
                    onPress={onDelete}
                    style={({ pressed }) => [
                      styles.actionButton,
                      {
                        backgroundColor: pressed
                          ? hexWithAlpha(theme.negative, 0.12)
                          : 'transparent',
                        borderColor: hexWithAlpha(theme.negative, 0.35),
                        opacity: busy ? 0.5 : 1,
                      },
                    ]}>
                    <TrashGlyph color={theme.negative} size={17} />
                    <ThemedText type="small" themeColor="negative">
                      Delete
                    </ThemedText>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Restore ${customer.name}`}
                    disabled={busy}
                    onPress={onRestore}
                    style={({ pressed }) => [
                      styles.actionButton,
                      {
                        backgroundColor: pressed ? theme.backgroundSunken : 'transparent',
                        borderColor: theme.border,
                        opacity: busy ? 0.5 : 1,
                      },
                    ]}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Restore
                    </ThemedText>
                  </Pressable>
                )}
              </View>
            </Animated.View>
          ) : null}
        </Card>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    padding: 16,
  },
  list: {
    paddingBottom: 48,
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 6,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexGrow: 1,
    minWidth: 160,
    borderRadius: 10,
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  nameCol: {
    flex: 1,
    minWidth: 100,
  },
  amount: {
    marginLeft: 8,
  },
  detailsPanel: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  latestBlock: {
    gap: 6,
  },
  sectionLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  statRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statTile: {
    flex: 1,
    minWidth: 100,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    flexShrink: 1,
  },
  archivedBadge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
});
