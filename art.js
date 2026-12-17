// Layered ridgelines and fog are drawn locally, including offline.
const Art = (() => {
  function random(seed) {
    return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  }

  function gradient(c, y, end, stops) {
    const g = c.createLinearGradient(0,y,0,end);
    for (const [at,color] of stops) g.addColorStop(at,color);
    return g;
  }

  function glow(c,x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,'transparent');
    c.fillStyle=g;
    c.fillRect(x-r,y-r,2*r,2*r);
  }


  function mountains(g,w,h){
    const rand=random(1963);
    const poly=(color,...p)=>{
      g.fillStyle=color;g.beginPath();for(let j=0;j<p.length;j+=2)g.lineTo(p[j],p[j+1]);g.closePath();g.fill();
    };
    g.fillStyle=gradient(g,0,h,[[0,'#506873'],[.25,'#adc4ce'],[.39,'#f9ded0'],[.57,'#c7c8b8'],[1,'#738786']]);
    g.fillRect(0,0,w,h);
    glow(g,w*.77,h*.3,h*.24,'#ffecbe92');
    for(let i=0;i<76;i++){
      const x=w*rand(),y=h*(.12+rand()*.21);
      g.fillStyle='#ffede018';g.fillRect(x,y,rand()*w*.18,h*.0018);
    }
    const ridge=(x,y,x2,y2,amp,out)=>{
      if(x2-x<2){out.push([x,y]);return}
      const mid=(x+x2)/2, yy=(y+y2)/2+(rand()-.5)*amp;
      ridge(x,y,mid,yy,amp*.64,out);ridge(mid,yy,x2,y2,amp*.64,out);
    };
    for(let layer=0;layer<3;layer++){
      const base=.303+.03*layer;
      const color=['#93a2a3','#647986','#465f68'][layer];
      const peaks=[];
      let y=h*base;
      for(let j=0;j<9;j++){
        const end=(base-rand()*.085+.029)*h;
        ridge(w*j/9,y,w*(j+1)/9,end,h*.039,peaks);y=end;
      }
      poly(color,0,h,...peaks.flat(),w,h);
      if(layer<2)for(let i=0;i<peaks.length-4;i+=2){
        const [x,t]=peaks[i],[x2,t2]=peaks[i+3];
        const snow=Math.max(0,base*h-t)*(.28+rand()*.39);
        poly(layer?'#bdccca':'#d9dfdb',x,t,x2,t2,x2-5,t+snow*.55,x-h*.012,t+snow);
      }
      g.fillStyle=gradient(g,0,h,[[0,'#c5d5cd00'],[base-.04,'#c5d5cd00'],[base+.084,'#c5d5cdeb'],[1,'#c5d5cd']]);
      g.fillRect(0,0,w,h);
    }
    for(let layer=0;layer<4;layer++){
      const y0=.364+layer*.019;
      const col=['#708881','#455d5e','#2a4645','#1a3135'][layer];
      for(let j=0;j<380;j++){
        const x=rand()*w,edge=Math.abs(x/w-.5)*2;
        const y=h*(y0+.02*Math.sin(x/w*12+layer)-edge**3*.038);
        const size=(rand()+.32)*h*(.021+.008*layer+edge**7*.091);
        g.fillStyle=col;g.fillRect(x-size*.055,y,size*.11,h);
        for(let l=0;l<9;l++){
          const sy=y-size+size*.095*l,b=size*(.038+l*.011);
          poly(col,x,sy,x+b,sy+size*.29,x,sy+size*.25,x-b,sy+size*.3);
        }
      }
      g.fillStyle=gradient(g,0,h,[[0,'#bbcecc00'],[y0-.07,'#bbcecc00'],[y0+.033,'#bbcecccb'],[1,'#c4c8bd']]);
      g.fillRect(0,0,w,h);
    }
  }
  return {random,glow,gradient,mountains};
})();
