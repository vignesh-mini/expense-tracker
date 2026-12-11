import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, typography } from '@/theme';
import { clearAuthError, selectAuthError, selectAuthLoading, signIn } from '../authSlice';

// Typed screen props: `navigation.navigate('SignUp')` is checked at compile
// time, and `navigation.navigate('Signup')` (typo) is an error.
// Metro bundles the image and hands us a numeric asset id; relative because assets/ sits outside src/.
const LOGO = require('../../../../assets/logo.png');

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

interface FieldErrors {
  email?: string;
  password?: string;
}

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export function LoginScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  // Server-side state (request in flight? last error?) lives in Redux...
  const loading = useAppSelector(selectAuthLoading);
  const serverError = useAppSelector(selectAuthError);
  // ...while form inputs are LOCAL state: nobody else needs them.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  function validate(): boolean {
    const next: FieldErrors = {};
    if (!email.trim()) next.email = 'Email is required';
    else if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid email address';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function onSubmit() {
    if (!validate()) return;
    // We do not await here: the slice tracks loading/error and the auth
    // listener switches the navigator when the session appears.
    dispatch(signIn({ email, password }));
  }

  function goToSignUp() {
    dispatch(clearAuthError());
    navigation.navigate('SignUp');
  }

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Image source={LOGO} style={styles.logo} accessibilityLabel="Kanaku Vazhaku logo" />
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to keep tracking your spending.</Text>
      </View>

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        placeholder="Your password"
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
      />

      {serverError ? <Text style={styles.serverError}>{serverError}</Text> : null}

      <Button title="Sign in" onPress={onSubmit} loading={loading} />

      <Pressable onPress={goToSignUp} style={styles.link} hitSlop={8}>
        <Text style={styles.linkText}>
          New here? <Text style={styles.linkStrong}>Create an account</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: spacing.xl, marginBottom: spacing.lg },
  logo: { width: 72, height: 72, borderRadius: 20, marginBottom: spacing.md },
  title: { fontSize: typography.title, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: typography.body, color: colors.textMuted, marginTop: spacing.xs },
  serverError: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  link: { alignItems: 'center', marginTop: spacing.lg },
  linkText: { color: colors.textMuted, fontSize: typography.body },
  linkStrong: { color: colors.primary, fontWeight: '600' },
});
