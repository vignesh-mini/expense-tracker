import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TextInputRef } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { useDialog } from '@/components/dialog';
import { PasswordField } from '@/components/PasswordField';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import { clearAuthError, requestPasswordReset, selectAuthError, selectAuthLoading, signIn } from '../authSlice';
import { AuthBackground } from '../components/AuthBackground';
import { AuthCard, DividerLink } from '../components/AuthCard';
import { AuthFooter } from '../components/AuthFooter';
import { AuthHeader } from '../components/AuthHeader';
import { loadRememberMe, saveRememberMe } from '../rememberMe';

// Typed screen props: `navigation.navigate('SignUp')` is checked at compile
// time, and `navigation.navigate('Signup')` (typo) is an error.
type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

interface FieldErrors {
  email?: string;
  password?: string;
}

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export function LoginScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  // Server-side state (request in flight? last error?) lives in Redux...
  const loading = useAppSelector(selectAuthLoading);
  const serverError = useAppSelector(selectAuthError);
  // ...while form inputs are LOCAL state: nobody else needs them.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  // The email field's "Next" key moves the focus here instead of closing the keyboard (audit M16).
  const passwordRef = useRef<TextInputRef>(null);

  // Restore the "remember me" choice and, if ticked, the last email.
  useEffect(() => {
    let active = true;
    loadRememberMe().then((saved) => {
      if (!active) return;
      setRemember(saved.remember);
      if (saved.remember && saved.email) setEmail(saved.email);
    });
    return () => {
      active = false; // ignore a late result after unmount
    };
  }, []);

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
    // Save the preference first; it is read on the next cold start.
    void saveRememberMe({ remember, email: remember ? email.trim() : '' });
    // We do not await here: the slice tracks loading/error and the auth
    // listener switches the navigator when the session appears.
    dispatch(signIn({ email, password }));
  }

  async function onForgotPassword() {
    const target = email.trim();
    if (!EMAIL_PATTERN.test(target)) {
      setErrors({ email: 'Enter your email above, then tap Forgot password' });
      return;
    }
    // Ask first: a reset email is an outward action the user should not trigger by a stray tap.
    const confirmed = await dialog.confirm({
      title: 'Reset your password?',
      message: `We will email a password reset link to ${target}.`,
      icon: 'key-outline',
      confirmLabel: 'Yes, send',
      cancelLabel: 'No',
    });
    if (!confirmed) return;
    try {
      await dispatch(requestPasswordReset(target)).unwrap();
      // Firebase answers the same for unknown emails, so the wording hedges.
      void dialog.alert('Check your inbox', `If an account exists for ${target}, a reset link is on its way.`, {
        icon: 'mail-open-outline',
      });
    } catch (error) {
      void dialog.alert('Could not send the email', String(error), { tone: 'danger' });
    }
  }

  function goToSignUp() {
    dispatch(clearAuthError());
    navigation.navigate('SignUp');
  }

  return (
    // No padding on the Screen: the background fills the whole page, the content pads itself.
    <Screen scroll padded={false}>
      <AuthBackground />
      <View style={styles.content}>
        <AuthHeader />

        <AuthCard title="Welcome back" subtitle="Sign in to keep tracking your spending.">
          <TextField
            leftIcon="mail-outline"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            placeholder="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            // "submit" keeps the keyboard up between the two fields; the default would dismiss it.
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            style={styles.input}
          />
          <PasswordField
            ref={passwordRef}
            leftIcon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            placeholder="Password"
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={onSubmit}
            style={styles.input}
          />

          <View style={styles.optionsRow}>
            <Checkbox checked={remember} onChange={setRemember} label="Remember me" />
            <Pressable onPress={onForgotPassword} hitSlop={6} accessibilityRole="button">
              <Text style={styles.forgot}>Forgot password?</Text>
            </Pressable>
          </View>

          {serverError ? <Text style={styles.serverError}>{serverError}</Text> : null}

          <Button title="Sign in" icon="arrow-forward" onPress={onSubmit} loading={loading} style={styles.button} />

          <DividerLink text="New here?" linkText="Create an account" onPress={goToSignUp} />
        </AuthCard>

        <AuthFooter />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // flexGrow so AuthFooter can pin its privacy line to the bottom of a tall screen.
  content: { flexGrow: 1, padding: spacing.md, paddingBottom: spacing.lg },
  input: {
    minHeight: 54,
    backgroundColor: colors.surfaceElevated,
    borderColor: 'transparent',
    borderRadius: radius.lg,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -spacing.xs,
    marginBottom: spacing.lg,
  },
  forgot: { color: colors.primaryLight, fontSize: typography.small, fontWeight: '700' },
  serverError: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
  },
  button: { borderRadius: radius.lg },
});
