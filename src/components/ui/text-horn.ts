import type { ReactNode } from 'react';

// Vietnamese letters whose horn sticks out past the glyph's advance width.
const HORN_END = /[ơờớởỡợưừứửữựƠỜỚỞỠỢƯỪỨỬỮỰ]$/;

/**
 * Android clips text drawing to the measured line width, so a horn on the last
 * glyph of a line ("từ", "sổ từ") disappears. A trailing space gives it room.
 */
export function padTrailingHorn(children: ReactNode): ReactNode {
  if (typeof children === 'string') return HORN_END.test(children) ? `${children} ` : children;
  if (Array.isArray(children) && children.length > 0) {
    const last = children[children.length - 1];
    if (typeof last === 'string' && HORN_END.test(last)) return [...children.slice(0, -1), `${last} `];
  }
  return children;
}
