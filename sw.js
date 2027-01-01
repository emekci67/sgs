// Çevrimdışı çalışma ve güvenli önbellek sürümleme.
//
// İki önbellek:
//  - Kabuk (sgs-kabuk-<SURUM>): index.html, main.dart.js, canvaskit, manifest… Önce ağ (tarayıcı önbelleğiyle
//    doğrulanır), ağ yoksa son indirilen kopya: yeni sürüm yayımlandığında karışık sürüm oluşmaz. Her sürümde yenilenir.
//  - İçerik (sgs-icerik): ders, deneme, çıkmış dönem, görsel, simge ve yazı tipi dosyaları (icerik_listesi.json'daki
//    her şey). Sürümler arasında korunur. Önce önbellek: kayıt, listedeki SHA-256 özetini tutuyorsa ağa gidilmez.
//    Ağdan gelen dosya özeti tutmazsa önbelleğe yazılmaz. Yeni sürüm etkinleşince listede olmayan ya da özeti değişen
//    kayıtlar silinir; değişmeyen dosyalar ("Tümünü indir" ile indirilenler dahil) yeniden indirilmez.
// Önbelleğe giren içerik dosyaları şifrelidir; çözme anahtarı sitede bulunmaz (etkinleştirme kodundan gelir).
//
// SURUM pubspec.yaml'daki sürümle aynı tutulur (test/iyilestirme_test.dart denetler).
const SURUM = '1.0.4+5';
const KABUK_ONBELLEK = 'sgs-kabuk-' + SURUM;

importScripts('onbellek_ortak.js');
const O = self.SgsOnbellek;

// Uygulama kabuğu kurulumda önceden indirilir: ilk açılıştan sonra internetsiz açılışta tarayıcı hata sayfası çıkmaz.
const KABUK = [
  './',
  'index.html',
  'flutter_bootstrap.js',
  'flutter.js',
  'main.dart.js',
  'manifest.json',
  'favicon.png',
  'version.json',
  'onbellek_ortak.js',
  'cevrimdisi.js',
  'dosya.js',
  O.LISTE,
  'assets/AssetManifest.bin',
  'assets/AssetManifest.bin.json',
  'assets/FontManifest.json',
  'assets/fonts/MaterialIcons-Regular.otf',
  'canvaskit/canvaskit.js',
  'canvaskit/canvaskit.wasm',
  'canvaskit/chromium/canvaskit.js',
  'canvaskit/chromium/canvaskit.wasm', 'tasinma.js'
];

const kapsam = () => self.registration.scope;

function koy(onbellek, istek, yanit) {
  // Depolama kotası dolarsa ya da tarayıcı reddederse uygulama çalışmaya devam eder.
  return onbellek.put(istek, yanit).catch((e) => console.warn('önbelleğe yazılamadı', istek.url || istek, e));
}

// İçerik listesi bu sürümün kabuk önbelleğinden okunur (service worker yeniden başlatılınca yeniden okunur).
let listeSozu = null;
function liste() {
  if (!listeSozu) {
    listeSozu = caches
      .open(KABUK_ONBELLEK)
      .then((c) => c.match(O.LISTE))
      .then((y) => y || fetch(O.LISTE, { cache: 'no-cache' }).then((n) => (n.ok ? n : null)))
      .then((y) => (y ? y.json() : null))
      .catch(() => null)
      .then((l) => {
        // Liste yoksa (eski derleme) bir dahaki istekte yeniden denenir; içerik o arada kabuk gibi (önce ağ) işlenir.
        if (!l) listeSozu = null;
        return l;
      });
  }
  return listeSozu;
}

self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(KABUK_ONBELLEK)
      // Tek tek indirilir: biri eksikse (ör. derlemede o dosya yoksa) kurulum yine tamamlanır.
      .then((c) =>
        Promise.allSettled(
          KABUK.map((yol) => fetch(new Request(yol, { cache: 'reload' })).then((y) => (y.ok ? koy(c, yol, y) : undefined)))
        )
      )
      .then(() => self.skipWaiting())
  )
);

// Eski kabuk önbellekleri ile 1.0.2'ye kadarki "sgs-<sürüm>" önbellekleri silinir; silinmeden önce içlerindeki,
// yeni listenin özetini tutan içerik dosyaları içerik önbelleğine taşınır (güncellemede yeniden indirme olmaz).
// Ardından içerik önbelleğinde listede olmayan ya da özeti değişen kayıtlar silinir.
async function etkinlestir() {
  const l = await liste();
  const adlar = await caches.keys();
  const eskiler = O.eskiOnbellekler(adlar, KABUK_ONBELLEK);
  if (l) {
    const icerik = await caches.open(O.ICERIK);
    const kayitli = await O.kayitlilar(icerik, kapsam());
    for (const ad of eskiler.filter((a) => !a.startsWith(O.KABUK_ONEKI))) {
      const eski = await caches.open(ad);
      for (const istek of await eski.keys()) {
        const y = O.yol(istek.url, kapsam());
        const h = O.beklenen(l, y);
        if (!h || kayitli.get(y) === h) continue;
        const yanit = await eski.match(istek);
        if (!yanit || !yanit.ok) continue;
        const tampon = await yanit.arrayBuffer();
        if ((await O.ozet(tampon)) !== h) continue;
        await koy(icerik, kapsam() + y, O.ozetliYanit(tampon, h, yanit.headers.get('Content-Type'), y));
        kayitli.set(y, h);
      }
    }
    for (const y of O.budanacaklar(kayitli, l)) await icerik.delete(kapsam() + y);
  }
  await Promise.all(eskiler.map((a) => caches.delete(a)));
  await self.clients.claim();
}

self.addEventListener('activate', (e) => e.waitUntil(etkinlestir()));

// Listedeki dosya: önce içerik önbelleği (özeti tutuyorsa), sonra ağ (özeti tutarsa önbelleğe yazılır). Ağ yoksa
// özeti tutmasa da (eski sürümün kopyası) önbellektekini verir: internetsizken hiç yoktan iyidir.
async function icerikVer(e, y, h) {
  const icerik = await caches.open(O.ICERIK);
  const anahtar = kapsam() + y;
  const kayitli = await icerik.match(anahtar);
  if (kayitli && kayitli.headers.get(O.OZET_BASLIGI) === h) return kayitli;
  try {
    const yanit = await fetch(e.request);
    if (yanit.ok) {
      const kopya = yanit.clone();
      e.waitUntil(
        kopya
          .arrayBuffer()
          .then(async (t) => {
            if ((await O.ozet(t)) === h) await koy(icerik, anahtar, O.ozetliYanit(t, h, kopya.headers.get('Content-Type'), y));
          })
          .catch(() => {})
      );
    }
    return yanit;
  } catch (hata) {
    if (kayitli) return kayitli;
    throw hata;
  }
}

// Kabuk ve listede olmayan her şey: önce ağ, ağ yoksa kabuk önbelleği.
function kabukVer(e) {
  const istek = e.request;
  return fetch(istek)
    .then((yanit) => {
      if (yanit.ok) {
        const kopya = yanit.clone();
        e.waitUntil(caches.open(KABUK_ONBELLEK).then((c) => koy(c, istek, kopya)));
      }
      return yanit;
    })
    .catch(() =>
      caches
        .open(KABUK_ONBELLEK)
        .then((c) => c.match(istek, { ignoreSearch: true }).then((y) => y || (istek.mode === 'navigate' ? c.match('index.html', { ignoreSearch: true }) : undefined)))
        .then((y) => y || Response.error())
    );
}

self.addEventListener('fetch', (e) => {
  const istek = e.request;
  if (istek.method !== 'GET' || new URL(istek.url).origin !== self.location.origin) return;
  // "Tümünü indir" (cevrimdisi.js) dosyayı kendisi doğrulayıp içerik önbelleğine yazar: istek doğrudan ağa gider.
  if (istek.headers.get(O.INDIR_BASLIGI)) return;
  const y = O.yol(istek.url, kapsam());
  if (y == null || y === O.LISTE || !y.startsWith('assets/assets/')) {
    e.respondWith(kabukVer(e));
    return;
  }
  e.respondWith(
    liste().then((l) => {
      const h = O.beklenen(l, y);
      return h ? icerikVer(e, y, h).catch(() => Response.error()) : kabukVer(e);
    })
  );
});
