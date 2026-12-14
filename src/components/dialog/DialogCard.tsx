import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Button } from '../Button';
import { DISMISSED, type DialogAction, type DialogOptions, type DialogTone, type IoniconName } from './types';

/** What the provider can ask a mounted card to do from outside (Android back button). */
export interface DialogCardHandle {
  dismiss: () => void;
}

interface DialogCardProps extends DialogOptions {
  /** called AFTER the exit animation, with the tapped action's index or DISMISSED */
  onClose: (index: number) => void;
  /** React 19: `ref` is an ordinary prop on function components, no forwardRef needed */
  ref?: Ref<DialogCardHandle>;
}

/** Each tone is a colour, its 16% tint and a default Ionicon, all from the theme. */
const TONE: Record<DialogTone, { color: string; soft: string; icon: IoniconName }> = {
  info: { color: colors.primary, soft: colors.primarySoft, icon: 'information-circle' },
  success: { color: colors.success, soft: colors.successSoft, icon: 'checkmark-circle' },
  warning: { color: colors.warning, soft: colors.warningSoft, icon: 'warning' },
  danger: { color: colors.danger, soft: colors.dangerSoft, icon: 'alert-circle' },
};

const DEFAULT_ACTIONS: DialogAction[] = [{ label: 'OK' }];

/**
 * The dialog itself: a dimmed scrim and a card that springs up from slightly
 * below and slightly smaller, the way iOS and Material dialogs enter, but
 * drawn with OUR surface, border, icon tile and buttons.
 *
 * One Animated.Value, `progress`, drives everything: 0 is hidden, 1 is shown.
 * Enter is a spring (a little overshoot reads as "alive"); exit is a short
 * timing curve, because people want a dismissed dialog gone, not bouncing.
 * `useNativeDriver: true` moves both animations off the JS thread, so a
 * Firestore write finishing mid-animation cannot make the card stutter.
 *
 * The card never closes itself: every exit path (a button, the scrim, the
 * back button) runs the exit animation and THEN reports which action it was,
 * so the provider resolves its promise only after the dialog has left.
 */
export function DialogCard({
  title,
  message,
  tone = 'info',
  icon,
  actions = DEFAULT_ACTIONS,
  dismissable = true,
  onClose,
  ref,
}: DialogCardProps) {
  const palette = TONE[tone];
  // A lazy useState initializer: the Animated.Value is created once and never
  // replaced (the setter is never called). Reading a ref's .current during
  // render is what the React Compiler rules forbid; state is the sanctioned way
  // to keep one stable instance across renders.
  const [progress] = useState(() => new Animated.Value(0));
  const closing = useRef(false);

  useEffect(() => {
    Animated.spring(progress, { toValue: 1, stiffness: 260, damping: 20, mass: 0.8, useNativeDriver: true }).start();
  }, [progress]);

  function close(index: number) {
    if (closing.current) return; // a double tap must not resolve the promise twice
    closing.current = true;
    Animated.timing(progress, {
      toValue: 0,
      duration: 140,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => onClose(index));
  }

  // Lets the provider route the Android back button through the same exit
  // animation as a tap, instead of yanking the Modal away.
  useImperativeHandle(ref, () => ({
    dismiss: () => {
      if (dismissable) close(DISMISSED);
    },
  }));

  // A spring overshoots past 1; clamp the opacity so it never tries to be 1.05.
  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const cardStyle = {
    opacity,
    transform: [
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
    ],
  };
  // Two buttons sit side by side (Cancel | Confirm); three or more stack.
  const stacked = actions.length > 2;

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={dismissable ? () => close(DISMISSED) : undefined}
          accessibilityLabel="Close dialog"
        />
      </Animated.View>

      <Animated.View style={[styles.card, cardStyle]} accessibilityViewIsModal accessibilityRole="alert">
        {/* The icon halo: the 16% tint drawn twice (ring, then circle) gives
            a soft two-step glow using only theme tokens, no blur library. */}
        <View style={[styles.halo, { backgroundColor: palette.soft }]}>
          <View style={[styles.iconCircle, { backgroundColor: palette.soft, shadowColor: palette.color }]}>
            <Ionicons name={icon ?? palette.icon} size={30} color={palette.color} />
          </View>
        </View>

        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}

        <View style={[styles.actions, stacked ? styles.actionsStacked : styles.actionsRow]}>
          {actions.map((action, index) => (
            <Button
              key={`${index}-${action.label}`}
              title={action.label}
              variant={action.variant ?? (index === actions.length - 1 ? 'primary' : 'ghost')}
              onPress={() => close(index)}
              style={stacked ? undefined : styles.grow}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  scrim: { backgroundColor: colors.scrim },
  card: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopColor: colors.edgeHighlight, // the lit top edge, same trick as IconTile
    padding: spacing.lg,
    ...shadow.soft,
  },
  halo: {
    width: 84,
    height: 84,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.glow,
    elevation: 0, // Android would draw a grey blob through the translucent tint
  },
  title: { fontSize: typography.heading, fontWeight: '700', color: colors.text, textAlign: 'center' },
  message: {
    fontSize: typography.body,
    lineHeight: 23,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  actions: { width: '100%', marginTop: spacing.lg },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  actionsStacked: { gap: spacing.sm },
  grow: { flex: 1 },
});
