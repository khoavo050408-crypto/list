const cv=document.getElementById('c'),ctx=cv.getContext('2d');
const $=id=>document.getElementById(id);
let W,H,dpr;
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize);resize();
const cols=['#ff6b6b','#4dabf7','#51cf66','#ffa94d','#cc5de8','#22b8cf','#f06595','#94d82d'];
const hairs=['#2b1d16','#5a3825','#e8c46a','#222','#a0522d','#8e44ad'];
let queue=[],chars=[],phase='idle',pt=0,bolts=[],flash=0,rain=[],fx=[],parts=[],shake=0,gm='set',called=[],targets=[],strikeIdx=0,nextStrike=0,intensity=0;
function parse(){return $('names').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,50)}
function build(){
  const n=parse();$('cnt').textContent=n.length+' người'+($('names').value.split('\n').filter(s=>s.trim()).length>50?' (chỉ lấy 50 đầu)':'');
  const sc=n.length>35?.6:n.length>20?.75:n.length>10?.9:1;
  chars=n.map((name,i)=>({name,x:Math.random()*W,y:H*.4+Math.random()*H*.55,dx:Math.random()<.5?-1:1,dy:0,t:Math.random()*9,c:cols[i%cols.length],h:hairs[i%hairs.length],sc,hit:0,turn:Math.random()*2}));
}
$('names').addEventListener('input',()=>{if(phase==='idle'){build()}else{phase='idle';reset();build()}});
function reset(){bolts=[];fx=[];parts=[];targets=[];$('res').style.display='none';$('go').textContent='⚡ BẮT ĐẦU';$('go').disabled=false;chars.forEach(c=>c.hit=0)}
$('toggle').onclick=()=>{const p=$('panel');p.style.display=p.style.display==='none'?'block':'none'};
$('go').onclick=()=>{
  if(phase==='done'){phase='idle';reset();build();return}
  if(phase!=='idle'||!chars.length)return;
  $('panel').style.display='none';
  gm=$('mode').value;audioInit();startRain();fx=[];phase='rain';pt=0;targets=[];strikeIdx=0;$('go').disabled=true;
  const k=Math.min(+$('bolts').value,chars.length);
  const pool=[...chars].sort(()=>Math.random()-.5);targets=pool.slice(0,k);queue=[];targets.forEach(t=>{const m=1+Math.floor(Math.random()*3);for(let i=0;i<m;i++)queue.push({near:t});queue.push({c:t})});
};
function mkBolt(c){
  const tx=c.x,ty=c.y-70*c.sc,pts=[[tx+(Math.random()-.5)*80,0]];
  const segs=14;
  for(let i=1;i<segs;i++){const f=i/segs;pts.push([pts[0][0]+(tx-pts[0][0])*f+(Math.random()-.5)*60,ty*f])}
  pts.push([tx,ty]);
  const br=[];for(let k=0;k<3;k++){const i=3+Math.floor(Math.random()*8),d=Math.random()<.5?-1:1;let [x,y]=pts[i];const b=[[x,y]];for(let j=0;j<4;j++){x+=d*(15+Math.random()*25);y+=25+Math.random()*25;b.push([x,y])}br.push(b)}
  return{pts,br,life:.9,max:.9};
}
let last=performance.now();
function tick(now){
  const dt=Math.min((now-last)/1000,.05);last=now;
  update(dt);draw();requestAnimationFrame(tick);
}
function update(dt){
  pt+=dt;
  const running=phase==='rain'||phase==='strike';
  intensity+=((phase==='rain'||phase==='strike'?1:0)-intensity)*Math.min(1,dt*1.5);
  if(phase==='rain'&&pt>4){phase='strike';pt=0;nextStrike=0}
  if(phase==='strike'){
    nextStrike-=dt;
    if(strikeIdx<queue.length&&nextStrike<=0){
      const q=queue[strikeIdx++];let tx,ty;
      if(q.c){const c=q.c;tx=c.x;ty=c.y;c.hit=1;c.hitT=0;c.hm=gm;c.fy=c.y;c.charred=(gm==='set'||gm==='meteor')}
      else{const n=q.near,sd=Math.random()<.5?-1:1;tx=Math.max(30,Math.min(W-30,n.x+sd*(50+Math.random()*110)));ty=Math.max(H*.38,Math.min(H-20,n.y+(Math.random()-.5)*40))}
      if(gm==='set'){bolts.push(mkBolt({x:tx,y:ty+(q.c?0:70),sc:q.c?q.c.sc:1}));flash=q.c?1:.6;shake=q.c?18:9;sfx('thunder',!!q.c);spawnP(q.c?32:16,tx,ty,{c:'#fff2a0',vx:420,vy:300,vy0:-170,g:800,l:.8,r:3});fx.push({k:'ring',x:tx,y:ty,t:0});fx.push({k:'scorch',x:tx,y:ty,t:0});fx.push({k:'txt',x:tx,y:ty-130,t:0,s:q.c?'RẦM!':'Hụt!',col:q.c?'#ffe600':'#fff'})}
      else if(gm==='meteor'){fx.push({k:'met',x:tx,y:ty,t:0,c:q.c});sfx('whistle')}
      else if(gm==='ufo'){fx.push({k:'ufo',x:tx,y:ty,t:0,c:q.c,s:Math.random()<.5?-1:1});sfx('ufo')}
      else{fx.push({k:'hole',x:tx,y:ty,t:0,c:q.c,r:0});sfx('rumble')}
      nextStrike=q.c?(gm==='set'?1.1:2.2):(gm==='set'?.8:1);
    }
    if(strikeIdx>=queue.length&&nextStrike<-1.2&&targets.every(c=>c.gone)){phase='done';showRes()}
  }
  if(phase==='done'&&intensity<.02)intensity=0;
  if(phase==='done')intensity=Math.max(0,intensity-dt*.5);
  flash=Math.max(0,flash-dt*2.5);updFx(dt);
  bolts.forEach(b=>b.life-=dt);bolts=bolts.filter(b=>b.life>0);
  // rain
  const want=gm==='set'?Math.floor(intensity*260):0;
  if(rainG)rainG.gain.value=gm==='set'?intensity*.22:0;
  while(rain.length<want)rain.push({x:Math.random()*W*1.2,y:-20,v:700+Math.random()*500,l:10+Math.random()*16});
  rain.forEach(r=>{r.y+=r.v*dt;r.x-=r.v*dt*.18});
  rain=rain.filter(r=>r.y<H&&rain.length<=want+30||r.y<H&&Math.random()>.1);
  if(intensity<.05)rain=rain.filter(r=>r.y<H);
  // chars
  const panic=running;
  chars.forEach(c=>{
    if(c.say){c.sayT+=dt;if(c.sayT>2.8)c.say=null}
    c.t+=dt*(c.hit?0:panic?14:5);
    if(c.hit){
      c.hitT=(c.hitT||0)+dt;
      if(c.charred&&!c.carried&&!c.gone&&Math.random()<dt*25)spawnP(1,c.x,c.y-65*c.sc,{c:'#666',vx:30,vy:20,vy0:-70,l:1.3,r:5});
      if(c.fy===undefined)c.fy=c.y;
      const t=c.hitT-(HD[c.hm]||0),s=c.sc,land=c.fy-26*s;c.et=t;
      if(t>=1.2&&!c.cheered){c.cheered=true;cheer();sfx('angel');fx.push({k:'txt',x:c.x,y:c.fy-190*s,t:0,s:'Thầy Sang giáng thế!',col:'#ffe680'})}
      if(t<1.4){c.angY=undefined}
      else if(t<2.8){const e=Math.min(1,(t-1.4)/1.4),k=1-(1-e)*(1-e);c.angY=100+(land-100)*k}
      else if(t<3.4){c.angY=land}
      else{const p=t-3.4;c.angY=land-p*p*160-p*40;c.carried=true;c.t+=dt*6;c.y=c.angY+26*s+(c.sink||0)*100*s*Math.max(0,1-p*2.5);if(c.angY<-220)c.gone=true}
      if(c.angY!==undefined&&!c.gone&&Math.random()<dt*40)spawnP(1,c.x,c.angY-40*s,{c:'#ffe680',w:90,vx:20,vy:30,vy0:30,l:.9,r:3});
      return}
    c.turn-=dt;
    if(c.turn<=0){
      c.turn=panic?.3+Math.random()*.7:1+Math.random()*3;
      c.dx=(Math.random()-.5)*2;c.dy=(Math.random()-.5)*1.2;
      if(!panic&&Math.random()<.25){c.dx=0;c.dy=0}
    }
    const sp=(panic?260:45)*(c.sc*.4+.6);
    c.x+=c.dx*sp*dt;c.y+=c.dy*sp*dt;
    if(c.x<20){c.x=20;c.dx=Math.abs(c.dx)}
    if(c.x>W-20){c.x=W-20;c.dx=-Math.abs(c.dx)}
    const top=H*.35,bot=H-25;
    if(c.y<top){c.y=top;c.dy=Math.abs(c.dy)}
    if(c.y>bot){c.y=bot;c.dy=-Math.abs(c.dy)}
  });
}
function showRes(){
  if($('rm').checked)removeCalled();
  const r=$('res');
  r.innerHTML='<div>⚡ Người trả bài hôm nay:</div>'+targets.map(c=>'<b>'+esc(c.name)+'</b>').join('')+'<div><button onclick="reopen()" style="width:auto;margin-top:8px;padding:8px 18px">🔄 Chơi lại</button></div>';
  r.style.display='block';$('go').disabled=false;$('go').textContent='🔄 CHƠI LẠI';
}
const MT={set:['⛈️ Trời mưa rồi... chạy đi!','⚡ SÉT ĐÁNH!'],ufo:['🛸 Có UFO! Chạy đi!','🛸 UFO BẮT NGƯỜI!'],meteor:['☄️ Thiên thạch sắp rơi! Chạy đi!','☄️ THIÊN THẠCH RƠI!'],hole:['🌋 Đất rung chuyển! Chạy đi!','🕳️ HỐ TỬ THẦN!']};
const HD={set:0,meteor:1.0,ufo:1.6,hole:1.0};
const TS=['Thầy Sang kìa!','Thầy Sang xuống kìa!','Ôi, Thầy Sang!','Thầy Sang đến rồi!'];
const CH={set:TS,ufo:TS.concat(['UFO kìa!']),meteor:TS.concat(['Thiên thạch!']),hole:TS.concat(['Hố kìa!'])};
function removeCalled(){const ls=$('names').value.split('\n');targets.forEach(t=>{const i=ls.findIndex(l=>l.trim()===t.name);if(i>=0)ls.splice(i,1);called.push(t.name)});$('names').value=ls.join('\n');renderCalled()}
function renderCalled(){$('called').innerHTML=called.length?'✅ Đã gọi ('+called.length+'): '+called.map(esc).join(', ')+'<button onclick="restoreCalled()" style="padding:6px;font-size:13px;margin-top:6px;background:#fff">↩ Khôi phục tất cả</button>':''}
function restoreCalled(){const v=$('names').value.trim();$('names').value=(v?v+'\n':'')+called.join('\n');called=[];renderCalled();phase='idle';reset();build()}
function spawnP(n,x,y,o){for(let i=0;i<n;i++){const l=(o.l||1)*(.6+Math.random()*.6);parts.push({x:x+(Math.random()-.5)*(o.w||0),y,vx:(Math.random()-.5)*(o.vx||100),vy:(o.vy0||0)+(Math.random()-.5)*(o.vy||100),g:o.g||0,life:l,max:l,c:o.c,r:o.r||3})}}
function updFx(dt){
  parts.forEach(p=>{p.life-=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt});parts=parts.filter(p=>p.life>0);
  shake=Math.max(0,shake-dt*26);
  fx.forEach(f=>{
    f.t+=dt;const c=f.c,T=f.t;
    if(f.k==='ring'){if(T>.6)f.end=1}
    else if(f.k==='txt'){if(T>1.7)f.end=1}
    else if(f.k==='scorch'){if(T>8)f.end=1}
    else if(f.k==='met'){
      if(T>=1&&!f.d){f.d=1;f.ex=0;flash=c?1:.6;shake=26;sfx('boom');
        spawnP(46,f.x,f.y,{c:'#ff9a1a',vx:480,vy:300,vy0:-270,g:900,l:1,r:4});spawnP(24,f.x,f.y,{c:'#555',w:60,vx:120,vy:60,vy0:-90,l:1.8,r:8});
        fx.push({k:'txt',x:f.x,y:f.y-120,t:0,s:c?'BÙM!':'Hụt!',col:c?'#ffb300':'#fff'});fx.push({k:'scorch',x:f.x,y:f.y,t:0})}
      if(f.d)f.ex+=dt;
      if(T>2.4)f.end=1;
    }else if(f.k==='ufo'){
      const e=Math.min(T,1),k=1-(1-e)*(1-e),L=Math.max(0,T-2);
      f.ux=f.x+f.s*W*.7*(1-k)-f.s*L*L*W*.9;f.uy=70;
      if(T>=1&&T<2.1&&Math.random()<dt*50)spawnP(1,f.x,f.y,{c:'#c8ffd4',w:100,vx:20,vy:20,vy0:-170,l:1,r:2.5});
      if(T>=1&&!f.s1){f.s1=1;sfx('beam');fx.push({k:'txt',x:f.x,y:f.y-140,t:0,s:c?'BẮT ĐƯỢC!':'Hụt!',col:c?'#9cffb0':'#fff'})}
      if(c&&!c.gone){
        if(T>=1&&T<2){const p=T-1;c.x=f.x;c.y=c.fy-110*Math.sin(Math.PI*p);c.rot=.5*Math.sin(p*16)}
        else if(T>=2){c.y=c.fy;c.rot=0}
      }
      if(T>3.2)f.end=1;
    }else{
      if(T<.7){shake=Math.max(shake,6);if(Math.random()<dt*40)spawnP(1,f.x,f.y,{c:'#b79a74',w:100,vx:60,vy:40,vy0:-60,l:.9,r:5})}
      if(T>=.7&&!f.s1){f.s1=1;shake=15;sfx('crumble');spawnP(28,f.x,f.y,{c:'#6b4a2b',vx:320,vy:200,vy0:-270,g:900,l:.9,r:4});fx.push({k:'txt',x:f.x,y:f.y-130,t:0,s:c?'SỤP!':'Hụt!',col:c?'#ffcc66':'#fff'})}
      if(c&&c.gone&&f.gt===undefined)f.gt=T;
      const G=c?f.gt:2.0;
      f.r=T<.7?T/.7:G===undefined?1:Math.max(0,1-(T-G)/.5);
      if(c&&!c.gone&&!c.carried&&T>.7){c.sink=Math.min(.45,(T-.7)*.8);c.y=c.fy+c.sink*100*c.sc}
      if((G!==undefined&&T>G+.5)||T>14)f.end=1;
    }
  });
  fx=fx.filter(f=>!f.end);
}
function drawFx(pre){
  if(!pre)parts.forEach(p=>{ctx.globalAlpha=Math.min(1,p.life/p.max*1.5);ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r*(.5+.5*p.life/p.max),0,7);ctx.fill()});
  ctx.globalAlpha=1;
  fx.forEach(f=>{
    const T=f.t;
    if(f.k==='scorch'){
      if(!pre)return;ctx.fillStyle='rgba(0,0,0,'+Math.min(.4,(8-T)/8*.4)+')';ctx.beginPath();ctx.ellipse(f.x,f.y,26,10,0,0,7);ctx.fill();
    }else if(f.k==='ring'){
      if(!pre)return;const r=T*190;ctx.strokeStyle='rgba(200,240,255,'+Math.max(0,1-T/.6)+')';ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(f.x,f.y,r,r*.38,0,0,7);ctx.stroke();
    }else if(f.k==='txt'){
      if(pre)return;
      const a=T<1.2?1:Math.max(0,1-(T-1.2)/.5),s=Math.min(1,T/.1)*(1+.25*Math.max(0,1-T*4)),x=Math.max(150,Math.min(W-150,f.x));
      ctx.save();ctx.translate(x,f.y-T*28);ctx.scale(s,s);ctx.globalAlpha=a;ctx.font='900 34px system-ui,sans-serif';ctx.textAlign='center';ctx.lineWidth=7;ctx.lineJoin='round';ctx.strokeStyle='#000';ctx.strokeText(f.s,0,0);ctx.fillStyle=f.col;ctx.fillText(f.s,0,0);ctx.restore();
    }else if(f.k==='hole'){
      if(!pre)return;
      const rx=f.r*56*(f.c?f.c.sc:1),ry=rx*.4;if(rx<1)return;
      ctx.strokeStyle='#3a2514';ctx.lineWidth=3;
      for(let i=0;i<8;i++){const a=i*.8+(f.x%1),L=rx*(1.6+(i%3)*.3);ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x+Math.cos(a)*L,f.y+Math.sin(a)*L*.4);ctx.stroke()}
      ctx.fillStyle='#6b4a2b';ctx.beginPath();ctx.ellipse(f.x,f.y,rx*1.22,ry*1.22,0,0,7);ctx.fill();
      const g=ctx.createRadialGradient(f.x,f.y,2,f.x,f.y,rx);g.addColorStop(0,'#000');g.addColorStop(1,'#1b0f06');
      ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(f.x,f.y,rx,ry,0,0,7);ctx.fill();
    }else if(f.k==='met'){
      if(pre){
        if(!f.d){const w=Math.sin(T*18);ctx.fillStyle='rgba(255,0,0,.18)';ctx.strokeStyle='rgba(255,70,40,'+(.6+.35*w)+')';ctx.lineWidth=4;
          ctx.beginPath();ctx.ellipse(f.x,f.y,52,20,0,0,7);ctx.fill();ctx.stroke();
          ctx.beginPath();ctx.ellipse(f.x,f.y,52+90*(1-T),20+35*(1-T),0,0,7);ctx.stroke()}
        return;
      }
      if(!f.d){
        const p=Math.min(1,T),q=p*p,dx=420,dy=-(f.y+80),x=f.x+dx*(1-q),y=-80+(f.y+80)*q;
        ctx.save();ctx.lineCap='round';
        ctx.strokeStyle='rgba(255,120,0,.65)';ctx.lineWidth=24;ctx.beginPath();ctx.moveTo(x+dx*.3,y+dy*.3);ctx.lineTo(x,y);ctx.stroke();
        ctx.strokeStyle='rgba(255,230,120,.9)';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(x+dx*.15,y+dy*.15);ctx.lineTo(x,y);ctx.stroke();
        ctx.shadowColor='#f60';ctx.shadowBlur=35;ctx.fillStyle='#ff8c00';ctx.beginPath();ctx.arc(x,y,26,0,7);ctx.fill();
        ctx.fillStyle='#ffe066';ctx.beginPath();ctx.arc(x,y,14,0,7);ctx.fill();ctx.restore();
      }else if(f.ex<1.1){
        const a=1-f.ex/1.1;ctx.fillStyle='rgba(255,150,0,'+a*.85+')';ctx.beginPath();ctx.arc(f.x,f.y-14,30+f.ex*250,0,7);ctx.fill();
        ctx.fillStyle='rgba(255,240,160,'+a+')';ctx.beginPath();ctx.arc(f.x,f.y-14,(30+f.ex*250)*.5,0,7);ctx.fill();
        ctx.strokeStyle='rgba(255,255,220,'+a+')';ctx.lineWidth=8;ctx.beginPath();ctx.arc(f.x,f.y-14,f.ex*340,0,7);ctx.stroke();
      }
    }else{
      if(pre)return;
      const x=f.ux,y=f.uy;
      if(f.t>=1&&f.t<2.1){
        const bx=f.x+(f.c?0:Math.sin(f.t*7)*45),g=ctx.createLinearGradient(0,y,0,f.y);g.addColorStop(0,'rgba(150,255,170,.75)');g.addColorStop(1,'rgba(150,255,170,.2)');
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-24,y+14);ctx.lineTo(x+24,y+14);ctx.lineTo(bx+85,f.y);ctx.lineTo(bx-85,f.y);ctx.fill();
        ctx.fillStyle='rgba(160,255,180,.35)';ctx.beginPath();ctx.ellipse(bx,f.y,85,24,0,0,7);ctx.fill();
        ctx.strokeStyle='rgba(220,255,230,'+(.5+.4*Math.sin(f.t*14))+')';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(bx,f.y,60+10*Math.sin(f.t*10),17,0,0,7);ctx.stroke();
      }
      ctx.fillStyle='#6d7f94';ctx.beginPath();ctx.ellipse(x,y+6,70,15,0,0,7);ctx.fill();
      ctx.fillStyle='#bfe9ffcc';ctx.beginPath();ctx.arc(x,y-6,34,Math.PI,0);ctx.fill();
      ctx.fillStyle='#a9bdd3';ctx.beginPath();ctx.ellipse(x,y,78,22,0,0,7);ctx.fill();
      for(let i=-2;i<=2;i++){ctx.fillStyle=(Math.floor(f.t*6)+i+4)%2?'#ffe600':'#ff5252';ctx.beginPath();ctx.arc(x+i*30,y+4,5,0,7);ctx.fill()}
    }
  });
}
let AC=null,MG=null,rainG=null,NB=null,muted=false;
const AX=typeof AudioContext!=='undefined'?AudioContext:typeof webkitAudioContext!=='undefined'?webkitAudioContext:null;
function audioInit(){
  if(AC||!AX)return;
  try{
    AC=new AX();MG=AC.createGain();MG.gain.value=muted?0:1;MG.connect(AC.destination);
    NB=AC.createBuffer(1,AC.sampleRate*3,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  }catch(e){AC=null}
  if(AC&&AC.state==='suspended')AC.resume();
}
function startRain(){
  if(!AC||rainG)return;
  const s=AC.createBufferSource();s.buffer=NB;s.loop=true;
  const f=AC.createBiquadFilter();f.type='highpass';f.frequency.value=1500;
  rainG=AC.createGain();rainG.gain.value=0;s.connect(f);f.connect(rainG);rainG.connect(MG);s.start();
}
function nz(dur,type,f0,f1,vol,delay){
  if(!AC)return;const t=AC.currentTime+(delay||0);
  const s=AC.createBufferSource();s.buffer=NB;const f=AC.createBiquadFilter();f.type=type;
  f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  s.connect(f);f.connect(g);g.connect(MG);s.start(t,Math.random(),dur);
}
function tn(freq,dur,type,vol,to,delay){
  if(!AC)return;const t=AC.currentTime+(delay||0);
  const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
  const g=AC.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+Math.min(.05,dur/3));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(MG);o.start(t);o.stop(t+dur+.05);
}
function sfx(n,big){
  if(!AC)return;
  if(n==='thunder'){nz(.2,'highpass',2500,800,big?.9:.5);nz(big?1.8:.9,'lowpass',700,60,big?1:.55,.05);tn(70,.6,'sine',big?.6:.3,35)}
  else if(n==='whistle')tn(1400,1,'sine',.12,250);
  else if(n==='boom'){nz(1.4,'lowpass',1000,50,1);tn(90,.8,'sine',.7,30);nz(.3,'highpass',3000,1000,.4)}
  else if(n==='ufo'){tn(110,2.8,'sawtooth',.07,170);tn(330,2.8,'sine',.06,520)}
  else if(n==='beam'){tn(900,1.1,'sine',.12,350);tn(450,1.1,'triangle',.08,1200)}
  else if(n==='rumble')nz(.9,'lowpass',200,60,.9);
  else if(n==='crumble'){nz(.8,'lowpass',900,150,.9);tn(60,.6,'sine',.6,30)}
  else if(n==='angel'){[523,659,784,1047,1319].forEach((f,i)=>tn(f,.7,'sine',.14,0,i*.14))}
}
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'🔇':'🔊';if(MG)MG.gain.value=muted?0:1};
function cheer(){const T=CH[gm];chars.filter(c=>!c.hit&&!c.gone).sort(()=>Math.random()-.5).slice(0,16).forEach(c=>{c.say=T[Math.floor(Math.random()*T.length)];c.sayT=-Math.random()*1.2})}
function reopen(){phase='idle';reset();build();$('panel').style.display='block'}
function esc(s){return s.replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]))}
function drawChar(c){
  const s=c.sc,x=c.x,y=c.y,moving=!c.hit&&(phase==='rain'||phase==='strike'||c.dx||c.dy);
  const sw=moving?Math.sin(c.t)*10*s:c.carried?Math.sin(c.t)*5*s:0,bob=moving?Math.abs(Math.sin(c.t))*4*s:0;
  const face=c.dx<0?-1:1;
  ctx.save();ctx.translate(x,y-bob);
  if(c.rot)ctx.rotate(c.rot);
  ctx.fillStyle='#00000040';ctx.beginPath();ctx.ellipse(0,bob+2,16*s,5*s,0,0,7);ctx.fill();
  const dead=c.hit&&c.charred;
  const skin=dead?'#4a3a33':'#ffe0bd',body=dead?'#2d2d2d':c.c;
  ctx.strokeStyle=dead?'#222':'#333';ctx.lineWidth=4*s;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-5*s,-18*s);ctx.lineTo(-5*s+sw,0);ctx.moveTo(5*s,-18*s);ctx.lineTo(5*s-sw,0);ctx.stroke();
  ctx.fillStyle=body;ctx.beginPath();ctx.roundRect(-11*s,-42*s,22*s,26*s,6*s);ctx.fill();
  ctx.strokeStyle=skin;ctx.lineWidth=3.5*s;
  ctx.beginPath();ctx.moveTo(-11*s,-38*s);ctx.lineTo(-17*s,-28*s+(moving?sw*.6:0));ctx.moveTo(11*s,-38*s);ctx.lineTo(17*s,-28*s-(moving?sw*.6:0));ctx.stroke();
  ctx.fillStyle=skin;ctx.beginPath();ctx.arc(0,-58*s,17*s,0,7);ctx.fill();
  ctx.fillStyle=dead?'#111':c.h;ctx.beginPath();ctx.arc(0,-62*s,17*s,Math.PI,0);ctx.fill();
  if(dead){
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*7*s-3*s,-74*s);ctx.lineTo(i*7*s,-88*s-Math.abs(i)*-3*s);ctx.lineTo(i*7*s+3*s,-74*s);ctx.fill()}
    ctx.strokeStyle='#fff';ctx.lineWidth=2*s;
    [[-7,-60],[7,-60]].forEach(([ex,ey])=>{ctx.beginPath();ctx.moveTo((ex-3)*s,(ey-3)*s);ctx.lineTo((ex+3)*s,(ey+3)*s);ctx.moveTo((ex+3)*s,(ey-3)*s);ctx.lineTo((ex-3)*s,(ey+3)*s);ctx.stroke()});
    ctx.beginPath();ctx.arc(0,-50*s,4*s,Math.PI,0);ctx.stroke();
    if(Math.random()<.3){ctx.fillStyle='#ffe600';ctx.font=(16*s)+'px sans-serif';ctx.fillText('⚡',(Math.random()-.5)*50*s,-40*s-Math.random()*50*s)}
  }else{
    const panic=phase==='rain'||phase==='strike';
    ctx.fillStyle='#222';
    ctx.beginPath();ctx.arc(-6*s+face*2*s,-58*s,2.4*s,0,7);ctx.arc(6*s+face*2*s,-58*s,2.4*s,0,7);ctx.fill();
    ctx.fillStyle='#ff9aa2aa';ctx.beginPath();ctx.arc(-10*s,-52*s,3*s,0,7);ctx.arc(10*s,-52*s,3*s,0,7);ctx.fill();
    ctx.strokeStyle='#722';ctx.lineWidth=1.5*s;ctx.beginPath();
    if(panic){ctx.ellipse(face*2*s,-50*s,3*s,4*s,0,0,7)}else{ctx.arc(face*2*s,-52*s,4*s,.1,Math.PI-.1)}
    ctx.stroke();
    if(panic){ctx.fillStyle='#6cf';ctx.beginPath();ctx.ellipse(16*s,-66*s,2*s,3.5*s,0,0,7);ctx.fill()}
  }
  ctx.restore();
  // name tag
  ctx.font='bold '+Math.max(10,13*s)+'px system-ui,sans-serif';ctx.textAlign='center';
  const ty=y-bob-(dead?96:80)*s,w=ctx.measureText(c.name).width+10;
  ctx.fillStyle=dead?'#ffd400':'#000000a0';ctx.beginPath();ctx.roundRect(x-w/2,ty-12,w,18,8);ctx.fill();
  ctx.fillStyle=dead?'#222':'#fff';ctx.fillText(c.name,x,ty+1);
  if(c.say&&c.sayT>0&&!dead){
    ctx.font='bold '+Math.max(10,12*s)+'px system-ui,sans-serif';
    const bw=ctx.measureText(c.say).width+14,by=ty-34,bx=Math.max(bw/2+4,Math.min(W-bw/2-4,x));
    ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(bx-bw/2,by,bw,22,10);ctx.moveTo(x-5,by+22);ctx.lineTo(x,by+30);ctx.lineTo(x+5,by+22);ctx.fill();
    ctx.fillStyle='#c00';ctx.fillText(c.say,bx,by+15);
  }
}
function drawGate(x,fy,a,t){
  ctx.save();ctx.globalAlpha=a;
  const g=ctx.createLinearGradient(0,100,0,fy);g.addColorStop(0,'rgba(255,248,200,.65)');g.addColorStop(1,'rgba(255,248,200,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-40,100);ctx.lineTo(x+40,100);ctx.lineTo(x+90,fy+10);ctx.lineTo(x-90,fy+10);ctx.fill();
  const r=ctx.createRadialGradient(x,60,5,x,60,100);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(1,'rgba(255,230,120,0)');
  ctx.fillStyle=r;ctx.fillRect(x-110,-50,220,220);
  ctx.strokeStyle='rgba(255,240,170,.7)';ctx.lineWidth=2;
  for(let i=0;i<10;i++){const q=t*.8+i*.628;ctx.beginPath();ctx.moveTo(x,60);ctx.lineTo(x+Math.cos(q)*85,60+Math.sin(q)*85);ctx.stroke()}
  ctx.shadowColor='#ffd400';ctx.shadowBlur=20;ctx.strokeStyle='#ffd400';ctx.lineWidth=6;ctx.fillStyle='rgba(255,255,255,.92)';
  ctx.beginPath();ctx.moveTo(x-38,105);ctx.lineTo(x-38,50);ctx.arc(x,50,38,Math.PI,0);ctx.lineTo(x+38,105);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.restore();
}
function drawAngel(x,y,s,t,side){
  const bob=Math.sin(t*8)*3*s,fl=Math.sin(t*14)*.3;
  ctx.save();ctx.translate(x,y+bob);
  ctx.shadowColor='#fff';ctx.shadowBlur=12;ctx.fillStyle='#fff';
  [-1,1].forEach(d=>{ctx.beginPath();ctx.ellipse(d*20*s,-40*s,20*s,8*s,d*(.7+fl),0,7);ctx.fill()});
  ctx.fillStyle='#f4f8ff';ctx.beginPath();ctx.roundRect(-11*s,-44*s,22*s,30*s,6*s);ctx.fill();
  ctx.beginPath();ctx.moveTo(-11*s,-18*s);ctx.lineTo(-15*s,-6*s);ctx.lineTo(15*s,-6*s);ctx.lineTo(11*s,-18*s);ctx.fill();
  ctx.shadowBlur=0;ctx.strokeStyle='#ffe0bd';ctx.lineWidth=3.5*s;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-side*9*s,-38*s);ctx.lineTo(-side*21*s,-14*s);ctx.stroke();
  ctx.fillStyle='#ffe0bd';ctx.beginPath();ctx.arc(0,-58*s,17*s,0,7);ctx.fill();
  ctx.fillStyle='#222';ctx.beginPath();ctx.arc(0,-62*s,17*s,Math.PI,0);ctx.fill();
  ctx.beginPath();ctx.arc(-6*s,-57*s,2.2*s,0,7);ctx.arc(6*s,-57*s,2.2*s,0,7);ctx.fill();
  ctx.strokeStyle='#722';ctx.lineWidth=1.5*s;ctx.beginPath();ctx.arc(0,-52*s,4*s,.1,Math.PI-.1);ctx.stroke();
  ctx.strokeStyle='#ffd400';ctx.lineWidth=3*s;ctx.shadowColor='#ffd400';ctx.shadowBlur=10;ctx.beginPath();ctx.ellipse(0,-80*s,12*s,4*s,0,0,7);ctx.stroke();
  ctx.restore();
  ctx.font='bold '+Math.max(10,12*s)+'px system-ui,sans-serif';ctx.textAlign='center';
  const w=ctx.measureText('Thầy Sang').width+10,ty=y+bob-96*s;
  ctx.fillStyle='#ffd400';ctx.beginPath();ctx.roundRect(x-w/2,ty-12,w,18,8);ctx.fill();
  ctx.fillStyle='#222';ctx.fillText('Thầy Sang',x,ty+1);
}
function draw(){
  const dark=intensity;
  const g=ctx.createLinearGradient(0,0,0,H);
  const m=(a,b)=>Math.round(a+(b-a)*dark);
  g.addColorStop(0,`rgb(${m(110,25)},${m(190,32)},${m(255,55)})`);
  g.addColorStop(1,`rgb(${m(190,40)},${m(235,55)},${m(190,50)})`);
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // ground
  ctx.fillStyle=`rgb(${m(110,30)},${m(190,60)},${m(110,40)})`;ctx.fillRect(0,H*.33,W,H);
  // clouds
  const cl=dark>0.05?`rgba(${m(255,60)},${m(255,65)},${m(255,80)},.95)`:'rgba(255,255,255,.9)';
  ctx.fillStyle=cl;
  for(let i=0;i<7;i++){const cx=(i*W/6+(performance.now()/40*(i%2?1:-1)*.5)%W+W)%W,cy=30+(i%3)*18;
    ctx.beginPath();ctx.arc(cx,cy,34,0,7);ctx.arc(cx+30,cy+6,28,0,7);ctx.arc(cx-30,cy+8,26,0,7);ctx.fill()}
  ctx.save();ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);drawFx(1);
  chars.forEach(c=>{if(c.hit&&c.et>1&&!c.gone){const f=c.angY!==undefined&&c.angY<40?Math.min(1,Math.max(0,(c.angY+60)/100)):1;drawGate(c.x,c.fy,Math.min(1,(c.et-1)/.5)*f,c.et)}});
  [...chars].filter(c=>!c.gone).sort((a,b)=>a.y-b.y).forEach(c=>{if(c.sink){ctx.save();ctx.beginPath();ctx.rect(0,0,W,c.fy+8);ctx.clip();drawChar(c);ctx.restore()}else drawChar(c)});
  chars.forEach(c=>{if(c.hit&&c.angY!==undefined&&!c.gone){drawAngel(c.x-38*c.sc,c.angY,c.sc,c.et,-1);drawAngel(c.x+38*c.sc,c.angY,c.sc,c.et,1)}});
  drawFx(0);
  // rain
  ctx.strokeStyle='rgba(180,210,255,.65)';ctx.lineWidth=1.3;ctx.beginPath();
  rain.forEach(r=>{ctx.moveTo(r.x,r.y);ctx.lineTo(r.x+r.l*.18,r.y-r.l)});ctx.stroke();
  // bolts
  bolts.forEach(b=>{
    const a=b.life/b.max;
    ctx.save();ctx.shadowColor='#9cf';ctx.shadowBlur=25;ctx.lineJoin='round';
    [[22,'rgba(120,170,255,'+a*.45+')'],[8,'rgba(255,255,255,'+a+')']].forEach(([w,col])=>{
      ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();b.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke()});
    (b.br||[]).forEach(br=>{ctx.strokeStyle='rgba(220,235,255,'+a+')';ctx.lineWidth=3;ctx.beginPath();br.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke()});
    ctx.restore();
  });
  ctx.restore();
  if(flash>0){ctx.fillStyle=`rgba(255,255,255,${flash*.8})`;ctx.fillRect(0,0,W,H)}
  if(phase==='rain'||phase==='strike'){
    ctx.fillStyle='#fff';ctx.font='bold 22px system-ui';ctx.textAlign='center';
    ctx.fillText(MT[gm][phase==='rain'?0:1],W/2,H-10);
  }
}
build();requestAnimationFrame(tick);
