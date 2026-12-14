import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, shadow } from '@/theme';
import { Gradient } from './Gradient';
import { PrimaryGradient } from './PrimaryGradient';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface IconTileProps {
  icon: IoniconName;
  /** the "selected" look from the design: glossy gradient square, white icon */
  active?: boolean;
  /** icon colour at rest; defaults to muted text */
  color?: string;
  /** side length of the square */
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The rounded-square icon tile from the Figma file. At rest it is a raised
 * dark square (a lit top edge plus a short drop shadow stand in for the
 * neumorphic blur). Active, it is the cyan-to-indigo gradient with a glow.
 *
 * One component used everywhere an icon sits in a box (category picker, list
 * rows, settings rows, auth badge, tab bar), so the app has ONE icon language.
 */
export function IconTile({
  icon,
  active = false,
  color = colors.textMuted,
  size = 48,
  iconSize = 22,
  style,
}: IconTileProps) {
  // Corner radius scales with the tile so a 64px badge and a 40px row icon look alike.
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.3) };

  if (active) {
    return (
      <PrimaryGradient style={[styles.base, box, styles.active, style]}>
        <Ionicons name={icon} size={iconSize} color={colors.white} />
      </PrimaryGradient>
    );
  }
  // At rest the tile carries the same sheen as a card (lesson 26), so icons sit on a lit surface.
  return (
    <Gradient tone="surface" style={[styles.base, box, styles.rest, style]}>
      <Ionicons name={icon} size={iconSize} color={color} />
    </Gradient>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  rest: {
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    ...shadow.raised,
  },
  active: { ...shadow.glow },
});
