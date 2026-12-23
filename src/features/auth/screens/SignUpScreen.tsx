import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TextInputRef } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { PasswordField } from '@/components/PasswordField';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing } from '@/theme';
import { clearAuthError, selectAuthError, selectAuthLoading, signUp } from '../authSlice';
import { AuthBackground } from '../components/AuthBackground';
import { AuthCard, DividerLink } from '../components/AuthCard';
import { AuthFooter } from '../components/AuthFooter';
import { AuthHeader } from '../components/AuthHeader';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'SignUp'>;

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
  confirm?: string;
}

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const MIN_PASSWORD_LENGTH = 6; // Firebase's own minimum

export function SignUpScreen({ navigation }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const loading = useAppSelector(selectAuthLoading);
  const serverError = useAppSelector(selectAuthError);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  // One ref per field after the first: each "Next" key focuses the field below (audit M16).
  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const confirmRef = useRef<TextInputRef>(null);

  function validate(): boolean {
    const next: FieldErrors = {};
    if (!displayName.trim()) next.displayName = t.auth.errors.name;
    if (!email.trim()) next.email = t.auth.errors.emailRequired;
    else if (!EMAIL_PATTERN.test(email.trim())) next.email = t.auth.errors.emailInvalid;
    if (password.length < MIN_PASSWORD_LENGTH) next.password = t.auth.errors.passwordShort(MIN_PASSWORD_LENGTH);
    if (confirm !== password) next.confirm = t.auth.errors.mismatch;
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function onSubmit() {
    if (!validate()) return;
    dispatch(signUp({ displayName, email, password }));
  }

  function goBack() {
    dispatch(clearAuthError());
    navigation.goBack();
  }

  return (
    <Screen scroll padded={false}>
      <AuthBackground />
      <View style={styles.content}>
        <AuthHeader />

        <AuthCard title={t.auth.createTitle} subtitle={t.auth.createSub}>
          <TextField
            leftIcon="person-outline"
            value={displayName}
            onChangeText={setDisplayName}
            error={errors.displayName}
            placeholder={t.auth.name}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            // "submit" keeps the keyboard up between fields; the default would dismiss it each time.
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
            style={styles.input}
          />
          <TextField
            ref={emailRef}
            leftIcon="mail-outline"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            placeholder={t.auth.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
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
            placeholder={t.auth.passwordMin(MIN_PASSWORD_LENGTH)}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => confirmRef.current?.focus()}
            style={styles.input}
          />
          <PasswordField
            ref={confirmRef}
            leftIcon="lock-closed-outline"
            value={confirm}
            onChangeText={setConfirm}
            error={errors.confirm}
            placeholder={t.auth.confirmPassword}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={onSubmit}
            style={styles.input}
          />

          {serverError ? <Text style={styles.serverError}>{serverError}</Text> : null}

          <Button
            title={t.auth.createTitle}
            icon="arrow-forward"
            onPress={onSubmit}
            loading={loading}
            style={styles.button}
          />

          <DividerLink text={t.auth.haveAccount} linkText={t.auth.signIn} onPress={goBack} />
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
  serverError: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
  },
  button: { borderRadius: radius.lg },
});
