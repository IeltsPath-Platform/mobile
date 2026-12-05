// A `text-*` class that is not a size or alignment sets the colour. Tailwind orders colour utilities alphabetically,
// so a default `text-ink` would beat `text-accent` or `text-danger`; it is added only when no colour is given.
const TEXT_COLOR_CLASS = /(?:^|\s)text-(?!(?:(?:xs|sm|base|lg|\d?xl|left|center|right|justify)(?:\s|$)|\[\d))/;

export function textClassName(className?: string) {
  if (!className) return 'text-ink';
  return TEXT_COLOR_CLASS.test(className) ? className : `text-ink ${className}`;
}
