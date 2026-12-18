/**
 * Resolves relative service worker URL and scope from a document base URI.
 * Ensures subpath deployments (e.g. https://user.github.io/tally-expense-tracker/)
 * register ./sw.js with scope ./ instead of hitting the site root.
 */
export function resolveSwPaths(baseUri: string): {
  probeUrl: string;
  registerUrl: string;
  scope: string;
} {
  const cleanBase = baseUri.split('#')[0].split('?')[0];
  const dirBase = cleanBase.endsWith('/')
    ? cleanBase
    : cleanBase.slice(0, cleanBase.lastIndexOf('/') + 1);
  return {
    probeUrl: new URL('sw.js', dirBase).toString(),
    registerUrl: './sw.js',
    scope: './',
  };
}

/**
 * Safe Service Worker registration helper.
 * Prevents "Failed to register a ServiceWorker ... sw.js" errors when running
 * in Vite dev mode or behind proxies that return HTML fallbacks for sw.js.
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
    const { probeUrl, registerUrl, scope } = resolveSwPaths(document.baseURI || window.location.href);
    const probe = await fetch(probeUrl, { method: 'GET', cache: 'no-store' });
    const contentType = probe.headers.get('content-type') ?? '';
    if (!probe.ok || !/(javascript|ecmascript)/i.test(contentType)) {
      return;
    }

    const registration = await navigator.serviceWorker.register(registerUrl, { scope });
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
