'use strict';
// Common deterministic simulation. No browser, rendering or wall clock dependencies.
const Racing=(()=>{
  const {sin,cos,abs,min,max,sqrt,PI,atan2,sign}=Math;
  const clamp=(n,lo,hi)=>max(lo,min(hi,n));
  const wrap=a=>atan2(sin(a),cos(a));
  const mix=(a,b,t)=>a+(b-a)*t;
  const turn=(a,b,t)=>a+wrap(b-a)*t;
  const STEP=.01, WALL=7.68, TARMAC=5.75;
  const paints=['#ece8d8','#e7ac39','#3874ae','#c34232'];
  const styles=[
    {name:'Осторожный',gap:21,room:3.85,pace:.74},
    {name:'Сбалансированный',gap:16,room:3.24,pace:.84},
    {name:'Агрессивный',gap:12,room:2.82,pace:.94}
  ];
  const baseline=[
    {entry:20,braking:12,line:1.05},
    {entry:22,braking:10,line:1.35},
    {entry:24,braking:8,line:1.65}
  ];
  function circuit(){
    const mirror=1;
    const sections=[];
    let x=0,z=0,a=0,length=0;
    function project(line,d){
      const theta=line.a+d*line.k;
      const dx=line.k?(cos(line.a)-cos(theta))/line.k:d*sin(theta);
      const dz=line.k?(sin(line.a)-sin(theta))/line.k:-d*cos(theta);
      return {x:line.x+dx,z:line.z+dz,a:theta,k:line.k};
    }
    function add(distance,k=0){
      if(distance<.001)return;
      const part={x,z,a,k:k*mirror,s:length};
      sections.push(part);length+=distance;
      ({x,z,a}=project(part,distance));
    }
    const arc=(r,angle)=>add(abs(angle)*r,sign(angle)/r);
    const q=PI/2;

    // Pass 96: fast opening, tightening S, back straight, double switchback.
    add(166);arc(55,q);add(64);arc(55,q);
    add(34);
    arc(37,.94);add(38);arc(37,-1.88);add(38);arc(37,.94);
    add(115-z);arc(45,q);
    add(132+x-45);arc(45,q);
    add(128);arc(43,PI);add(70);arc(23,-PI);add(57);
    if(Math.hypot(x,z)>.001 || abs(wrap(a))>.001)throw Error('Разрыв трассы');
    const mod=s=>((s%length)+length)%length;
    // Lookup table avoids searching the entire circuit for every AI sample.
    let index=0;
    const lookup=Array.from({length:Math.ceil(length)},(_,i)=>{
      while(sections[index+1]?.s<=i) index++;
      return index;
    });
    function sample(s,d=0){
      s=mod(s);
      let i=lookup[Math.floor(s)];
      while(sections[i+1]?.s<=s)i++;
      const line=sections[i],p=project(line,s-line.s);
      p.x+=d*cos(p.a);p.z+=d*sin(p.a);
      return p;
    }
    const gates=Array.from({length:Math.ceil(length/32)},(_,i)=>(i+1)*length/Math.ceil(length/32));
    const points=Array.from({length:Math.ceil(length/3)},(_,i)=>sample(i*3));

    const corners=sections.filter(section=>section.k).map(section=>{
      const end=sections[sections.indexOf(section)+1]?.s??length;
      return {...section,end};
    });
    return {length,sample,points,mod,gates,corners};
  }
  const track=circuit();
  function racer(id,solo=false){
    const s=solo?0:[0,5,-10,-5][id],d=solo?0:id%2?2:-2;
    const pos=track.sample(s,d);
    return {id,s,d,...pos,yaw:pos.a,course:pos.a,v:0,steer:0,rotation:0,slide:0,
      brake:false,hand:0,lockTicks:0,done:0,impact:0,gate:0,off:false,outs:0,hits:0,pass:0,passTime:0};
  }
  function pose(p){Object.assign(p,track.sample(p.s,p.d))}

  // Positions are integrated along the local tangent/normal frame of the road.
  // v is ground speed, yaw the nose, course the actual direction of travel.
  function drive(p,input){
    const speed=abs(p.v), road=track.sample(p.s);
    const gravel=clamp((abs(p.d)-TARMAC)/1.12,0,1);
    // Even a single touch between two slow frames engages the rear axle briefly.
    if(input.hand && !p.hand)p.lockTicks=14;
    const lock=!!input.hand || p.lockTicks>0;
    if(p.lockTicks)p.lockTicks--;
    p.hand=lock?p.hand+STEP:0;
    p.brake=lock || !!input.brake;
    const power=clamp(+input.gas||0,0,1);
    const drag=1.75+.00185*speed*speed+gravel*(1.9+speed*.23);
    if(lock){
      p.v=sign(p.v)*max(0,speed-STEP*(drag+(p.hand<.25?8.5:17.5)));
    }else if(input.brake){
      if(p.v>0){
        p.v=max(0,p.v-STEP*(19+drag)*(1-.32*gravel));p.reverse=0;
      }else if((p.reverse=(p.reverse||0)+STEP)>.45)p.v=max(-8,p.v-STEP*5);
    }else{
      p.reverse=0;
      const thrust=power*(p.v<0?17:12.9*(1-.38*gravel));
      p.v=clamp(p.v+thrust*STEP,-8,51);
      p.v=sign(p.v)*max(0,abs(p.v)-drag*STEP);
    }

    const intent=clamp(input.steer||0,-1,1);
    const counter=intent*wrap(p.yaw-p.course)<-.022;
    p.steer=mix(p.steer,intent,STEP*(counter?24:18-speed*.137));
    const grip=(33-13*gravel);
    const yawLimit=min(1.98,speed*.207,grip/max(1,speed));
    const kick=lock && speed>6 ? (p.hand<.34?1.98:1.26):1;
    const error=wrap(p.yaw-road.a);
    const align=(.51+1.24*(1-abs(intent)))*min(1,speed/8);
    const target=yawLimit*p.steer*sign(p.v)*kick-error*align;
    p.rotation=mix(p.rotation,target,STEP*(counter?23:14));
    p.yaw=road.a+clamp(error+p.rotation*STEP,-1.38,1.38);
    const slip=wrap(p.yaw-p.course);
    const response=.046+speed*.00145+gravel*.079+(lock?.19:0);
    const lateralLimit=grip*(lock?.88:1.07)/max(4,speed);
    p.course+=clamp(slip/response*(counter?1.55:1),-lateralLimit,lateralLimit)*STEP;
    p.slide=abs(slip);
    const travel=wrap(p.course-road.a);
    p.s+=p.v*cos(travel)*STEP/(1-road.k*p.d);
    p.d+=p.v*sin(travel)*STEP;
    p.impact=max(0,p.impact-STEP);
    if(abs(p.d)>WALL){
      const side=sign(p.d);
      p.d=side*(WALL-.06);
      if(!p.impact){
        p.hits++;
        p.v*=clamp(.79-abs(sin(travel))*.5,.34,.77);
      }
      p.impact=.22;
      p.yaw=road.a-side*.18*sign(p.v);p.course=road.a-side*.34*sign(p.v);
      p.rotation*=.1;p.steer*=.16;
    }
  }

  // This controller can only return driver inputs. Every car then goes through drive().
  function pilot(p,field,profile,style){
    const v=max(0,p.v),look=clamp(7+v*.32,9,23);
    let target=51*style.pace,lane=0;
    const here=track.mod(p.s);
    for(const c of track.corners){
      let ahead=c.s-here;
      if(ahead< -track.length/2)ahead+=track.length;
      const width=c.end-c.s;
      if(ahead< -width || ahead>108)continue;
      const entry=sqrt(profile.entry/abs(c.k))*style.pace;
      const distance=max(0,ahead-profile.braking);
      target=min(target,sqrt(entry*entry+2*18.6*distance));
      if(ahead<look+28){
        const t=clamp((look-ahead)/width,0,1);
        lane+=sign(c.k)*profile.line*(1.6*sin(PI*t)-.54)*clamp((look+28-ahead)/22,0,1);
      }
    }
    let near=false;
    for(const other of field){
      if(other===p || other.done)continue;
      const gap=other.s-p.s,side=other.d-p.d;
      if(gap< -4.7 || gap>style.gap+max(0,v-other.v)*.62)continue;
      if(abs(side)>style.room+1.2 && abs(other.d-lane)>style.room)continue;
      near=true;
      if(p.passTime<=0){
        p.pass=abs(other.d)>3?-sign(other.d):(side>0?-1:1);
        p.passTime=.64;
      }
      lane=clamp(other.d+p.pass*style.room,-4.7,4.7);
      if(gap>0 && gap<8.5 && abs(side)<2.33)target=min(target,max(4,other.v-1.6));
    }
    p.passTime=max(0,p.passTime-STEP);
    if(!near && p.passTime>0)lane=p.pass*2.35;
    if(abs(p.d)>TARMAC){lane=0;target=min(target,22)}
    const aim=track.sample(p.s+look,lane);
    const diff=wrap(atan2(aim.x-p.x,p.z-aim.z)-p.yaw);
    const steer=clamp(diff*5.7-wrap(p.yaw-p.course)*.78,-1,1);
    return {steer,gas:clamp((target-p.v)*.87+.34,0,1),brake:p.v>target+.65};
  }
  function contact(a,b){
    if(a.done || b.done)return;
    const longitudinal=b.s-a.s,side=b.d-a.d;
    if(abs(longitudinal)>=4.31 || abs(side)>=2.08)return;
    for(const p of [a,b]){
      if(!p.impact)p.hits++;
      p.impact=.19;
    }
    if(4.31-abs(longitudinal)<2.08-abs(side)){
      const front=longitudinal>=0?b:a,back=front===a?b:a;
      const impulse=max(0,back.v-front.v)*.58;
      back.v-=impulse;front.v+=impulse*.77;
      back.s-=4.31-abs(longitudinal);
    }else{
      const push=(2.082-abs(side))*(side>=0?1:-1)*.52;
      a.d=clamp(a.d-push,-WALL,WALL);b.d=clamp(b.d+push,-WALL,WALL);
      const nudge=sign(push)*.032;
      a.course-=nudge;b.course+=nudge;
    }
  }
  function passed(p,old){
    const g=track.gates[p.gate];
    if(p.s<=old || old>=g || p.s<g || abs(p.d)>WALL || p.s-old>.8)return false;
    return ++p.gate===track.gates.length;
  }
  function step(field,controls,tick){
    for(let i=0;i<field.length;i++){
      const p=field[i];if(p.done)continue;
      p.old=p.s;drive(p,controls[i]);
    }
    for(let i=0;i<field.length;i++)for(let j=i+1;j<field.length;j++)contact(field[i],field[j]);
    for(const p of field){
      if(p.done)continue;
      pose(p);
      if(abs(p.d)>TARMAC && !p.off)p.outs++;
      p.off=abs(p.d)>TARMAC;
      if(passed(p,p.old))p.done=(tick-1+(track.length-p.old)/(p.s-p.old))*STEP;
    }
  }
  function advance(field,input,tick,profiles){
    const controls=field.map(p=>p.id && !p.done?pilot(p,field,profiles[p.id-1],styles[p.id-1]):input);
    step(field,controls,tick);
  }
  const compare=(a,b)=>a.done&&b.done?a.done-b.done:a.done?-1:b.done?1:b.s-a.s;
  function rank(field){return [...field].sort(compare).indexOf(field[0])+1}
  return {track,racer,pose,drive,pilot,step,advance,passed,rank,styles,baseline,paints,STEP,wrap,mix,turn,clamp};
})();
if(typeof module!=='undefined')module.exports=Racing;
