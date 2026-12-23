import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { fonts, colors, radius, spacing, typography } from '@/theme';
import { Button } from './Button';
import { currentStrings } from '@/i18n/locale';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * The one CLASS component in the app, because error boundaries have no hook
 * equivalent yet. When any screen below throws during render, React unmounts
 * the tree up to the nearest boundary and shows this instead of a blank
 * screen (release builds) or a red box (development).
 *
 * "Try again" clears the error so React re-renders the children; if the
 * cause was transient (a bad network reply, a race) the app recovers without
 * a restart. If it throws again, the boundary catches it again.
 *
 * Wrap once, high up (App.tsx), inside the providers so this screen can
 * still use the theme but outside the navigator so navigation errors are
 * caught too.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // In a shipped app this is where a crash reporter (Sentry, Crashlytics) would be called.
    console.warn('Unhandled render error', error, info.componentStack);
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    // A class component cannot call useT; it reads the language at render time instead (lesson 35).
    const t = currentStrings().errors;

    return (
      <View style={styles.wrapper}>
        <Text style={styles.title}>{t.crashTitle}</Text>
        <Text style={styles.message}>{t.crashMessage}</Text>
        {__DEV__ ? <Text style={styles.detail}>{String(this.state.error.message)}</Text> : null}
        <Button title={t.tryAgain} onPress={this.reset} style={styles.button} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  title: { fontSize: typography.title, fontWeight: '700', color: colors.text, textAlign: 'center' },
  message: { fontSize: typography.body, color: colors.textMuted, textAlign: 'center', lineHeight: 22 },
  detail: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    padding: spacing.sm,
    borderRadius: radius.sm,
    alignSelf: 'stretch',
  },
  button: { alignSelf: 'stretch', marginTop: spacing.sm },
});
