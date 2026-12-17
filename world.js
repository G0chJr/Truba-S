'use strict';
// Procedural Three.js scenery. Geometry is batched by material to keep draw calls low.
const World=(()=>{
  const T=THREE;
  const {PI,cos,sin,abs,min,max}=Math;
  const {paints,clamp,mix,turn}=Racing;
  const ink='#142029', rubber='#15191a';
  let renderer,scene,camera,stage,vehicles=[],phantom,lights,marks;
  let chase=0,mode,trail=[],markIndex=0,previousMarks=[],lastScene,gantry;
  const common=new Map();
  function texture(w,h,draw){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(c);
    tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
    return tex;
  }
  function cached(name,create){
    if(!common.has(name))common.set(name,create());
    return common.get(name);
  }
  function material(map,options={}){
    return new T.MeshBasicMaterial({side:T.DoubleSide,map,vertexColors:true,...options});
  }
  class Batch {
    constructor(){this.pos=[];this.colors=[];this.uv=[];this.indices=[]}
    quad(a,b,c,d,hex,u=0,v=0,w=1,h=1){
      const offset=this.pos.length/3, color=new T.Color(hex);
      this.pos.push(...a,...b,...c,...d);
      this.uv.push(u,v,u+w,v,u+w,v+h,u,v+h);
      for(let i=0;i<4;i++)this.colors.push(color.r,color.g,color.b);
      this.indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
    }
    box(x,y,z,w,h,d,color,shade=true){
      const [l,r,b,t,f,k]=[x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2];
      const side=shade?new T.Color(color).multiplyScalar(.62):color;
      const roof=shade?new T.Color(color).multiplyScalar(1.34):color;
      this.quad([l,b,k],[r,b,k],[r,t,k],[l,t,k],color);
      this.quad([r,b,f],[l,b,f],[l,t,f],[r,t,f],color);
      this.quad([l,b,f],[l,b,k],[l,t,k],[l,t,f],side);
      this.quad([r,b,k],[r,b,f],[r,t,f],[r,t,k],side);
      this.quad([l,t,k],[r,t,k],[r,t,f],[l,t,f],roof);
      this.quad([l,b,f],[r,b,f],[r,b,k],[l,b,k],side);
    }
    mesh(parent,mat=material(null)){
      const g=new T.BufferGeometry();
      for(const [name,arr,size] of [['position',this.pos,3],['uv',this.uv,2],['color',this.colors,3]])
        g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
      g.setIndex(this.indices);
      const m=new T.Mesh(g,mat);parent.add(m);return m;
    }
  }


  function landscape(){
    return cached('sky',()=>texture(1400,1400,Art.mountains));
  }
  function roadTexture(){
    return cached('road',()=>texture(1024,1024,(ctx,w,h)=>{
      const rand=Art.random(902);
      const gradient=ctx.createLinearGradient(0,0,w,0);
      for(const [t,col] of [[0,'#444a46'],[.11,'#746e61'],[.145,'#5b635e'],[.23,'#505856'],[.39,'#515a5f'],[.52,'#727c7e'],[.82,'#41494b'],[.86,'#62685d'],[.91,'#867762'],[1,'#515449']])gradient.addColorStop(t,col);
      ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
      for(const x of [241,373,648,780]){
        const fade=ctx.createLinearGradient(x-45,0,x+45,0);
        fade.addColorStop(0,'#131d2300');fade.addColorStop(.5,'#18262c72');fade.addColorStop(1,'#18262c00');
        ctx.fillStyle=fade;ctx.fillRect(x-45,0,90,h);
      }
      for(let j=0;j<90;j++){
        const x=155+rand()*680,y=rand()*h;
        ctx.fillStyle='#cee0df20';ctx.fillRect(x,y,rand()*44,rand()*50);
        for(let l=0;l<19;l++)ctx.fillRect(x+rand()*48-19,y+rand()*61-6,rand()*39,1);
      }
      for(const x of [165,852]){
        ctx.fillStyle='#ccccaf';ctx.fillRect(x,0,7,h);
      }
      for(let i=0;i<5;i++){
        ctx.fillStyle='#e4d7b4';ctx.fillRect(507,i*205,10,89);
      }
      for(let i=0;i<128000;i++){
        const x=rand()*w,y=rand()*h,gravel=abs(512-x)>360+rand()*34;
        ctx.fillStyle=gravel?(rand()>.5?'#231d177d':'#dbc6a074'):(rand()<.53?'#18272952':'#bfced12f');
        ctx.fillRect(x,y,rand()*6+.6,rand()*(gravel?5:1.55)+.6);
      }
    }));
  }
  function panel(text,color,bg='#0c0a23',size=65){
    return cached(text+color,()=>texture(512,128,(g,w,h)=>{
      g.fillStyle=bg;g.fillRect(0,0,w,h);
      g.fillStyle=color;g.fillRect(0,2,w,5);g.fillRect(0,121,w,5);
      g.textAlign='center';g.textBaseline='middle';
      g.font='italic 1000 '+size+'px Arial';
      g.fillText(text,w/2,h/2+3,w*.92);
    }));
  }
  function lampTexture(){
    return cached('halo',()=>texture(128,128,g=>Art.glow(g,64,64,64,'#ffffffd5')));
  }
  function surface(batch,p,q,l,r,y,color,v=0,h=1){
    const point=(a,d)=>[a.x+d*cos(a.a),y,a.z+d*sin(a.a)];
    batch.quad(point(p,l),point(p,r),point(q,r),point(q,l),color,0,v,1,h);
  }
  function wall(batch,p,q,d,y1,y2,color,v=0,w=1){
    const point=(a,y)=>[a.x+d*cos(a.a),y,a.z+d*sin(a.a)];
    batch.quad(point(p,y1),point(q,y1),point(q,y2),point(p,y2),color,v,0,w,1);
  }

  function timber(batch,x,z,h,seed){
    const c=['#223d38','#2e4a42','#40564b','#264345'][seed%4];
    batch.box(x,1,z,h*.036,2,h*.036,'#544935');
    for(let i=0;i<4;i++){
      const radius=h*(.198-i*.035),y=h*(.11+i*.19);
      const peak=[x,y+h*(.44-i*.036),z];
      for(let j=0;j<6;j++){
        const pt=a=>[x+radius*cos(a*PI/3),y,z+radius*sin(a*PI/3)];
        batch.quad(pt(j),pt(j+1),peak,peak,new T.Color(c).multiplyScalar((.64+i*.19)*(j%3===0?1.27:.85)));
      }
    }
  }
  function buildTrack(track){
    const strip=new Batch(),edges=new Batch(),lines=new Batch(),chevrons=new Batch(),arch=new Batch();
    const N=Math.ceil(track.length/2.5),ds=track.length/N,repeats=Math.round(track.length/34);
    let p=track.sample(0);
    for(let i=0;i<N;i++){
      const q=track.sample((i+1)*ds);
      surface(strip,p,q,-9,9,0,'white',i*repeats/N,repeats/N);
      for(const side of [-1,1]){
        const paint=i%2?'#e4dac3':'#b83524';
        const curve=track.sample(i*ds+6).k;
        const barrier=curve || i%13<6 || i*ds<35;
        if(barrier){
          wall(edges,p,q,side*8.94,.035,.92,paint);
          surface(edges,p,q,side*8.94,side*9.39,.92,paint);
        }else wall(edges,p,q,side*8.94,.24,.63,'#9b9d91');
        if(i%2===0){
          const a=track.sample(i*ds,side*9.35);
          edges.box(a.x,.65,a.z,.22,1.3,.22,'#ece8d1');
          edges.box(a.x,1.03,a.z,.24,.26,.24,'#353733');
        }
        if(curve*side<0 && i%3===1){
          const a=track.sample(i*ds,side*9.8);
          edges.box(a.x,1.37,a.z,.18,2.7,.18,'#807868');
          const dx=cos(p.a+.63*side)*1.14,dz=sin(p.a+.63*side)*1.14;
          chevrons.quad([a.x-dx,1.6,a.z-dz],[a.x+dx,1.6,a.z+dz],[a.x+dx,3.54,a.z+dz],[a.x-dx,3.54,a.z-dz],'white',side<0?0:1,side<0?1:-1);
        }
      }
      p=q;
    }
    for(let j=0;j<3;j++)for(let i=0;i<22;i++)
      surface(lines,track.sample(j*.6-.9),track.sample(j*.6-.3),i*.6-6.6,i*.6-6,.016,(i+j)%2?'#f5edd9':'#202626');
    for(const side of [-1,1]){
      edges.box(side*9.28,3.5,0,.62,7,.6,'#c23823');
      edges.box(side*9.28,2.8,0,.67,2.9,.66,'#ebe5d5');
    }
    const bridge=new Batch();
    bridge.box(0,6.53,0,19.1,1.92,.52,'#ad3022');
    arch.quad([-5,5.63,.28],[5,5.63,.28],[5,7.44,.28],[-5,7.44,.28],'white');
    for(let i=0;i<5;i++)for(let j=0;j<3;j++)for(const side of [-1,1])
      bridge.box(side*(5.48+i*.86),5.91+j*.62,0,.86,.625,.56,(i+j)%2?'#efe6d2':'#242d31',false);
    strip.mesh(stage,material(roadTexture()));
    edges.mesh(stage);lines.mesh(stage);
    const chev=cached('chevron',()=>texture(128,96,g=>{
      g.fillStyle='#443d30';g.fillRect(0,0,128,96);
      g.fillStyle='#efc15e';g.fillRect(3,3,122,90);
      g.lineWidth=17;g.strokeStyle='#493f2c';
      for(const dx of [-16,36]){
        g.beginPath();g.moveTo(dx+41,13);g.lineTo(dx+76,48);g.lineTo(dx+41,84);g.stroke();
      }
    }));
    chevrons.mesh(stage,material(chev));
    gantry=new T.Group();stage.add(gantry);bridge.mesh(gantry);
    arch.mesh(gantry,material(panel('ПЕРЕВАЛ 96','#fff5dc','#ac3224',81)));
  }
  function forest(track){
    const rand=Art.random(1996);
    // Keep tree clusters separate so the frustum can cull most of the forest.
    const sectors=new Map();
    const sector=(x,z)=>{
      const key=Math.floor(x/36)+':'+Math.floor(z/36);
      if(!sectors.has(key))sectors.set(key,new Batch());
      return sectors.get(key);
    };
    const floor=new Batch();
    floor.quad([-340,-.04,340],[340,-.04,340],[340,-.04,-340],[-340,-.04,-340],'white',0,0,29,29);
    floor.mesh(stage,material(cached('moss',()=>texture(512,512,(g,w,h)=>{
      const r=Art.random(355);
      g.fillStyle='#566453';g.fillRect(0,0,w,h);
      for(let j=0;j<175;j++)Art.glow(g,r()*w,r()*h,8+r()*42,j%2?'#1e322ba0':'#b09a6955');
      for(let j=0;j<46000;j++){
        g.fillStyle=r()<.5?'#182a2344':'#c3c2953b';
        g.fillRect(r()*w,r()*h,1+r()*4,1+r()*2);
      }
    }))));
    const stone=['#525f56','#938c79','#737772','#53604d'];
    for(let x=-189;x<245;x+=5)for(let z=-284;z<225;z+=5){
      const a=x+rand()*4,b=z+rand()*4;
      if(rand()<.4 || track.points.some(p=>(p.x-a)**2+(p.z-b)**2<13.8**2))continue;
      if(!track.points.some(p=>(p.x-a)**2+(p.z-b)**2<49**2))continue;
      const ground=sector(a,b);
      if(rand()>.24)timber(ground,a,b,4+rand()*9,Math.floor(rand()*4));
      else ground.box(a,0,b,3,1+rand()*3,3,stone[Math.floor(rand()*4)]);
    }
    for(let s=0;s<track.length;s+=1.3){
      const a=track.sample(s,(rand()>.5?-1:1)*(9.8+rand()*3.8));
      sector(a.x,a.z).box(a.x,.08,a.z,.1+rand(),.1+rand()*.84,.22+rand()*.64,stone[Math.floor(rand()*4)]);
    }
    const mat=material(null);
    for(const trees of sectors.values())trees.mesh(stage,mat);
  }
  // Cross-sections define the fenders, bonnet and cabin of each coupe.
  function model(kind,paint,ghost=false){
    const group=new T.Group(),body=new Batch(),red=new Batch(),label=new Batch();
    const color=ghost?'#9ce5f6':paints[paint];
    const tone=t=>new T.Color(color).multiplyScalar(t);
    const cabin=[.49,.37,.63][kind],back=[1.49,1.72,1.22][kind];
    const hood=[-.98,-.84,-1.16][kind];
    const slices=[[-2.25,.84,.59],[-1.88,.98,.78],[-1.28,1.04,.89],[hood,.99,.87],
      [0,.935,.85],[.74,1,.91],[1.39,1.07,.97],[1.91,1.04,.94],[2.16,.975,.85]];
    const rings=slices.map(([z,w,y])=>[
      [-w*.88,.18,z],[-w,.34,z],[-w,y*.86,z],[-w*.82,y,z],[w*.82,y,z],[w,y*.86,z],[w,.34,z],[w*.88,.18,z]
    ]);
    const tones=[.33,.68,1.18,1.43,1.15,.62,.34,.18];
    for(let i=1;i<rings.length;i++)for(let j=0;j<8;j++){
      const n=(j+1)%8;
      body.quad(rings[i-1][j],rings[i-1][n],rings[i][n],rings[i][j],tone(tones[j]));
    }
    const peak=.87+cabin;
    const wind=[[-.84,.858,hood],[.84,.858,hood],[.69,peak,-.28],[-.69,peak,-.28]];
    body.quad(...wind,'#334655');
    body.quad([-.69,peak,-.28],[.69,peak,-.28],[.7,peak,.69],[-.7,peak,.69],tone(1.38));
    body.quad([-.7,peak,.69],[.7,peak,.69],[.83,.96,back],[-.83,.96,back],'#172531');
    for(let i=1;i<7;i++){
      const t=i/7, y=mix(peak,.96,t),z=mix(.69,back,t),w=mix(.7,.82,t);
      body.box(0,y+.004,z,w*1.94,.014,.028,'#566b72');
    }
    for(let side of [-1,1]){
      const pt=(x,y,z)=>[x*side,y,z];
      body.quad(pt(.88,.84,hood),pt(.692,peak,-.28),pt(.704,peak,.69),pt(.9,.89,back),'#182430');
      body.quad(pt(.85,.89,hood),pt(.66,peak+.01,-.28),pt(.71,peak+.01,-.28),pt(.92,.9,hood),tone(1.4));
      body.quad(pt(.72,peak,.52),pt(.64,peak,.69),pt(.79,.97,back),pt(.95,.91,back),tone(.95));
      body.quad(pt(.953,.86,-.33),pt(.73,peak,.03),pt(.73,peak,.11),pt(.953,.87,-.25),'#29294e');
      body.box(side*1.021,.88,-.68,.22,.11,.21,color);
      body.box(side*1.021,.89,-.568,.185,.07,.012,'#8bd3f4');
      body.box(side*.98,.22,0,.115,.12,3.98,'#150f30');
      body.box(side*1.044,.28,0,.025,.04,1.86,tone(1.55));
      body.box(side*.55,.76,2.18,.85,.138,.04,'#260d30');
      red.box(side*.575,.766,2.211,.74,.072,.036,'#ff1541',false);
      red.box(side*.57,.781,2.235,.71,.023,.013,'#fff09f',false);
      for(let j=0;j<=kind;j++)body.box(side*(.76-.145*j),.77,2.246,.04,.109,.015,'#340b30');
      body.box(side*.699,.355,2.184,.39,.148,.06,'#0b0921');
      for(const x of [.63,.784]){
        body.box(side*x,.36,2.217,.129,.117,.06,'#aaa9c3');
        body.box(side*x,.36,2.25,.09,.08,.019,'#11101f');
      }
      body.box(side*.613,.533,-2.262,.41,.105,.04,'#ffd561',false);
      body.box(side*.61,.553,-2.289,.394,.055,.02,'#ffffdf',false);
      body.box(side*.69,.958,1.957,.056,.206,.11,ink);
    }
    body.box(0,.52,2.155,1.944,.55,.035,color);
    body.box(0,.294,2.163,1.9,.186,.06,'#161127');
    body.box(0,.155,2.11,2,.079,.26,'#050719');
    for(let i=-2;i<=2;i++)body.box(i*.19,.22,2.2,.033,.17,.057,'#41375e');
    body.box(0,.77,2.18,1.93,.155,.03,'#1a112b');
    red.box(0,.754,2.205,1.83,.022,.03,'#ff2445',false);
    body.box(0,.52,2.196,.54,.206,.047,'#10112d');
    label.quad([-.24,.446,2.223],[.24,.446,2.223],[.24,.591,2.223],[-.24,.591,2.223],'white');
    body.box(0,.412,-2.238,1.68,.36,.056,tone(.88));
    body.box(0,.33,-2.273,1.28,.15,.06,ink);
    body.box(0,.17,-2.16,1.93,.084,.3,rubber);
    if(kind!==1){
      body.box(0,1.075,1.965,2.13,.061,.282,ink);
      body.box(0,1.115,1.962,2.13,.028,.271,tone(1.3));
      for(const side of [-1,1])body.box(side*1.046,1.075,1.968,.05,.152,.348,tone(1.1));
    }else body.box(0,.98,1.985,2.018,.085,.16,tone(1.2));
    const mat=()=>ghost?material(null,{transparent:true,opacity:.22,depthWrite:false,color:'#a7e0f9'}):material(null);
    body.mesh(group,mat());
    const brakes=red.mesh(group,mat());
    if(!ghost)label.mesh(group,material(panel('R 96','#15202b','#f2ca61',105)));
    const wheels=[];
    for(const side of [-1,1])for(const z of [-1.4,1.4]){
      const tire=new Batch();
      for(let i=0;i<16;i++){
        const point=(j,x,r)=>[side*x,r*cos(j*PI/8),r*sin(j*PI/8)];
        const a=i,b=i+1;
        tire.quad(point(a,-.148,.36),point(a,.141,.36),point(b,.141,.36),point(b,-.148,.36),rubber);
        for(const [outer,inner,col] of [[.36,.259,'#070719'],[.259,.228,'#c4c0ed'],[.228,.065,i%2?'#444947':'#c1c6c3'],[.065,0,ink]]){
          tire.quad(point(a,.149,outer),point(b,.149,outer),point(b,.149,inner),point(a,.149,inner),col);
        }
      }
      const wheel=tire.mesh(group,mat());wheel.position.set(side*.932,.365,z);wheels.push(wheel);
    }
    if(!ghost){
      const shadow=new Batch(), reflections=new Batch();
      shadow.quad([-1.76,.028,3],[1.76,.028,3],[1.76,.028,-3],[-1.76,.028,-3],'white');
      const tex=cached('shadow',()=>texture(128,128,g=>{
        g.fillStyle=g.shadowColor='#010014';g.shadowBlur=14;g.fillRect(22,17,84,94);
      }));
      shadow.mesh(group,material(tex,{transparent:true,depthWrite:false}));
      for(const s of [-1,1]){
        const x=s*.7;
        reflections.quad([x-.49,.039,4],[x+.61,.039,4],[x+.61,.039,1.07],[x-.61,.039,1.07],'#ff0739');
        reflections.quad([x-.66,.26,2.36],[x+.66,.26,2.36],[x+.66,1.26,2.36],[x-.66,1.26,2.36],'#f5093d');
      }
      reflections.mesh(group,material(lampTexture(),{transparent:true,blending:T.AdditiveBlending,opacity:.63,depthWrite:false}));
    }
    if(!ghost){
      const detail=new Batch(),flashes=new Batch(),decals=new Batch();
      const stripe=paint===3?'#ece7d9':'#c63824';
      const number=cached('car'+paint,()=>texture(256,256,(g,w,h)=>{
        g.fillStyle='#efece0';g.fillRect(0,0,w,h);
        g.fillStyle='#172633';g.fillRect(0,0,w,52);
        g.textAlign='center';g.fillStyle='white';g.font='bold 34px Arial';g.fillText('RALLY',128,40);
        g.fillStyle='#19282f';g.font='italic 1000 178px Arial';g.fillText(String(96-paint),128,220);
      }));
      for(const side of [-1,1]){
        const x=side*1.012;
        detail.quad([x,.32,-1.03],[x,.32,1.18],[x,.77,1.26],[x,.56,-1.03],stripe);
        detail.quad([x,.61,-1.05],[x,.81,1.21],[x,.856,1.15],[x,.68,-1.05],ink);
        decals.quad([x*1.005,.34,.25*side],[x*1.005,.34,-.48*side],[x*1.005,.87,-.48*side],[x*1.005,.87,.25*side],'white');
        detail.box(side*.31,.58,-2.31,.45,.23,.09,ink);
        detail.box(side*.729,.595,-2.31,.42,.225,.07,ink);
        for(let x of [.302,.712]){
          detail.box(x*side,.61,-2.362,.347,.15,.025,'#fff0bd',false);
          flashes.quad([x*side-.46,.18,-2.4],[x*side+.46,.18,-2.4],[x*side+.46,1.04,-2.4],[x*side-.46,1.04,-2.4],'#ffbb57');
        }
        detail.box(side*.94,.22,-1.78,.125,.36,.065,stripe);
        detail.box(side*.94,.21,1.82,.15,.35,.052,stripe);
        detail.box(side*.657,peak+.02,.21,.076,.049,1.01,stripe);
        for(const [z1,y1,z2,y2] of [[-2.25,.601,-1.87,.801],[-1.87,.801,-1.28,.904],[-1.28,.904,hood,.885]]){
          detail.quad([side*.24,y1,z1],[side*.54,y1,z1],[side*.58,y2,z2],[side*.24,y2,z2],stripe);
        }
      }
      decals.quad([-.47,peak+.019,.68],[.47,peak+.019,.68],[.47,peak+.019,-.25],[-.47,peak+.019,-.25],'white');
      detail.box(0,.29,-2.295,1.91,.094,.084,stripe);
      detail.box(0,.414,-2.34,.66,.102,.056,'#111a22');
      detail.box(0,.943,-1.26,.51,.079,.26,ink);
      detail.box(0,peak+.013,.71,1.33,.034,.075,stripe);
      detail.box(0,.918,1.912,1.83,.08,.107,stripe);
      detail.mesh(group);decals.mesh(group,material(number));
      flashes.mesh(group,material(lampTexture(),{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    }
    group.userData={brakes,wheels};
    return group;
  }

  function headlamps(){
    const t=cached('light',()=>texture(256,512,(g,w,h)=>{
      for(let y=0;y<h;y++){
        const width=120-y*.21;
        const row=g.createLinearGradient(w/2-width,0,w/2+width,0);
        const alpha=(y/h)**1.95*.49;
        row.addColorStop(0,'#ffdf8100');row.addColorStop(.3,'rgba(255,215,132,'+alpha+')');
        row.addColorStop(.7,'rgba(255,215,132,'+alpha+')');row.addColorStop(1,'#ffdf8100');
        g.fillStyle=row;g.fillRect(0,y,w,1);
      }
    }));
    const beams=new Batch();
    for(let x of [-.7,.7])beams.quad([x-6,.027,-2],[x+6,.027,-2],[x+6,.027,-30],[x-6,.027,-30],'white');
    return beams.mesh(stage,material(t,{blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  }
  function clean(root){
    root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
    root.clear();
  }
  function init(){
    if(renderer)return;
    const canvas=document.getElementById('view');
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    scene=new T.Scene();stage=new T.Group();scene.add(stage);
    camera=new T.PerspectiveCamera(60,1,.12,260);
    renderer.setClearColor(0,0);
  }

  function resize(){
    if(!renderer)return;
    const el=renderer.domElement,w=el.clientWidth,h=el.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(min(devicePixelRatio,1.65,Math.sqrt(1480000/(w*h))));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    if(mode==='service')parkView();
    else if(lastScene)render(...lastScene,0);
  }
  function change(next){
    init();mode=next;clean(stage);
    lastScene=null;resize();scene.background=landscape();
  }
  function parkView(){
    const dist=max(9.2,9.2/camera.aspect);
    camera.fov=36;
    camera.position.set(0,.82+dist*.084,dist);
    camera.lookAt(0,.64,0);
    camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function service(){
    change('service');
    scene.fog=new T.Fog('#b9c9c6',22,69);
    const yard=new Batch(),tent=new Batch(),flag=new Batch();
    const gravel=cached('yard',()=>texture(512,512,(g,w,h)=>{
      const r=Art.random(1996);
      g.fillStyle='#565e5e';g.fillRect(0,0,w,h);
      for(let j=0;j<32000;j++){
        g.fillStyle=r()<.5?'#20282561':'#aabbba66';
        g.fillRect(r()*w,r()*h,1+r()*4,1+r()*3);
      }
      for(let j=0;j<70;j++){
        g.fillStyle='#c2d7d733';g.fillRect(r()*w,r()*h,r()*70,1+r()*8);
      }
    }));
    const floor=new Batch();
    floor.quad([-80,0,45],[80,0,45],[80,0,-80],[-80,0,-80],'white',0,0,19,15);
    floor.mesh(stage,material(gravel));
    const r=Art.random(517);
    for(let i=0;i<76;i++){
      const side=i%2?-1:1;
      timber(yard,(4.5+r()*34)*side,-13-r()*30,3+r()*8,i);
    }
    for(const side of [-1,1]){
      const x=side*5.52,z=side===1?-6:-10;
      for(const dir of [-1,1]){
        yard.box(x+dir*2.9,1.4,z,.078,2.8,.08,'#bbc1bd');
        yard.box(x+dir*2.9,1.4,z-4,.078,2.8,.08,'#bbc1bd');
      }
      const col=side>0?'#ab3021':'#253c45';
      yard.quad([x-3,2.81,z],[x+3,2.81,z],[x+1.98,3.98,z-2],[x-1.98,3.98,z-2],col);
      for(const dir of [-1,1])yard.quad([x+dir*3,2.81,z],[x+dir*3,2.81,z-4],[x+dir*1.98,3.98,z-2],[x+dir*1.98,3.98,z-2],col);
      tent.quad([x-3,2.29,z],[x+3,2.29,z],[x+3,2.81,z],[x-3,2.81,z],'white');
      yard.box(x,1.3,z-4,5.9,2.65,.18,col);
      for(let i=0;i<5;i++){
        yard.box(x+1.5-i*.84,.48,z-.8,.76,.96,.8,i%2?ink:'#5d6464');
        yard.box(x+1.5-i*.84,.81,z-.8,.78,.062,.826,'#c7c1ac');
      }
      const pole=side*2.37;
      yard.box(pole,2.16,-5.5,.05,4.32,.05,'#383835');
      flag.quad([pole-.32,1.32,-5.48],[pole+.32,1.32,-5.48],[pole+.32,4.39,-5.48],[pole-.32,4.39,-5.48],'white');
      for(let j=0;j<6;j++){
        const x=side*(2.88+j*1.37),z=-1-j*.19;
        yard.box(x,.13,z,.44,.17,.44,'#212828');
        for(let l=0;l<4;l++)yard.box(x,.22+l*.137,z,.32-l*.066,.14,.32-l*.066,l===2?'#f2dfbe':'#d8522e');
      }
    }
    tent.mesh(stage,material(panel('RALLY   /   SERVICE','#f8f2d5','#222f36',63)));
    const banner=cached('flag',()=>texture(96,384,g=>{
      g.fillStyle='#c03b26';g.fillRect(0,0,96,384);
      g.translate(72,367);g.rotate(-PI/2);g.fillStyle='#f8efd9';g.font='italic 1000 65px Arial';g.fillText('RALLY 96',0,0,347);
    }));
    flag.mesh(stage,material(banner));
    yard.mesh(stage);
    const car=model(0,0);stage.add(car);
    car.rotation.y=2.32;car.position.x=.12;
    const beams=headlamps();beams.rotation.y=car.rotation.y;beams.position.x=.12;
    parkView();
  }
  function start(field){
    change('stage');scene.fog=new T.Fog('#acbfc2',46,111);
    buildTrack(Racing.track);forest(Racing.track);
    vehicles=field.map(p=>model(0,p.id));phantom=model(0,0,true);
    stage.add(...vehicles,phantom);lights=headlamps();chase=0;
    previousMarks=[];markIndex=0;
    const g=new T.BufferGeometry();
    trail=new Float32Array(180*18);
    g.setAttribute('position',new T.BufferAttribute(trail,3).setUsage(T.DynamicDrawUsage));
    marks=new T.Mesh(g,new T.MeshBasicMaterial({color:'#171e20',transparent:true,opacity:.61,depthWrite:false,side:T.DoubleSide}));
    marks.frustumCulled=false;stage.add(marks);
  }
  function skid(p){
    if(!(p.hand || p.slide>.115) || p.v<6){previousMarks[p.id]=null;return}
    const prev=previousMarks[p.id];
    if(prev && Math.hypot(p.x-prev.x,p.z-prev.z)<.43)return;
    if(prev){
      for(const side of [-.8,.8]){
        const end=(o,d)=>[o.x+cos(o.yaw)*d-sin(o.yaw)*1.44,.032,o.z+sin(o.yaw)*d+cos(o.yaw)*1.44];
        const a=end(prev,side-.12),b=end(prev,side+.12),c=end(p,side+.12),d=end(p,side-.12);
        trail.set([...a,...b,...c,...a,...c,...d],markIndex*18);
        markIndex=(markIndex+1)%180;
      }
      marks.geometry.attributes.position.needsUpdate=true;
    }
    previousMarks[p.id]={x:p.x,z:p.z,yaw:p.yaw};
  }
  function render(field,ghost,shot,t,reduce,dt){
    lastScene=[field,ghost,shot,t,reduce];
    const driver=field[0];
    gantry.visible=shot==='intro' || (driver.s>12 && driver.s<Racing.track.length-2);
    const place=(mesh,p)=>{
      mesh.visible=true;mesh.position.set(p.x,0,p.z);mesh.rotation.y=-p.yaw;
    };
    vehicles.forEach((v,i)=>{
      const p=field[i];if(p.done && i){v.visible=false;return}
      place(v,p);
      v.userData.brakes.material.color.setScalar(p.brake?2.45:1);
      for(const w of v.userData.wheels){
        w.rotation.x-=p.v*dt/.36;if(w.position.z<0)w.rotation.y=-p.steer*.28;
      }
      if(shot==='run')skid(p);
    });
    if(ghost && Math.hypot(driver.x-ghost.x,driver.z-ghost.z)>1.25)place(phantom,ghost);
    else phantom.visible=false;
    place(lights,driver);
    const v=max(0,driver.v);
    const next=Racing.track.sample(driver.s+min(17,v*.33));
    const view=turn(turn(driver.a,next.a,.38),driver.course,.24);
    chase=turn(chase,view,1-Math.exp(-dt*(reduce?5.8:9)));
    const height=clamp(20.3/camera.aspect,26,47);
    const lead=(reduce?10:8+v*.075)*height/40;
    const x=mix(driver.x,next.x,.3)+sin(chase)*lead*.6;
    const z=mix(driver.z,next.z,.3)-cos(chase)*lead*.6;
    const back=height*.8;
    let eye=[x-back*sin(chase),height,z+back*cos(chase)],target=[x,0,z],fov=56;
    const smooth=u=>u*u*(3-2*u);
    if(shot==='intro'){
      const u=smooth(t);
      eye=eye.map((n,i)=>mix([4.3,9.5,14.2][i],n,u));
      target=target.map((n,i)=>mix([0,4.4,0][i],n,u));
      fov=mix(69,56,u);
    }else if(shot==='outro'){
      const u=smooth(t),ox=driver.x,oz=driver.z;
      const range=max(6.7,5.75/camera.aspect);
      eye=eye.map((n,i)=>mix([ox+range,range*.32,oz-4.3+t*6.4][i],n,1-u));
      target=target.map((n,i)=>mix([ox,.65-range*.16,oz][i],n,1-u));
      fov=mix(56,52,u);
    }
    camera.fov=fov;camera.updateProjectionMatrix();camera.position.set(...eye);camera.lookAt(...target);
    renderer.render(scene,camera);
  }
  return {service,start,render,resize};
})();
