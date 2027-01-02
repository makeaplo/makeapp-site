(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const hero = one('.hero');
  const audio = one('#audio');
  const seek = one('#seek');
  const lyricBox = one('#lyrics');
  const cover = one('#cover');
  const queue = one('#queue');
  const listButton = one('#playlist');
  const heart = one('#favorite');
  const mini = one('#mini');
  const theater = one('#theater');
  let demoAbove = false;
  new IntersectionObserver(([entry]) => {
    demoAbove = entry.boundingClientRect.bottom < 1;
    updatePlayback();
  }).observe(one('#demo'));
  const thumbs = all('.thumbs button');
  const hint = one('.hint');
  const help = hint.textContent;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tracks = [
    {
      name: 'First Light', file: 'first-light', length: 32, liked: true,
      lyrics: [
        ['City lights are waking slowly', '城市灯火慢慢醒来'],
        ['Footsteps echo through the blue', '脚步声穿过蓝色夜幕'],
        ['Every quiet road is glowing', '每条安静的路都在发光'],
        ['I keep finding my way to you', '我总能找到通往你的方向'],
        ['As the morning breaks in two', '当晨光分开海天'],
        ['I see the first light with you', '和你一起看见第一缕光']
      ]
    },
    {
      name: 'City Rain', file: 'city-rain', length: 2880 / 105, liked: false,
      lyrics: [
        ['Neon reflections melt away', '霓虹倒影渐渐融化'],
        ['Into the midnight rain', '落进午夜的雨里'],
        ['Subway windows blur the streets', '车窗模糊了熟悉的街道'],
        ['A siren fades into a song', '远处的笛声汇成了歌'],
        ['Stay beneath the awning', '再在屋檐下待一会儿'],
        ['Until the morning glows', '直到天色微亮']
      ]
    },
    {
      name: 'Slow Orbit', file: 'slow-orbit', length: 38.4, liked: false,
      lyrics: [
        ['The moon is just a silver line', '月亮只剩一线银色'],
        ['Over the sleeping hills', '悬在睡去的山峦之上'],
        ['I watch the sky unfold', '我看着夜空舒展开来'],
        ['We turn in a slow orbit', '我们沿轨道缓缓旋转'],
        ['All the stars are leaning in', '星光渐渐靠近'],
        ['And time is standing still', '这一刻时间静止']
      ]
    }
  ];
  let index = 0;
  let active = -1;
  let frame;
  let coverTick;
  let initial = true;
  const clock = seconds => '0:' + String(Math.max(0, Math.floor(seconds))).padStart(2, '0');
  const pressed = button => button.getAttribute('aria-pressed') === 'true';
  const setPressed = (button, value) => button.setAttribute('aria-pressed', String(value));
  const trackButtons = tracks.map((track, i) => {
    const button = document.createElement('button');
    button.append(thumbs[i].firstElementChild.cloneNode(), track.name);
    button.addEventListener('click', () => {
      select(i);
      listButton.focus({preventScroll:true});
    });
    queue.append(button);
    return button;
  });

  function buildLyrics() {
    lyricBox.replaceChildren();
    const track = tracks[index];
    track.lyrics.forEach(([line, translation], i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', '跳转至 ' + line + '，' + translation);
      for (const word of line.split(' ')) {
        const span = document.createElement('span');
        span.textContent = word;
        button.append(span, ' ');
      }
      const small = document.createElement('small');
      small.textContent = translation;
      button.append(small);
      button.addEventListener('click', () => {
        seekTo(i * track.length / track.lyrics.length);
        if (audio.paused) play();
      });
      lyricBox.append(button);
    });
    active = -1;
  }

  // All three previews use six two-bar phrases. Drive lyrics from the media
  // clock so buffering, seeking and tab suspension can't desynchronise them.
  function render(seconds = audio.currentTime) {
    const {length, lyrics} = tracks[index];
    const pos = Math.min(1, Math.max(0, seconds / length));
    seek.value = seconds;
    seek.style.setProperty('--progress', pos * 100 + '%');
    one('#elapsed').textContent = clock(seconds);
    one('#left').textContent = '−' + clock(Math.ceil(length - seconds));
    const phrase = pos * lyrics.length;
    const line = Math.min(lyrics.length - 1, Math.floor(phrase + 0.0001));
    if (active !== line) {
      active = line;
      one('#cover-line').textContent = lyrics[line][0];
      one('#cover-translation').textContent = lyrics[line][1];
      [...lyricBox.children].forEach((button, i) => {
        button.style.setProperty('--line', i - line);
        button.style.transitionDelay = Math.min(3,Math.abs(i-line)) * 32 + 'ms';
        button.classList.toggle('active', i === line);
        // Keep a second visible neighbour clickable on tall displays,
        // without tabbing into lyrics beyond the masked viewport.
        button.inert = Math.abs(i - line) > 2;
        button.tabIndex = Math.abs(i - line) > 1 ? -1 : 0;
        for (const word of button.querySelectorAll('span')) {
          word.classList.toggle('lit', i === line && !reduced.matches);
          word.classList.remove('sounding');
        }
      });
    }
    listening.paint(pos, seconds);
    if (reduced.matches) return;
    const words = lyricBox.children[line].querySelectorAll('span');
    const progress = Math.min(1, (phrase - line) * 1.15) * words.length;
    words.forEach((word, i) => {
      word.classList.toggle('sounding', !audio.paused && progress>=i && progress<i+1);
      word.style.setProperty('--fill', Math.max(-10, Math.min(100, (progress - i) * 100)) + '%');
    });
  }

  function seekTo(seconds) {
    initial = false;
    audio.currentTime = seconds;
    render(seconds);
  }
  function updatePlayback() {
    const playing = !audio.paused;
    hero.classList.toggle('playing', playing);
    mini.hidden = !demoAbove || !playing;
    all('.toggle use').forEach(icon => icon.setAttribute('href', playing ? '#icon-pause' : '#icon-play'));
    const label = playing ? '暂停演示' : '播放演示';
    one('#listen span').textContent = label;
    one('#play').setAttribute('aria-label', label);
    cancelAnimationFrame(frame);
    if (playing && !document.hidden && !reduced.matches && (!demoAbove || theater.open)) {
      let last = -100;
      const animate = now => {
        if (now - last > 33) {
          render();
          last = now;
        }
        frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    }
  }
  function fail() {
    hint.textContent = '音频加载失败，请重试或切换曲目';
    updatePlayback();
  }
  function updateHint() {
    if (!cover.hidden) hint.textContent = '点唱片返回歌词 · 滑动切歌';
    else if (!queue.hidden) hint.textContent = '选择一首试听曲目';
    else hint.textContent = help;
  }
  async function play() {
    updateHint();
    if (audio.error) audio.load();
    try { await audio.play(); }
    catch (error) { if (error.name !== 'AbortError') fail(); }
  }
  function view(mode) {
    clearInterval(coverTick);
    cover.hidden = mode !== 'cover';
    queue.hidden = mode !== 'queue';
    lyricBox.hidden = mode !== 'lyrics';
    listButton.setAttribute('aria-expanded', !queue.hidden);
    const art = one('#art');
    art.title = cover.hidden ? '展开黑胶封面' : '返回歌词';
    art.setAttribute('aria-label', art.title);
    art.setAttribute('aria-expanded', !cover.hidden);
    if (!audio.error) updateHint();
    if (!cover.hidden) {
      const end = Date.now() + 15000;
      const tick = () => {
        const remaining = Math.ceil((end - Date.now()) / 1000);
        one('#countdown').textContent = remaining + ' 秒后返回歌词';
        if (remaining <= 0) {
          if (document.activeElement === cover) one('#art').focus({preventScroll:true});
          view('lyrics');
        }
      };
      tick();
      coverTick = setInterval(tick, 250);
    }
  }
  function select(i, resume = !audio.paused) {
    const previous = index;
    if (index !== i || initial) {
      initial = false;
      audio.src = './assets/' + tracks[i].file + '.mp3';
    }
    index = i;
    const track = tracks[i];
    hero.dataset.song = i;
    hint.textContent = help;
    seek.max = track.length;
    for (const title of all('#track,#scene-title,#mini-title,#full-title')) title.textContent = track.name;
    all('.sleeve').forEach(img => img.src = thumbs[i].firstElementChild.src);
    thumbs.forEach((button, j) => {
      setPressed(button, i === j);
      setPressed(trackButtons[j], i === j);
    });
    setPressed(heart, track.liked);
    buildLyrics();
    view('lyrics');
    listening.change(previous,index,track.file);
    render();
    if (resume) play();
  }
  function skip(step, resume) {
    if (pressed(one('#shuffle'))) step = 1 + Math.floor(Math.random() * (tracks.length - 1));
    select((index + step + tracks.length) % tracks.length, resume);
  }

  thumbs.forEach((button, i) => button.addEventListener('click', () => select(i)));
  all('.toggle').forEach(button => button.addEventListener('click', () => {
    if (audio.paused) {
      play();
      if (button.id === 'listen' && matchMedia('(max-width:740px)').matches) {
        one('#demo').scrollIntoView({block:'center'});
      }
    } else audio.pause();
  }));
  one('#next').onclick = one('#mini-next').onclick = () => skip(1);
  one('#prev').onclick = () => skip(-1);
  one('#shuffle').onclick = e => setPressed(e.currentTarget, !pressed(e.currentTarget));
  one('#repeat').onclick = e => {
    audio.loop = !audio.loop;
    setPressed(e.currentTarget, audio.loop);
  };
  heart.onclick = () => {
    tracks[index].liked = !tracks[index].liked;
    setPressed(heart, tracks[index].liked);
    listening.favorite(tracks[index].liked);
  };
  one('#art').onclick = () => view(cover.hidden ? 'cover' : 'lyrics');
  cover.onclick = () => { view('lyrics'); one('#art').focus({preventScroll:true}); };
  listButton.onclick = () => view(queue.hidden ? 'queue' : 'lyrics');
  seek.oninput = () => seekTo(Number(seek.value));
  audio.onplay = () => { updatePlayback(); listening.playback(); };
  audio.onpause = () => { updatePlayback(); render(); };
  audio.ontimeupdate = () => { if (!initial && (audio.paused || reduced.matches)) render(); };
  audio.onended = () => {
    if (index < tracks.length - 1 || pressed(one('#shuffle'))) skip(1, true);
    else seekTo(0);
  };
  audio.onerror = fail;
  document.addEventListener('visibilitychange', updatePlayback);
  reduced.addEventListener('change', () => { active = -1; render(); updatePlayback(); });
  const listening = setupListening({
    hero, audio, lyricBox, heart, thumbs, reduced, view, select, skip, render, updatePlayback
  });
  // Start paused on a bilingual line, with neighbouring lines available to try.
  buildLyrics();
  trackButtons.forEach((button, i) => setPressed(button, !i));
  render(13);
  const cue = () => { if (initial) seekTo(13); };
  if (audio.readyState) cue();
  else audio.addEventListener('loadedmetadata', cue, {once:true});

  const menu = one('#menu');
  const nav = one('#nav');
  function showNav(show) {
    menu.setAttribute('aria-expanded', String(show));
    nav.classList.toggle('open', show);
  }
  menu.onclick = () => showNav(!nav.classList.contains('open'));
  document.addEventListener('click', e => { if (!menu.contains(e.target)) showNav(false); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (nav.classList.contains('open')) { showNav(false); menu.focus(); }
    if (!queue.hidden || !cover.hidden) {
      (queue.hidden ? one('#art') : listButton).focus({preventScroll:true});
      view('lyrics');
    }
  });

  const features = all('.features details');
  const shots = all('.device-shot picture');
  features.forEach((item, i) => {
    item.querySelector('summary').addEventListener('click', event => {
      event.preventDefault();
      features.forEach((detail, j) => { detail.open = i === j; });
      shots.forEach((pic, j) => { pic.hidden = i !== j; });
      listening.feature(i,Number(one('.gallery').dataset.view));
      one('.gallery').dataset.view = i;
      one('#shot-title').textContent = event.currentTarget.querySelector('b').textContent;
    });
  });
  const stars = one('.stars');
  for (let i = 0; i < 44; i++) {
    const star = document.createElement('i');
    star.style.cssText = 'left:' + Math.random()*100 + '%;top:' + Math.random()*39 + '%;animation-delay:-' + Math.random()*10 + 's';
    stars.append(star);
  }
})();
