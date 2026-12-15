export function cssVar(name: string): string {
  if (typeof window === 'undefined' || !document?.documentElement) return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
