import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthScreen } from '@/components/AuthScreen';
import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { initDb } from '@/db/client';
import { SyncProvider, useAuth } from '@/sync/SyncProvider';

// Dark-only nav theme using our near-black base, so there's no white flash.
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.dark.background,
    card: Colors.dark.background,
    border: Colors.dark.border,
    text: Colors.dark.text,
    primary: Colors.dark.text,
  },
};

/**
 * Root layout. Everything is gated on the local database being ready (local-first)
 * and the Inter font being loaded.
 */
export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.dark.background }}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <StatusBar style="light" />
          <DbGate ready={fontsLoaded}>
            <SyncProvider>
              <AuthGate>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen
                    name="transaction/[id]"
                    options={{ presentation: 'modal', headerShown: false }}
                  />
                </Stack>
              </AuthGate>
            </SyncProvider>
          </DbGate>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Requires a signed-in account before the app is reachable. When sync isn't
 * configured (no Supabase keys) there's no auth backend to gate against, so we
 * fall through to the local-only app rather than locking everyone out.
 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { configured, initializing, session } = useAuth();

  if (!configured) return <>{children}</>;

  if (initializing) {
    return (
      <Centered>
        <ActivityIndicator color={Colors.dark.textSecondary} />
      </Centered>
    );
  }

  if (!session) return <AuthScreen />;

  return <>{children}</>;
}

function DbGate({ children, ready: fontsReady }: { children: React.ReactNode; ready: boolean }) {
  const [dbReady, setDbReady] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    initDb()
      .then(() => setDbReady(true))
      .catch((e) => {
        console.error('Database init failed', e);
        setError(e);
      });
  }, []);

  if (error) {
    return (
      <Centered>
        <ThemedText type="title">Couldn’t open your data</ThemedText>
        <ThemedText themeColor="textSecondary">
          {error instanceof Error ? error.message : String(error)}
        </ThemedText>
      </Centered>
    );
  }

  if (!dbReady || !fontsReady) {
    return (
      <Centered>
        <ActivityIndicator color={Colors.dark.textSecondary} />
      </Centered>
    );
  }

  return <>{children}</>;
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.two,
        padding: Spacing.four,
        backgroundColor: Colors.dark.background,
      }}>
      {children}
    </View>
  );
}
