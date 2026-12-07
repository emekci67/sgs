// Çevrimdışı çalışma: önce ağ (tarayıcı önbelleğiyle doğrulanır), ağ yoksa son indirilen kopya.
// Böylece yeni sürüm yayımlandığında karışık sürüm oluşmaz; internetsizken uygulama yine açılır.
// Önbelleğe giren içerik dosyaları şifrelidir; çözme anahtarı sitede bulunmaz (etkinleştirme kodundan gelir).
const ONBELLEK = 'sgs-v1';

self.addEventListener('install', () => self.skipWaiting());
// Önceki sürümlerin önbellekleri silinir (eski sürüm, içerik anahtarını uygulama dosyasında taşıyordu).
// Yalnızca bu uygulamanın (sgs- önekli) önbelleklerine dokunulur.
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((adlar) => Promise.all(adlar.filter((a) => a !== ONBELLEK && (a.startsWith('sgs-'))).map((a) => caches.delete(a))))
      .then(() => self.clients.claim())
  )
);

self.addEventListener('fetch', (e) => {
  const istek = e.request;
  if (istek.method !== 'GET' || new URL(istek.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(istek)
      .then((yanit) => {
        if (yanit.ok) {
          const kopya = yanit.clone();
          caches.open(ONBELLEK).then((c) => c.put(istek, kopya));
        }
        return yanit;
      })
      .catch(() => caches.match(istek, { ignoreSearch: true }).then((y) => y || Response.error()))
  );
});
