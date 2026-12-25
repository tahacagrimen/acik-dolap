// Etiketteki QR (#k=) ve paylaşılan tasarım (#p=) hep dilin ana sayfasını gösterir; planlayıcıya aktarılır.
// Kök adres Türkçedir: ziyaretçi başka bir dil seçmişse o dilin ana sayfasına geçilir.
(function () {
  var s = document.currentScript.dataset, d = null;
  if (s.dil === 'tr') try { d = localStorage.getItem('acik-dolap:dil'); } catch (e) { /* depo kapalı */ }
  function go() { if (/^#[kp]=/.test(location.hash)) location.replace('./' + s.planla + location.hash); }
  if (/^(en|de|fr|es|it)$/.test(d || '')) location.replace('./' + d + '/' + location.hash); else { go(); addEventListener('hashchange', go); }
})();
