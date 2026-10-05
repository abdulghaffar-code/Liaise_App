import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Card, ErrorState, FormInput, LoadingState, PrimaryButton, Screen } from '@/components/ui';
import { ThemedText } from '@/components/themed-text';
import { getCustomer, updateCustomer } from '@/db/repositories/customer-repository';
import { useAsyncData } from '@/hooks/use-app-data';
import { notifyDataChanged } from '@/stores/data-store';
import { parseCustomerForm } from '@/validation/schemas';

export default function CustomerFormScreen() {
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const id = Number(editId);
  const customer = useAsyncData(() => Number.isInteger(id) && id > 0 ? getCustomer(id) : Promise.resolve(null), [id]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!customer.data) return;
    const data = customer.data;
    queueMicrotask(() => {
      setName(data.name);
      setPhone(data.phone ?? '');
      setAddress(data.address ?? '');
      setNotes(data.notes ?? '');
    });
  }, [customer.data]);
  async function save() {
    if (saving || !customer.data) return;
    const parsed = parseCustomerForm({ name, phone, address, notes });
    if (!parsed.ok) { setError(parsed.message); return; }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateCustomer(id, { name: parsed.data.name, phone: parsed.data.phone ?? null, address: parsed.data.address ?? null, notes: parsed.data.notes ?? null });
      if (!updated) throw new Error('Customer not found');
      notifyDataChanged();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save customer');
      setSaving(false);
    }
  }
  return (
    <Screen>
      <Stack.Screen options={{ headerShown: true, title: 'Edit Customer' }} />
      {customer.loading ? <LoadingState /> : customer.error || !customer.data ? (
        <ErrorState message={customer.error ?? 'Customer not found'} onRetry={customer.reload} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card>
            {error ? <ThemedText themeColor="negative">{error}</ThemedText> : null}
            <FormInput label="Customer name" value={name} onChangeText={setName} editable={!saving} />
            <FormInput label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!saving} />
            <FormInput label="Address (optional)" value={address} onChangeText={setAddress} multiline editable={!saving} />
            <FormInput label="Note (optional)" value={notes} onChangeText={setNotes} multiline editable={!saving} />
          </Card>
          <PrimaryButton label="Save Changes" onPress={save} loading={saving} />
        </ScrollView>
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
