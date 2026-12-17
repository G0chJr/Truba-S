'use strict';
const assert=require('node:assert/strict');
const R=require('./race.js');
require('./profiles.js');
const {track,STEP}=R;
const hold={gas:true,steer:0};
function run(p,input,n){
  for(let i=1;i<=n;i++)R.step([p],[input],i);
}
const p=R.racer(0,true);
p.v=34;
const ref={...p},hand={...p},long={...p};
run(ref,{...hold,steer:1},19);
run(hand,{...hold,steer:1,hand:true},19);
run(long,{...hold,steer:1,hand:true},90);
assert(hand.yaw>ref.yaw && long.v<hand.v-10);
const before=hand.yaw;
run(hand,{...hold,steer:-1},36);
assert(hand.yaw<before);
console.log('Yaw, standard / tap / counter-steer',ref.yaw,before,hand.yaw,'long hold speed',long.v);
const gravel={...p,d:7},asphalt={...p};
run(gravel,hold,100);run(asphalt,hold,100);
assert(gravel.v<asphalt.v);
const line=track.length,last=track.gates.length-1;
assert.equal(R.passed({...p,s:line+.1},line-.1),false);
assert.equal(R.passed({...p,gate:last,s:line-.1},line+.1),false);
assert.equal(R.passed({...p,gate:last,s:line+.1},line-.1),true);
assert.equal(R.passed({...p,gate:last,s:line+.1},line-90),false);
for(let id=0;id<4;id++){
  const car=R.racer(id,true);
  car.d=7.65;car.v=36;car.yaw=car.course=.74;R.pose(car);
  R.step([car],[hold],1);assert.equal(car.hits,1);
  for(let i=2;i<=8500 && !car.done;i++)R.advance([car],hold,i,rallyProfiles);
  assert(car.s>150 && (!id || car.done>0));
  console.log('Recovered',id,car.s,car.done);
}
function race(fps){
  const field=[0,1,2,3].map(id=>R.racer(id));
  let tick=0,debt=0;
  while(tick<10000&&!field.every(c=>c.done)){
    debt+=1/fps;
    while(debt>=STEP && tick<10000){
      const inCar=R.pilot(field[0],field,rallyProfiles[1],R.styles[1]);
      R.advance(field,inCar,++tick,rallyProfiles);debt-=STEP;
    }
  }
  assert(field.every(c=>c.done&&c.gate===track.gates.length));
  return field.map(c=>[c.done,c.hits,c.outs]);
}
const group=race(60);
assert.deepEqual(group,race(15));
console.log('Same race at 60 and 15 FPS [time, hits, excursions]',group);
for(let i=0;i<3;i++){
  for(const plans of [R.baseline,rallyProfiles]){
    const car=R.racer(0,true);
    for(let n=1;n<9000&&!car.done;n++)R.step([car],[R.pilot(car,[car],plans[i],R.styles[i])],n);
    assert(car.done && !car.hits && !car.outs);
  }
}
console.log('Passed');
