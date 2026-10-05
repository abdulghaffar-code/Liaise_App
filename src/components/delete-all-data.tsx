import { useRef, useState } from 'react';
import { Card, ConfirmationDialog, SecondaryButton, SectionHeader } from './ui';
import { ThemedText } from './themed-text';
import { deleteAllUserData } from '@/db/client';

export function DeleteAllData() {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef(false);

  async function removeAll() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      await deleteAllUserData();
      setMessage('All data deleted successfully.');
    } catch {
      setMessage('Could not delete data. Please try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <SectionHeader title="Manage data" />
      <Card>
        <ThemedText type="small" themeColor="textSecondary">
          Permanently delete all customers, entries, payments, expenses and custom categories on this device. Built-in expense categories will remain.
        </ThemedText>
        <SecondaryButton
          label={busy ? 'Deleting…' : 'Delete all data'}
          danger
          disabled={busy}
          onPress={() => setConfirming(true)}
        />
        {message ? <ThemedText type="small" accessibilityLiveRegion="polite">{message}</ThemedText> : null}
      </Card>
      <ConfirmationDialog
        visible={confirming}
        title="Delete all data?"
        message="All customers, entries, payments, expenses and custom categories on this device will be permanently deleted. This cannot be undone."
        confirmLabel="Delete all data"
        onCancel={() => setConfirming(false)}
        onConfirm={removeAll}
      />
    </>
  );
}
