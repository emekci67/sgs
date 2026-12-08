// Çevrimdışı çalışma: önce ağ (tarayıcı önbelleğiyle doğrulanır), ağ yoksa son indirilen kopya.
// Böylece yeni sürüm yayımlandığında karışık sürüm oluşmaz; internetsizken uygulama yine açılır.
// Önbelleğe giren içerik dosyaları şifrelidir; çözme anahtarı sitede bulunmaz (etkinleştirme kodundan gelir).
//
// SURUM pubspec.yaml'daki sürümle aynı tutulur (test/surum_test.dart denetler): her yayında önbellek adı değişir,
// eski sürümün önbelleği ve artık yayımlanmayan dosyaları etkinleştirmede silinir.
const SURUM = '1.0.2+3';
const ONBELLEK = 'sgs-' + SURUM;

// Uygulama kabuğu kurulumda önceden indirilir: ilk açılıştan sonra internetsiz açılışta tarayıcı hata sayfası çıkmaz.
// İçerik dosyaları (ders, deneme, görsel) açıldıkça önbelleğe girer; hiç açılmamış bir bölüm internetsiz açılmaz.
const KABUK = [
  './',
  'index.html',
  'flutter_bootstrap.js',
  'flutter.js',
  'main.dart.js',
  'manifest.json',
  'favicon.png',
  'version.json',
  'assets/AssetManifest.bin',
  'assets/AssetManifest.bin.json',
  'assets/FontManifest.json',
  'assets/fonts/MaterialIcons-Regular.otf',
  'canvaskit/canvaskit.js',
  'canvaskit/canvaskit.wasm',
  'canvaskit/chromium/canvaskit.js',
  'canvaskit/chromium/canvaskit.wasm',
];

function koy(onbellek, istek, yanit) {
  // Depolama kotası dolarsa ya da tarayıcı reddederse uygulama çalışmaya devam eder.
  return onbellek.put(istek, yanit).catch((e) => console.warn('önbelleğe yazılamadı', istek.url || istek, e));
}

self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(ONBELLEK)
      // Tek tek indirilir: biri eksikse (ör. derlemede o dosya yoksa) kurulum yine tamamlanır.
      .then((c) =>
        Promise.allSettled(
          KABUK.map((yol) =>
            fetch(new Request(yol, { cache: 'reload' })).then((y) => (y.ok ? koy(c, yol, y) : undefined))
          )
        )
      )
      .then(() => self.skipWaiting())
  )
);

// Önceki sürümlerin önbellekleri silinir. Yalnızca bu uygulamanın (sgs- önekli) önbelleklerine dokunulur.
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((adlar) => Promise.all(adlar.filter((a) => a !== ONBELLEK && a.startsWith('sgs-')).map((a) => caches.delete(a))))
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
          e.waitUntil(caches.open(ONBELLEK).then((c) => koy(c, istek, kopya)));
        }
        return yanit;
      })
      .catch(() =>
        caches
          .match(istek, { ignoreSearch: true })
          // Sayfa gezintisinde kayıtlı kopya yoksa uygulama kabuğu açılır.
          .then((y) => y || (istek.mode === 'navigate' ? caches.match('index.html', { ignoreSearch: true }) : undefined))
          .then((y) => y || Response.error())
      )
  );
});
