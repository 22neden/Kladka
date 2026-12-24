import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { icons, strokeFor, type IconName } from '../icons';
import { C } from '../theme';

/** The only place where icons are drawn. They are decorative: the label belongs to the button or the text beside. */
export function Icon({ name, size = 20, color = C.text, solid = false }: { name: IconName; size?: number; color?: string; solid?: boolean }) {
  const shape = icons[name];
  const width = strokeFor(size);
  const line = { stroke: color, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }} aria-hidden accessible={false} importantForAccessibility="no-hide-descendants">
    {solid && typeof shape.solid === 'string' ? <Path d={shape.solid} fill={color} fillRule="evenodd" />
      : shape.line ? <Path d={shape.line} {...line} strokeWidth={width} fill={solid && shape.solid ? color : 'none'} /> : null}
    {shape.dots ? <Path d={shape.dots} {...line} strokeWidth={width + 0.6} /> : null}
  </Svg>;
}
