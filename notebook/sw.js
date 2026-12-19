// SUNNY 聯絡本（iPad）離線快取
//   網頁本體（index.html）：有網路先抓最新版（3 秒內），沒網路才用快取 → 改版立刻生效
//   其他檔案（底圖、圖示、課表）：先用快取馬上開，背景更新
const CACHE = 'sunnybook-v11';
const FILES = ['./', 'index.html', 'bg.png', 'layout.json', 'schedule.json', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // Firebase 等外部連線不經過快取
  const isPage = e.request.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html');
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, isPage ? { cache: 'no-store' } : {}).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (isPage) {
      const timeout = new Promise(r => setTimeout(() => r(null), 3000));
      const fresh = await Promise.race([net, timeout]);
      if (fresh) return fresh;
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || new Response('離線中，請先在有網路時打開一次', { status: 503 });
    }
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('離線中，這個檔案還沒存到 iPad', { status: 503 });
  }));
});
