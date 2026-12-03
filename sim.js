const $ = id => document.getElementById(id);
const flight = $('flight'), plot = $('plot'), slider = $('speed');
const scenarios = {
  beacons: [5, 3, 'A beacon flashes at A. A second beacon, 3 light-seconds away, flashes 5 seconds later at B.'],
  light: [4, 4, 'A pulse leaves A and reaches B, 4 light-seconds away, after 4 seconds in the Earth frame.'],
  sync: [0, 4, 'Two beacons 4 light-seconds apart flash together in the Earth frame. Does the crew agree?']
};
let beta, gamma, active = !matchMedia('(prefers-reduced-motion: reduce)').matches, grid = true, phase = 0, last = 0;
function refresh() {
  beta = slider.value / 100; gamma = 1 / Math.sqrt(1 - beta * beta);
  const [t,x,description] = scenarios[$('pair').value];
  const metrics = (t,x) => 'Δt '+t.toFixed(2)+' s · Δx '+x.toFixed(2)+' ls';
  $('speedval').textContent = beta.toFixed(2)+'c';
  slider.setAttribute('aria-valuetext',Math.round(beta*100)+' percent of light speed');
  $('speedhud').textContent = Math.round(100*beta)+'% LIGHT SPEED';
  $('earth').textContent = metrics(t,x); $('ship').textContent = metrics(gamma*(t-beta*x),gamma*(x-beta*t));
  $('desc').textContent = description; $('interval').textContent = 'Δs² = '+(t*t-x*x)+' ls²';
  diagram(); scenery();
}
function diagram() {
  const w=plot.clientWidth,h=plot.clientHeight,d=devicePixelRatio;
  if(!w||!h)return;
  plot.width=Math.round(w*d);plot.height=Math.round(h*d);
  const c=plot.getContext('2d');c.scale(d,d);
  c.fillStyle='#201e29';c.fillRect(0,0,w,h);
  const ox=w*.26,oy=h*.82,u=Math.min((h*.82-22)/5.5,(w*.74-28)/6);
  const X=x=>ox+x*u,Y=t=>oy-t*u;
  function line(x,t,a,b,color,width=1,dash=[]) {
    c.beginPath();c.setLineDash(dash);c.moveTo(X(x),Y(t));c.lineTo(X(a),Y(b));c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([]);
  }
  const pink='#ff88b1',mint='#7ce1da',gold='#ffcc7b';
  for(let i=-24;i<=24;i++){
    line(i,-30,i,30,'#36323d');line(-30,i,30,i,'#36323d');
    if(grid && beta && i){line(beta*(-35)+i/gamma,-35,beta*35+i/gamma,35,'#604053');line(-35,beta*(-35)+i/gamma,35,beta*35+i/gamma,'#604053')}
  }
  const [t,x]=scenarios[$('pair').value],s=t*t-x*x;
  if(s){c.beginPath();for(let i=-100;i<=100;i++){let r=i/50,k=Math.sqrt(Math.abs(s)),a=k*Math.sinh(r),b=k*Math.cosh(r);c.lineTo(X(s>0?a:b),Y(s>0?b:a))}c.strokeStyle='#cba85e';c.lineWidth=1.5;c.stroke()}
  line(-30,-30,30,30,gold,1.6,[5,5]);line(-30,0,30,0,mint,2);line(0,-30,0,30,mint,2);
  line(-30*beta,-30,30*beta,30,pink,2);line(-30,-30*beta,30,30*beta,pink,2);
  function label(str,x,y,color){c.font='bold 14px monospace';c.fillStyle='#201e29';c.fillRect(x-2,y-13,c.measureText(str).width+4,17);c.fillStyle=color;c.fillText(str,x,y)}
  label('ct',ox-25,18,mint);label('x',w-18,oy+17,mint);
  label('ct′',X(beta*(oy-16)/u)+5,18,pink);
  const ax=Math.min((w-ox-36)/u,(oy-38)/(u*Math.max(.001,beta)));
  label('x′',X(ax),Y(beta*ax)-5,pink);
  for(const [a,b,name] of [[0,0,'A'],[x,t,'B']]){c.fillStyle=gold;c.fillRect(X(a)-4,Y(b)-4,8,8);label(name,X(a)+7,Y(b)+15,gold)}
}
const stars=Array.from({length:115},(_,i)=>[(i*733%499)/499,(i*i*57+17*i+3)%133,i%4]);
function scenery(){
  const c=flight.getContext('2d'),w=400,h=Math.max(120,Math.min(220,Math.round(w*flight.clientHeight/Math.max(1,flight.clientWidth))));
  if(flight.width!==w||flight.height!==h){flight.width=w;flight.height=h}
  const hz=h*.76;
  const rect=(x,y,a,b,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b))};
  function poly(points,col){c.fillStyle=col;c.beginPath();points.forEach(([x,y])=>c.lineTo(Math.round(x),Math.round(y)));c.closePath();c.fill()}
  const sky=c.createLinearGradient(0,0,0,hz);sky.addColorStop(0,'#191831');sky.addColorStop(.55,'#554073');sky.addColorStop(.85,'#b76b91');sky.addColorStop(1,'#f4a576');c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(const [a,b,k] of stars){let x=((a*w-phase*(2+k))%w+w)%w,y=b/135*hz;rect(x,y,1+(k===3?beta*3:0),1,['#af93bf','#e9cfbe','#fff3df','#bcb5e8'][k]);if(k===2 && b%11===0){rect(x+1,y-1,1,3,'#ffe4be');rect(x,y,3,1,'#ffe4be')}}
  // Horizontal scan lines give the ringed gas giant a low-resolution silhouette.
  const px=319,py=hz*.37,r=22;
  function ring(front){for(let i=front?0:180;i<(front?180:360);i+=1){let a=i*Math.PI/180,rx=39*Math.cos(a),ry=6*Math.sin(a);rect(px+rx,py+ry-rx*.32,2,2,'#edb18b')}}
  ring(false);for(let j=-r;j<=r;j++){let half=Math.floor(Math.sqrt(r*r-j*j));rect(px-half,py+j,half*2,1,['#ffc782','#e9a773','#fabb86','#d69480','#bd7b83'][Math.floor((j+r)/4)%5])}ring(true);
  for(let k=0;k<3;k++){let pts=[[0,hz+6]];for(let x=0;x<=w+2;x+=2){const a=x+phase*(k+1)*2;pts.push([x,hz+3*k-(7-k)*Math.abs(Math.sin(a*.036+k)+.75*Math.cos(a*.077+k)+.37*Math.sin(a*.19))])}pts.push([w,hz+9]);poly(pts,['#986182','#685076','#413650'][k])}
  rect(0,hz+6,w,h,'#32293f');
  c.strokeStyle='#865677';c.lineWidth=.8;for(let j=-12;j<13;j++){c.beginPath();c.moveTo(150+j*8,hz+6);c.lineTo(150+j*(54*gamma),h);c.stroke()}
  for(let j=0;j<11;j++){let v=((j+phase*.6)%11)/11;rect(0,hz+6+v*v*(h-hz-6),w,1,'#80506d')}
  // Pixel spacecraft, drawn from rear fins through the canopy and nose.
  c.save();c.translate(190,Math.round(hz*.59+Math.sin(phase*2)*2));c.scale(1.05,1.05);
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
function animate(now){const dt=last?Math.min(.06,(now-last)/1000):0;last=now;if(active&&beta){phase+=dt*beta*3;scenery()}requestAnimationFrame(animate)}
function motionLabel(){ $('motion').textContent=active?'Ⅱ  Pause':'▶  Play';$('motion').setAttribute('aria-label',active?'Pause flight animation':'Play flight animation')}
$('motion').onclick=()=>{active=!active;motionLabel()};$('grid').onclick=()=>{grid=!grid;$('grid').textContent=grid?'Grid on':'Grid off';$('grid').setAttribute('aria-pressed',grid);diagram()};
$('help').onclick=()=>document.querySelector('dialog').showModal();$('close').onclick=()=>document.querySelector('dialog').close();
slider.oninput=refresh;$('pair').onchange=refresh;window.addEventListener('resize',refresh);motionLabel();refresh();requestAnimationFrame(animate);
