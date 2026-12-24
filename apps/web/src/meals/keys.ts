/** Whether a key goes to what has the focus, a field or a button, rather than to a shortcut. */
export function isTyping(event: KeyboardEvent): boolean {
  const target = event.target instanceof Element ? event.target : null;

  if (event.altKey || document.querySelector('dialog[open]')) {
    return true;
  }

  return Boolean(target?.closest('input, textarea, select, button, a, [contenteditable="true"]'));
}
