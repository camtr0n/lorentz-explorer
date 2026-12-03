const $ = id => document.getElementById(id);
const flight = $('flight'), plot = $('plot'), slider = $('speed');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const missions = [
  {name:'Apricot orbit', t:5, x:3, sky:'#574080', haze:'#db83a1'},
  {name:'Mint eclipse', t:6, x:4.8, sky:'#345876', haze:'#6dbbb4'},
  {name:'Violet sprint', t:4, x:3.84, sky:'#603a88', haze:'#d16caa'}
];
let round=0, mode='aim', elapsed=0, phase=0, last=0, beta, gamma, grid=true;
let previousSpeed=null;
let pulseTime=null, synced=false;
let finishedAt=0, caught=false, sound=false, audio, completed=0;
const mission=()=>missions[round];
const eventPair=()=>({light:[4,4],sync:[0,4],mission:[mission().t,mission().x]})[$('pair').value];
const gap=()=>beta*mission().t-mission().x;
const aligned=()=>Math.abs(gap())<0.005;

function tone(hz, duration, delay=0, slide=hz){
  if(!sound || !audio)return;
  const start=audio.currentTime+delay, osc=audio.createOscillator(), gain=audio.createGain();
  osc.type='triangle';osc.frequency.setValueAtTime(hz,start);osc.frequency.exponentialRampToValueAtTime(slide,start+duration);
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.12,start+.014);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
  osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+duration);
}
$('audio').onclick=async()=>{
  if(!audio)audio=new AudioContext();
  await audio.resume();sound=!sound;$('audio').textContent=sound?'Sound on':'Sound off';$('audio').setAttribute('aria-pressed',sound);tone(440,.12);
};
function updateClocks(){
  $('clock').textContent=elapsed.toFixed(1)+' s';
  $('proper').textContent=(elapsed/gamma).toFixed(1)+' s';
}
function update(){
  const m=mission();
  beta=Number(slider.value)/100;gamma=1/Math.sqrt(1-beta*beta);
  $('stage').textContent=(round+1)+' / '+missions.length+' · '+m.name;
  $('progress').innerHTML=missions.map((_,i)=>'<i class="'+(i<completed?'won':i===round?'current':'')+'"></i>').join('');
  $('progress').setAttribute('aria-label',completed+' of 3 beacons caught');
  $('brief').textContent='Catch the flash. The beacon is '+m.x+' light-seconds away and fires '+m.t+' seconds after launch.';
  $('speedval').textContent=beta.toFixed(2)+'c';slider.setAttribute('aria-valuetext',slider.value+' percent of light speed');
  $('feedback').textContent=mode==='aim'?(aligned()?'✦  Locked on':'Drag the pink aim marker'):mode==='run'?'Beacon fires in '+Math.ceil(m.t-elapsed)+' s':caught?(synced?'✦  Perfect sync!':'✦  Flash caught!'):gap()>0?'Overshot the flash':'Short of the flash';
  $('hint').textContent=mode==='aim'?'Aim where you’ll be when the beacon fires. Line up the pink marker with the green ring.':mode==='run'?'Tap Pulse just as the beacon fires for a perfect sync.':caught?'You met the flash. Your clock recorded '+(m.t/gamma).toFixed(2)+' s while Earth counted '+m.t+' s.'+(synced?' Your pulse landed within 0.45 s of the flash.':''):'You were '+Math.abs(gap()).toFixed(2)+' light-seconds '+(gap()>0?'past':'short of')+' the beacon. Try a '+(gap()>0?'lower':'higher')+' throttle.';
  $('launch').textContent=mode==='aim'?'Launch ▶':mode==='run'?(pulseTime===null?'Pulse ✧':'Pulse sent'):caught?(round===2?'Play again':'Next beacon'):'Try again';
  slider.disabled=mode==='run';
  $('launch').disabled=mode==='run' && pulseTime!==null;
  const [t,x]=eventPair();
  const metrics=(time,dist)=>'Δt '+time.toFixed(2)+' s · Δx '+dist.toFixed(2)+' ls';
  $('earth').textContent=metrics(t,x);$('ship').textContent=metrics(gamma*(t-beta*x),gamma*(x-beta*t));
  $('interval').textContent='Δs² = '+Number((t*t-x*x).toFixed(4))+' ls²';
  $('desc').textContent=$('pair').value==='light'?'A light pulse travels 4 light-seconds in 4 Earth seconds.':$('pair').value==='sync'?'Two beacons 4 light-seconds apart flash simultaneously on Earth.':'A is launch. B is the beacon flash. Compare the separation of those two events.';
  $('caption').textContent=$('pair').value!=='mission'?'B marks the selected event. The pink dot follows your flight.':mode==='run'?'The pink dot is your ship. B is where and when the beacon fires.':aligned()?(mode==='result'?'Same interval in both frames: '+m.t+'² − '+m.x+'² = '+(m.t/gamma).toFixed(2)+'² light-seconds².':'Your time axis passes through B. The flash happens right at your ship.'):'Drag the pink axis toward B. The gold ring slides along a curve of equal spacetime intervals.';
  $('launch').classList.remove('ready');updateClocks();diagram();scenery();
}
function adjust(value){
  if(mode==='run')return;
  const wasAligned=aligned();
  mode='aim';elapsed=0;slider.value=Math.max(0,Math.min(99,value));update();
  if(aligned()&&!wasAligned)tone(820,.16,0,1100);
}
slider.oninput=()=>adjust(slider.value);
let pointer=null;
const scene=$('scene');
function aimAt(e){
  const bounds=flight.getBoundingClientRect(),pixel=560*(e.clientX-bounds.left)/bounds.width;
  const speed=Math.round((pixel-64)/435*100);
  const target=Math.round(100*mission().x/mission().t);
  adjust(Math.abs(speed-target)<=1?target:speed);
}
scene.onpointerdown=e=>{
  if(!e.isPrimary)return;
  if(mode==='run'){launch();return;}
  pointer=e.pointerId;scene.setPointerCapture(pointer);aimAt(e);
};
scene.onpointermove=e=>{if(e.pointerId===pointer)aimAt(e)};
scene.onlostpointercapture=()=>{pointer=null};
function launch(){
  if(mode==='run'){
    if(pulseTime!==null)return;
    pulseTime=elapsed;tone(760,.19,0,260);update();
    $('hint').textContent=mission().t-elapsed<=.45?'Pulse synchronized. Hold course!':'Pulse sent '+(mission().t-elapsed).toFixed(1)+' s early. Your ship is still on course.';
    return;
  }
  else if(mode==='result'){
    if(caught){previousSpeed=null;round=(round+1)%missions.length;if(!round)completed=0;slider.value=round===0?32:Math.round(beta*100)}
    mode='aim';elapsed=0;
  }else{mode='run';elapsed=0;pulseTime=null;synced=false;last=performance.now();tone(120,.35,0,520)}
  update();
}
$('launch').onclick=launch;
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat&&(e.target===document.body||e.target===slider)){e.preventDefault();launch()}
});
$('pair').onchange=update;
$('lab').ontoggle=()=>{if(!$('lab').open){$('pair').value='mission';update()}};
$('grid').onclick=()=>{grid=!grid;$('grid').textContent=grid?'Grid on':'Grid off';$('grid').setAttribute('aria-pressed',grid);diagram()};
function diagram() {
  const w=plot.clientWidth,h=plot.clientHeight,d=devicePixelRatio;
  if(!w||!h)return;
  if(plot.width!==Math.round(w*d)||plot.height!==Math.round(h*d)){plot.width=Math.round(w*d);plot.height=Math.round(h*d)}
  const c=plot.getContext('2d');c.setTransform(d,0,0,d,0,0);
  c.fillStyle='#201e29';c.fillRect(0,0,w,h);
  const [t,x]=eventPair();
  const ox=w*.20,oy=h*.83,u=Math.min((oy-23)/Math.max(5.5,t+0.4),(w-ox-26)/Math.max(5,x+0.5));
  const X=x=>ox+x*u,Y=t=>oy-t*u;
  function line(x,t,a,b,color,width=1,dash=[]) {
    c.beginPath();c.setLineDash(dash);c.moveTo(X(x),Y(t));c.lineTo(X(a),Y(b));c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([]);
  }
  const pink='#ff88b1',mint='#7ce1da',gold='#ffcc7b';
  for(let i=-24;i<=24;i++){
    line(i,-30,i,30,'#36323d');line(-30,i,30,i,'#36323d');
    if(grid && beta && i){line(beta*(-35)+i/gamma,-35,beta*35+i/gamma,35,'#604053');line(-35,beta*(-35)+i/gamma,35,beta*35+i/gamma,'#604053')}
  }
  const s=t*t-x*x;
  if(s){c.beginPath();for(let i=-100;i<=100;i++){let r=i/50,k=Math.sqrt(Math.abs(s)),a=k*Math.sinh(r),b=k*Math.cosh(r);c.lineTo(X(s>0?a:b),Y(s>0?b:a))}c.strokeStyle='#cba85e';c.lineWidth=1.5;c.stroke()}
  line(-30,-30,30,30,gold,1.6,[5,5]);line(-30,0,30,0,mint,2);line(0,-30,0,30,mint,2);
  line(-30*beta,-30,30*beta,30,pink,2);line(-30,-30*beta,30,30*beta,pink,2);
  function label(str,x,y,color){c.font='bold 14px monospace';c.fillStyle='#201e29';c.fillRect(x-2,y-13,c.measureText(str).width+4,17);c.fillStyle=color;c.fillText(str,x,y)}
  label('ct',ox-25,18,mint);label('x',w-18,oy+17,mint);
  label('ct′',X(beta*(oy-16)/u)+5,18,pink);
  const ax=Math.min((w-ox-36)/u,(oy-38)/(u*Math.max(.001,beta)));
  label('x′',X(ax),Y(beta*ax)-5,pink);
  const tipTime = mode==='aim' ? mission().t : elapsed;
  c.beginPath();c.arc(X(beta*tipTime),Y(tipTime),5,0,Math.PI*2);c.fillStyle=pink;c.fill();
  if(s>0){
    const radius=Math.sqrt(s), px=X(radius*gamma*beta), py=Y(radius*gamma);
    c.beginPath();c.arc(px,py,7,0,Math.PI*2);c.strokeStyle=gold;c.lineWidth=2;c.stroke();
  }
  for(const [a,b,name] of [[0,0,'A'],[x,t,'B']]){c.fillStyle=gold;c.fillRect(X(a)-4,Y(b)-4,8,8);label(name,X(a)+7,Y(b)+15,gold)}
}
const stars=Array.from({length:115},(_,i)=>[(i*733%499)/499,(i*i*57+17*i+3)%133,i%4]);
function scenery(){
  const c=flight.getContext('2d'),w=560,h=Math.max(145,Math.round(w*flight.clientHeight/Math.max(1,flight.clientWidth)));
  if(flight.width!==w||flight.height!==h){flight.width=w;flight.height=h}
  const hz=h*.77;
  const rect=(x,y,a,b,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b))};
  function poly(points,col){c.fillStyle=col;c.beginPath();points.forEach(([x,y])=>c.lineTo(Math.round(x),Math.round(y)));c.closePath();c.fill()}
  const sky=c.createLinearGradient(0,0,0,hz);sky.addColorStop(0,'#191238');sky.addColorStop(.55,mission().sky);sky.addColorStop(.85,mission().haze);sky.addColorStop(1,'#f4a576');c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(const [a,b,k] of stars){let x=((a*w-phase*(2+k))%w+w)%w,y=b/135*hz;rect(x,y,1+(k===3?beta*3:0),1,['#af93bf','#e9cfbe','#fff3df','#bcb5e8'][k]);if(k===2 && b%11===0){rect(x+1,y-1,1,3,'#ffe4be');rect(x,y,3,1,'#ffe4be')}}
  // Horizontal scan lines give the ringed gas giant a low-resolution silhouette.
  const px=420,py=hz*.41,r=26;
  function ring(front){for(let i=front?0:180;i<(front?180:360);i+=1){let a=i*Math.PI/180,rx=39*Math.cos(a),ry=6*Math.sin(a);rect(px+rx,py+ry-rx*.32,2,2,'#edb18b')}}
  ring(false);for(let j=-r;j<=r;j++){let half=Math.floor(Math.sqrt(r*r-j*j));rect(px-half,py+j,half*2,1,['#ffc782','#e9a773','#fabb86','#d69480','#bd7b83'][Math.floor((j+r)/4)%5])}ring(true);
  for(let k=0;k<3;k++){let pts=[[0,hz+6]];for(let x=0;x<=w+2;x+=2){const a=x+elapsed*beta*(k+1)*9+round*77;pts.push([x,hz+3*k-(7-k)*Math.abs(Math.sin(a*.036+k)+.75*Math.cos(a*.077+k)+.37*Math.sin(a*.19))])}pts.push([w,hz+9]);poly(pts,['#986182','#685076','#413650'][k])}
  rect(0,hz+6,w,h,'#32293f');
  c.strokeStyle='#865677';c.lineWidth=.8;for(let j=-12;j<13;j++){c.beginPath();c.moveTo(150+j*8,hz+6);c.lineTo(150+j*(54*gamma),h);c.stroke()}
  for(let j=0;j<11;j++){let v=((j+phase*.6)%11)/11;rect(0,hz+6+v*v*(h-hz-6),w,1,'#80506d')}
  // Pixel spacecraft, drawn from rear fins through the canopy and nose.
  const laneY=Math.round(hz*.77);
  const courseX = distance => 64 + 435 * distance / mission().t;
  const gateX=courseX(mission().x);
  const shipX=courseX(beta*elapsed);
  if(previousSpeed!==null && mode==='run'){
    const ghostX=courseX(previousSpeed*elapsed);
    c.save();c.globalAlpha=.5;
    poly([[ghostX-18,laneY+15],[ghostX-7,laneY+11],[ghostX+13,laneY+14],[ghostX+18,laneY+16],[ghostX-14,laneY+18]],'#c6c2f5');
    c.restore();
  }
  if(mode==='run'){
    const remain=mission().t-elapsed;
    const ringSize=30+Math.min(70,remain*32);
    c.save();c.globalAlpha=.7;c.strokeStyle=remain<=.45?'#eeff95':'#ffadcf';c.lineWidth=2;
    c.beginPath();c.ellipse(gateX,laneY,ringSize*.34,ringSize,-.12,0,2*Math.PI);c.stroke();c.restore();
    if(pulseTime!==null && elapsed-pulseTime<.6){
      const age=(elapsed-pulseTime)/.6;c.save();c.globalAlpha=1-age;c.strokeStyle='#9affff';
      c.lineWidth=2;c.beginPath();c.arc(shipX,laneY,5+age*46,0,2*Math.PI);c.stroke();c.restore();
    }
  }
  const endX=courseX(beta*mission().t);
  // The course is a linear Earth-frame ruler. The ghost marks the ship center at flash time.
  c.setLineDash([3,6]);c.strokeStyle='#c3a6da';c.beginPath();c.moveTo(64,laneY);c.lineTo(503,laneY);c.stroke();c.setLineDash([]);
  function hoop(x,color,width,ry){c.save();c.translate(x,laneY);c.beginPath();c.ellipse(0,0,ry*.34,ry,-.12,0,2*Math.PI);c.strokeStyle=color;c.lineWidth=width;c.stroke();c.restore()}
  hoop(gateX,'#654f54',7,30);hoop(gateX,'#dfff76',3,30);hoop(gateX,'#fbffd3',1,33);
  poly([[gateX,laneY-40],[gateX-4,laneY-46],[gateX+4,laneY-46]],'#eaff8d');
  const tag=(text,x,y,color)=>{c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#231932';const tw=c.measureText(text).width;c.fillRect(x-tw/2-4,y-10,tw+8,14);c.fillStyle=color;c.fillText(text,x,y)};
  tag('BEACON',gateX,laneY-49,'#e5ff92');
  if(mode==='aim'){
    hoop(endX,'#ff9cda',1.5,17);
    rect(endX-2,laneY-2,4,4,'#ffd6ee');
    tag('AIM',endX,laneY+31,'#ffc4ee');
  }
  if(mode==='result'){
    const burst=Math.min(1,(performance.now()-finishedAt)/700);
    if(burst<1&&!reduced){c.globalAlpha=1-burst;hoop(gateX,'#ecff98',4,30+burst*60);for(let i=0;i<24;i++){let a=i*Math.PI/12;rect(gateX+Math.cos(a)*burst*64,laneY+Math.sin(a)*burst*54,3,2,i%2?'#edffab':'#ff9adb')}c.globalAlpha=1}
  }
  c.save();c.translate(shipX,laneY);c.scale(.70/gamma,.70);
  poly([[-41,-5],[-52,-5],[-51,-3],[-67-beta*16-Math.sin(phase*12)*4,0],[-53,3],[-56,5],[-40,4]],'#ff744d');
  poly([[-41,-3],[-53,-2],[-61-beta*10,0],[-51,2],[-41,2]],'#ffe493');
  poly([[-41,-8],[-50,-22],[-37,-20],[-20,-9],[-5,-7],[1,4],[-42,7]],'#33283e');
  poly([[-45,-20],[-38,-18],[-22,-8],[-34,-7]],'#e58560');
  poly([[-43,-6],[-21,-10],[-4,-10],[9,-16],[22,-15],[32,-7],[48,-3],[57,1],[45,5],[13,8],[-28,8],[-43,4]],'#34273b');
  poly([[-42,-4],[-20,-8],[0,-8],[22,-10],[33,-5],[48,-2],[54,1],[33,3],[-26,4],[-42,2]],'#ffddb5');
  poly([[0,-8],[10,-14],[21,-13],[29,-7],[16,-6]],'#4c7687');poly([[6,-9],[12,-13],[18,-13],[14,-9]],'#91e8da');
  poly([[-38,3],[48,1],[38,5],[7,7],[-32,6]],'#c27268');
  poly([[-12,0],[11,-1],[-15,18],[-37,19],[-29,12]],'#382b43');
  poly([[-11,2],[5,1],[-18,15],[-33,17]],'#e8ad94');poly([[-21,10],[-13,8],[-23,15],[-31,16]],'#f47c58');
  rect(-44,-5,5,11,'#615268');rect(-46,-3,3,7,'#ffc377');rect(-28,-5,10,2,'#c97762');rect(31,-3,6,2,'#fff2d5');c.restore();
}
function animate(now){
  const dt=last?Math.min(.1,(now-last)/1000):0;last=now;
  if(mode==='run'){
    const previous=Math.ceil(mission().t-elapsed);
    elapsed=Math.min(mission().t,elapsed+dt*1.6);
    if(elapsed>=mission().t){
      caught=aligned();if(!caught)previousSpeed=beta;synced=caught && pulseTime!==null && mission().t-pulseTime<=.45;mode='result';finishedAt=now;
      if(caught){completed=Math.max(completed,round+1);[523,659,784,1047].forEach((n,i)=>tone(n,.24,i*.08))}
      else tone(240,.28,0,110);
      update();
    }else{
      const left=Math.ceil(mission().t-elapsed);
      if(pulseTime===null && mission().t-elapsed<=.45){$('launch').classList.add('ready');$('feedback').textContent='✧  Pulse now!'}
      else if(previous!==left){$('feedback').textContent='Beacon fires in '+left+' s';tone(375,.08)}
      updateClocks();diagram();
    }
  }
  if(!reduced)phase+=dt*(mode==='run'?2+beta*8:.55);
  if(!reduced||mode==='run')scenery();
  requestAnimationFrame(animate);
}
// Dragging the time axis sets beta = x / ct in Earth coordinates.
function steerOnMap(e){
  const box=plot.getBoundingClientRect(), dx=e.clientX-box.left-box.width*.20;
  const ct=box.height*.83-(e.clientY-box.top);
  if(ct>5)adjust(Math.round(100*dx/ct));
}
plot.onpointerdown=e=>{
  if(mode==='run'||!e.isPrimary)return;
  plot.setPointerCapture(e.pointerId);steerOnMap(e);
};
plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))steerOnMap(e)};
window.addEventListener('resize',update);update();requestAnimationFrame(animate);
