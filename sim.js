const byId = id => document.getElementById(id);
const speed = byId('speed');
const scrub = byId('time');
const presets = [...document.querySelectorAll('[data-speed]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ink = '#102936', mint = '#93f1d6', gold = '#ffdb80', orange = '#ffac70';
let observer = 0;
let progress = 0;
let playing = false;
let previousFrame;
let boostAnimation;

// Earth coordinates of the two crossings are (t,x) = (0,0) and (5,3).
function measurements() {
  const gamma = 1 / Math.sqrt(1 - observer ** 2);
  return { gamma, time: gamma * (5 - 3 * observer), distance: gamma * (3 - 5 * observer) };
}

function canvasSpace(id) {
  const canvas = byId(id);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}
function line(ctx, x, y, endX, endY, color, weight = 1, dash = []) {
  ctx.beginPath();
  ctx.setLineDash(dash);
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
  ctx.setLineDash([]);
}
function text(ctx, message, x, y, color, align = 'left', size = 13) {
  ctx.font = '600 ' + size + 'px ui-monospace, Menlo, monospace';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(message, x, y);
}
function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}
function spacecraft(ctx, x, y, scaleX) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, 1);
  function shape(points, fill) {
    ctx.beginPath();
    for (const [dx, dy] of points) ctx.lineTo(dx, dy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  shape([[-29,-5],[-42,-20],[-31,-19],[-11,-6]], '#ff9364');
  shape([[-38,1],[-25,-6],[-5,-8],[7,-16],[19,-14],[27,-6],[45,1],[28,6],[-27,8]], '#ffe2ba');
  shape([[-4,-7],[8,-13],[18,-12],[24,-6]], '#5fbdbd');
  shape([[-26,5],[40,1],[27,7],[-23,10]], '#df8462');
  shape([[6,0],[-16,18],[-31,19],[-18,5]], '#edb290');
  ctx.restore();
}

function drawFlight({ gamma, time, distance }) {
  const {ctx,width:w,height:h} = canvasSpace('flight');
  // Station positions at a common time in the chosen frame, including relativity of simultaneity.
  const now = time * progress;
  const startStation = -observer * now;
  const endStation = 3 / gamma - observer * now;
  const min = Math.min(0, -observer * time, distance);
  const max = Math.max(3 / gamma, distance);
  const margin = Math.min(64, w * .16);
  const map = x => margin + (w - 2 * margin) * (x - min) / (max - min);
  const lane = h * .49;
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#102336'); sky.addColorStop(.62,'#30566a'); sky.addColorStop(1,'#a58381');
  ctx.fillStyle = sky; ctx.fillRect(0,0,w,h);
  for (let i=0;i<68;i++) {
    const x = ((i*173.7 % w) - observer*now*4 + w*2) % w;
    dot(ctx,x,(i*i*71 % 997)/997*h*.85,i%6===0?1.4:.75,'#d8e3d5');
  }
  dot(ctx,w*.75,h*.22,14,'#dbb69d');
  ctx.beginPath(); ctx.ellipse(w*.75,h*.22,24,4,-.35,0,Math.PI*2);
  ctx.strokeStyle='#eac7a3';ctx.stroke();
  // A station and the ship are drawn on adjacent lanes so a crossing stays visible.
  function station(x, name) {
    const px=map(x), y=lane+37;
    line(ctx,px,lane-24,px,y+7,'#a1edd3',1,[3,4]);
    ctx.fillStyle='#4e8593';ctx.fillRect(px-23,y-4,15,8);ctx.fillRect(px+8,y-4,15,8);
    ctx.fillStyle='#e1c697';ctx.fillRect(px-7,y-7,14,14);
    dot(ctx,px,y,3,'#455767');
    const separate=Math.abs(map(startStation)-map(endStation))<70;
    text(ctx,separate?name.slice(-1):name,px,y+24,'#fff3df','center',12);
  }
  station(startStation,'Station A'); station(endStation,'Station B');
  const shipX=map(distance*progress);
  spacecraft(ctx,shipX,lane,4/time);
  dot(ctx,shipX,lane,3,ink);
  const start=map(0), finish=map(distance), y=h-21;
  line(ctx,start,y,finish,y,gold,2);
  for(const px of [start,finish]) line(ctx,px,y-5,px,y+5,gold,2);
  const label=Math.abs(distance)<.005?'Both crossings here':'Crossing locations · '+Math.abs(distance).toFixed(2)+' ls apart';
  text(ctx,label,w/2,y-8,gold,'center',12);
  text(ctx,'Frame time  '+now.toFixed(2)+' s',12,20,'#e8f2e8','left',12);
  if(progress===0 || progress===1){
    const label=progress===0?'A · First crossing':'B · Second crossing';
    text(ctx,label, Math.min(w-76,Math.max(76,shipX)),lane-28,gold,'center',12);
  }
}
function drawMap({time,distance}) {
  const {ctx,width:w,height:h}=canvasSpace('plot');
  ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
  const ox=w*.5, oy=h-34;
  const unit=Math.min((oy-26)/Math.max(6,time+1), (w*.5-30)/Math.max(4,Math.abs(distance)+1));
  const X=x=>ox+x*unit, Y=t=>oy-t*unit;
  const bound=Math.ceil(Math.max(w,h)/unit);
  for(let i=-bound;i<=bound;i++){
    line(ctx,X(i),0,X(i),h,'#28414d');line(ctx,0,Y(i),w,Y(i),'#28414d');
  }
  for(const sign of [-1,1]) line(ctx,X(0),Y(0),X(sign*bound),Y(bound),'#b6a780',1,[4,5]);
  // Earth's time axis has x = -beta*t here. Earth's simultaneity axis has t = -beta*x.
  line(ctx,X(observer*bound),Y(-bound),X(-observer*bound),Y(bound),'#67a69f',2);
  line(ctx,X(-bound),Y(observer*bound),X(bound),Y(-observer*bound),'#67a69f',2);
  line(ctx,0,oy,w,oy,'#c2ccd0');line(ctx,ox,0,ox,h,'#c2ccd0');
  ctx.beginPath();
  for(let i=-160;i<=160;i++){
    const eta=i/50;
    ctx.lineTo(X(4*Math.sinh(eta)),Y(4*Math.cosh(eta)));
  }
  ctx.strokeStyle=gold;ctx.lineWidth=2.5;ctx.stroke();
  const bx=X(distance),by=Y(time);
  line(ctx,ox,by,bx,by,'#b9cdd2',1,[3,4]);line(ctx,bx,by,bx,oy,'#b9cdd2',1,[3,4]);
  line(ctx,ox,oy,bx,by,orange,2.5);
  dot(ctx,ox,oy,4,'#fff2d6');dot(ctx,bx,by,6,gold);dot(ctx,X(distance*progress),Y(time*progress),3.4,orange);
  text(ctx,'A',ox+7,oy+16,'#fff2d6');
  const right=distance>=0;
  text(ctx,'B',bx+(right?9:-9),by-6,gold,right?'left':'right',15);
  text(ctx,'time (s)',10,17,'#e4e9de','left',12);
  text(ctx,'distance (ls)',w-7,h-7,'#e4e9de','right',12);
  text(ctx,time.toFixed(2),ox+(right?-7:7),by+4,mint,right?'right':'left',12);
  if(Math.abs(distance)>.5) text(ctx,distance.toFixed(2),bx,oy+16,mint,'center',12);
}
function render() {
  const m=measurements();
  const percent=observer*100;
  speed.value=Math.round(percent);
  byId('velocity').textContent=observer.toFixed(2)+'c';
  speed.setAttribute('aria-valuetext',Math.round(percent)+' percent of light speed');
  for(const button of presets) button.setAttribute('aria-pressed',Math.abs(percent-Number(button.dataset.speed))<.001);
  const earth=observer===0, ship=Math.abs(observer-.6)<.00001;
  byId('frame').textContent=earth?'Earth frame':ship?'Ship frame':'Observer at '+observer.toFixed(2)+'c';
  byId('story').textContent=earth?'Earth sees the ship travel 3 light-seconds in 5 seconds. Switch to “Aboard the ship” and watch what happens to the distance between the crossings.':ship?'The stations pass the ship. Both crossings happen at the same spot in this frame, beside the onboard stopwatch. Its 4 seconds give the interval directly.':(observer>.6?'You overtake the ship, so the second crossing is to the left of the first. ':'The ship moves to your right. ')+ 'You measure '+Math.abs(m.distance).toFixed(2)+' light-seconds between crossings and '+m.time.toFixed(2)+' seconds between them.';
  byId('watch').textContent=(4*progress).toFixed(2)+' s';
  scrub.value=Math.round(progress*400);
  scrub.setAttribute('aria-valuetext',(4*progress).toFixed(2)+' seconds on the ship');
  byId('replay').textContent=playing?'Ⅱ Pause':progress===1?'▶ Replay trip':progress===0?'▶ Fly the trip':'▶ Play trip';
  const value = n => Number(n.toFixed(2)).toString();
  const exact=earth||ship;
  byId('equation').innerHTML='<span>'+value(m.time)+'²<small>time²</small></span> − <span>'+value(Math.abs(m.distance))+'²<small>distance²</small></span> '+(exact?'=':'≈')+' <span>16<small>interval²</small></span> <span>√16 = 4 s<small>ship stopwatch</small></span>';
  drawFlight(m);drawMap(m);
}
function tick(now) {
  if(boostAnimation){
    const part=Math.min(1,(now-boostAnimation.start)/700);
    const smooth=part*part*(3-2*part);
    observer=boostAnimation.from+(boostAnimation.to-boostAnimation.from)*smooth;
    if(part===1){observer=boostAnimation.to;boostAnimation=null}
  }
  if(playing){
    progress=Math.min(1,progress+(now-previousFrame)/4000);
    if(progress===1)playing=false;
  }
  previousFrame=now;
  render();
  if(playing||boostAnimation)animation=requestAnimationFrame(tick);
  else animation=null;
}
let animation=null;
function animate(){
  if(animation!==null)return;
  previousFrame=performance.now(); animation=requestAnimationFrame(tick);
}
for(const button of presets) button.onclick=()=>{
  const target=Number(button.dataset.speed)/100;
  if(reduced){observer=target;render();return}
  progress=0;playing=true;previousFrame=performance.now();
  boostAnimation={from:observer,to:target,start:performance.now()};animate();
};
speed.oninput=()=>{boostAnimation=null;observer=Number(speed.value)/100;render()};
scrub.oninput=()=>{playing=false;progress=Number(scrub.value)/400;render()};
byId('replay').onclick=()=>{
  if(progress===1)progress=0;
  playing=!playing;previousFrame=performance.now();render();animate();
};
new ResizeObserver(render).observe(document.querySelector('.views'));
render();
