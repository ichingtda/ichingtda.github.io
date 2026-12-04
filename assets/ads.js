/* Reklam yükleyici
 * - Yayıncı kimliği <meta name="google-adsense-account"> etiketinden okunur.
 * - Kimlik henüz girilmemişse reklam alanları gizlenir. Önizleme için adrese ?reklam=onizleme ekleyin.
 * - data-ad-slot boşsa o alan kaldırılır (AdSense "Otomatik reklamlar" açıksa yerleşimi Google seçer).
 */
(function () {
  'use strict';
  var meta = document.querySelector('meta[name="google-adsense-account"]');
  var id = meta ? meta.getAttribute('content') || '' : '';
  var client = /^ca-pub-\d{10,}$/.test(id) ? id : null;
  var preview = /[?&]reklam=onizleme\b/.test(window.location.search);
  var slots = Array.prototype.slice.call(document.querySelectorAll('.ad-slot'));

  if (!client || preview) {
    slots.forEach(function (s) {
      if (preview) {
        s.classList.add('is-preview');
        s.innerHTML = '<span>Reklam alanı · ' + (s.getAttribute('data-slot-name') || '') + '</span>';
      } else {
        s.remove();
      }
    });
    return;
  }

  if (!document.querySelector('script[src*="adsbygoogle.js"]')) { // the tag normally sits in <head> already
    var sc = document.createElement('script');
    sc.async = true;
    sc.crossOrigin = 'anonymous';
    sc.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client;
    document.head.appendChild(sc);
  }

  slots.forEach(function (s) {
    var slotId = s.getAttribute('data-ad-slot');
    if (!slotId) { s.remove(); return; }
    s.innerHTML = '<div class="ad-label">Reklam</div>' +
      '<ins class="adsbygoogle" style="display:block" data-ad-client="' + client + '" data-ad-slot="' + slotId +
      '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (_e) { /* engelleyici olabilir */ }
  });
})();
