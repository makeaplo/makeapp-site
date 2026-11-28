/* 页面动效：分层错落渐入 + 分幕阻尼惯性 + 右侧幕进度点 + 真机聚焦缩放 + 卡片追光/3D 倾斜 + 滚动进度条 + 数字弹射 + 终端光标
 * 全部尊重 prefers-reduced-motion
 */
(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var doc = document;
  var hasBands = !!doc.querySelector('.page-bands');
  if (hasBands) doc.documentElement.classList.add('has-bands');

  /* ---------- ⓪ 宽屏右侧极简分幕进度指示点（点击平滑跳幕，自适应首页与子页） ---------- */
  (function chapterDots() {
    if (!hasBands) return;
    var isHomeBands = !!doc.getElementById('work');
    var defs = isHomeBands
      ? [
          { id: 'hero', label: '概览' },
          { id: 'work', label: '人生经历' },
          { id: 'projects', label: '个人项目' },
          { id: 'life', label: '工作之外' },
          { id: 'about', label: '我怎么做事' },
        ]
      : [
          { id: 'hero', label: '概览与实机界面' },
          { id: 'why', label: '为什么需要它' },
          { id: 'features', label: '核心细节' },
          { id: 'story', label: '背后的想法' },
        ];
    var targets = defs.map(function (t) {
      var el = doc.getElementById(t.id);
      return el ? { el: el, band: el.closest('.band') || el, label: t.label } : null;
    }).filter(Boolean);
    if (targets.length < 2) return;

    var nav = doc.createElement('nav');
    nav.className = 'chapter-dots';
    nav.setAttribute('aria-label', '页面章节导航');
    var btns = targets.map(function (t, idx) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'chapter-dot' + (idx === 0 ? ' on' : '');
      b.setAttribute('aria-label', '跳到：' + t.label);
      b.setAttribute('title', t.label);
      b.addEventListener('click', function () {
        var block = (isHomeBands || idx === 0) ? 'start' : 'center';
        t.band.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: block });
      });
      nav.appendChild(b);
      return b;
    });
    doc.body.appendChild(nav);

    function syncActive() {
      var mid = window.innerHeight * 0.45;
      var nearBottom = window.scrollY + window.innerHeight >= doc.documentElement.scrollHeight - 40;
      var activeIdx = 0;
      if (nearBottom) {
        activeIdx = targets.length - 1;
      } else {
        targets.forEach(function (t, idx) {
          var r = t.band.getBoundingClientRect();
          if (r.top <= mid) activeIdx = idx;
        });
      }
      btns.forEach(function (b, idx) { b.classList.toggle('on', idx === activeIdx); });
    }
    window.addEventListener('scroll', syncActive, { passive: true });
    syncActive();
  })();

  if (reduced) return;

  /* ---------- ① 分层错落渐入（按幕内层级依次出现） ---------- */
  (function scrollReveal() {
    var staggerGroups = [
      { parent: '.scene-strip', child: '.scene-col', base: 150, step: 105 },
      { parent: '.feat-bento', child: '.feat-card', base: 110, step: 90 },
      { parent: '.story-aside', child: '.tradeoff-item', base: 140, step: 105 },
      { parent: '.story-main', child: 'p:not(.terminal-line)', base: 60, step: 95 },
      { parent: '.bento', child: '.card', base: 60, step: 75 },
      { parent: '.cl-list', child: '.cl-item', base: 40, step: 65 },
    ];
    staggerGroups.forEach(function (g) {
      doc.querySelectorAll(g.parent).forEach(function (container) {
        container.querySelectorAll(g.child).forEach(function (item, idx) {
          var delay = Math.min(g.base + idx * g.step, 460);
          item.style.setProperty('--delay', delay + 'ms');
        });
      });
    });

    doc.querySelectorAll('.manifesto .kicker').forEach(function (el) { el.style.setProperty('--delay', '0ms'); });
    doc.querySelectorAll('.manifesto-title').forEach(function (el) { el.style.setProperty('--delay', '80ms'); });
    doc.querySelectorAll('.manifesto-sub').forEach(function (el) { el.style.setProperty('--delay', '140ms'); });
    doc.querySelectorAll('.compare-visual').forEach(function (el) { el.style.setProperty('--delay', '200ms'); });
    doc.querySelectorAll('section:not(.hero) > .meta').forEach(function (el) { el.style.setProperty('--delay', '80ms'); });
    doc.querySelectorAll('.story-aside-kicker').forEach(function (el) { el.style.setProperty('--delay', '60ms'); });

    var els = doc.querySelectorAll(
      '.statbar, section:not(.hero) > h2, section:not(.hero) > .meta, .cl-now, .cl-item, .card, .feat-card, ' +
      '.manifesto .kicker, .manifesto-title, .manifesto-sub, .compare-visual, .scene-col, ' +
      '.story-main > p, .story-aside-kicker, .tradeoff-item, .cta-band, #about > p'
    );
    if (!els.length) return;
    els.forEach(function (el) { el.classList.add('reveal'); });

    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, {
      threshold: hasBands ? 0.14 : 0.06,
      rootMargin: hasBands ? '0px 0px -10% 0px' : '0px 0px -24px 0px',
    });
    els.forEach(function (el) { io.observe(el); });

    function revealBottomFallback() {
      var nearBottom = window.scrollY + window.innerHeight >= doc.documentElement.scrollHeight - 80;
      if (!nearBottom) return;
      els.forEach(function (el) {
        if (!el.classList.contains('in')) {
          el.classList.add('in');
          io.unobserve(el);
        }
      });
    }
    window.addEventListener('scroll', revealBottomFallback, { passive: true });
    revealBottomFallback();
  })();

  /* ---------- ② 卡片鼠标追光 + 轻微 3D 倾斜（全站卡片与聚焦面板通用） ---------- */
  (function cardSpotlight() {
    var cards = doc.querySelectorAll('.card, .feat-card, .scene-col, .cta-band');
    if (!cards.length) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    cards.forEach(function (card) {
      var isWide = card.classList.contains('cta-band') || card.classList.contains('feat-card--wide');
      var maxTiltX = isWide ? 1.8 : 3.5;
      var maxTiltY = isWide ? 2.4 : 5.0;
      var raf = null;
      card.addEventListener('mousemove', function (e) {
        if (raf) return;
        raf = requestAnimationFrame(function () {
          var r = card.getBoundingClientRect();
          var mx = ((e.clientX - r.left) / r.width) * 100;
          var my = ((e.clientY - r.top) / r.height) * 100;
          card.style.setProperty('--mx', mx.toFixed(2) + '%');
          card.style.setProperty('--my', my.toFixed(2) + '%');
          var dx = (e.clientX - r.left) / r.width - 0.5;
          var dy = (e.clientY - r.top) / r.height - 0.5;
          card.style.setProperty('--rx', (dy * -maxTiltX).toFixed(2) + 'deg');
          card.style.setProperty('--ry', (dx * maxTiltY).toFixed(2) + 'deg');
          raf = null;
        });
      });
      card.addEventListener('mouseleave', function () {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  })();

  /* ---------- ③ 丝滑聚焦滚动层（仅做无抖动的 Hero 淡出 + 真机缩放聚焦 + 进度条，绝不抢触摸板） ---------- */
  (function dampedScrollFx() {
    var hero = doc.querySelector('.hero');
    var shotWrap = doc.querySelector('.stage .shot-wrap');
    var bar = doc.createElement('div');
    bar.className = 'scroll-progress';
    doc.body.appendChild(bar);

    var state = {
      progress: 0,
      heroFade: 0,
      shotScale: 0.945,
    };
    var rafId = null;

    function computeTargets() {
      var y = window.scrollY;
      var vh = window.innerHeight || 800;
      var h = doc.documentElement.scrollHeight - vh;
      var p = h > 0 ? Math.min(1, Math.max(0, y / h)) : 0;
      var heroFade = Math.min(1, Math.max(0, y / (vh * 0.85)));
      var shotScale = 1;
      if (shotWrap && window.innerWidth > 768) {
        var r = shotWrap.getBoundingClientRect();
        var enter = Math.min(1, Math.max(0, (vh * 0.64 - r.top) / (vh * 0.44)));
        shotScale = 0.945 + enter * 0.055;
      }
      return { progress: p, heroFade: heroFade, shotScale: shotScale };
    }

    function render() {
      bar.style.transform = 'scaleX(' + state.progress.toFixed(4) + ')';
      if (hero) {
        hero.style.opacity = (1 - state.heroFade * 0.6).toFixed(3);
        hero.style.transform = 'translateY(' + (-state.heroFade * 24).toFixed(1) + 'px)';
      }
      if (shotWrap) {
        if (window.innerWidth > 768) {
          shotWrap.style.transform = 'scale(' + state.shotScale.toFixed(4) + ')';
        } else {
          shotWrap.style.transform = '';
        }
      }
    }

    function applyImmediate() {
      var t = computeTargets();
      state.progress = t.progress;
      state.heroFade = t.heroFade;
      state.shotScale = t.shotScale;
      render();
    }

    function step() {
      var t = computeTargets();
      var k = 0.14;
      var moving = false;

      function lerp(cur, tar, eps) {
        var diff = tar - cur;
        if (Math.abs(diff) > eps) { moving = true; return cur + diff * k; }
        return tar;
      }

      state.progress = lerp(state.progress, t.progress, 0.0005);
      state.heroFade = lerp(state.heroFade, t.heroFade, 0.001);
      state.shotScale = lerp(state.shotScale, t.shotScale, 0.0004);

      render();
      if (moving) rafId = requestAnimationFrame(step);
      else rafId = null;
    }

    function kick() {
      if (!rafId) rafId = requestAnimationFrame(step);
    }

    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', applyImmediate, { passive: true });
    applyImmediate();
  })();

  /* ---------- ④ Hero 3D 鼠标视差 ---------- */
  (function heroTilt() {
    var hero = doc.querySelector('.hero');
    var h1 = doc.querySelector('.hero h1[data-tilt]');
    if (!hero || !h1) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    var raf = null;
    hero.addEventListener('mousemove', function (e) {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        var r = hero.getBoundingClientRect();
        var dx = (e.clientX - r.left) / r.width - 0.5;
        var dy = (e.clientY - r.top) / r.height - 0.5;
        h1.style.setProperty('--rx', (dy * -10).toFixed(2) + 'deg');
        h1.style.setProperty('--ry', (dx * 12).toFixed(2) + 'deg');
        raf = null;
      });
    });
    hero.addEventListener('mouseleave', function () {
      h1.style.setProperty('--rx', '0deg');
      h1.style.setProperty('--ry', '0deg');
    });
  })();

  /* ---------- ⑤ 数据条数字弹射（首页） ---------- */
  (function statCount() {
    var bar = doc.querySelector('.statbar');
    if (!bar || !('IntersectionObserver' in window)) return;
    var targets = [];
    bar.querySelectorAll('.stat b').forEach(function (el) {
      var raw = el.textContent.trim();
      var m = raw.match(/^([^0-9.]*)([0-9.,]+)(.*)$/);
      if (!m) return;
      var val = parseFloat(m[2].replace(/,/g, ''));
      if (isNaN(val)) return;
      targets.push({ el: el, raw: raw, prefix: m[1], val: val, suffix: m[3] });
    });
    if (!targets.length) return;
    var fired = false;
    var io = new IntersectionObserver(function (entries) {
      if (fired) return;
      if (entries[0].isIntersecting) {
        fired = true;
        var start = performance.now();
        var dur = 900;
        function ease(t) { return 1 - Math.pow(2, -10 * t); }
        function tick(now) {
          var p = Math.min(1, (now - start) / dur);
          var k = ease(p);
          targets.forEach(function (t) {
            t.el.textContent = t.prefix + Math.round(t.val * k).toLocaleString() + t.suffix;
          });
          if (p < 1) requestAnimationFrame(tick);
          else targets.forEach(function (t) { t.el.textContent = t.raw; });
        }
        requestAnimationFrame(tick);
        io.disconnect();
      }
    }, { threshold: 0.3 });
    io.observe(bar);
  })();

  /* ---------- ⑥ 关于区终端光标（首页） ---------- */
  (function terminalCursor() {
    var about = doc.querySelector('#about .story-main') || doc.querySelector('#about');
    if (!about) return;
    var p = doc.createElement('p');
    p.className = 'terminal-line';
    p.innerHTML = '<span style="color:var(--accent)">&gt;</span> Thanks for visiting — <span style="color:var(--light)">makeapp</span><span class="cursor-blink" aria-hidden="true"></span>';
    about.appendChild(p);
  })();
})();
