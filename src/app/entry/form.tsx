import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { DateField } from '@/components/date-field';
import {
  Card,
  ConfirmationDialog,
  ErrorState,
  FormInput,
  LoadingState,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '@/components/ui';
import { getLedgerEntry } from '@/db/repositories/ledger-repository';
import { removeEntry, saveEditedEntry, saveNewEntry } from '@/services/ledger-service';
import { notifyDataChanged } from '@/stores/data-store';
import { useTheme } from '@/hooks/use-theme';
import { todayISO } from '@/utils/dates';
import {
  formatAmount,
  formatCurrency,
  formatQuantity,
  multiplyRateQuantity,
  parseAmountToMinorUnits,
  parseQuantity,
} from '@/utils/money';
import { parseEntryForm } from '@/validation/schemas';

export default function EntryFormScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ editId?: string; customerId?: string }>();
  const editId = params.editId ? Number(params.editId) : null;
  const preselectId = params.customerId ? Number(params.customerId) : null;

  const existing = useAsyncEntry(editId);

  const [customerId, setCustomerId] = useState<number | null>(preselectId);
  const [date, setDate] = useState(todayISO());
  const [rate, setRate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Hydrate the form once when editing.
  useEffect(() => {
    if (!existing.data || editId === null) return;
    const entry = existing.data;
    queueMicrotask(() => {
      setCustomerId(entry.customerId);
      setDate(entry.entryDate);
      setRate(formatAmount(entry.rate).replace(/,/g, ''));
      setQuantity(formatQuantity(entry.quantity));
      setNotes(entry.notes ?? '');
    });
  }, [existing.data, editId]);

  /** Live total preview while typing (spec §16). */
  const liveTotal = useMemo(() => {
    const rateMinor = parseAmountToMinorUnits(rate);
    const quantityFixed = parseQuantity(quantity);
    if (rateMinor === null || quantityFixed === null) return null;
    try {
      return multiplyRateQuantity(rateMinor, quantityFixed);
    } catch {
      return null;
    }
  }, [rate, quantity]);

  async function handleSave() {
    if (saving) return; // duplicate-submit protection
    setFormError(null);

    const parsed = parseEntryForm({
      customerId,
      date,
      rate,
      quantity,
      notes,
    });
    if (!parsed.ok) {
      setFormError(parsed.message);
      return;
    }

    setSaving(true);
    try {
      if (editId !== null) {
        await saveEditedEntry(editId, parsed.data);
      } else {
        await saveNewEntry(parsed.data);
      }
      notifyDataChanged();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save entry');
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (editId === null) return;
    try {
      await removeEntry(editId);
      notifyDataChanged();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not delete entry');
    }
  }

  if (editId !== null && existing.loading) return <LoadingState />;
  if (editId !== null && existing.error) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: true, title: 'Edit Entry' }} />
        <ErrorState message={existing.error} onRetry={existing.reload} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: editId ? 'Edit Entry' : 'Add Entry',
          headerTitleStyle: { fontWeight: '600', fontSize: 19 },
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.intro}>
          <ThemedText type="subtitle">{editId ? 'Update your entry' : 'Record your business'}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Add the rate and quantity. Your total is calculated automatically.
          </ThemedText>
        </View>
        {formError ? (
          <View style={[styles.errorBox, { backgroundColor: theme.negativeSoft, borderColor: theme.negative }]}>
            <ThemedText type="small" themeColor="negative">
              {formError}
            </ThemedText>
          </View>
        ) : null}

        {/* No customer picker: a fresh entry always starts a new customer, named
            automatically (Customer 1, Customer 2, …). Reaching this form from a
            customer, or editing an existing entry, keeps that customer. */}
        <Card style={styles.detailsCard}>
          <ThemedText type="smallBold" style={styles.sectionTitle}>Entry details</ThemedText>
          <DateField label="Entry date" value={date} onChange={setDate} />

        <View style={styles.row}>
          <View style={styles.flex}>
            <FormInput
              label="Rate per unit (Rs)"
              value={rate}
              onChangeText={setRate}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.flex}>
            <FormInput
              label="Quantity / weight"
              value={quantity}
              onChangeText={setQuantity}
              placeholder="0"
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        <View style={[styles.totalCard, { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder }]}>
          <ThemedText type="smallBold" themeColor="primary">
            Entry total
          </ThemedText>
          <ThemedText style={styles.totalAmount} themeColor="primary">
            {liveTotal !== null ? formatCurrency(liveTotal) : 'Rs 0.00'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {liveTotal !== null ? `${rate} × ${quantity} · Rate × quantity` : 'Enter a rate and quantity to calculate your total'}
          </ThemedText>
        </View>
        </Card>

        <Card style={styles.detailsCard}>
        <FormInput
          label="Note (optional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Add delivery details or a reminder…"
          multiline
        />
        </Card>

        <View style={styles.actions}>
          <PrimaryButton
            label={editId ? 'Save Changes' : 'Save Entry'}
            onPress={handleSave}
            loading={saving}
            disabled={liveTotal === null && !saving}
          />
        </View>

        {editId !== null ? (
          <SecondaryButton
            label="Delete Entry"
            danger
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </ScrollView>

      <ConfirmationDialog
        visible={confirmDelete}
        title="Delete this entry?"
        message="This action will change financial totals for this customer and all reports."
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

function useAsyncEntry(editId: number | null) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getLedgerEntry>>>(null);
  const [loading, setLoading] = useState(editId !== null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (editId === null) {
      queueMicrotask(() => setLoading(false));
      return;
    }
    let alive = true;
    getLedgerEntry(editId)
      .then((result) => {
        if (!alive) return;
        setData(result);
        setError(result ? null : 'Entry not found');
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : 'Load failed');
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [editId, tick]);

  return { data, loading, error, reload: () => setTick((t) => t + 1) };
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 48,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: 16,
  },
  intro: {
    gap: 6,
    paddingVertical: 8,
  },
  detailsCard: {
    padding: 20,
  },
  sectionTitle: {
    marginBottom: 18,
  },
  errorBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  flex: {
    flex: 1,
    minWidth: 130,
  },
  totalCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 8,
    marginTop: 4,
  },
  totalAmount: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actions: {
    gap: 12,
  },
});
