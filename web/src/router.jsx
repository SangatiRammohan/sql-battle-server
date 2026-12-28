import { useSyncExternalStore } from 'react';
const subs = new Set();
const tell = () => subs.forEach((f) => f());
window.addEventListener('popstate', tell);
export const go = (to, { replace } = {}) => { if (to !== location.pathname + location.search) history[replace ? 'replaceState' : 'pushState'](null, '', to); window.scrollTo(0, 0); tell(); };
export const usePath = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => location.pathname + location.search);
export function Link({ to, children, ...p }) {
  return <a href={to} {...p} onClick={(e) => { p.onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to); }}>{children}</a>;
}
