import { Platform, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { textClassName } from '@/src/components/ui/text-class';
import { padTrailingHorn } from '@/src/components/ui/text-horn';
import { fonts } from '@/src/theme';

export type TextWeight = keyof typeof fonts;

export type TextProps = RNTextProps & {
  weight?: TextWeight;
  className?: string;
};

// Custom font files carry their own weight, so weight maps to fontFamily instead of fontWeight.
export function Text({ weight = 'regular', className, style, children, ...props }: TextProps) {
  return (
    <RNText
      className={textClassName(className)}
      style={[{ fontFamily: fonts[weight] }, style]}
      maxFontSizeMultiplier={1.6}
      {...props}
    >
      {Platform.OS === 'android' ? padTrailingHorn(children) : children}
    </RNText>
  );
}
