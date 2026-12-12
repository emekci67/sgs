// "Tüm dersleri ve denemeleri çevrimdışı indir" (Ayarlar > Çevrimdışı kullanım; lib/cevrimdisi_web.dart çağırır).
//
// icerik_listesi.json'daki dosyalardan içerik önbelleğinde (sgs-icerik) doğru özetle bulunmayanları indirir; her
// dosyanın SHA-256 özetini doğrulayıp sw.js'in kullandığı biçimde (onbellek_ortak.js: ozetliYanit) önbelleğe yazar.
// Yarıda kalırsa (iptal, ağ, uygulama kapandı) inen dosyalar önbellekte kalır: sonraki "İndir" kalanlardan sürer.
// İndirilen dosyalar şifrelidir; açmak için etkinleştirme gerekir.
(function (kok) {
  'use strict';

  const O = kok.SgsOnbellek;
  const ESZAMANLI = 6;
  const BILDIRIM_ARALIGI_MS = 150;
  let calisan = null; // { ac: AbortController }

  const taban = () => kok.document.baseURI;
  const destek = () => !!(O && kok.caches && kok.crypto && kok.crypto.subtle && kok.fetch);

  async function listeAl() {
    const y = await kok.fetch(new URL(O.LISTE, taban()).href, { cache: 'no-cache' });
    if (!y.ok) throw new Error('içerik listesi alınamadı: ' + y.status);
    return y.json();
  }

  async function depolama() {
    const s = kok.navigator && kok.navigator.storage;
    const d = { kota: null, kullanilan: null, kalici: false };
    try {
      if (s && s.estimate) {
        const e = await s.estimate();
        if (typeof e.quota === 'number') d.kota = e.quota;
        if (typeof e.usage === 'number') d.kullanilan = e.usage;
      }
    } catch (_) {}
    try {
      if (s && s.persisted) d.kalici = !!(await s.persisted());
    } catch (_) {}
    return d;
  }

  /** { destek, liste, toplam, inmis, toplamBayt, inmisBayt, kota, kullanilan, kalici, calisiyor } */
  async function durum() {
    if (!destek()) return { destek: false };
    let liste;
    try {
      liste = await listeAl();
    } catch (_) {
      return { destek: true, liste: false, calisiyor: !!calisan };
    }
    const kayitli = await O.kayitlilar(await kok.caches.open(O.ICERIK), taban());
    return Object.assign({ destek: true, liste: true, calisiyor: !!calisan }, O.durum(kayitli, liste), await depolama());
  }

  function kotaHatasi(e) {
    return !!e && (e.name === 'QuotaExceededError' || e.code === 22);
  }

  class Durdur extends Error {
    constructor(sonuc) {
      super(sonuc);
      this.sonuc = sonuc;
    }
  }

  /**
   * Eksik dosyaları indirir. ilerleme(durum) indirme sürerken aralıklarla çağrılır.
   * Döner: durum + { sonuc: 'tamam' | 'eksik' | 'iptal' | 'kota' | 'ag' | 'calisiyor' | 'destek', hatali, gereken? }
   */
  async function indir(ilerleme) {
    if (!destek()) return { destek: false, sonuc: 'destek' };
    if (calisan) return { destek: true, sonuc: 'calisiyor' };
    const ac = new AbortController();
    calisan = { ac };
    try {
      let liste;
      try {
        liste = await listeAl();
      } catch (_) {
        return Object.assign(await durum(), { sonuc: 'ag', hatali: 0 });
      }
      const onbellek = await kok.caches.open(O.ICERIK);
      const kayitli = await O.kayitlilar(onbellek, taban());
      const eksik = O.eksikler(kayitli, liste);
      const ozet = () => O.durum(kayitli, liste);

      // Yer yetmeyecekse baştan söylenir (tarayıcı tahmini verebiliyorsa).
      const d0 = await depolama();
      const gereken = eksik.reduce((t, y) => t + (liste.dosyalar[y].b || 0), 0);
      if (d0.kota != null && d0.kullanilan != null && d0.kota - d0.kullanilan < gereken) {
        return Object.assign({ destek: true, liste: true }, ozet(), d0, { sonuc: 'kota', hatali: 0, gereken });
      }
      // İndirilenleri tarayıcı yer açarken silmesin diye kalıcı depolama istenir (izin vermezse yine indirilir).
      try {
        if (kok.navigator.storage && kok.navigator.storage.persist && !d0.kalici) await kok.navigator.storage.persist();
      } catch (_) {}

      let son = 0;
      const bildir = (zorla) => {
        if (typeof ilerleme !== 'function') return;
        const simdi = Date.now();
        if (!zorla && simdi - son < BILDIRIM_ARALIGI_MS) return;
        son = simdi;
        try {
          ilerleme(Object.assign({ destek: true, liste: true, calisiyor: true }, ozet()));
        } catch (_) {}
      };

      let sira = 0, hatali = 0, durdur = null;
      async function bir(y) {
        const h = liste.dosyalar[y].h;
        const adres = new URL(y, taban()).href;
        for (let deneme = 0; deneme < 2; deneme++) {
          let yanit;
          try {
            yanit = await kok.fetch(adres, {
              cache: deneme === 0 ? 'no-cache' : 'reload',
              headers: { [O.INDIR_BASLIGI]: '1' },
              signal: ac.signal,
            });
          } catch (e) {
            if (ac.signal.aborted) throw new Durdur(durdur || 'iptal');
            if (deneme === 0) continue;
            throw new Durdur('ag');
          }
          if (!yanit.ok) {
            if (deneme === 0) continue;
            hatali++;
            return;
          }
          let tampon;
          try {
            tampon = await yanit.arrayBuffer();
          } catch (e) {
            if (ac.signal.aborted) throw new Durdur(durdur || 'iptal');
            if (deneme === 0) continue;
            throw new Durdur('ag');
          }
          // Yarım ya da eski (HTTP önbelleğinden) gelen dosya: bir kez önbelleği atlayarak yeniden istenir.
          if ((await O.ozet(tampon)) !== h) {
            if (deneme === 0) continue;
            hatali++;
            return;
          }
          if (ac.signal.aborted) throw new Durdur(durdur || 'iptal');
          try {
            await onbellek.put(adres, O.ozetliYanit(tampon, h, yanit.headers.get('Content-Type'), y));
          } catch (e) {
            throw new Durdur(kotaHatasi(e) ? 'kota' : 'hata');
          }
          kayitli.set(y, h);
          bildir(false);
          return;
        }
      }
      async function isci() {
        while (!durdur && sira < eksik.length) {
          const y = eksik[sira++];
          try {
            await bir(y);
          } catch (e) {
            if (!durdur) durdur = e instanceof Durdur ? e.sonuc : 'hata';
            ac.abort();
          }
        }
      }
      bildir(true);
      await Promise.all(Array.from({ length: Math.min(ESZAMANLI, eksik.length) }, isci));
      const sonuc = durdur || (hatali ? 'eksik' : 'tamam');
      return Object.assign({ destek: true, liste: true, calisiyor: false }, ozet(), await depolama(), { sonuc, hatali });
    } finally {
      calisan = null;
    }
  }

  function iptal() {
    if (calisan) calisan.ac.abort();
  }

  kok.sgsCevrimdisi = { durum, indir, iptal };
})(typeof window !== 'undefined' ? window : globalThis);
