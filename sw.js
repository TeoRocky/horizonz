/* HorizonZ offline support: the app opens without internet once it has been opened online.
   Pages: newest version from the network when online, saved copy when offline.
   Fonts and icons: saved copy first. Your art is never stored here (it lives in the app's own database). */
const VERSION = 'hz-2027-01-01d';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png?v=17efcd51', './icons/icon-512.png?v=ac5333e8', './icons/apple-touch-icon.png?v=ea8f320b', './icons/favicon-64.png?v=04868c77'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('hz-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const fromNetwork = async (req, cacheKey) => {
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(VERSION); c.put(cacheKey || req, res.clone()); }
  return res;
};
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // TideBoard lives in its own folder on the same website and looks after itself
  if (url.pathname.includes('/tideboard')) return;
  // the Windows installer is a plain download, never cached
  if (url.pathname.endsWith('.exe')) return;
  // the app page: network first, so updates arrive right away
  if (req.mode === 'navigate') {
    e.respondWith(fromNetwork(req, './index.html').catch(async () => (await caches.match('./index.html')) || (await caches.match('./')) || Response.error()));
    return;
  }
  // the update check always asks the website itself
  if (url.origin === self.location.origin && url.pathname.endsWith('/version.json')) return;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !font) return;
  // fonts, icons and other files: saved copy first, refreshed in the background
  e.respondWith(caches.match(req).then((hit) => {
    const net = fromNetwork(req).catch(() => hit);
    return hit || net;
  }));
});
