import { useState } from 'react';
import { View } from 'react-native';

import { Font, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { signIn, signOut, signUp } from '@/sync/auth';
import { useAuth } from '@/sync/SyncProvider';
import { Button } from './Button';
import { Card } from './Card';
import { Input } from './Input';
import { ThemedText } from './themed-text';

/** Account / sync controls for the Settings screen. */
export function AccountCard() {
  const theme = useTheme();
  const { configured, session, email, syncing, lastSyncedAt, syncNow } = useAuth();
  const [em, setEm] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Sync not configured (no Supabase keys) — app is local-only.
  if (!configured) {
    return (
      <Card>
        <ThemedText style={{ fontFamily: Font.semibold, fontSize: 15 }}>Sync</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Cross-device sync isn’t set up yet. Add your Supabase URL and key (see SETUP_SYNC.md)
          to sign in and sync across devices. Everything works locally without it.
        </ThemedText>
      </Card>
    );
  }

  // Signed in.
  if (session) {
    return (
      <Card>
        <ThemedText style={{ fontFamily: Font.semibold, fontSize: 15 }}>Account</ThemedText>
        <ThemedText type="small">Signed in as {email}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {syncing
            ? 'Syncing…'
            : lastSyncedAt
              ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
              : 'Not synced yet'}
        </ThemedText>
        <View style={{ flexDirection: 'row', gap: Spacing.two }}>
          <View style={{ flex: 1 }}>
            <Button title="Sync now" variant="secondary" loading={syncing} onPress={syncNow} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
          </View>
        </View>
      </Card>
    );
  }

  // Signed out — sign in / create account.
  async function submit(mode: 'in' | 'up') {
    setBusy(true);
    setError(null);
    const { error: err } = await (mode === 'in' ? signIn : signUp)(em.trim(), pw);
    if (err) setError(err);
    setBusy(false);
  }

  return (
    <Card>
      <ThemedText style={{ fontFamily: Font.semibold, fontSize: 15 }}>Sign in to sync</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Sync your budget across your devices. Signing in replaces this device’s data with your
        account’s data.
      </ThemedText>
      <Input
        label="Email"
        value={em}
        onChangeText={setEm}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="you@example.com"
      />
      <Input
        label="Password"
        value={pw}
        onChangeText={setPw}
        secureTextEntry
        placeholder="••••••••"
      />
      {error && (
        <ThemedText type="small" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      )}
      <View style={{ flexDirection: 'row', gap: Spacing.two }}>
        <View style={{ flex: 1 }}>
          <Button title="Sign in" loading={busy} onPress={() => submit('in')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Create account"
            variant="secondary"
            loading={busy}
            onPress={() => submit('up')}
          />
        </View>
      </View>
    </Card>
  );
}
