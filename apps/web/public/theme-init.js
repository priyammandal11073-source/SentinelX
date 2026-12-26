(function () {
  try {
    var t = localStorage.getItem('sentinelx_theme') === 'light' ? 'light' : 'dark';
    var r = document.documentElement;
    r.classList.toggle('dark', t === 'dark');
    r.setAttribute('data-theme', t);
  } catch (e) {}

  try {
    var p = window.location.pathname;
    if ((p === '/' || p === '') && document.head) {
      var link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.type = 'image/webp';
      link.href = '/scenes/scene-01-hero.webp';
      document.head.appendChild(link);
    }
  } catch (e) {}
})();
