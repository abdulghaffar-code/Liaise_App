import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import { ThemedText } from '@/components/themed-text';
import { BrandColors } from '@/constants/theme';

/** The custom pink Lace logo supplied by the app owner. */
export function LogoMark({ size = 40, radius = 0 }: { size?: number; radius?: number }) {
  return (
    <Image
      source={require('../../assets/images/lace-logo.png')}
      style={{ width: size, height: size, borderRadius: radius }}
      contentFit="contain"
      accessibilityLabel="Lace logo"
    />
  );
}
/** Mark + wordmark, used on the splash/loading and dashboard hero. */
export function LogoLockup({
  size = 44,
  color = BrandColors.onDark,
  subtitleColor,
  subtitle = 'Shop Ledger',
  showSubtitle = true,
}: {
  size?: number;
  color?: string;
  subtitleColor?: string;
  subtitle?: string;
  showSubtitle?: boolean;
}) {
  return (
    <View style={styles.lockup}>
      <LogoMark size={size} />
      <View style={styles.lockupText}>
        <ThemedText style={[styles.wordmark, { color }]}>Lace</ThemedText>
        {showSubtitle ? (
          <ThemedText style={[styles.tagline, { color: subtitleColor ?? color }]}>{subtitle}</ThemedText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lockupText: {
    gap: 1,
  },
  wordmark: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  tagline: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    opacity: 0.8,
  },
});
