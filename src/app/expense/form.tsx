import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { DateField } from '@/components/date-field';
import {
  ConfirmationDialog,
  ErrorState,
  FormInput,
  LoadingState,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SelectInput,
} from '@/components/ui';
import { createCategory, getExpense } from '@/db/repositories/expense-repository';
import { removeExpense, saveEditedExpense, saveNewExpense } from '@/services/expense-service';
import { notifyDataChanged } from '@/stores/data-store';
import { useExpenseCategories } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { todayISO } from '@/utils/dates';
import { formatAmount } from '@/utils/money';
import { parseExpenseForm } from '@/validation/schemas';

export default function ExpenseFormScreen() {
  const params = useLocalSearchParams<{ editId?: string }>();
  const editId = params.editId ? Number(params.editId) : null;
  const categories = useExpenseCategories();
  const theme = useTheme();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(editId === null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState<string | undefined>();
  const [savingCategory, setSavingCategory] = useState(false);

  async function handleAddCategory() {
    if (savingCategory) return;
    const name = categoryName.trim();
    if (!name) {
      setCategoryError('Enter a category name');
      return;
    }
    setCategoryError(undefined);
    setSavingCategory(true);
    try {
      const existing = categories.data?.find((category) => category.name.toLowerCase() === name.toLowerCase());
      const category = existing ?? await createCategory(name);
      setCategoryId(category.id);
      setAddingCategory(false);
      setCategoryName('');
      notifyDataChanged();
    } catch (error) {
      setCategoryError(error instanceof Error ? error.message : 'Could not add category');
    } finally {
      setSavingCategory(false);
    }
  }

  useEffect(() => {
    if (editId === null) return;
    let alive = true;
    getExpense(editId)
      .then((expense) => {
        if (!alive) return;
        if (!expense) {
          setFormError('Expense not found');
          setLoaded(true);
          return;
        }
        queueMicrotask(() => {
          setTitle(expense.title);
          setAmount(formatAmount(expense.amount).replace(/,/g, ''));
          setCategoryId(expense.categoryId);
          setDate(expense.expenseDate);
          setNotes(expense.notes ?? '');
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

  // Default category once list arrives (new expenses only).
  useEffect(() => {
    if (editId === null && categoryId === null && categories.data && categories.data.length > 0) {
      const other = categories.data.find((c) => c.name === 'Other');
      const id = other ? other.id : categories.data[0].id;
      queueMicrotask(() => setCategoryId(id));
    }
  }, [categories.data, editId, categoryId]);

  async function handleSave() {
    if (saving || addingCategory || savingCategory) return;
    setFormError(null);

    const parsed = parseExpenseForm({ title, amount, categoryId, date, notes });
    if (!parsed.ok) {
      setFormError(parsed.message);
      return;
    }

    setSaving(true);
    try {
      if (editId !== null) {
        await saveEditedExpense(editId, parsed.data);
      } else {
        await saveNewExpense(parsed.data);
      }
      notifyDataChanged();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not save expense');
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (editId === null) return;
    try {
      await removeExpense(editId);
      notifyDataChanged();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Could not delete expense');
    }
  }

  if (!loaded || (categories.loading && !categories.data)) return <LoadingState />;
  if (categories.error) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: true, title: editId ? 'Edit Expense' : 'Add Expense' }} />
        <ErrorState message={categories.error} onRetry={categories.reload} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: editId ? 'Edit Expense' : 'Add Expense',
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

        <FormInput
          label="Title (optional)"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Van rent"
          autoCorrect
        />

        <FormInput
          label="Amount (Rs)"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />

        <SelectInput
          label="Category"
          options={[
            { label: '+ Add custom category', value: -1 },
            ...(categories.data ?? []).map((c) => ({ label: c.name, value: c.id })),
          ]}
          value={categoryId}
          onChange={(value) => {
            if (savingCategory) return;
            setCategoryError(undefined);
            if (value === -1) {
              setAddingCategory(true);
            } else {
              setCategoryId(value);
              setAddingCategory(false);
              setCategoryName('');
            }
          }}
          placeholder="Select category"
          error={formError?.includes('category') ? formError : undefined}
        />

        {addingCategory ? (
          <View>
            <FormInput
              label="Custom category name"
              value={categoryName}
              onChangeText={setCategoryName}
              placeholder="e.g. Office supplies"
              error={categoryError}
              editable={!savingCategory}
            />
            <PrimaryButton label="Add category" onPress={handleAddCategory} loading={savingCategory} />
            <SecondaryButton
              label="Cancel"
              onPress={() => {
                if (savingCategory) return;
                setAddingCategory(false);
                setCategoryName('');
                setCategoryError(undefined);
              }}
            />
          </View>
        ) : null}

        <DateField label="Date" value={date} onChange={setDate} />

        <FormInput label="Note (optional)" value={notes} onChangeText={setNotes} multiline />

        <View style={styles.actions}>
          <PrimaryButton label={editId ? 'Save Changes' : 'Save Expense'} onPress={handleSave} loading={saving} disabled={addingCategory || savingCategory} />
        </View>

        {editId !== null ? (
          <SecondaryButton label="Delete Expense" danger onPress={() => setConfirmDelete(true)} />
        ) : null}
      </ScrollView>

      <ConfirmationDialog
        visible={confirmDelete}
        title="Delete this expense?"
        message="This action will change financial totals across the dashboard and reports."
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
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
});
