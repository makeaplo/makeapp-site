'use strict';
function setupListening({hero, audio, lyricBox, heart, thumbs, reduced, view, select, skip, render, updatePlayback}) {
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const theater = one('#theater');
  const phone = one('.phone');
  const jacket = one('.jacket');
  const transport = one('.transport');
  const seek = one('#seek');
  const picture = one('.display');
  const atmosphere = one('#atmosphere');
  const landscape = one('.landscape');
  const expandedScene = landscape.cloneNode(false);
  const sound = createSoundscape(hero, theater, reduced);
  const ease = 'cubic-bezier(.18,.88,.23,1)';
  const desktop = matchMedia('(min-width:741px) and (pointer:fine)');
  let closing = false;
  let previousFocus;
  const animations = new WeakMap();

  function tween(el, frames, duration=550, delay=0) {
    if (!el || reduced.matches || !el.animate) return;
    animations.get(el)?.cancel();
    const animation = el.animate(frames,{duration, delay, easing:ease, fill:'backwards'});
    animations.set(el,animation);
    return animation;
  }
  function arrive(el, x=0, y=18, delay=0) {
    tween(el, [
      {opacity:0, translate:x+'px '+y+'px',filter:'blur(5px)'},
      {opacity:1, translate:'0 0',filter:'blur(0)'}
    ], 560, delay);
  }
  for (const img of landscape.querySelectorAll('img')) expandedScene.append(img.cloneNode());
  theater.prepend(expandedScene);
  const strip = thumbs.map((button,i)=>{
    const copy = button.cloneNode(true);
    copy.addEventListener('click',()=>select(i));
    one('.track-strip').append(copy);
    return copy;
  });

  // Move the live nodes between surfaces. Audio, range state and keyboard
  // semantics stay intact even during a transition or an automatic track change.
  function open() {
    if (theater.open) return;
    previousFocus = document.activeElement;
    view('lyrics');
    const origin = one('#art').getBoundingClientRect();
    one('.verse').append(lyricBox);
    one('.credits').append(heart);
    one('.waveform').append(seek);
    one('.console').prepend(transport);
    expandedScene.append(atmosphere);
    theater.showModal();
    updatePlayback();
    sound.refresh();
    render();
    const box = jacket.getBoundingClientRect();
    const onScreen = origin.y > 0 && origin.bottom < innerHeight;
    const dx = onScreen ? origin.x-box.x : 0;
    const dy = onScreen ? origin.y-box.y : 50;
    const zoom = onScreen ? origin.width/box.width : .8;
    tween(jacket,[
      {transformOrigin:'0 0',transform:'translate('+dx+'px,'+dy+'px) scale('+zoom+') rotate(6deg)',opacity:.5},
      {transformOrigin:'0 0',transform:'none',opacity:1}
    ],730);
    tween(jacket.querySelector('.vinyl'),[{left:'2%'},{left:'33%'}],950,250);
    tween(theater,[{opacity:0},{opacity:1}],370);
    arrive(one('.credits'),0,15,220);
    arrive(one('.verse'),48,0,120);
    arrive(one('.console'),0,25,160);
  }
  function close() {
    if (!theater.open || closing) return;
    closing = true;
    const restore = () => {
      picture.prepend(lyricBox);
      one('.now').insertBefore(heart,one('#playlist'));
      transport.prepend(seek);
      picture.after(transport);
      landscape.append(atmosphere);
      theater.close();
      updatePlayback();
      closing = false;
      sound.refresh();
      render();
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
      arrive(lyricBox,0,12);
    };
    const exit = tween(theater,[{opacity:1},{opacity:0}],280);
    if (exit) exit.finished.then(restore,restore);
    else restore();
  }
  one('#expand').onclick = one('#mini-expand').onclick = open;
  one('#exit').onclick = close;
  theater.addEventListener('cancel',e=>{e.preventDefault(); close();});
  jacket.onclick = () => one('#play').click();
  document.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.key.toLowerCase()==='f' && !e.repeat) {
      if (!theater.open && hero.getBoundingClientRect().bottom < 0 && one('#mini').hidden) return;
      if (!theater.open && one('#nav').classList.contains('open')) return;
      e.preventDefault();
      if (theater.open) close(); else open();
    }
    if (!theater.open || closing || e.target===seek) return;
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();
      skip(e.key==='ArrowLeft' ? -1 : 1);
    }
    if (e.code==='Space' && !e.repeat && (e.target===theater || e.target===one('#exit'))) {
      e.preventDefault();
      one('#play').click();
    }
  });

  function change(oldIndex, index, file) {
    strip.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
    sound.songChanged(file);
    const direction = (index-oldIndex+3)%3===1 ? 1 : -1;
    if (index===oldIndex) return;
    arrive(lyricBox, direction*44,0,60);
    arrive(one('#scene-title'),0,9);
    const art = theater.open ? jacket : one('#art');
    tween(art,[
      {opacity:.3,transform:'translateX('+(direction*26)+'%) rotate('+(direction*7)+'deg) scale(.89)'},
      {opacity:1,transform:'none'}
    ],600);
    if (theater.open) {
      arrive(one('.credits'),direction*15,0);
      tween(jacket.querySelector('.vinyl'),[{left:'2%'},{left:'33%'}],750,125);
    } else {
      arrive(one('.meta'),direction*14,0);
      tween(one('.reflection'),[
        {backgroundPosition:'100% 50%',opacity:0},
        {backgroundPosition:'60% 50%',opacity:.7},
        {backgroundPosition:'0% 50%',opacity:0}
      ],1000);
    }
  }

  // Only capture intentional horizontal drags. Taps still seek and vertical
  // gestures remain native scrolling, even when they start over a lyric line.
  function onSwipe(element, callback) {
    let drag;
    let suppress = false;
    element.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !e.isPrimary) return;
      drag = {id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,locked:false};
      suppress = false;
    });
    element.addEventListener('pointermove',e=>{
      if (!drag || drag.id!==e.pointerId) return;
      if (e.pointerType==='mouse' && !(e.buttons & 1)) { finish(e,true); return; }
      drag.dx=e.clientX-drag.x;
      const dy=e.clientY-drag.y;
      if (!drag.locked) {
        if (Math.max(Math.abs(drag.dx),Math.abs(dy))<9) return;
        if (Math.abs(drag.dx)<Math.abs(dy)*1.3) { drag=null; return; }
        drag.locked=true;
        element.setPointerCapture(e.pointerId);
        element.classList.add('dragging');
      }
      if (!reduced.matches) element.style.translate = Math.tanh(drag.dx/136)*64+'px 0';
    });
    function finish(e, cancelled) {
      if (!drag || drag.id!==e.pointerId) return;
      const {dx,locked}=drag;
      drag=null;
      if (!locked) return;
      suppress=true;
      element.classList.remove('dragging');
      element.style.translate='';
      if (!cancelled && Math.abs(dx)>42) callback(dx<0 ? 1 : -1);
    }
    element.addEventListener('pointerup',e=>finish(e,false));
    element.addEventListener('pointercancel',e=>finish(e,true));
    // Touch initially captures the child under the finger. Handing it to
    // the swipe area also fires a bubbling lostpointercapture on that child.
    element.addEventListener('lostpointercapture',e=>{
      if (e.target===element) finish(e,true);
    });
    element.addEventListener('click',e=>{
      if (suppress && e.detail) {
        e.preventDefault();
        e.stopImmediatePropagation();
        suppress=false;
      }
    },true);
  }
  onSwipe(lyricBox,step=>skip(step));
  onSwipe(jacket,step=>skip(step));
  onSwipe(one('#cover'),step=>skip(step));
  const features = all('.features summary');
  function stepFeature(step) {
    const i = Number(one('.gallery').dataset.view);
    features[(i+step+features.length)%features.length].click();
  }
  onSwipe(one('.device-shot'),stepFeature);
  one('.shot-prev').onclick = () => stepFeature(-1);
  one('.shot-next').onclick = () => stepFeature(1);

  function favorite(liked) {
    tween(heart.querySelector('svg'),[
      {transform:'scale(.67)'},{transform:'scale(1.27)'},{transform:'scale(1)'}
    ],440);
    if (!liked || reduced.matches) return;
    for (let i=0;i<9;i++) {
      const spark=document.createElement('i');
      spark.className='heart-spark';
      heart.append(spark);
      const angle=2*Math.PI*i/9;
      const distance=22+Math.random()*18;
      const fire=tween(spark,[
        {opacity:1, transform:'translate(0,0) scale(1)'},
        {opacity:0, transform:'translate('+Math.cos(angle)*distance+'px,'+Math.sin(angle)*distance+'px) scale(.25)'}
      ],650);
      if (fire) fire.onfinish=fire.oncancel=()=>spark.remove();
      else spark.remove();
    }
  }

  // Perspective responds to pointer position across the stage rather than
  // moving the tap target away from a fingertip.
  const stars = one('.stars');
  hero.addEventListener('pointermove',event=>{
    if (!desktop.matches || theater.open || reduced.matches || event.pointerType!=='mouse') return;
    const x = 2*event.clientX/innerWidth-1;
    const y = 2*event.clientY/innerHeight-1;
    phone.style.setProperty('--yaw',x*5+'deg');
    phone.style.setProperty('--pitch',-y*2.8+'deg');
    stars.style.transform='translate3d('+(-x*15)+'px,'+(-y*11)+'px,0)';
  });
  hero.addEventListener('pointerleave',()=>{
    phone.style.removeProperty('--yaw');
    phone.style.removeProperty('--pitch');
    stars.style.transform='';
  });

  const reveal = new IntersectionObserver(entries=>{
    for (const entry of entries) if (entry.isIntersecting) {
      reveal.unobserve(entry.target);
      // Keep hit targets stationary when an anchor scrolls a control into view.
      const interactive = entry.target.matches('details,.words,.gallery,li') || entry.target.querySelector('a,button');
      arrive(entry.target,0,interactive ? 0 : 24,Number(entry.target.dataset.stagger || 0));
    }
  }, {rootMargin:'0px 0px -4% 0px'});
  for (const selector of ['.words','.gallery','.install .section > div','.install li','#faq h2','#faq details']) {
    all(selector).forEach((el,i)=>{
      el.dataset.stagger = String(i*65);
      reveal.observe(el);
    });
  }
  function feature(index,previous) {
    if (index===previous) return;
    const sign = index>previous ? 1 : -1;
    const image = all('.device-shot img')[index];
    tween(image,[
      {opacity:.1,transform:'translateX('+(sign*22)+'%) scale(1.07)',filter:'blur(4px)'},
      {opacity:1,transform:'none',filter:'blur(0)'}
    ],580);
  }
  function playback() {
    if (!audio.paused) {
      const target = theater.open ? one('#play') : one('#listen');
      tween(target,[{scale:.95},{scale:1.04},{scale:1}],520);
    }
  }
  return {change, favorite, feature, playback, paint:sound.paint};
}
