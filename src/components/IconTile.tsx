import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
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
  /**
   * A translucent fill behind the icon instead of the raised sheen (design
   * refresh, lesson 26): list rows pass the category colour at low alpha so
   * every row carries its colour without shouting.
   */
  tint?: string;
  /** side length of the square */
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The rounded-square icon tile from the Figma file. At rest it is a raised
 * dark square with the card sheen (a lit top edge plus a short drop shadow
 * stand in for the neumorphic blur). Active, it is the cyan-to-indigo
 * gradient with a glow. Tinted, it is a soft wash of one colour.
 *
 * One component used everywhere an icon sits in a box (category picker, list
 * rows, settings rows, auth badge, tab bar), so the app has ONE icon language.
 */
export function IconTile({
  icon,
  active = false,
  color = colors.textMuted,
  tint,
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
  if (tint) {
    return (
      <View style={[styles.base, box, { backgroundColor: tint }, style]}>
        <Ionicons name={icon} size={iconSize} color={color} />
      </View>
    );
  }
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
