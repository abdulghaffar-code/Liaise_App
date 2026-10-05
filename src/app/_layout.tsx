import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { LogoLockup } from '@/components/logo';
import { ErrorState, LoadingState, Screen } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-app-data';

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.light.primary,
    background: Colors.light.background,
    card: Colors.light.backgroundElement,
    text: Colors.light.text,
    border: Colors.light.border,
  },
};

export default function RootLayout() {
  const db = useAsyncData(async () => {
    // ensureDatabaseReady runs migrations + seeds inside useAsyncData.
    return true;
  });

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="dark" />
      <Screen>
        {db.error ? (
          <ErrorState message={db.error} onRetry={db.reload} />
        ) : db.loading && !db.data ? (
          <View style={styles.boot}>
            <LogoLockup size={56} color={Colors.light.text} subtitleColor={Colors.light.textSecondary} />
            <LoadingState label="Preparing your ledger…" />
          </View>
        ) : (
          <Stack
            screenOptions={{
              headerShown: false,
              headerTintColor: Colors.light.text,
              headerTitleStyle: { fontWeight: '600' },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: Colors.light.background },
            }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="customer/[id]" />
            <Stack.Screen name="customer/form" />
            <Stack.Screen name="entry/form" />
            <Stack.Screen name="payment/form" />
            <Stack.Screen name="expense/form" />
            <Stack.Screen name="reports/daily" />
            <Stack.Screen name="reports/monthly" />
            <Stack.Screen name="reports/yearly" />
            <Stack.Screen name="reports/customer" />
            <Stack.Screen name="reports/expense-report" />
          </Stack>
        )}
      </Screen>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
