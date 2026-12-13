/* The envelope belongs to the track, so scrubbing, buffering and replay always
   give the same frame. No audio routing, microphone or secondary media clock. */
function createSoundscape(hero, theater, reduced) {
  const canvas = hero.querySelector('#atmosphere');
  const ctx = canvas.getContext('2d');
  const wave = theater.querySelector('.waveform');
  const chart = wave.querySelector('canvas');
  const pen = chart.getContext('2d');
  const bars = [...hero.querySelectorAll('.meter i')];
  const glow = hero.querySelector('#listen');
  const palettes = [
    ['255,170,180','255,228,191'],
    ['59,186,255','216,169,255'],
    ['59,235,179','176,248,255']
  ];
  const scenes = Object.fromEntries(Object.entries(naviLevels).map(([file, encoded]) =>
    [file, Uint8Array.from(atob(encoded), c => c.charCodeAt(0))]));
  let current = scenes['first-light'];
  let position = 0;
  let waveShape, waveWidth, waveHeight;
  let width, height, scale;
  let frameStart = 0;
  const particles = Array.from({length:240}, () =>
    ({x:Math.random(), y:Math.random(), speed:.35 + Math.random() * .65}));
  const {sin,cos,PI} = Math;

  function dimensions(el, limit) {
    const w = el.clientWidth;
    const h = el.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, limit);
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    return [w, h, dpr];
  }

  function prepareWave() {
    if (!theater.open || !pen) return;
    const [w,h,dpr] = dimensions(chart,2);
    waveWidth=w; waveHeight=h;
    pen.setTransform(dpr,0,0,dpr,0,0);
    waveShape = new Path2D();
    const count = Math.max(1,Math.floor(w / 4));
    const frames = current.length / 3;
    for (let i=0; i<count; i++) {
      const start = Math.floor(i * frames/count);
      const end = Math.ceil((i+1) * frames/count);
      let peak = 0;
      for (let j=start; j<end; j++) {
        const k = j*3;
        peak = Math.max(peak,.48*current[k] + .35*current[k+1] + .17*current[k+2]);
      }
      const size = Math.max(2,(h-6) * peak/255);
      const x = (i+.5)*w/count;
      waveShape.moveTo(x,(h-size)/2);
      waveShape.lineTo(x,(h+size)/2);
    }
    paintWave();
  }

  function paintWave() {
    if (!waveShape || !theater.open) return;
    const w = waveWidth, h = waveHeight;
    pen.clearRect(0,0,w,h);
    pen.lineWidth = 2;
    pen.lineCap = 'round';
    pen.strokeStyle = '#ffffff46';
    pen.stroke(waveShape);
    pen.save();
    pen.beginPath();
    pen.rect(0,0,w*position,h);
    pen.clip();
    pen.strokeStyle = '#fff';
    pen.stroke(waveShape);
    pen.restore();
    wave.style.setProperty('--progress',position*100+'%');
  }

  function refresh() {
    [width,height,scale] = dimensions(canvas, Math.min(1.6,1700/Math.max(1,canvas.clientWidth)));
    prepareWave();
  }
  const resize = new ResizeObserver(refresh);
  resize.observe(canvas);
  resize.observe(wave);

  function rain(time, treble) {
    ctx.lineWidth = .82;
    ctx.strokeStyle = 'rgba(151,210,255,'+(.18+treble*.16)+')';
    ctx.beginPath();
    for (const dot of particles) {
      const y = (dot.y+time*dot.speed*.76) % 1;
      const x = (dot.x+1-y*.12)%1;
      const len = 21*dot.speed*dot.speed;
      ctx.moveTo(width*x,height*y);
      ctx.lineTo(width*x-len*.27,height*y+len);
    }
    ctx.stroke();
  }

  function aurora(t, mid) {
    const grad = ctx.createLinearGradient(0,0,0,height*.62);
    grad.addColorStop(0,'#056c8c00');
    grad.addColorStop(.68,'#67f8d951');
    grad.addColorStop(1,'#44f6ae00');
    ctx.fillStyle = grad;
    for (let band=0;band<7;band++) {
      ctx.beginPath();
      for (let x=0;x<=width+10;x+=10) {
        const u = x/width;
        const y = .57-.38*u+.084*sin(8*u+t*.44)+.024*cos(14*u-t*.35+band*.21);
        ctx.lineTo(x,height*(y+band*.012+mid*.025));
      }
      ctx.lineTo(width,0);
      ctx.lineTo(0,0);
      ctx.closePath();
      ctx.globalAlpha = .18 + mid*.08;
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }

  function sparks(t, high, color) {
    ctx.fillStyle = 'rgb('+color+')';
    const limit = width<740 ? 38 : 87;
    for (let i=0;i<limit;i++) {
      const dot = particles[i];
      const phase = (dot.y + t*dot.speed*.085) % 1;
      const x = dot.x*width + 18*sin(i+t*.45);
      const y = height*(.85-phase*.54);
      ctx.globalAlpha = sin(PI*phase)*(.32+high*.62)*dot.speed;
      ctx.beginPath();
      ctx.arc(x,y,dot.speed*(.9+high),0,2*PI);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }

  // Thin strands share a travelling wave; their varying phase opens a fan at
  // each transient, tapering to a quiet point near the middle of the horizon.
  function strands(t,bass,mid,high,song) {
    const [tint,light] = palettes[song];
    const mini = width<741;
    const y0 = height*(theater.open ? .71 : mini ? .54 : .77);
    const size = Math.min(height*.11,width*.09,112);
    const fade = ctx.globalAlpha;
    const grad = ctx.createLinearGradient(0,0,width,0);
    for (const [offset,a] of [[0,.14],[.17,.55],[.38,1],[.51,.17],[.66,.96],[.95,.85],[1,.3]]) {
      grad.addColorStop(offset,'rgba('+(offset===.38||offset===.66?light:tint)+','+a+')');
    }
    ctx.strokeStyle=grad;
    const lines = mini ? 10 : 17;
    const steps = mini ? 105 : 195;
    for (let j=0;j<lines;j++) {
      const f = (j/(lines-1)-.5)*2;
      ctx.beginPath();
      for (let k=0;k<=steps;k++) {
        const u=k/steps, x=u*width;
        const taper = .23+.77*Math.abs(sin((u-.515)*PI*2.15));
        const swell = .48*sin(u*12-t*.91+f*.63) + .33*sin(u*20+t*.72+f*.75);
        const flutter = sin(u*32-t*1.75+f*2.1)*(.11+high*.09);
        const y = y0 + size*taper*((.6+bass*.74)*swell + flutter + f*(mid+.34)*.4);
        ctx.lineTo(x,y);
      }
      ctx.globalAlpha = fade * (j===Math.floor(lines/2) ? .95 : .19+high*.09) * (theater.open ? .44 : 1);
      ctx.lineWidth = j===Math.floor(lines/2) ? 1.3 : .72;
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }

  function paint(pos, seconds) {
    position = pos;
    if (theater.open) paintWave();
    if (!ctx || !width || reduced.matches || !hero.classList.contains('playing')) return;
    const song = Number(hero.dataset.song);
    const frame = pos*(current.length/3-1);
    const start = Math.floor(frame)*3;
    const blend = frame%1;
    // Short attack and longer release keep bright transients from flickering.
    const sample = k => (.58*current[k]+.3*(current[k-3]??0)+.12*(current[k-6]??0));
    const level = k => ((1-blend)*sample(start+k)+blend*(sample(start+3+k)||0))/255;
    const bass=level(0), mid=level(1), high=level(2);
    if (!theater.open) {
      glow.style.setProperty('--pulse',.08+bass*.43);
      bars.forEach((bar,i)=>bar.style.setProperty('--level',.18+.82*[mid,bass,high,(mid+bass)/2][i]));
    }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,width,height);
    if (song===1) rain(seconds,high);
    else {
      if (song===2) aurora(seconds,mid);
      sparks(seconds, high, palettes[song][1]);
    }
    ctx.save();
    ctx.globalAlpha = Math.min(1,(performance.now()-frameStart)/450);
    ctx.translate(0,(1-ctx.globalAlpha)*20);
    strands(seconds,bass,mid,high,song);
    ctx.restore();
  }

  function songChanged(file) {
    frameStart = performance.now();
    current = scenes[file];
    prepareWave();
  }
  return {refresh,paint,songChanged};
}
