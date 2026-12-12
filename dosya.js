// Yedek dosyası (.sgsbak) kaydetme ve açma (lib/dosya_web.dart çağırır).
//  kaydet(ad, metin) -> 'paylasildi' | 'indirildi' | 'vazgecildi'
//    iPhone, iPad ve Android'de paylaşma menüsü (iPhone: "Dosyalar'a Kaydet"); ana ekrandaki web uygulamasında
//    indirme bağlantısı uygulamadan çıkamayan bir önizleme açabildiği için. Diğerlerinde ve paylaşma
//    kullanılamazsa indirme.
//  ac() -> { metin } | { hata: 'buyuk' | 'okuma' } | null (vazgeçildi)
//    accept kısıtı konmaz: iOS bilinmeyen uzantılı (.sgsbak) dosyayı seçtirmez; içerik zaten doğrulanır.
(function (kok) {
  'use strict';

  const EN_BUYUK = 20 * 1024 * 1024;
  const TUR = 'application/octet-stream';

  function mobil() {
    const n = kok.navigator || {};
    const ua = n.userAgent || '';
    return /iPhone|iPad|iPod|Android/.test(ua) || (ua.indexOf('Macintosh') >= 0 && n.maxTouchPoints > 1);
  }

  function indir(ad, metin) {
    const d = kok.document;
    const adres = kok.URL.createObjectURL(new kok.Blob([metin], { type: TUR }));
    const a = d.createElement('a');
    a.href = adres;
    a.download = ad;
    a.rel = 'noopener';
    a.style.display = 'none';
    d.body.appendChild(a);
    a.click();
    a.remove();
    kok.setTimeout(() => kok.URL.revokeObjectURL(adres), 60000);
    return 'indirildi';
  }

  async function kaydet(ad, metin) {
    const n = kok.navigator;
    if (mobil() && n && n.share && n.canShare && typeof kok.File === 'function') {
      const dosya = new kok.File([metin], ad, { type: TUR });
      let olur = false;
      try {
        olur = n.canShare({ files: [dosya] });
      } catch (_) {}
      if (olur) {
        try {
          await n.share({ files: [dosya], title: ad });
          return 'paylasildi';
        } catch (e) {
          if (e && e.name === 'AbortError') return 'vazgecildi';
          // NotAllowedError (dokunuşun süresi doldu) vb.: indirmeye düşülür.
        }
      }
    }
    return indir(ad, metin);
  }

  function ac() {
    return new Promise((coz) => {
      const d = kok.document;
      const g = d.createElement('input');
      g.type = 'file';
      g.style.display = 'none';
      let bitti = false;
      const son = (v) => {
        if (bitti) return;
        bitti = true;
        g.remove();
        coz(v);
      };
      g.addEventListener('change', async () => {
        const f = g.files && g.files[0];
        if (!f) return son(null);
        if (f.size > EN_BUYUK) return son({ hata: 'buyuk' });
        try {
          son({ metin: await f.text() });
        } catch (_) {
          son({ hata: 'okuma' });
        }
      });
      g.addEventListener('cancel', () => son(null));
      d.body.appendChild(g);
      g.click();
    });
  }

  kok.sgsDosya = { kaydet, ac };
})(typeof window !== 'undefined' ? window : globalThis);
