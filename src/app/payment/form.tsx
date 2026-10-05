import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { CustomerSelector } from '@/components/customer-selector';
import { DateField } from '@/components/date-field';
import {
  Card,
  ConfirmationDialog,
  FormInput,
  LoadingState,
  MoneyText,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '@/components/ui';
import { getPayment } from '@/db/repositories/payment-repository';
import { getOutstanding, removePayment, saveEditedPayment, saveNewPayment } from '@/services/payment-service';
import { notifyDataChanged } from '@/stores/data-store';
import { useTheme } from '@/hooks/use-theme';
import { todayISO } from '@/utils/dates';
import { formatAmount, formatBalance, parseAmountToMinorUnits } from '@/utils/money';
import { parsePaymentForm } from '@/validation/schemas';

export default function PaymentFormScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ editId?: string; customerId?: string }>();
  const editId = params.editId ? Number(params.editId) : null;
  const preselectId = params.customerId ? Number(params.customerId) : null;

  const [customerId, setCustomerId] = useState<number | null>(preselectId);
  const [date, setDate] = useState(todayISO());
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [outstanding, setOutstanding] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(editId === null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Load existing payment for edit mode.
  useEffect(() => {
    if (editId === null) return;
    let alive = true;
    getPayment(editId)
      .then((payment) => {
        if (!alive) return;
        if (!payment) {
          setFormError('Payment not found');
          setLoaded(true);
          return;
        }
        queueMicrotask(() => {
          setCustomerId(payment.customerId);
          setDate(payment.paymentDate);
          setAmount(formatAmount(payment.amount).replace(/,/g, ''));
          setNotes(payment.notes ?? '');
          setLoaded(true);
        });
      })
      .catch((e: unknown) => {
        if (alive) {
          setFormError(e instanceof Error ? e.message : 'Load failed');
          setLoaded(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [editId]);

  // Track the selected customer's live outstanding balance.
  useEffect(() => {
    if (customerId === null) {
      queueMicrotask(() => setOutstanding(null));
      return;
    }
    let alive = true;
    getOutstanding(customerId, editId)
      .then((value) => {
        if (alive) setOutstanding(value);
      })
      .catch(() => {
        if (alive) setOutstanding(null);
      });
    return () => {
      alive = false;
    };
  }, [customerId, editId]);

  /** Outstanding after entering the payment (preview, spec §17). */
  const outstandingAfter = useMemo(() => {
    const amountMinor = parseAmountToMinorUnits(amount);
    if (amountMinor === null || outstanding === null) return null;
    return outstanding - amountMinor;
  }, [amount, outstanding]);

  async function handleSave() {
    if (saving) return;
    setFormError(null);

    const parsed = parsePaymentForm({ customerId: customerId ?? 0, date, amount, notes });
    if (!parsed.ok) {
      setFormError(parsed.message);
      return;
    }

    setSaving(true);
    try {
      if (editId !== null) {
        await saveEditedPayment(editId, parsed.data);
      } else {
        await saveNewPayment(parsed.data);
      }
      notifyDataChanged();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save payment');
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (editId === null) return;
    try {
      await removePayment(editId);
      notifyDataChanged();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not delete payment');
    }
  }

  if (!loaded) return <LoadingState />;

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: editId ? 'Edit Payment' : 'Receive Payment',
          headerTitleStyle: { fontWeight: '600', fontSize: 19 },
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {formError ? (
          <View style={[styles.errorBox, { backgroundColor: theme.negativeSoft, borderColor: theme.negative }]}>
            <ThemedText type="small" themeColor="negative">
              {formError}
            </ThemedText>
          </View>
        ) : null}

        <CustomerSelector
          selectedId={customerId}
          onSelect={(c) => setCustomerId(c.id)}
          error={formError?.includes('customer') ? formError : undefined}
        />

        {outstanding !== null ? (
          <Card style={styles.outstandingCard}>
            <View style={styles.outstandingRow}>
              <ThemedText type="caption" themeColor="textSecondary">
                {editId === null ? 'Current outstanding' : 'Balance before this payment'}
              </ThemedText>
              <MoneyText paisa={outstanding} size="medium" />
            </View>
            {outstandingAfter !== null ? (
              <>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <View style={styles.outstandingRow}>
                  <ThemedText type="caption" themeColor="textSecondary">
                    After this payment
                  </ThemedText>
                  <ThemedText
                    type="moneyMedium"
                    themeColor={outstandingAfter < 0 ? 'positive' : 'text'}>
                    {formatBalance(outstandingAfter)}
                  </ThemedText>
                </View>
                {outstandingAfter < 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    This is an overpayment — the extra becomes customer credit.
                  </ThemedText>
                ) : null}
              </>
            ) : null}
          </Card>
        ) : null}

        <DateField label="Date" value={date} onChange={setDate} />

        <FormInput
          label="Amount (Rs)"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />

        <FormInput
          label="Note (optional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g. cash"
          multiline
        />

        <View style={styles.actions}>
          <PrimaryButton label={editId ? 'Save Changes' : 'Save Payment'} onPress={handleSave} loading={saving} />
        </View>

        {editId !== null ? (
          <SecondaryButton label="Delete Payment" danger onPress={() => setConfirmDelete(true)} />
        ) : null}
      </ScrollView>

      <ConfirmationDialog
        visible={confirmDelete}
        title="Delete this payment?"
        message="This action will change the customer's outstanding balance and financial reports."
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  errorBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  outstandingCard: {
    gap: 8,
    marginBottom: 12,
  },
  outstandingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
});
