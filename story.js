(() => {
  const root = document.querySelector('.story');
  const stage = root.querySelector('.stage');
  const track = root.querySelector('.chapNav');
  const chapters = Array.from(stage.querySelectorAll('article'));
  const controls = Array.from(track.children);
  const motion = stage.querySelector('.motion');
  const hint = stage.querySelector('.hint');
  const canvas = stage.querySelector('canvas');
  const showcase = canvas.parentElement;
  const details = stage.querySelector('.detail');
  const panel = document.querySelector('dialog');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('header');
  let index = 0, distance = 0, visible = true, paused = false;
  let clock = 0, frame = 0, lastTick = 0, entered = 0;

  function choose(i) {
    if (index === i) return;
    index = i;
    entered = clock;
    resetInteraction();
    details.setAttribute('aria-label',chapters[i].querySelector('h2').textContent+' details');
    stage.classList.toggle('still',paused);
    stage.dataset.chapter = i;
    chapters.forEach((chapter, j) => {
      chapter.setAttribute('aria-hidden', String(i !== j));
      controls[j].setAttribute('aria-pressed', String(i === j));
    });
    hint.setAttribute('aria-label', i === 2 ? 'Continue to About SVL' : 'Next chapter');
    hint.querySelector('span').textContent = i === 2 ? 'About SVL' : 'Scroll to explore';
    ctx?.clearRect(0,0,1000,1000);
  }

  // Read the native scroll position without capturing the wheel or vertical touch.
  function onScroll() {
    if (!distance) return;
    const progress = (header.offsetHeight - root.getBoundingClientRect().top) / distance;
    choose(progress < .24 ? 0 : progress < .70 ? 1 : 2);
    if (!paused && progress >= 0 && progress <= 1.1) {
      const local = Math.max(-.5,Math.min(.5,progress*2 - index));
      stage.style.setProperty('--drift', (local * -6).toFixed(2) + '%');
    }
  }
  function jump(i) {
    if (i === 3) {
      document.querySelector('#journey').scrollIntoView();
      return;
    }
    if (i < 0 || i > 2) return;
    if (distance) {
      const start = root.getBoundingClientRect().top + scrollY - header.offsetHeight;
      window.scrollTo({top: start + distance * [0,.47,.92][i], behavior:'instant'});
    }
    choose(i);
  }
  controls.forEach((button, i) => button.addEventListener('click', () => jump(i)));
  hint.addEventListener('click', () => jump(index + 1));
  track.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const i = (index + (e.key === 'ArrowRight' ? 1 : 2)) % 3;
    jump(i);
    controls[i].focus({preventScroll:true});
  });
  let touch;
  stage.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(48, 1.6 * Math.abs(dy))) jump(index + (dx<0 ? 1 : -1));
    touch = null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => touch = null);

  // Pointer events stay passive so vertical scrolling and horizontal chapter
  // changes work on the whole illustration, including during a press.
  const hand={x:500,y:500,tx:500,ty:500,active:false,level:0,held:false};
  const pulses=[];
  function release() {
    hand.active=false;
    hand.held=false;
  }
  function resetInteraction() {
    release();
    hand.level=0;
    pulses.length=0;
    for(const key of ['oil-x','oil-y']){
      showcase.style.removeProperty('--'+key);
    }
  }
  function point(e) {
    if (!e.isPrimary || paused || reduced.matches || panel.open) return;
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*1000/r.width, y=(e.clientY-r.top)*1000/r.height;
    if (Math.hypot(x-500,y-500)>490 || e.target.closest('button,a')) return release();
    if (!hand.active && hand.level<.1) {hand.x=x;hand.y=y}
    hand.tx=x;hand.ty=y;hand.active=true;
    if (e.type==='pointerdown') {
      hand.held=true;
      pulses.push({x,y,start:clock});
      if (pulses.length>4) pulses.shift();
    }
  }
  stage.addEventListener('pointermove',point,{passive:true});
  stage.addEventListener('pointerdown',point,{passive:true});
  stage.addEventListener('pointerup',e=>{
    hand.held=false;
    if(e.pointerType!=='mouse') release();
  },{passive:true});
  stage.addEventListener('pointerleave',release);
  stage.addEventListener('pointercancel',release);
  window.addEventListener('blur',release);

  function interaction(dt) {
    const lerp=1-Math.exp(-dt*10);
    hand.x+=(hand.tx-hand.x)*lerp;
    hand.y+=(hand.ty-hand.y)*lerp;
    hand.level+=((hand.active?1:0)-hand.level)*lerp;
    while(pulses.length && clock-pulses[0].start>1.65) pulses.shift();
    if (hand.level<.001 && !pulses.length) return;
    const last=pulses.at(-1);
    const tap=last?Math.exp(-4*(clock-last.start))*Math.sin(8*(clock-last.start)):0;
    const x=(hand.x-500)/500, y=(hand.y-500)/500;
    const offset=(key,value)=>showcase.style.setProperty('--'+key,value.toFixed(3)+'%');
    offset('oil-x',x*(1.7*hand.level+tap));
    offset('oil-y',y*1.5*hand.level+2*tap+(hand.held ? .9 : 0));

  }

  // A narrow sheet of oil follows each Bézier curve. Travel along the curve is
  // independent of frame rate. Bands of colour model light across the ripples.
  const streams = [
    {p:[834,667,757,997,442,1024,151,790], width:16, speed:.17},
    {p:[716,864,528,951,265,890,107,736], width:11, speed:.21},
    {p:[250,371,36,439,33,726,297,854], width:18, speed:.22},
    {p:[512,42,786,26,1034,347,740,488], width:15, speed:.23}
  ];
  const bands = [
    [-1,1,'#61290066'],[-.96,.8,'#f8870088'],[-.82,.49,'#ffca2499'],
    [-.65,-.22,'#8e370093'],[-.45,-.32,'#ffdb77b0'],[.25,.7,'#d1600080'],
    [.56,.88,'#6b24005c'],[.78,.94,'#ffdd5599'],[.9,.95,'#fffeeecc'],
    [-1,-.95,'#fff9cbdd'],[-.15,-.09,'#fffabea1']
  ];
  for (const stream of streams) {
    const [ax,ay,bx,by,cx,cy,dx,dy] = stream.p;
    stream.curve = Array.from({length:101}, (_, n) => {
      const t=n/100, u=1-t;
      const x=ax*u**3+3*bx*u*u*t+3*cx*u*t*t+dx*t**3;
      const y=ay*u**3+3*by*u*u*t+3*cy*u*t*t+dy*t**3;
      const vx=(bx-ax)*u*u+2*(cx-bx)*t*u+(dx-cx)*t*t;
      const vy=(by-ay)*u*u+2*(cy-by)*t*u+(dy-cy)*t*t;
      const norm=Math.hypot(vx,vy);
      return {t,x,y,nx:-vy/norm,ny:vx/norm,fade:Math.sin(t*Math.PI)**.7};
    });
  }
  function oil(time) {
    for (const {curve,width,speed} of streams) {
      for (const point of curve) {
        const phase=(point.t-time*speed)*Math.PI*2;
        const wave=Math.sin(phase*2)+.27*Math.sin(phase*5+time*.7);
        const height=width*point.fade*(.69+.2*wave+.14*Math.cos(phase*3));
        // A travelling pressure front reaches each bit of the oil at a
        // different time. Damping keeps the response smooth after release.
        let force=0;
        if (hand.level>.01) {
          const dx=point.x-hand.x, dy=point.y-hand.y;
          force=hand.level*(dx*point.nx+dy*point.ny)*.52*Math.exp(-(dx*dx+dy*dy)/38000);
        }
        for(const pulse of pulses) {
          const age=time-pulse.start;
          const dist=Math.hypot(point.x-pulse.x,point.y-pulse.y);
          const phase=(age*790-dist)/73;
          force+=66*Math.exp(-age*1.7-phase*phase*.17)*Math.sin(phase);
        }
        const offset=point.fade*(12*wave+4*Math.sin(time+point.t*9)+force);
        point.cx=point.x+offset*point.nx;
        point.cy=point.y+offset*point.ny;
        point.wx=height*point.nx;
        point.wy=height*point.ny;
      }
      for (const [a,b,color] of bands) {
        ctx.beginPath();
        for (const p of curve) ctx.lineTo(p.cx+a*p.wx,p.cy+a*p.wy);
        for (let k=100;k>=0;k--) {
          const p=curve[k];
          ctx.lineTo(p.cx+b*p.wx,p.cy+b*p.wy);
        }
        ctx.closePath();
        ctx.fillStyle=color;
        ctx.fill();
      }
      // A specular reflection travels with the thicker crests.
      for(let i=0;i<3;i++) {
        const point=curve[Math.floor(((time*speed+i/3)%1)*100)];
        const r=point.fade*43;
        if (r<1) continue;
        const halo=ctx.createRadialGradient(point.cx,point.cy,0,point.cx,point.cy,r);
        halo.addColorStop(0,'#fff');halo.addColorStop(.09,'#fffdeedd');halo.addColorStop(.33,'#ffe66e95');halo.addColorStop(1,'#ffb40000');
        ctx.fillStyle=halo;ctx.fillRect(point.cx-r,point.cy-r,2*r,2*r);
      }
    }
  }
  // Reuse tiny textured droplet sprites instead of allocating gradients per drop.
  function droplet() {
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=48;
    const c=sprite.getContext('2d');
    const g=c.createRadialGradient(19,14,1,24,24,23);
    [ [0,'white'],[.16,'#ffe593'],[.28,'#bb6408'],
      [.58,'#79300096'],[.86,'#ffb318'],[1,'#fff6c1'] ]
      .forEach(([k,v])=>g.addColorStop(k,v));
    c.fillStyle=g;c.beginPath();c.arc(24,24,22,0,Math.PI*2);c.fill();
    return sprite;
  }
  const bead=ctx && droplet();
  function gleam(x,y,r,light,sharp=false) {
    if(light<.01)return;
    ctx.save();
    ctx.translate(x,y);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=Math.min(1,light);
    const halo=ctx.createRadialGradient(0,0,0,0,0,r);
    halo.addColorStop(0,index?'#dcefff':'#fffbd5');
    halo.addColorStop(.16,index?'#9ccdff8e':'#ffc134a8');
    halo.addColorStop(.53,index?'#76a7ff42':'#ffa01250');
    halo.addColorStop(1,'transparent');
    ctx.fillStyle=halo;
    ctx.fillRect(-r,-r,r*2,r*2);
    if(sharp) {
      ctx.rotate(-.25);
      ctx.scale(1.42,.035);
      ctx.fillRect(-r,-r,r*2,r*2);
      ctx.scale(.012,15);
      ctx.fillRect(-r,-r,r*2,r*2);
    }
    ctx.restore();
  }
  // Surface tension pulls the thin jets back before the free drops land.
  function burst(x,y,side,age,scale) {
    if(age<0 || age>1.58)return;

    ctx.save();
    ctx.translate(x,y);
    ctx.scale(side*scale,scale);
    gleam(0,0,108,Math.exp(-age*5)*.88,true);
    for(let i=0;i<(21);i++){
      const seed=i*2.39996;
      const t=age-.065*(1+Math.sin(seed));
      if(t<=0)continue;
      const vx=132+107*Math.cos(seed*2), vy=265+173*Math.sin(i*3.748);
      const px=vx*t,py=-vy*t+302*t*t;
      const radius=(5.7)*(1+.65*Math.sin(seed+3));
      const opacity=Math.min(1,t*10,Math.max(0,(1.48-t)*2.4),Math.max(0,(80-py)/90));
      if(!opacity)continue;
      ctx.globalAlpha=opacity;
      if(i%4===0 && t<.62) {
        const length=Math.min(1,(.62-t)*3.7);
        const endX=px*length,endY=py*length;
        const w=11*length;
        const jet=ctx.createLinearGradient(0,0,endX,endY);
        jet.addColorStop(0,'#ffac1640');jet.addColorStop(.34,'#fff4ab');
        jet.addColorStop(.6,'#b05003af');jet.addColorStop(.96,'#ffbb1d');
        ctx.fillStyle=jet;
        ctx.beginPath();ctx.moveTo(-w,0);
        ctx.quadraticCurveTo(endX*.4-w*.22,endY*.68,endX,endY);
        ctx.quadraticCurveTo(endX*.4+w*.22,endY*.68,w,0);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(Math.atan2(604*t-vy,vx));
      ctx.scale(1+Math.max(0,.5-t)*1.5,1);
      ctx.drawImage(bead,-radius,-radius,2*radius,2*radius);
      ctx.restore();
    }
    ctx.restore();
  }
  function lightAndSpray(age) {
    {
      const cycle=age+.94;
      burst(710,672,1,cycle%8.4,.93);
      burst(201,490,-1,(cycle+4.2)%8.4,.82);
      // Glints follow the bottle shoulder, the cap and the sweeping oil.
      for(const [x,y,delay] of [[303,282,.65],[397,97,2.62],[712,644,4.25],[193,504,6.7]]){
        const phase=(cycle%8.4-delay);
        gleam(x,y,86,.83*Math.exp(-phase*phase*12),true);
      }
    }
    if(index===2 && age>.34) {
      burst(632,871,1,age-.34,1.3);
      burst(384,874,-1,age-.38,1.1);
    }
    gleam(hand.x,hand.y,index?148:172,hand.level*(hand.held ? .53 : .28));
    for(const pulse of pulses){
      const t=clock-pulse.start;
      gleam(pulse.x,pulse.y,54+t*152,.76*Math.exp(-5*t),true);
      {
        const side=pulse.x<465?-1:1;
        const top=side>0 && pulse.y<355;
        burst(top?720:side>0?709:200,top?192:side>0?675:495,side,t,top ? .69 : 1.25);
      }

    }
  }
  function splash(time) {
    const count=24;
    for(let n=0;n<count;n++) {
      const k=n*37.347, side=n%2?1:-1;
      const t=(time*(.27+.13*(1+Math.cos(k)))+n*.373)%1;
      const r=(2)+(1+Math.sin(k*2))*(4);
      const lift=(130)+82*Math.sin(k);
      const x0=(n%3===0?747:side>0?689:164);
      const y0=(n%3===0?188:side>0?723:536);
      const x=x0+side*(100+100*(1+Math.cos(k*4)))*t;
      const y=y0-lift*4*t*(1-t)+155*t;
      ctx.globalAlpha=Math.min(1,t*6,(1-t)*3)*Math.max(0,Math.min(1,y/100,(1000-y)/115,x/95,(1000-x)/95));
      ctx.drawImage(bead,x-r,y-r,r*2,r*2);
    }
    ctx.globalAlpha=1;
  }
  function render(now) {
    frame=requestAnimationFrame(render);
    if (now-lastTick<(hand.active || pulses.length ? 15 : 32)) return;
    const dt=Math.min(.08,(now-lastTick)/1000);
    clock+=dt;
    lastTick=now;
    const age=clock-entered;
    interaction(dt);
    ctx.clearRect(0,0,1000,1000);
    oil(clock);
    splash(clock);
    lightAndSpray(age);
  }
  function playback() {
    if (frame) cancelAnimationFrame(frame);
    frame=0;
    const stop=paused || reduced.matches;
    stage.classList.toggle('paused',stop);
    const asleep=!visible || document.hidden || panel.open;
    stage.classList.toggle('asleep',asleep);
    const title=paused?'Resume motion':'Pause motion';
    motion.setAttribute('aria-label',title);
    motion.title=title;
    if (stop || asleep || !ctx) {release();return}
    lastTick=performance.now();
    frame=requestAnimationFrame(render);
  }
  function measure() {
    const fits=stage.offsetHeight+header.offsetHeight<=window.innerHeight+2;
    root.classList.toggle('scrollable',!reduced.matches && fits);
    distance=root.offsetHeight-stage.offsetHeight;
    const size=Math.min(1080, Math.round(canvas.clientWidth*Math.min(1.6,devicePixelRatio)));
    if (ctx && (canvas.width!==size || canvas.height!==size)) {
      canvas.width=canvas.height=size;
      ctx.setTransform(size/1000,0,0,size/1000,0,0);
    }
    onScroll();
  }
  motion.addEventListener('click',()=>{
    paused=!paused;
    if (paused || stage.classList.contains('still')) {
      stage.classList.remove('still');
      // Settle entrances before pausing so no text or products freeze mid-fade.
      stage.getAnimations({subtree:true}).forEach(animation=>{
        if (animation.effect.getTiming().iterations === 1 && animation.playbackRate) animation.finish();
      });
    }
    playback();
  });
  reduced.addEventListener('change',()=>{resetInteraction();measure();playback()});
  new MutationObserver(playback).observe(panel,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',playback);
  window.addEventListener('resize',measure);
  window.addEventListener('scroll',onScroll,{passive:true});
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;playback()}).observe(stage);
  measure();
  playback();
})();

