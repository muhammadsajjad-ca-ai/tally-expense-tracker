/**
 * Safe Service Worker registration helper.
 * Prevents "Failed to register a ServiceWorker ... sw.js" errors when running
 * in Vite dev mode or behind proxies that return HTML fallbacks for /sw.js.
 */
export async function registerTallySW(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  // Unregister stale/broken dev service workers cleanly when not in production
  if (!import.meta.env.PROD) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        await reg.unregister();
      }
    } catch {
      // Ignore cleanup failures in restricted iframes
    }
    return;
  }

  try {
    const swUrl = new URL('/sw.js', window.location.origin).toString();
    const probe = await fetch(swUrl, { method: 'GET', cache: 'no-store' });
    const contentType = probe.headers.get('content-type') ?? '';
    if (!probe.ok || !/(javascript|ecmascript)/i.test(contentType)) {
      return;
    }

    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    registration.addEventListener('updatefound', () => {
      const next = registration.installing;
      if (!next) return;
      next.addEventListener('statechange', () => {
        if (next.state === 'installed' && navigator.serviceWorker.controller) {
          // New version ready; skipWaiting activates on next reload
        }
      });
    });
  } catch {
    // Gracefully skip if browser/iframe blocks ServiceWorker registration
  }
}
