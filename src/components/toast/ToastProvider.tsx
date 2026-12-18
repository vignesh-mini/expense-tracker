import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { colors, layout, radius, shadow, spacing, tints, type TintName } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface ToastInput {
  /** one short line: "Expense added · ₹140" */
  title: string;
  /** optional second line */
  detail?: string;
  icon?: IoniconName;
  /** a tint pair from the theme; mint reads as "done" */
  tint?: TintName;
  /** how long it stays, in ms */
  duration?: number;
}

interface ToastApi {
  show: (toast: ToastInput) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** How long a toast stays when the caller does not say. */
const DEFAULT_DURATION = 2400;

/**
 * A toast (lesson 32): one quiet line that confirms a save and goes away by
 * itself. The audit's first-time-user list put it first: after "Save" the
 * sheet simply closed, and on a slow connection nothing said whether the
 * expense existed. A dialog would be too much (it needs a tap); the in-app
 * bell is for things worth keeping. A toast is for "that worked".
 *
 * Mounted once in App.tsx, like the DialogProvider, so it floats above every
 * screen and survives the navigation that usually follows a save. It shows
 * one toast at a time; a new one replaces the old, which is what you want
 * when a user adds three entries in a row.
 *
 * The wrapper never catches touches (`pointerEvents="box-none"`), so the
 * screen underneath stays usable while the toast is up.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastInput & { key: number }) | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((input: ToastInput) => {
    setToast({ ...input, key: Date.now() });
  }, []);

  // Fade in when a toast arrives; schedule the fade out. Keyed on `toast.key`
  // so a repeated identical toast still restarts the clock.
  useEffect(() => {
    if (!toast) return;
    if (timer.current) clearTimeout(timer.current);
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setToast((current) => (current?.key === toast.key ? null : current));
      });
    }, toast.duration ?? DEFAULT_DURATION);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [toast, opacity]);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? <ToastView toast={toast} opacity={opacity} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, opacity }: { toast: ToastInput; opacity: Animated.Value }) {
  const insets = useSafeAreaInsets();
  const tint = tints[toast.tint ?? 'mint'];
  return (
    <View style={[styles.host, { bottom: insets.bottom + layout.navHeight + spacing.md }]} pointerEvents="box-none">
      <Animated.View
        style={[styles.toast, { opacity }]}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        pointerEvents="none"
      >
        <View style={[styles.icon, { backgroundColor: tint.fill }]}>
          <Ionicons name={toast.icon ?? 'checkmark'} size={16} color={tint.text} />
        </View>
        <View style={styles.body}>
          <Text style={styles.title} numberOfLines={1}>
            {toast.title}
          </Text>
          {toast.detail ? (
            <Text style={styles.detail} numberOfLines={1}>
              {toast.detail}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

/** `const toast = useToast(); toast.show({ title: 'Saved' })`. Throws outside the provider, on purpose. */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>');
  return api;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    maxWidth: '88%',
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  icon: { width: 28, height: 28, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  body: { flexShrink: 1 },
  title: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  detail: { fontSize: 12, fontWeight: '500', color: colors.textMuted },
});
