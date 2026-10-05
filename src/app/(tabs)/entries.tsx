import { useEffect, useState } from 'react';
import { Animated, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Link, Stack, router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ChevronRightGlyph, PencilGlyph, TrashGlyph } from '@/components/icons';
import {
  EmptyState,
  ConfirmationDialog,
  ErrorState,
  FilterBar,
  FilterChip,
  HeaderAddButton,
  LoadingState,
  Screen,
  TransactionRow,
} from '@/components/ui';
import { useAsyncData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { hexWithAlpha } from '@/constants/theme';
import {
  type LedgerEntryWithCustomer,
  listLedgerEntries,
} from '@/db/repositories/ledger-repository';
import { removeEntry } from '@/services/ledger-service';
import { addDaysISO, displayDateShort, todayISO } from '@/utils/dates';
import { initialsOf } from '@/utils/format';
import { notifyDataChanged } from '@/stores/data-store';

type Range = 'today' | '7d' | '30d' | 'all';

/** Entry pending deletion confirmation. */
interface ConfirmAction {
  id: number;
  name: string;
}

export default function EntriesScreen() {
  const [range, setRange] = useState<Range>('7d');
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function deleteEntry(id: number) {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    try {
      await removeEntry(id);
      setConfirm(null);
      notifyDataChanged();
    } catch (error) {
      setConfirm(null);
      setActionError(error instanceof Error ? error.message : 'Could not delete entry');
    } finally {
      setBusy(false);
    }
  }

  const entries = useAsyncData(() => {
    const today = todayISO();
    if (range === 'today') return listLedgerEntries({ fromDate: today, toDate: today });
    if (range === 'all') return listLedgerEntries({ limit: 300 });
    const days = range === '7d' ? 7 : 30;
    // addDaysISO uses local calendar math (toISOString would shift the day
    // for afternoon times in positive UTC offsets... and vice versa).
    const from = addDaysISO(today, -(days - 1));
    return listLedgerEntries({ fromDate: from, toDate: today, limit: 300 });
  }, [range]);

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Entries',
          headerTitleStyle: { fontWeight: '600', fontSize: 19 },
          headerRight: () => <HeaderAddButton href="/entry/form" label="Add entry" />,
        }}
      />
      <View style={styles.body}>
        {actionError ? <ThemedText themeColor="negative">{actionError}</ThemedText> : null}
        <FilterBar>
          <FilterChip label="Today" active={range === 'today'} onPress={() => setRange('today')} />
          <FilterChip label="7 days" active={range === '7d'} onPress={() => setRange('7d')} />
          <FilterChip label="30 days" active={range === '30d'} onPress={() => setRange('30d')} />
          <FilterChip label="All" active={range === 'all'} onPress={() => setRange('all')} />
        </FilterBar>

        {entries.loading && !entries.data ? (
          <LoadingState />
        ) : entries.error ? (
          <ErrorState message={entries.error} onRetry={entries.reload} />
        ) : !entries.data || entries.data.length === 0 ? (
          <EmptyState
            title="No entries for this period"
            message="Create a daily entry from the + button above."
            action={
              <Link href="/entry/form" asChild>
                <Pressable style={styles.cta}>
                  <ThemedText type="smallBold" themeColor="primary">
                    + Entry
                  </ThemedText>
                </Pressable>
              </Link>
            }
          />
        ) : (
          <FlatList
            data={entries.data}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <EntryRow
                item={item}
                busy={busy}
                onEditEntry={() => router.push(`/entry/form?editId=${item.id}`)}
                onDeleteEntry={() => setConfirm({ id: item.id, name: item.customerName })}
              />
            )}
          />
        )}
      </View>

      <ConfirmationDialog
        visible={confirm !== null}
        title="Delete this entry?"
        message="This action will change financial totals for this customer and all reports."
        confirmLabel={busy ? 'Please wait…' : 'Delete entry'}
        onConfirm={() => {
          if (confirm) void deleteEntry(confirm.id);
        }}
        onCancel={() => {
          if (!busy) setConfirm(null);
        }}
      />
    </Screen>
  );
}

/**
 * One entry row: tap the row to edit the entry, tap the chevron to open a
 * dropdown with edit/delete icons for the entry. Customer actions live in the
 * Customers tab.
 */
function EntryRow({
  item,
  busy,
  onEditEntry,
  onDeleteEntry,
}: {
  item: LedgerEntryWithCustomer;
  busy: boolean;
  onEditEntry: () => void;
  onDeleteEntry: () => void;
}) {
  const theme = useTheme();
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
    <View style={styles.entry}>
      <TransactionRow
        title={item.customerName}
        subtitle={item.notes ?? 'Business entry'}
        dateLabel={displayDateShort(item.entryDate)}
        amountMinor={item.totalAmount}
        amountSign="plain"
        initials={initialsOf(item.customerName)}
        onPress={onEditEntry}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Actions for ${item.customerName}'s entry`}
            accessibilityState={{ expanded: open }}
            accessibilityHint="Shows edit and delete options"
            onPress={() => setOpen((o) => !o)}
            hitSlop={8}
            style={({ pressed }) => [
              styles.chevron,
              pressed ? { backgroundColor: theme.backgroundSunken } : null,
            ]}>
            <Animated.View style={{ transform: [{ rotate: chevronRotation }] }}>
              <ChevronRightGlyph color={open ? theme.primary : theme.muted} size={18} />
            </Animated.View>
          </Pressable>
        }
      />

      {!item.customerIsActive ? (
        <ThemedText type="small" themeColor="muted">
          Customer deleted · history retained
        </ThemedText>
      ) : null}

      {open ? (
        <Animated.View
          style={[
            styles.optionsPanel,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
              opacity: reveal,
              transform: [
                { translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) },
              ],
            },
          ]}>
          <IconAction
            label="Edit entry"
            glyph={<PencilGlyph color={theme.primary} size={19} />}
            disabled={busy}
            onPress={onEditEntry}
          />
          <IconAction
            label="Delete entry"
            glyph={<TrashGlyph color={theme.negative} size={19} />}
            danger
            disabled={busy}
            onPress={onDeleteEntry}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Icon-only action button used inside the expanded options panel. */
function IconAction({
  label,
  glyph,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  glyph: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconAction,
        {
          backgroundColor: pressed
            ? danger
              ? hexWithAlpha(theme.negative, 0.12)
              : theme.backgroundSunken
            : 'transparent',
          borderColor: danger ? hexWithAlpha(theme.negative, 0.35) : theme.border,
          opacity: disabled ? 0.5 : 1,
        },
      ]}>
      {glyph}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  entry: {
    marginBottom: 16,
  },
  chevron: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  optionsPanel: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 6,
  },
  iconAction: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: {
    flex: 1,
    padding: 16,
  },
  list: {
    paddingBottom: 48,
  },
  cta: {
    padding: 8,
  },
});
