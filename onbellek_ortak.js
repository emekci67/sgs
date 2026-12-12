// Web önbelleğinin ortak kuralları: service worker (sw.js, importScripts), sayfa (cevrimdisi.js) ve Node testleri
// (test_web/onbellek_ortak.test.js) aynı işlevleri kullanır.
//
// İçerik listesi (icerik_listesi.json, araclar/web_liste.py): { surum, dosyalar: { "assets/assets/icerik/FM_B01.json":
// { b: bayt, h: sha256-hex } } }. İçerik dosyaları sürümler arasında korunan ICERIK önbelleğinde, her biri
// OZET_BASLIGI başlığıyla (dosyanın SHA-256 özeti) saklanır. Liste değişince özeti tutmayan kayıt silinir; aynı kalan
// dosya yeniden indirilmez.
(function (kok) {
  'use strict';

  const ICERIK = 'sgs-icerik';
  const KABUK_ONEKI = 'sgs-kabuk-';
  const OZET_BASLIGI = 'X-SGS-Ozet';
  const YOL_BASLIGI = 'X-SGS-Yol';
  const INDIR_BASLIGI = 'X-SGS-Indir';
  const LISTE = 'icerik_listesi.json';

  /** Mutlak adresi kapsama (ör. https://x.github.io/sgs/) göre yola çevirir; kapsam dışıysa null. */
  function yol(adres, kapsam) {
    if (typeof adres !== 'string' || !adres.startsWith(kapsam)) return null;
    const y = adres.slice(kapsam.length).split('#')[0].split('?')[0];
    try {
      return decodeURIComponent(y);
    } catch (_) {
      return null;
    }
  }

  /** Listedeki dosyanın beklenen özeti (listede yoksa null). */
  function beklenen(liste, y) {
    const d = liste && liste.dosyalar && y != null ? liste.dosyalar[y] : null;
    return d && typeof d.h === 'string' ? d.h : null;
  }

  /** Önbellekteki kayıtlardan (yol → özet) silinecekler: listede olmayan ya da özeti farklı olan. */
  function budanacaklar(kayitli, liste) {
    const sil = [];
    for (const [y, h] of kayitli) {
      if (beklenen(liste, y) !== h) sil.push(y);
    }
    return sil;
  }

  /** Listede olup önbellekte (doğru özetle) bulunmayan dosyalar, listedeki sırayla. */
  function eksikler(kayitli, liste) {
    const l = [];
    for (const [y, d] of Object.entries((liste && liste.dosyalar) || {})) {
      if (kayitli.get(y) !== d.h) l.push(y);
    }
    return l;
  }

  /** İndirme durumu: toplam ve inmiş dosya/bayt. */
  function durum(kayitli, liste) {
    let toplam = 0, inmis = 0, toplamBayt = 0, inmisBayt = 0;
    for (const [y, d] of Object.entries((liste && liste.dosyalar) || {})) {
      toplam++;
      toplamBayt += d.b || 0;
      if (kayitli.get(y) === d.h) {
        inmis++;
        inmisBayt += d.b || 0;
      }
    }
    return { toplam, inmis, toplamBayt, inmisBayt };
  }

  /** Eski sürüm önbelleklerinden silinecekler: kabuk önbellekleri (güncel hariç) ve 1.0.2'ye kadarki "sgs-<sürüm>". */
  function eskiOnbellekler(adlar, guncelKabuk) {
    return adlar.filter((a) => a.startsWith('sgs-') && a !== ICERIK && a !== guncelKabuk);
  }

  function hex(tampon) {
    return Array.from(new Uint8Array(tampon), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function ozet(tampon) {
    return hex(await kok.crypto.subtle.digest('SHA-256', tampon));
  }

  /** Önbelleğe konacak yanıt: gövde ve özgün içerik türü; özet ve yol başlıklarıyla. Yol başlıkta da tutulur:
   *  kendimiz kurduğumuz yanıtın Response.url'i önbellekten okunurken tarayıcıya göre boş gelebilir. */
  function ozetliYanit(tampon, h, tur, y) {
    const basliklar = { [OZET_BASLIGI]: h, [YOL_BASLIGI]: encodeURIComponent(y) };
    if (tur) basliklar['Content-Type'] = tur;
    return new Response(tampon, { status: 200, headers: basliklar });
  }

  /** ICERIK önbelleğindeki kayıtlar: yol → özet (tek matchAll çağrısı; gövdeler okunmaz). */
  async function kayitlilar(onbellek, kapsam) {
    const m = new Map();
    for (const y of await onbellek.matchAll()) {
      const h = y.headers.get(OZET_BASLIGI);
      const kodlu = y.headers.get(YOL_BASLIGI);
      let p = null;
      try {
        p = kodlu ? decodeURIComponent(kodlu) : yol(y.url, kapsam);
      } catch (_) {
        p = null;
      }
      if (p != null && h) m.set(p, h);
    }
    return m;
  }

  const api = { ICERIK, KABUK_ONEKI, OZET_BASLIGI, YOL_BASLIGI, INDIR_BASLIGI, LISTE, yol, beklenen, budanacaklar, eksikler, durum, eskiOnbellekler, hex, ozet, ozetliYanit, kayitlilar };
  kok.SgsOnbellek = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
