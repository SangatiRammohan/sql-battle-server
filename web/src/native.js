import { go } from './router.jsx';
// Things only the Android app has: back button, vibration, the phone's share sheet.
export const native = !!window.Capacitor?.isNativePlatform?.();
// Opened from the Home Screen icon, so it already runs like an app
export const installed = native || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const buzz = (pattern) => { if (native) navigator.vibrate?.(pattern); };

export async function share(text, url) {
  if (native) { const { Share } = await import('@capacitor/share'); await Share.share({ title: 'SQL battle', text, url }); return true; }
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'SQL battle', text, url }); return true; }
  await navigator.clipboard.writeText(url); return false; // false: the link was copied instead
}
export async function startNative() {
  if (!native) return;
  document.documentElement.classList.add('native');
  const [{ App }, { SplashScreen }] = await Promise.all([import('@capacitor/app'), import('@capacitor/splash-screen')]);
  App.addListener('backButton', ({ canGoBack }) => {
    const open = document.querySelector('dialog[open]');
    if (open) open.dispatchEvent(new Event('cancel', { cancelable: true }));
    else if (document.documentElement.classList.contains('in-battle')) window.dispatchEvent(new Event('app-back')); // asks before leaving a battle
    else if (location.pathname === '/') App.minimizeApp();
    else if (canGoBack) history.back(); else go('/');
  });
  requestAnimationFrame(() => setTimeout(() => SplashScreen.hide({ fadeOutDuration: 250 }), 120));
}
