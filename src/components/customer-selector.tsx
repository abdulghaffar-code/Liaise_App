import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { FormInput, PrimaryButton } from '@/components/ui';
import { useCustomerOptions } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import type { CustomerOption } from '@/hooks/use-app-data';
import { initialsOf } from '@/utils/format';

/**
 * CustomerSelector — searchable select for forms.
 * Selected value is shown as a read-only field; tapping opens a picker
 * modal with live search (spec §43).
 *
 * With `optional`, leaving nothing selected is valid — the caller decides what
 * to do with a null id (the entry form auto-creates the next "Customer N").
 */
export function CustomerSelector({
  label = 'Customer',
  selectedId,
  onSelect,
  error,
  optional = false,
  optionalHint,
}: {
  label?: string;
  selectedId: number | null;
  onSelect: (customer: CustomerOption) => void;
  error?: string;
  optional?: boolean;
  optionalHint?: string;
}) {
  const theme = useTheme();
  const { data: customers } = useCustomerOptions();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selected = useMemo(
    () => customers?.find((c) => c.id === selectedId) ?? null,
    [customers, selectedId],
  );

  const filtered = useMemo(() => {
    if (!customers) return [];
    const term = search.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter((c) => c.name.toLowerCase().includes(term));
  }, [customers, search]);

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.label}>
        {label}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={selected ? `Change customer (currently ${selected.name})` : 'Select customer'}
        onPress={() => setOpen(true)}
        style={[
          styles.selector,
          { borderColor: error ? theme.negative : theme.border, backgroundColor: theme.background },
        ]}>
        <ThemedText type={selected ? 'default' : 'small'} themeColor={selected ? 'text' : 'muted'}>
          {selected ? selected.name : optional ? 'No customer (auto)' : 'Select customer'}
        </ThemedText>
        <ThemedText type="small" themeColor="muted">
          ▾
        </ThemedText>
      </Pressable>
      {error ? (
        <ThemedText type="small" themeColor="negative" style={styles.error}>
          {error}
        </ThemedText>
      ) : optional && optionalHint && !selected ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.error}>
          {optionalHint}
        </ThemedText>
      ) : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={[styles.modalRoot, { backgroundColor: theme.background }]}>
          <View style={styles.modalHeader}>
            <ThemedText type="title">Select customer</ThemedText>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityLabel="Close">
              <ThemedText themeColor="primary" type="smallBold">
                Cancel
              </ThemedText>
            </Pressable>
          </View>
          <FormInput
            label="Search"
            value={search}
            onChangeText={setSearch}
            placeholder="Type a name…"
            autoCorrect={false}
          />
          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onSelect(item);
                  setOpen(false);
                  setSearch('');
                }}
                style={({ pressed }) => [
                  styles.customerRow,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: item.id === selectedId ? theme.primary : theme.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                  <ThemedText style={[styles.avatarText, { color: theme.primary }]}>
                    {initialsOf(item.name)}
                  </ThemedText>
                </View>
                <ThemedText type="default" style={styles.customerName} numberOfLines={1}>
                  {item.name}
                </ThemedText>
                {!item.isActive ? (
                  <ThemedText type="caption" themeColor="textSecondary">
                    archived
                  </ThemedText>
                ) : null}
              </Pressable>
            )}
            ListEmptyComponent={
              <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                No customers found. Create one from the Customers tab first.
              </ThemedText>
            }
          />
          <PrimaryButton label="Close" onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    marginBottom: 6,
  },
  selector: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  error: {
    marginTop: 4,
  },
  modalRoot: {
    flex: 1,
    padding: 20,
    paddingTop: 64,
    gap: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  list: {
    paddingBottom: 16,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 8,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '600',
  },
  customerName: {
    flex: 1,
  },
  emptyText: {
    textAlign: 'center',
    padding: 24,
  },
});
