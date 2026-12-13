/* 全站导航 · 单文件注入
 * 用法：任意页面 <script src="/nav.js" defer></script>
 * 行为：固定顶栏；下滑隐藏、上滑显示；当前页/分区高亮；深浅色主题切换。
 */
(function () {
  var SITE_NAME = 'makeapp';
  // 部署在子路径（如 GitHub Pages 的 /makeapp-site/）时自动加前缀；绑自定义域名部署到根路径时自动为空
  var BASE = location.pathname.indexOf('/makeapp-site') === 0 ? '/makeapp-site' : '';
  var LINKS = [
    { href: BASE + '/focuscull/', label: 'FocusCull', id: 'focuscull' },
    { href: BASE + '/navilyrics/', label: 'NaviLyrics', id: 'navilyrics' },
    { href: BASE + '/#work', label: '经历', id: 'work' },
    { href: BASE + '/#projects', label: '项目', id: 'projects' },
    { href: BASE + '/#life', label: '生活', id: 'life' },
    { href: BASE + '/#about', label: '关于', id: 'about' },
  ];
  var THEME_KEY = 'makeapp-site-theme';
  var themable = true;

  /* ---------- 样式 ---------- */
  var css = [
    '.sk-nav{position:fixed;top:0;left:0;right:0;z-index:9990;height:64px;display:flex;align-items:center;justify-content:space-between;gap:16px;',
    'padding:0 max(var(--pad,24px), calc((100% - var(--max,1120px))/2));',
    'background:rgba(0,0,0,.78);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);',
    'border-bottom:1px solid rgba(255,255,255,.10);',
    'font-family:var(--sans,"Inter",ui-sans-serif,-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif);',
    'transform:translateY(0);transition:transform .28s ease,background-color .18s ease,border-color .18s ease;}',
    '[data-theme="light"] .sk-nav{background:rgba(255,255,255,.82);border-bottom:1px solid rgba(0,0,0,.10);}',
    '.sk-nav a{text-decoration:none;}',
    '.sk-brand{flex:none;display:flex;align-items:baseline;gap:10px;color:inherit;min-width:0;}',
    '.sk-brand b{font-size:15.5px;font-weight:700;letter-spacing:-0.01em;color:var(--text,#f5f5f7);white-space:nowrap;}',
    '.sk-brand:hover b{color:var(--accent,#2997ff);}',
    '.sk-links{flex:1;min-width:0;display:flex;align-items:center;gap:2px;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;}',
    '.sk-links::-webkit-scrollbar{display:none;}',
    '.sk-links a:first-child{margin-left:auto;}',
    '.sk-links a{flex:none;padding:8px 12px;border-radius:8px;font-size:14px;color:var(--muted,#d2d2d7);white-space:nowrap;transition:color .16s ease,background-color .16s ease;}',
    '.sk-links a:hover{color:var(--text,#f5f5f7);background:var(--fill,rgba(255,255,255,.06));}',
    '.sk-links a.on{color:var(--text,#f5f5f7);font-weight:600;background:var(--fill,rgba(255,255,255,.06));}',
    '.sk-theme{flex:none;width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;margin-left:4px;',
    'border:none;border-radius:50%;background:transparent;color:var(--muted,#d2d2d7);cursor:pointer;padding:0;transition:color .16s ease,background-color .16s ease;}',
    '.sk-theme svg{width:16px;height:16px;display:block;}',
    '.sk-theme:hover{background:var(--fill,rgba(255,255,255,.06));color:var(--text,#f5f5f7);}',
    '.sk-theme:focus-visible,.sk-links a:focus-visible,.sk-brand:focus-visible{outline:2px solid var(--accent,#2997ff);outline-offset:2px;border-radius:8px;}',
    '.sk-nav--hidden{transform:translateY(-100%);}',
    'body{padding-top:64px !important;}',
    '@media (max-width:640px){.sk-links a{padding:7px 7px;font-size:13px;}.sk-nav{padding:0 14px;gap:6px;}.sk-theme{margin-left:0;}}',
  ].join('');
  var styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ---------- DOM ---------- */
  var nav = document.createElement('header');
  nav.className = 'sk-nav';
  var path = location.pathname;
  var isHome = path === BASE + '/' || path === BASE + '/index.html' || (BASE === '' && (path === '/' || path === '/index.html'));
  var linksHtml = LINKS.map(function (l) {
    var href = (isHome && l.href.indexOf('#') !== -1) ? l.href.slice(l.href.indexOf('#')) : l.href;
    var isCurrentPage = l.href.indexOf('#') === -1 && path.indexOf(l.href) === 0;
    var attrs = isCurrentPage ? ' class="on" aria-current="page"' : '';
    return '<a href="' + href + '" data-nav-id="' + l.id + '"' + attrs + '>' + l.label + '</a>';
  }).join('');
  nav.innerHTML =
    '<a class="sk-brand" href="' + BASE + '/"><b>' + SITE_NAME + '</b></a>' +
    '<nav class="sk-links" aria-label="主导航">' + linksHtml + '</nav>' +
    (themable ? '<button class="sk-theme" type="button" aria-label="切换浅色或深色模式"></button>' : '');
  document.body.prepend(nav);

  /* ---------- 主题 ---------- */
  if (themable) {
    var root = document.documentElement;
    var btn = nav.querySelector('.sk-theme');
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    var ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    var ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    function resolve() { return saved === 'light' ? 'light' : 'dark'; }
    function apply(t) {
      root.dataset.theme = t;
      btn.innerHTML = t === 'dark' ? ICON_SUN : ICON_MOON;
      btn.setAttribute('aria-label', t === 'dark' ? '切换到浅色模式' : '切换到深色模式');
      btn.setAttribute('title', t === 'dark' ? '切换到浅色模式' : '切换到深色模式');
      btn.setAttribute('aria-pressed', String(t === 'light'));
    }
    apply(resolve());
    btn.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      saved = next;
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      apply(next);
    });
  }

  /* ---------- 首页分区滚动高亮 ---------- */
  if (isHome) {
    var sectionIds = ['work', 'projects', 'life', 'about'];
    var sections = sectionIds.map(function (id) {
      var el = document.getElementById(id);
      return el ? { id: id, band: el.closest('.band') || el } : null;
    }).filter(Boolean);
    var navLinks = {};
    sectionIds.forEach(function (id) {
      var a = nav.querySelector('a[data-nav-id="' + id + '"]');
      if (a) navLinks[id] = a;
    });
    function setActive(activeId) {
      sectionIds.forEach(function (id) {
        if (!navLinks[id]) return;
        navLinks[id].classList.toggle('on', id === activeId);
      });
    }
    function syncNavActive() {
      var mid = window.innerHeight * 0.42;
      var nearBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40;
      var current = null;
      if (nearBottom && sections.length) {
        current = sections[sections.length - 1].id;
      } else {
        sections.forEach(function (s) {
          if (s.band.getBoundingClientRect().top <= mid) current = s.id;
        });
      }
      setActive(current);
    }
    window.addEventListener('scroll', syncNavActive, { passive: true });
    syncNavActive();
  }

  /* ---------- 滚动隐藏/显示：下滑隐藏，上滑显示 ---------- */
  var lastY = window.scrollY;
  window.addEventListener('scroll', function () {
    var y = window.scrollY;
    if (y < 16 || y < lastY - 2) nav.classList.remove('sk-nav--hidden');
    else if (y > lastY + 4 && y > 56) nav.classList.add('sk-nav--hidden');
    lastY = y;
  }, { passive: true });
})();
