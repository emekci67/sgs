// Eski web adresindeki iste\u011fe ba\u011fl\u0131 ta\u015f\u0131nma duyurusu. Kaynak: C:\domain\katalog\duyuru\tasinma.js (hazirla.mjs uygulama bilgisini yazar).
// Kimseyi y\u00f6nlendirmez, uygulaman\u0131n kay\u0131tlar\u0131na dokunmaz, internete istek g\u00f6ndermez. Yaln\u0131z a\u00e7\u0131l\u0131\u015fta \u00e7\u0131kar; s\u0131nav\u0131n ortas\u0131nda belirmez.
(function () {
  'use strict';
  var U = {"id":"sgs","ad":"SGS S\u0131nav\u0131","yeni":"https://sgs.vergirotasi.com/","yedek":"Ayarlar \u2192 Yedek al","yukle":"Ayarlar \u2192 Yede\u011fi geri y\u00fckle"};
  if (/(^|\.)vergirotasi\.com$/.test(location.hostname)) return; // yeni adreste g\u00f6sterilmez
  var ANAHTAR = 'tasinma-duyurusu.' + U.id, GUN = 864e5;
  function oku() { try { return localStorage.getItem(ANAHTAR); } catch (_) { return null; } }
  function yaz(d) { try { localStorage.setItem(ANAHTAR, d); } catch (_) {} }
  var k = oku();
  if (k === 'kapali' || (k && Date.now() < +k)) return;

  // Uygulama ekran\u0131 gelmeden ya da kendi a\u00e7\u0131l\u0131\u015f, kurulum ve g\u00fcncelleme kutular\u0131 a\u00e7\u0131kken beklenir.
  var KUTULAR = ['splash', 'acilis', 'sgs-yukleniyor', 'ios-kur', 'ios-ekle', 'guncelle', 'yeni-surum'];
  function gorunur(id) { var e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; }
  function hazir() {
    if (KUTULAR.some(gorunur)) return false;
    var a = document.getElementById('app');
    return a ? !!a.firstElementChild && !a.querySelector('.loading') : !!document.querySelector('flutter-view, flt-glass-pane');
  }
  var bas = Date.now(), uygun = 0;
  var bekci = setInterval(function () {
    if (Date.now() - bas > 45000) return clearInterval(bekci); // ge\u00e7 kald\u0131ysa araya girmez, sonraki a\u00e7\u0131l\u0131\u015fta dener
    uygun = hazir() ? uygun + 1 : 0;
    if (uygun >= 4) { clearInterval(bekci); goster(); }
  }, 500);

  function el(ad, stil, metin) { var e = document.createElement(ad); e.style.cssText = stil; if (metin) e.textContent = metin; return e; }
  function dugme(metin, dolu, is) {
    var b = el('button', 'min-height:44px;padding:8px 16px;border-radius:12px;font-family:inherit;font-size:15px;font-weight:600;line-height:1.2;cursor:pointer;touch-action:manipulation;' +
      (dolu ? 'border:0;background:#14315f;color:#fff' : 'border:1px solid #b9c3d6;background:#fff;color:#14315f'), metin);
    b.type = 'button'; b.onclick = is; return b;
  }
  function goster() {
    var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var kisa = U.yeni.replace(/^https:\/\/|\/$/g, '');
    var kart = el('section', 'position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));margin:0 auto;max-width:460px;box-sizing:border-box;' +
      'max-height:calc(100% - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom));overflow-y:auto;z-index:99980;background:#fff;color:#14213d;border-radius:16px;' +
      'box-shadow:0 8px 30px rgba(0,0,0,.4);padding:14px 16px;font:15px/1.45 -apple-system,system-ui,"Segoe UI",Roboto,sans-serif;text-align:left;user-select:text;-webkit-user-select:text');
    kart.id = 'tasinma-duyurusu';
    kart.setAttribute('aria-label', 'Yeni adres duyurusu');
    // Klavye ve dokunma olaylar\u0131 alttaki uygulamaya ge\u00e7mez.
    ['keydown', 'keyup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'wheel'].forEach(function (o) {
      kart.addEventListener(o, function (e) { e.stopPropagation(); }, { passive: true });
    });
    var SATIR = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:12px';
    kart.append(el('strong', 'display:block;font-size:17px;line-height:1.3', U.ad + ' yeni adresinde'));
    var ozet = el('p', 'margin:4px 0 0', 'Yeni adres: ' + kisa + '. \u0130sterseniz burada \u00e7al\u0131\u015fmay\u0131 s\u00fcrd\u00fcrebilirsiniz; kay\u0131tlar\u0131n\u0131z yerinde durur.');
    var alt = el('div', SATIR);
    function sonra() { yaz(String(Date.now() + 7 * GUN)); kart.remove(); }
    alt.append(dugme('Nas\u0131l ge\u00e7erim?', true, ayrinti), dugme('Daha sonra', false, sonra));
    kart.append(ozet, alt);

    function ayrinti() {
      var adimlar = ['Burada yedek al\u0131n: ' + U.yedek + '.'];
      adimlar.push(ios ? kisa + ' adresini Safari\u2019de a\u00e7\u0131n, Payla\u015f \u2192 Ana Ekrana Ekle ile ekleyin. Uygulamay\u0131 yeni simgeden a\u00e7\u0131n.' : 'Yeni adresi a\u00e7\u0131n.');
      adimlar.push('Yeni adreste etkinle\u015ftirme kodu isteyin. Buradan ge\u00e7ti\u011finizi belirtin: yeni kod \u00fccretsizdir, biti\u015f tarihiniz de\u011fi\u015fmez.');
      adimlar.push('Kodu girdikten sonra yede\u011finizi y\u00fckleyin: ' + U.yukle + '.');
      var ol = el('ol', 'margin:10px 0 0;padding-left:22px');
      adimlar.forEach(function (a) { ol.append(el('li', 'margin:0 0 6px', a)); });
      var not = el('p', 'margin:8px 0 0', '\u0130lerlemenizi yeni adreste g\u00f6rmeden buradaki kay\u0131tlar\u0131n\u0131z\u0131 silmeyin.');
      var bag = el('a', 'display:inline-flex;align-items:center;box-sizing:border-box;min-height:44px;padding:8px 16px;border-radius:12px;background:#14315f;color:#fff;font-weight:600;text-decoration:none', 'Yeni adresi a\u00e7');
      bag.href = U.yeni; bag.target = '_blank'; bag.rel = 'noopener noreferrer';
      var d = el('div', SATIR);
      d.append(bag, dugme('Daha sonra', false, sonra), dugme('Bir daha g\u00f6sterme', false, function () { yaz('kapali'); kart.remove(); }));
      alt.remove(); kart.append(ol, not, d); kart.scrollTop = 0; bag.focus({ preventScroll: true });
    }
    document.body.append(kart);
  }
})();
