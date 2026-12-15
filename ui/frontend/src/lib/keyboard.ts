export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'textarea' || tag === 'select') return true;
  if (tag === 'input') {
    const type = (target as HTMLInputElement).type;
    return type === 'text' || type === 'number' || type === 'search' || type === 'email' || type === 'password';
  }
  return target.isContentEditable;
}
