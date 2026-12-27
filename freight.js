(() => {
  const section = document.querySelector('.freight');
  const find = selector => section.querySelector(selector);
  const panel = find('.depot'), truck = find('.vehicle'), lanes = find('.lines');
  const stops = [...section.querySelectorAll('.stops button')];
  const links = section.querySelectorAll('.stops i');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = ['Castrol EDGE','Castrol Activ','Castrol CRB'];
  const clamp = x => Math.max(0, Math.min(1,x));
  // Source rectangles in the Castrol sprite, grouped by product range.
  const sprites = [
    [[60,12,306,402],[33,445,357,370],[25,851,361,378]],
    [[523,12,193,402],[445,445,360,370],[439,851,364,378]],
    [[885,12,307,402],[856,445,362,370],[851,850,366,380]]
  ];
  // Each row specifies the package type, count and height in the 368 x 618 bed.
  const loads = [
    [[0,3,150],[1,2,148],[0,4,117],[2,2,172]],
    [[1,2,159],[0,5,143],[0,5,143],[1,3,133]],
    [[2,2,173],[0,3,142],[1,3,110],[2,2,173]]
  ].map(rows => {
    let top=6;
    return rows.flatMap(([type,count,h])=>{
      const pitch=360/count;
      const row=Array.from({length:count},(_,i)=>[6+i*pitch,top,pitch-4,h,type]);
      top+=h+4;
      return row;
    });
  });
  const goods = find('.goods');
  let activeLoad = -1, animations = [];
  function loadBed(index) {
    if (index === activeLoad) return;
    animations.forEach(animation => animation.cancel());
    animations = [];
    activeLoad = index;
    goods.replaceChildren();
    if (index < 0) return;
    const items = loads[index];
    items.forEach(([x,y,w,h,type],n) => {
      const [sx,sy,sw,sh] = sprites[index][type];
      const piece = document.createElement('i');
      piece.className = 'parcel '+['can','carton','round'][type];
      Object.assign(piece.style,{
        left:x/368*100+'%', top:y/618*100+'%',
        width:w/368*100+'%', height:h/618*100+'%',
        backgroundSize:1254/sw*100+'% '+1254/sh*100+'%',
        backgroundPosition:sx/(1254-sw)*100+'% '+sy/(1254-sh)*100+'%'
      });
      goods.append(piece);
      if (reduced.matches || !piece.animate) return;
      const side = x+w/2 < 184 ? -1 : 1;
      const standing = type===0;
      const angle = side * (standing ? 3 : type === 2 ? 48 : 8);
      const start = side * (standing ? 60 : 132)/w*100;
      const drop = piece.animate([
        {opacity:0, transform:'translate('+start+'%,-36%) rotate('+angle+'deg) scale(1.22)', easing:'ease-out'},
        {opacity:1, transform:'translate('+start*.23+'%,-13%) rotate('+angle*.28+'deg) scale(1.14)', offset:.42, easing:'ease-in'},
        {opacity:1, transform:'scale(.975)',offset:.81,easing:'ease-out'},
        {opacity:1, transform:'scale(1)'}
      ], {duration:index===2?420:370,delay:n*[90,72,110][index],fill:'backwards'});
      animations.push(drop);
    });
  }
  let current = -1;
  function show(index, progress) {
    links.forEach((line,i) => line.style.setProperty('--progress',clamp(progress-i)));
    if (current === index) return;
    current = index;
    stops.forEach((button,i) => {
      button.classList.toggle('past', i < index);
      if (i === index) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
    find('small').textContent = 'Load 0'+(index+1)+' / 03';
    find('strong').textContent = names[index];
  }
  function distance() {
    return parseFloat(getComputedStyle(panel).top) - section.getBoundingClientRect().top;
  }
  function update(){
    if (reduced.matches) {
      truck.style.transform = lanes.style.transform = '';
      animations.forEach(a => a.finish());
      loadBed(Math.max(0,current));
      show(Math.max(0,current),Math.max(0,current));
      return;
    }
    const y = distance(), height = panel.offsetHeight;
    const p = clamp(y / (section.offsetHeight-height));
    const entering = clamp(-y / (height*.68));
    truck.style.transform = 'translateY('+(entering*entering*90)+'%)';
    lanes.style.transform = 'translateY('+(clamp((y/height+.68)/2.5)*48)+'%)';
    const index = p < .3 ? 0 : p < .68 ? 1 : 2;
    loadBed(y < -height*.26 ? -1 : index);
    // Let a fast swipe catch up before the next stop.
    const phase = (p-[0,.3,.68][index])/[.3,.38,.32][index];
    if (phase > .62) {
      for (const animation of animations) {
        if (animation.playState === 'running' && animation.playbackRate === 1)
          animation.updatePlaybackRate(2.5);
      }
    }
    show(index, clamp((p-.1)/.2)+clamp((p-.48)/.2));
  }
  function go(index){
    const i = (index+3)%3;
    if (reduced.matches) { loadBed(i); show(i,i); }
    else scrollTo({top:scrollY-distance()+(section.offsetHeight-panel.offsetHeight)*[0,.41,.8][i],behavior:'smooth'});
  }
  stops.forEach((button,i) => button.onclick = () => go(i));
  find('.manifest button:first-child').onclick = () => go(current-1);
  find('.manifest button:last-child').onclick = () => go(current+1);
  reduced.addEventListener('change', update);
  window.addEventListener('resize',update);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      update();
      window.addEventListener('scroll',update,{passive:true});
    } else window.removeEventListener('scroll',update);
  }).observe(section);
  update();
})();
