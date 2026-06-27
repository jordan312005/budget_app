import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Font, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { signIn, signUp } from '@/sync/auth';
import { Button } from './Button';
import { Input } from './Input';
import { ThemedText } from './themed-text';

/**
 * Full-screen sign-in / create-account gate. Shown by the root layout whenever
 * sync is configured but no one is signed in, so the app can't be used without
 * an account. The actual app mounts only once a session exists.
 */
export function AuthScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [em, setEm] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    setNotice(null);
    const email = em.trim();
    if (mode === 'up') {
      const { error: err, needsConfirmation } = await signUp(email, pw);
      if (err) setError(err);
      else if (needsConfirmation) {
        setNotice(`We sent a confirmation link to ${email}. Confirm it, then sign in.`);
        setMode('in');
      }
      // If no error and no confirmation needed, a session is issued and the gate
      // swaps this screen out automatically — nothing else to do here.
    } else {
      const { error: err } = await signIn(email, pw);
      if (err) setError(err);
    }
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: Spacing.four,
          paddingTop: insets.top + Spacing.four,
          paddingBottom: insets.bottom + Spacing.four,
        }}
        keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: MaxContentWidth / 1.7, gap: Spacing.three }}>
          <View style={{ gap: Spacing.one, marginBottom: Spacing.two }}>
            <ThemedText type="eyebrow">Budget</ThemedText>
            <ThemedText type="title">
              {mode === 'in' ? 'Sign in' : 'Create your account'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {mode === 'in'
                ? 'Sign in to access your budget. It syncs securely across your devices.'
                : 'Create an account to start budgeting. Your data syncs across your devices.'}
            </ThemedText>
          </View>

          <Input
            label="Email"
            value={em}
            onChangeText={setEm}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@example.com"
          />
          <Input
            label="Password"
            value={pw}
            onChangeText={setPw}
            secureTextEntry
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            placeholder="••••••••"
            onSubmitEditing={() => void submit()}
            returnKeyType="go"
          />

          {error && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {error}
            </ThemedText>
          )}
          {notice && (
            <ThemedText type="small" style={{ color: theme.success }}>
              {notice}
            </ThemedText>
          )}

          <Button
            title={mode === 'in' ? 'Sign in' : 'Create account'}
            loading={busy}
            onPress={() => void submit()}
          />

          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: Spacing.one }}>
            <ThemedText type="small" themeColor="textSecondary">
              {mode === 'in' ? 'New here?' : 'Already have an account?'}
            </ThemedText>
            <ThemedText
              type="small"
              onPress={() => {
                setMode((m) => (m === 'in' ? 'up' : 'in'));
                setError(null);
                setNotice(null);
              }}
              style={{ color: theme.text, fontFamily: Font.semibold }}>
              {mode === 'in' ? 'Create an account' : 'Sign in'}
            </ThemedText>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
