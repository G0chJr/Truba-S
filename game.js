'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const {track,racer,rank,STEP,clamp,mix,turn,paints}=Racing;
  const {round,max,min,abs}=Math;
  const root='pass96:v2:'+new URL('./',location.href).pathname+':';
  const options={auto:true,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,
    sound:true,ghost:true,steering:100};
  let totals={race:null,trial:null,wins:0},best=null;
  function read(key){
    try{return JSON.parse(localStorage.getItem(root+key))}catch{return null}
  }
  function save(key,data){
    try{localStorage.setItem(root+key,JSON.stringify(data));return true}catch{return false}
  }
  const prefs=read('options')||{};
  for(const key in options){
    if(typeof prefs[key]===typeof options[key])options[key]=prefs[key];
    const control=$(key);
    if(key==='steering')control.value=options[key];else control.checked=options[key];
    control.oninput=()=>{
      options[key]=key==='steering'?+control.value:control.checked;
      syncSound();save('options',options);
    };
  }
  const records=read('totals');
  if(records && Number.isFinite(records.wins))totals=records;
  const data=read('ghost');
  if(data?.time>0 && Array.isArray(data.frames)&& data.frames.length>1 &&
    data.frames.every((f,i)=>Array.isArray(f)&&f.length===4&&f.every(Number.isFinite)&&
    (i===0?f[0]===0:f[0]>data.frames[i-1][0])) && data.frames.at(-1)[0]===data.time){
    best=data;totals.trial=data.time;
  }
  let mode='home',previous,solo=false,field,driver,ticks=0,time=0,debt=0,last=0;
  let trace,ghostIndex=0,profiles,cinema=0,countdown=3,rollout;
  const live=()=>mode==='run';
  const pad=(n,count=2)=>String(n).padStart(count,'0');
  function clock(t){
    const ms=round(t*1000);
    return pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+'.'+pad(ms%1000,3);
  }

  function ghost(t){
    if(!solo || !best || !options.ghost || t>best.time || mode==='finish')return null;
    const frames=best.frames;
    while(ghostIndex<frames.length-2 && frames[ghostIndex+1][0]<t)ghostIndex++;
    const [t0,x,z,a]=frames[ghostIndex],[t1,X,Z,A]=frames[ghostIndex+1];
    const k=clamp((t-t0)/(t1-t0),0,1);
    return {x:mix(x,X,k),z:mix(z,Z,k),yaw:turn(a,A,k)};
  }

  let audio, master, engine, motor, enabled=options.sound;
  function unlock(){
    if(!enabled) return;
    try {
      if(!audio){
        audio=new (window.AudioContext||window.webkitAudioContext)();
        master=audio.createGain(); master.gain.value=.3; master.connect(audio.destination);
        const filter=audio.createBiquadFilter();filter.frequency.value=300;
        engine=audio.createGain();engine.gain.value=0;engine.connect(filter);filter.connect(master);
        motor=[1,1.012,2].map(()=>{
          const o=audio.createOscillator();o.type='sawtooth';o.connect(engine);o.start();return o;
        });
      }
      if(audio.state!=='running') audio.resume().catch(()=>{});
    } catch { enabled=false; syncSound() }
  }
  function beep(hz,duration=.12) {
    if(!audio || !enabled) return;
    const t=audio.currentTime, o=audio.createOscillator(), gain=audio.createGain();
    o.frequency.value=hz;o.type='sine';o.connect(gain);gain.connect(master);
    gain.gain.setValueAtTime(.42,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    o.start(t);o.stop(t+duration);
  }

  function syncSound(){
    enabled=options.sound;
    if(master)master.gain.value=enabled?.3:0;
    $('sound').checked=enabled;
    $('toggle').textContent=enabled?'Выключить звук':'Включить звук';
  }
  $('toggle').onclick=()=>{
    options.sound=!options.sound;syncSound();save('options',options);
  };
  syncSound();
  function makeMap(route,target){
    const w=target.width,h=target.height,margin=22;
    const points=route.points, minX=min(...points.map(p=>p.x)),maxX=max(...points.map(p=>p.x));
    const minZ=min(...points.map(p=>p.z)),maxZ=max(...points.map(p=>p.z));
    const k=min((w-2*margin)/(maxX-minX),(h-2*margin)/(maxZ-minZ));
    const X=x=>w/2+k*(x-(minX+maxX)/2),Z=z=>h/2+k*(z-(minZ+maxZ)/2);
    const base=document.createElement('canvas');base.width=w;base.height=h;
    const g=base.getContext('2d');
    g.lineJoin='round';g.beginPath();
    for(const p of points)g.lineTo(X(p.x),Z(p.z));
    g.closePath();
    for(const [color,width] of [['#020721',15],['#a79e86',10],['#ece6cb',5]]){
      g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    g.fillStyle='#e95b38';g.fillRect(X(0)-15,Z(0)-4,30,8);
    const dest=target.getContext('2d');
    return (drivers=[],other=null)=>{
      dest.clearRect(0,0,w,h);dest.drawImage(base,0,0);
      if(other){
        dest.strokeStyle='#42fff1';dest.lineWidth=3;
        dest.beginPath();dest.arc(X(other.x),Z(other.z),9,0,2*Math.PI);dest.stroke();
      }
      for(let i=drivers.length-1;i>=0;i--){
        const p=drivers[i];
        if(p.id && p.done)continue;
        dest.save();dest.translate(X(p.x),Z(p.z));
        dest.beginPath();
        if(p.id)dest.arc(0,0,7,0,Math.PI*2);
        else{dest.rotate(p.yaw);dest.moveTo(0,-16);dest.lineTo(12,13);dest.lineTo(0,8);dest.lineTo(-12,13);dest.closePath()}
        dest.strokeStyle='#0a0320';dest.lineWidth=5;dest.stroke();
        dest.fillStyle=p.id?paints[p.id]:'#fff5ba';dest.fill();dest.restore();
      }
    };
  }

  const radar=makeMap(track,$('map'));
  const keys=new Set(),pointers=new Map();
  const buttons=[...document.querySelectorAll('[data-key]')];
  const codes={ArrowUp:'gas',KeyW:'gas',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',
    KeyD:'right',KeyS:'brake',ArrowDown:'brake',Space:'hand'};
  let tap=false;
  function clear(){
    keys.clear();pointers.clear();tap=false;
    for(const b of buttons)b.classList.remove('down');
  }
  function input(){
    const down=new Set([...pointers.values(),...[...keys].map(code=>codes[code])]);
    if(options.auto&&!down.has('brake'))down.add('gas');
    if(tap)down.add('hand');
    for(const b of buttons)b.classList.toggle('down',down.has(b.dataset.key));
    return {hand:down.has('hand'),gas:down.has('gas'),brake:down.has('brake'),
      steer:(+down.has('right')-down.has('left'))*options.steering/100};
  }
  function pointer(e){
    if(!live() || e.target.closest('button:not([data-key])'))return;
    if(e.type==='pointerdown'){
      if(e.button!==0)return;
      e.preventDefault();e.target.setPointerCapture(e.pointerId);
    }else if(!pointers.has(e.pointerId))return;
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]');
    const value=target?.dataset.key||(e.clientX<innerWidth/2?'left':'right');
    if(value==='hand')tap=true;
    pointers.set(e.pointerId,value);
  }
  addEventListener('pointerdown',pointer);addEventListener('pointermove',pointer);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])addEventListener(name,e=>pointers.delete(e.pointerId));
  addEventListener('keydown',e=>{
    if(e.repeat && (codes[e.code]||e.code==='KeyR')){e.preventDefault();return}
    if(codes[e.code] && live()){
      e.preventDefault();keys.add(e.code);if(e.code==='Space')tap=true;
    }else if(e.code==='Escape'&&!e.repeat){
      if(mode==='paused')resume();
      else if(['records','settings'].includes(mode))home();
      else if(['intro','outro'].includes(mode))skip();
      else pause();
    }else if(e.code==='KeyR'&&['paused','run','finish','outro'].includes(mode))play(solo,true);
    else if(e.code==='Enter'&&!e.repeat&&!e.target.closest('button')){
      if(mode==='home')play(false);
      else if(mode==='finish')play(solo,true);
      else skip();
    }
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  for(const name of ['blur','pagehide'])addEventListener(name,()=>{clear();pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();pause()}});
  document.addEventListener('contextmenu',e=>{if(live())e.preventDefault()});
  document.addEventListener('touchmove',e=>{if(live())e.preventDefault()},{passive:false});

  function change(m){
    clear();mode=$('game').dataset.mode=m;
    const result=m==='finish'||m==='outro';
    $('panel').hidden=!result&&!['paused','settings','records'].includes(m);
    $('result').hidden=!result;
    $('preferences').hidden=m!=='settings';
    $('recordsBox').hidden=m!=='records';
    $('resume').hidden=$('toggle').hidden=m!=='paused';
    $('retry').hidden=!result && m!=='paused';
    $('retry').textContent=result?'Ещё заезд':'Начать заново';
    $('count').textContent=m==='count'?Math.ceil(countdown):'';
    $('error').hidden=true;
    if(engine)engine.gain.setTargetAtTime(live()?.19:0,audio.currentTime,.028);
  }
  function home(){
    change('home');
    try{World.service()}catch(err){console.error(err);$('error').hidden=false}
  }
  function play(trial,quick=false){
    solo=trial;unlock();
    time=ticks=debt=ghostIndex=cinema=0;countdown=3;
    field=Array.from({length:solo?1:4},(_,i)=>racer(i,solo));
    driver=field[0];
    profiles=Racing.baseline.map((safe,i)=>{
      const item=globalThis.rallyProfiles?.[i];
      return Object.freeze({...((item && ['line','entry','braking'].every(k=>Number.isFinite(item[k])))?item:safe)});
    });
    trace=[[0,driver.x,driver.z,driver.yaw]];
    $('pad').classList.toggle('auto',options.auto);
    $('help').textContent=(options.auto?'':'W  Газ　')+'A / D  Руль　 S  Тормоз　 Пробел  Ручник　 R  Заново';
    $('rankTitle').textContent=solo?'Рекорд':'Место';
    change(!quick&&!options.reduce?'intro':'count');
    try{
      World.start(field);World.render(field,null,mode,0,options.reduce,0);
    }catch(err){console.error(err);home();$('error').hidden=false;return}
    last=performance.now();
    if(mode==='count')beep(490);
  }
  function pause(){
    if(!['run','intro','count'].includes(mode))return;
    previous=mode;$('tag').textContent=solo?'На время':'Гонка';$('heading').textContent='Пауза';
    driver.lockTicks=0;driver.hand=0;
    change('paused');if(audio)audio.suspend().catch(()=>{});
  }
  function resume(){unlock();last=performance.now();change(previous)}
  function skip(){
    if(mode==='intro'){
      change('count');World.render(field,null,'count',0,options.reduce,0);beep(490);last=performance.now();
    }else if(mode==='outro'){
      // Skipping a shot only moves the presentation camera, never a racer.
      World.render([rollout,...field.slice(1)],null,'outro',1,false,0);
      change('finish');
    }
  }
  function setPanel(m,heading){
    $('tag').textContent='Перевал 96';$('heading').textContent=heading;change(m);
  }
  $('settings').onclick=()=>setPanel('settings','Настройки');
  $('records').onclick=()=>{
    $('raceBest').textContent=totals.race?clock(totals.race):'—';
    $('trialBest').textContent=totals.trial?clock(totals.trial):'—';
    $('wins').textContent=totals.wins;
    setPanel('records','Рекорды');
  };
  $('race').onclick=()=>play(false);$('trial').onclick=()=>play(true);
  $('quick').onclick=$('retry').onclick=()=>play(solo,true);
  $('pause').onclick=pause;$('resume').onclick=resume;$('menu').onclick=home;$('skip').onclick=skip;

  // If the player won, finish the other cars in a copy of the exact simulation.
  // This gives an actual finishing gap without delaying the replay button.
  function raceGap(position){
    const copy=field.map(p=>({...p}));
    for(let n=ticks+1;n<=ticks+9000 && !copy.slice(1).some(p=>p.done);n++)
      Racing.advance(copy,{},n,profiles);
    const rival=min(...copy.slice(1).filter(p=>p.done).map(p=>p.done));
    if(!Number.isFinite(rival))return 'Соперники вне лимита';
    return (position===1?'Отрыв  ':'До лидера  +')+abs(rival-time).toFixed(3)+' с';
  }
  function finish(){
    time=driver.done;
    const pos=rank(field),key=solo?'trial':'race',old=totals[key];
    const improved=!old || time<old;
    let saved=true;
    if(!solo && pos===1)totals.wins++;
    if(improved){
      totals[key]=time;
      if(solo){
        trace.push([time,driver.x,driver.z,driver.yaw]);
        best={time,frames:trace};saved=save('ghost',best);
      }
    }
    saved=save('totals',totals)&&saved;
    $('tag').textContent=solo?'На время':'Гонка · '+pos+' место из 4';
    $('heading').textContent=solo?(improved?'Рекорд':'Финиш'):(pos===1?'Победа!':'Финиш');
    $('time').textContent=clock(time);
    $('gap').textContent=solo?(!old?'Первый рекорд':(time<old?'−':'+')+abs(time-old).toFixed(3)+' с к рекорду'):raceGap(pos);
    $('message').textContent=saved?'':'Сохранено только до закрытия страницы';
    cinema=0;rollout={...driver,brake:true};
    change(options.reduce?'finish':'outro');beep(940,.5);
  }
  function step(controls){
    Racing.advance(field,controls,++ticks,profiles);time=ticks*STEP;
    if(driver.done){finish();return}
    if(solo && ticks%5===0)trace.push([time,+driver.x.toFixed(3),+driver.z.toFixed(3),+driver.yaw.toFixed(4)]);
  }
  function renderRace(dt){
    const other=ghost(time);
    World.render(field,other,'run',0,options.reduce,dt);
    radar(field,other);
    const v=abs(driver.v),kmh=round(v*3.6);
    $('place').textContent=solo?(best?clock(best.time):'—'):rank(field)+' / 4';
    $('speed').textContent=(driver.v<0?'R ':'')+kmh;
    $('timer').textContent=clock(time);
    $('bar').style.width=clamp(driver.s/track.length*100,0,100)+'%';
    const k=track.sample(driver.s+max(14,v*1.35)).k;
    $('turn').textContent=driver.off?'Гравий':v<.05&&!options.auto?'Удерживай газ':
      k && v>Math.sqrt(33/abs(k))+2?(k>0?'Тормози  ›':'‹  Тормози'):'';
    if(audio && engine && enabled){
      const base=34+(kmh%38)*2+v*.5;
      motor.forEach((o,i)=>o.frequency.setTargetAtTime(base*[1,1.012,2][i],audio.currentTime,.045));
    }
  }
  function frame(now){
    requestAnimationFrame(frame);
    const dt=max(0,(now-last)/1000);last=max(last,now);
    if(mode==='intro'){
      cinema=min(1,cinema+min(.12,dt)/1.52);
      World.render(field,null,'intro',cinema,false,dt);
      if(cinema===1)skip();
    }else if(mode==='count'){
      const n=Math.ceil(countdown);
      countdown-=min(dt,.25);
      if(countdown<=0){
        change('run');beep(980,.29);renderRace(0);
      }else if(Math.ceil(countdown)!==n){
        $('count').textContent=Math.ceil(countdown);beep(490);
      }
    }else if(live()){
      if(dt>1.3){pause();return}
      debt+=dt;
      const controls=input();
      while(debt+1e-10>=STEP&&live()){step(controls);tap=false;debt-=STEP}
      if(live())renderRace(dt);
      else World.render(field,null,'run',0,options.reduce,dt);
    }else if(mode==='outro'){
      const d=min(.1,dt);
      cinema=min(1,cinema+d/2);
      rollout.v=max(0,rollout.v-29*d);rollout.s+=rollout.v*d;
      Racing.pose(rollout);rollout.yaw=turn(rollout.yaw,rollout.a,1-Math.exp(-d*5));
      World.render([rollout,...field.slice(1)],null,'outro',cinema,false,d);
      if(cinema===1)skip();
    }
  }
  addEventListener('resize',World.resize);
  $('view').addEventListener('webglcontextlost',event=>{event.preventDefault();pause()});
  $('view').addEventListener('webglcontextrestored',World.resize);
  home();requestAnimationFrame(frame);
  if('serviceWorker' in navigator){
    const scope=new URL('./',location.href).href;
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(async registration=>{
      const ready=await navigator.serviceWorker.ready;
      if(ready.scope!==scope || registration.scope!==scope)return;
      const channel=new MessageChannel();
      channel.port1.onmessage=e=>{if(e.data==='cached') $('offline').hidden=false};
      ready.active.postMessage('check-cache',[channel.port2]);
    }).catch(()=>{ /* The game also runs without service workers. */ });
  }
})();
