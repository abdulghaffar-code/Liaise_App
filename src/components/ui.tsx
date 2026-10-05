/**
 * Reusable UI primitives for the ledger app.
 * All colors/radii/elevation come from the design system so screens stay
 * visually consistent. Screens should compose these instead of raw Views.
 */

import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text as RNText,
  TextInput,
  type TextInputProps,
  View,
  type ViewProps,
} from 'react-native';
import { Link, type Href } from 'expo-router';

import { AlertGlyph, LedgerGlyph, PlusGlyph } from '@/components/icons';
import { BorderRadius, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatCurrency } from '@/utils/money';

/* ------------------------------------------------------------------ */
/* Screen + Section                                                    */
/* ------------------------------------------------------------------ */

export function Screen({ style, ...rest }: ViewProps) {
  return <ThemedView style={[styles.screen, style]} {...rest} />;
}

export function Card({ style, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, { borderColor: theme.border }, Shadows.card, style]}
      {...rest}
    />
  );
}

export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <ThemedText type="caption" themeColor="textSecondary">
        {title}
      </ThemedText>
      {action}
    </View>
  );
}

/** Circular add button used in every screen header (never clips on small phones). */
export function HeaderAddButton({ href, label }: { href: Href; label: string }) {
  const theme = useTheme();
  // `Link asChild` clones its child through Radix's Slot, which needs a plain
  // object style: a function style collapses to `{}` (losing the circle) and an
  // array style throws in dev. So flatten to one object and drive the press
  // feedback from state instead of the render-prop form.
  const [pressed, setPressed] = useState(false);
  const buttonStyle = StyleSheet.flatten([
    styles.headerButton,
    {
      backgroundColor: theme.primarySoft,
      borderColor: theme.primaryBorder,
      opacity: pressed ? 0.7 : 1,
    },
  ]);
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={10}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={buttonStyle}>
        <View style={styles.headerButtonGlyph} pointerEvents="none">
          <PlusGlyph color={theme.primary} size={20} />
        </View>
      </Pressable>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Money text                                                          */
/* ------------------------------------------------------------------ */

export function MoneyText({
  paisa,
  sign,
  size = 'medium',
  bold = false,
}: {
  paisa: number;
  /** 'auto' colors negatives red/positives green; 'plain' is neutral. */
  sign?: 'auto' | 'plain';
  size?: 'large' | 'medium' | 'small';
  /** Amounts read as plain figures by default; opt in per call site. */
  bold?: boolean;
}) {
  const theme = useTheme();
  const text =
    size === 'large'
      ? styles.moneyLarge
      : size === 'small'
        ? styles.moneySmall
        : styles.moneyMedium;
  const color =
    sign === 'auto' ? (paisa < 0 ? theme.negative : paisa > 0 ? theme.positive : theme.text) : theme.text;
  return (
    <RNText style={[text, { color }, !bold && styles.moneyPlain]}>
      {formatCurrency(paisa)}
    </RNText>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed ? theme.primaryPressed : theme.primary,
          opacity: isDisabled ? 0.5 : 1,
        },
      ]}>
      {loading ? (
        <ActivityIndicator color={theme.primaryText} />
      ) : (
        <RNText style={[styles.buttonLabel, { color: theme.primaryText }]}>{label}</RNText>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        styles.secondaryButton,
        {
          backgroundColor: danger ? theme.negativeSoft : theme.primarySoft,
          borderColor: danger ? theme.negative : theme.primaryBorder,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}>
      <RNText style={[styles.buttonLabel, { color: danger ? theme.negative : theme.primary }]}>
        {label}
      </RNText>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Form inputs                                                         */
/* ------------------------------------------------------------------ */

export function FormInput({
  label,
  error,
  ...inputProps
}: TextInputProps & { label: string; error?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.formField}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.formLabel}>
        {label}
      </ThemedText>
      <TextInput
        placeholderTextColor={theme.muted}
        style={[
          styles.input,
          { backgroundColor: theme.background, borderColor: error ? theme.negative : theme.border, color: theme.text },
        ]}
        {...inputProps}
      />
      {error ? (
        <ThemedText type="small" themeColor="negative" style={styles.formError}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* SelectInput                                                         */
/* ------------------------------------------------------------------ */

export interface SelectOption {
  label: string;
  value: number;
}

/**
 * Dropdown styled to match FormInput, for short fixed lists (category,
 * payment mode, ...) that don't warrant a separate screen.
 *
 * The list expands inline rather than opening a modal, so it stays inside the
 * form's scroll view and needs no extra navigation.
 */
export function SelectInput({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select an option',
  error,
  emptyText = 'Nothing to choose yet',
}: {
  label: string;
  options: SelectOption[];
  /** null shows the placeholder. */
  value: number | null;
  onChange: (value: number) => void;
  placeholder?: string;
  error?: string;
  emptyText?: string;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value) ?? null;

  return (
    <View style={styles.formField}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.formLabel}>
        {label}
      </ThemedText>

      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        accessibilityHint="Opens a list of options"
        onPress={() => setOpen((o) => !o)}
        style={[
          styles.input,
          styles.selectTrigger,
          {
            backgroundColor: theme.background,
            borderColor: error ? theme.negative : theme.border,
          },
        ]}>
        <ThemedText
          type={selected ? 'default' : 'small'}
          themeColor={selected ? 'text' : 'muted'}
          style={styles.selectValue}
          numberOfLines={1}>
          {selected ? selected.label : placeholder}
        </ThemedText>
        <ThemedText type="small" themeColor="muted">
          {open ? '▲' : '▼'}
        </ThemedText>
      </Pressable>

      {open ? (
        options.length === 0 ? (
          <View style={[styles.selectMenu, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.selectEmpty}>
              {emptyText}
            </ThemedText>
          </View>
        ) : (
          <View
            style={[styles.selectMenu, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            {options.map((option) => {
              const active = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.selectOption,
                    {
                      backgroundColor: active ? theme.primarySoft : pressed ? theme.backgroundSunken : 'transparent',
                    },
                  ]}>
                  <ThemedText
                    type="small"
                    themeColor={active ? 'primary' : 'text'}
                    style={active ? { fontWeight: '600' } : undefined}
                    numberOfLines={1}>
                    {option.label}
                  </ThemedText>
                  {active ? (
                    <ThemedText type="small" themeColor="primary">
                      ✓
                    </ThemedText>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )
      ) : null}

      {error ? (
        <ThemedText type="small" themeColor="negative" style={styles.formError}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* States                                                              */
/* ------------------------------------------------------------------ */

export function EmptyState({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.stateContainer}>
      <View style={[styles.stateBadge, { backgroundColor: theme.primarySoft }]}>
        <LedgerGlyph color={theme.primary} size={26} />
      </View>
      <ThemedText type="subtitle" style={styles.stateTitle}>
        {title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.stateMessage}>
        {message}
      </ThemedText>
      {action}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const theme = useTheme();
  return (
    <View style={styles.stateContainer}>
      <View style={[styles.stateBadge, { backgroundColor: theme.negativeSoft }]}>
        <AlertGlyph color={theme.negative} size={26} />
      </View>
      <ThemedText type="subtitle" themeColor="negative">
        Something went wrong
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.stateMessage}>
        {message}
      </ThemedText>
      {onRetry ? <SecondaryButton label="Try again" onPress={onRetry} /> : null}
    </View>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.stateContainer}>
      <ActivityIndicator size="large" color={theme.primary} />
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Confirmation dialog                                                 */
/* ------------------------------------------------------------------ */

export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}>
        <ThemedView type="backgroundElement" style={styles.modalCard}>
          <ThemedText type="subtitle">{title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.modalMessage}>
            {message}
          </ThemedText>
          <View style={styles.modalActions}>
            <SecondaryButton label={cancelLabel} onPress={onCancel} />
            <View style={styles.modalGap} />
            <SecondaryButton
              label={confirmLabel}
              danger={destructive}
              onPress={() => {
                onCancel();
                onConfirm();
              }}
            />
          </View>
        </ThemedView>
      </View>
    </Modal>
  );
}

/** Convenience wrapper over Alert for destructive confirmations. */
export function confirmDestructive(title: string, message: string, onConfirm: () => void) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}

/* ------------------------------------------------------------------ */
/* Transaction row                                                     */
/* ------------------------------------------------------------------ */

export function TransactionRow({
  title,
  subtitle,
  dateLabel,
  amountMinor,
  amountSign,
  onPress,
  initials,
  trailing,
}: {
  title: string;
  subtitle?: string | null;
  dateLabel: string;
  amountMinor: number;
  amountSign: 'auto' | 'plain';
  onPress?: () => void;
  /** Optional avatar initials shown before the title. */
  initials?: string;
  trailing?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} disabled={!onPress}>
      <View
        style={[
          styles.txRow,
          { borderColor: theme.border, backgroundColor: theme.backgroundElement },
        ]}>
        {initials ? (
          <View style={[styles.txAvatar, { backgroundColor: theme.primarySoft }]}>
            <RNText style={[styles.txAvatarText, { color: theme.primary }]}>{initials}</RNText>
          </View>
        ) : null}
        <View style={styles.txMain}>
          <ThemedText type="default" numberOfLines={1} style={styles.txTitle}>
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
        <View style={styles.txRight}>
          <MoneyText paisa={amountMinor} sign={amountSign} size="small" />
          <ThemedText type="caption" themeColor="textSecondary">
            {dateLabel}
          </ThemedText>
        </View>
        {trailing}
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Summary card                                                        */
/* ------------------------------------------------------------------ */

export function SummaryCard({
  label,
  paisa,
  variant = 'neutral',
  sign,
  value,
}: {
  label: string;
  paisa?: number;
  variant?: 'neutral' | 'primary' | 'positive' | 'negative';
  sign?: 'auto' | 'plain';
  /** Optional display override (e.g. entry counts instead of money). */
  value?: string;
}) {
  const theme = useTheme();
  const bg =
    variant === 'primary'
      ? theme.primary
      : variant === 'positive'
        ? theme.positive
        : variant === 'negative'
          ? theme.negative
          : undefined;
  return (
    <View
      style={[
        styles.summaryCard,
        { borderColor: theme.border },
        bg ? { backgroundColor: bg, borderColor: bg } : { backgroundColor: theme.backgroundElement },
      ]}>
      <ThemedText
        type="caption"
        themeColor={bg ? undefined : 'textSecondary'}
        style={bg ? { color: 'rgba(255,255,255,0.85)' } : undefined}>
        {label}
      </ThemedText>
      <RNText style={[styles.summaryAmount, { color: bg ? theme.primaryText : theme.text }]}>
        {value ?? formatCurrency(paisa ?? 0)}
      </RNText>
      {sign === 'auto' && !bg ? (
        <View style={styles.signDotContainer}>
          <View
            style={[
              styles.signDot,
              { backgroundColor: (paisa ?? 0) < 0 ? theme.negative : theme.positive },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Filter bar                                                          */
/* ------------------------------------------------------------------ */

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <View style={styles.filterBar}>{children}</View>;
}

export function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.primary : theme.backgroundElement,
          borderColor: active ? theme.primary : theme.border,
        },
      ]}>
      <RNText style={{ color: active ? theme.primaryText : theme.textSecondary, fontSize: 13, fontWeight: '600' }}>
        {label}
      </RNText>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  card: {
    borderRadius: BorderRadius.card,
    padding: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.three,
    marginBottom: Spacing.two,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    // Nudges the circle away from the screen edge; the header's own right
    // padding is tighter on web than on native.
    marginRight: 6,
  },
  headerButtonGlyph: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moneyLarge: {
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  moneyMedium: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  moneySmall: {
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  moneyPlain: {
    fontWeight: '400',
  },
  button: {
    borderRadius: BorderRadius.button,
    paddingVertical: 14,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  formField: {
    marginBottom: Spacing.three,
  },
  formLabel: {
    marginBottom: 6,
  },
  formError: {
    marginTop: Spacing.one,
  },
  input: {
    borderWidth: 1,
    borderRadius: BorderRadius.input,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 50,
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  selectValue: {
    flex: 1,
  },
  selectMenu: {
    borderWidth: 1,
    borderRadius: BorderRadius.input,
    marginTop: 6,
    overflow: 'hidden',
    paddingVertical: 4,
  },
  selectOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
  },
  selectEmpty: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
  },
  stateContainer: {
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.five,
  },
  stateBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  stateTitle: {
    textAlign: 'center',
  },
  stateMessage: {
    textAlign: 'center',
    marginBottom: Spacing.two,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: BorderRadius.card,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  modalMessage: {
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: Spacing.two,
  },
  modalGap: {
    width: Spacing.two,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: BorderRadius.card,
    marginBottom: Spacing.two,
    gap: Spacing.two,
  },
  txAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txAvatarText: {
    fontSize: 14,
    fontWeight: '600',
  },
  txMain: {
    flex: 1,
    gap: 2,
  },
  txTitle: {
    fontWeight: '600',
  },
  txRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  summaryCard: {
    borderRadius: BorderRadius.card,
    padding: Spacing.three,
    gap: Spacing.one,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 92,
    flexGrow: 1,
    flexBasis: '47%',
  },
  summaryAmount: {
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  signDotContainer: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
  },
  signDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  chip: {
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
});
