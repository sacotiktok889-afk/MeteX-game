const socket = io();
const PRIZES = [10000000,5000000,3000000,2000000,1500000,1000000,750000,500000,300000,200000];

// ── MEMECOIN CA ────────────────────────────────────────────────────────────
const MEMECOIN_CA = 'EAw5wtV6EueHvcZJ2xdYoZaRrcfE9AL4RPERykPLpump';
const caTop  = document.getElementById('ca-top');
const caAddr = document.getElementById('ca-top-addr');
if (caAddr) caAddr.textContent = MEMECOIN_CA;
if (caTop) caTop.addEventListener('click', () => {
  if (MEMECOIN_CA === 'coming soon...') return;
  navigator.clipboard.writeText(MEMECOIN_CA).then(() => {
    const ic = document.getElementById('ca-top-copy');
    ic.textContent = '✓'; ic.style.color = '#4fc3f7';
    setTimeout(() => { ic.textContent = '⎘'; ic.style.color = ''; }, 1500);
  });
});

// ── PHANTOM ────────────────────────────────────────────────────────────────
document.getElementById('phantom-btn').addEventListener('click', async () => {
  const ph = window.solana || window.phantom?.solana;
  if (ph && ph.isPhantom) {
    try { const r = await ph.connect(); document.getElementById('wallet').value = r.publicKey.toString(); }
    catch(e) { alert('Phantom connection rejected.'); }
  } else { alert('Phantom wallet not found.\nInstall it from phantom.app'); }
});

// ── LOGIN ──────────────────────────────────────────────────────────────────
document.getElementById('play-btn').addEventListener('click', () => {
  const nickname = document.getElementById('nickname').value.trim();
  const wallet   = document.getElementById('wallet').value.trim();
  if (!nickname) { alert('Enter your nickname!'); return; }
  socket.emit('join', { nickname, wallet });
});
document.getElementById('nickname').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('play-btn').click();
});

socket.on('joined', ({ leaderboard, timeLeft, seasonNumber, isBreak, breakTimeLeft, savedScore, lastFinalLeaderboard, lastEndedSeason }) => {
  const nickname = document.getElementById('nickname').value.trim();
  const wallet   = document.getElementById('wallet').value.trim();
  document.getElementById('login-screen').style.display = 'none';
  const gs = document.getElementById('game-screen');
  gs.style.display = 'grid';
  setTimeout(() => initGame(nickname, wallet, savedScore || 0, leaderboard, timeLeft, seasonNumber, isBreak, breakTimeLeft, lastFinalLeaderboard || [], lastEndedSeason || 0), 100);
});

// ── PICKAXE COLOR PER LEVEL ────────────────────────────────────────────────
const PICK_COLORS = [
  '#888888', // 0 Broken
  '#8B5A2B', // 1 Wooden
  '#9E9E9E', // 2 Stone
  '#B87333', // 3 Copper
  '#A0AEC0', // 4 Iron
  '#C0C0C0', // 5 Silver
  '#FFD700', // 6 Gold
  '#50C878', // 7 Emerald
  '#00E5FF', // 8 Diamond
  '#A855F7', // 9 Meteor
];

// ── GAME ───────────────────────────────────────────────────────────────────
function initGame(nickname, wallet, serverScore, initLB, initTime, initSeason, startInBreak, initBreakTime, initFinalLB, initEndedSeason) {
  const canvas = document.getElementById('gameCanvas');
  const ctx    = canvas.getContext('2d');

  // Key by wallet if available, else by nickname
  const saveKey = wallet ? `metex_w_${wallet}_s${initSeason}` : `metex_${nickname}_s${initSeason}`;
  const localScore = parseInt(localStorage.getItem(saveKey)) || 0;
  let coins     = Math.max(localScore, serverScore);
  let pickaxeLv = parseInt(localStorage.getItem(saveKey + '_pick'))|| 0;
  let timeLeft  = initTime;
  let seasonNum = initSeason;
  let gameActive = !startInBreak;
  let breakLeft  = initBreakTime;
  let prevRanks  = {};

  const UPGRADES = [
    { name:'Broken Pickaxe',  power:1,   cost:0       },
    { name:'Wooden Pickaxe',  power:2,   cost:50      },
    { name:'Stone Pickaxe',   power:4,   cost:200     },
    { name:'Copper Pickaxe',  power:8,   cost:800     },
    { name:'Iron Pickaxe',    power:15,  cost:2500    },
    { name:'Silver Pickaxe',  power:30,  cost:7500    },
    { name:'Gold Pickaxe',    power:60,  cost:20000   },
    { name:'Emerald Pickaxe', power:120, cost:50000   },
    { name:'Diamond Pickaxe', power:250, cost:120000  },
    { name:'Meteor Pickaxe',  power:500, cost:300000  },
  ];
  const cur  = () => UPGRADES[pickaxeLv];
  const next = () => UPGRADES[pickaxeLv + 1] || null;

  // ── CANVAS SIZE ────────────────────────────────────────────────────────
  let stars = [];
  function generateStars() {
    stars = Array.from({ length:220 }, () => ({
      x:Math.random()*canvas.width, y:Math.random()*canvas.height,
      r:Math.random()<0.08?2:1, a:0.3+Math.random()*0.7,
      phase:Math.random()*Math.PI*2, speed:0.01+Math.random()*0.02
    }));
  }
  function resize() {
    canvas.width  = canvas.clientWidth  || (window.innerWidth - 270);
    canvas.height = canvas.clientHeight || window.innerHeight;
    generateStars();
  }
  resize();
  window.addEventListener('resize', () => setTimeout(resize, 50));

  // ── PLANETS ───────────────────────────────────────────────────────────
  const PLANETS = [
    { xR:.15, yR:.25, r:50, c1:'#7c3aed', c2:'#4c1d95', ring:true,  rc:'#a78bfa' },
    { xR:.80, yR:.70, r:36, c1:'#db2777', c2:'#831843', ring:false, rc:null },
    { xR:.50, yR:.82, r:26, c1:'#0891b2', c2:'#164e63', ring:false, rc:null },
  ];
  function drawPlanets() {
    PLANETS.forEach(p => {
      const x=p.xR*canvas.width, y=p.yR*canvas.height;
      if (p.ring) {
        ctx.save(); ctx.translate(x,y); ctx.rotate(-0.3); ctx.scale(1,.28);
        ctx.beginPath(); ctx.arc(0,0,p.r*2,0,Math.PI*2);
        ctx.strokeStyle=p.rc; ctx.lineWidth=8; ctx.globalAlpha=.35; ctx.stroke();
        ctx.restore(); ctx.globalAlpha=1;
      }
      const g=ctx.createRadialGradient(x-p.r*.35,y-p.r*.35,0,x,y,p.r);
      g.addColorStop(0,'#ffffff30'); g.addColorStop(.4,p.c1); g.addColorStop(1,p.c2);
      ctx.beginPath(); ctx.arc(x,y,p.r,0,Math.PI*2); ctx.fillStyle=g; ctx.fill();
      ctx.beginPath(); ctx.arc(x,y,p.r+4,0,Math.PI*2);
      ctx.strokeStyle=p.c1; ctx.lineWidth=2; ctx.globalAlpha=.12; ctx.stroke(); ctx.globalAlpha=1;
    });
  }

  // ── ASTEROIDS ──────────────────────────────────────────────────────────
  const ASTEROID_N = 10;
  let asteroids = [], goldenMeteor = null, diamondAst = null;

  function makeShape(n) { return Array.from({length:n},()=>0.6+Math.random()*0.7); }

  function makeAsteroid(golden=false, diamond=false) {
    const r   = golden ? 26 : diamond ? 18 : 14 + Math.floor(Math.random()*18);
    const spd = golden ? 2.5 : diamond ? 3.5 : 0.3;
    const hp  = golden ? 35 : diamond ? 25 : Math.ceil(r * 4); // more HP for regular
    return {
      x:80+Math.random()*(canvas.width-160), y:80+Math.random()*(canvas.height-160),
      r, golden, diamond, hp, maxHp:hp,
      vx:(Math.random()-.5)*spd*2, vy:(Math.random()-.5)*spd*2,
      rot:Math.random()*Math.PI*2, rotSpd:(Math.random()-.5)*.025, shake:0,
      pts:makeShape(10),
      craters:Array.from({length:Math.floor(r/8)},()=>({ dx:(Math.random()-.5)*r*.6, dy:(Math.random()-.5)*r*.6, r:2+Math.random()*4 }))
    };
  }
  function spawnAsteroids() { asteroids = Array.from({length:ASTEROID_N},()=>makeAsteroid()); }
  spawnAsteroids();

  function scheduleGolden() { setTimeout(()=>{ if(!goldenMeteor&&gameActive){goldenMeteor=makeAsteroid(true); showBonus('☄️ GOLDEN METEOR!','#FFD700'); setTimeout(()=>{if(goldenMeteor){goldenMeteor=null;scheduleGolden();}},18000);} }, 30000+Math.random()*30000); }
  function scheduleDiamond() { setTimeout(()=>{ if(!diamondAst&&gameActive){diamondAst=makeAsteroid(false,true); showBonus('💎 DIAMOND!','#00e5ff'); setTimeout(()=>{if(diamondAst){diamondAst=null;scheduleDiamond();}},12000);} }, 90000+Math.random()*90000); }
  scheduleGolden(); scheduleDiamond();

  function drawAsteroid(a) {
    ctx.save();
    const sx=a.shake?(Math.random()-.5)*5:0;
    ctx.translate(a.x+sx,a.y); ctx.rotate(a.rot);
    const hp=a.hp/a.maxHp;
    if (a.golden){ctx.shadowColor='#FFD700';ctx.shadowBlur=28;}
    else if(a.diamond){ctx.shadowColor='#00e5ff';ctx.shadowBlur=22;}
    ctx.beginPath();
    a.pts.forEach((f,i)=>{
      const ang=(i/a.pts.length)*Math.PI*2, r=a.r*f;
      i===0?ctx.moveTo(Math.cos(ang)*r,Math.sin(ang)*r):ctx.lineTo(Math.cos(ang)*r,Math.sin(ang)*r);
    });
    ctx.closePath();
    let fill, stroke;
    if (a.golden){
      const g=ctx.createRadialGradient(-a.r*.3,-a.r*.3,0,0,0,a.r);
      g.addColorStop(0,'#ffe566');g.addColorStop(.5,'#b8860b');g.addColorStop(1,'#7a5500');
      fill=g;stroke='#FFD700';
    } else if(a.diamond){
      const g=ctx.createRadialGradient(-a.r*.3,-a.r*.3,0,0,0,a.r);
      g.addColorStop(0,'#aaffff');g.addColorStop(.5,'#00bcd4');g.addColorStop(1,'#004d6e');
      fill=g;stroke='#00e5ff';
    } else {
      const b=Math.floor(60+hp*40);
      const g=ctx.createRadialGradient(-a.r*.3,-a.r*.3,0,0,0,a.r);
      g.addColorStop(0,`rgb(${b+40},${b+35},${b+20})`);g.addColorStop(1,`rgb(${b-10},${b-15},${b-20})`);
      fill=g;stroke=`rgba(180,180,160,${.3+hp*.4})`;
    }
    ctx.fillStyle=fill;ctx.fill();
    ctx.strokeStyle=stroke;ctx.lineWidth=a.golden||a.diamond?2:1;ctx.stroke();
    ctx.shadowBlur=0;
    if(!a.golden&&!a.diamond){
      a.craters.forEach(c=>{ctx.beginPath();ctx.arc(c.dx,c.dy,c.r,0,Math.PI*2);ctx.fillStyle=`rgba(0,0,0,${.3+.2*(1-hp)})`;ctx.fill();});
    }
    if(a.diamond){ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.globalAlpha=.4;[[0,-a.r*.5,0,a.r*.5],[-a.r*.5,0,a.r*.5,0]].forEach(([x1,y1,x2,y2])=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();});ctx.globalAlpha=1;}
    // HP bar
    const bw=a.r*2.2,bx=-a.r*1.1,by=a.r+7;
    ctx.fillStyle='#1a1a1a';ctx.fillRect(bx,by,bw,5);
    const hc=a.golden?'#FFD700':a.diamond?'#00e5ff':hp>.5?'#4caf50':hp>.25?'#ff9800':'#f44336';
    ctx.fillStyle=hc;ctx.fillRect(bx,by,bw*hp,5);
    ctx.strokeStyle='rgba(255,255,255,.1)';ctx.lineWidth=1;ctx.strokeRect(bx,by,bw,5);
    if(a.golden||a.diamond){ctx.fillStyle=a.golden?'#FFD700':'#00e5ff';ctx.font=`bold 11px 'Courier New'`;ctx.textAlign='center';ctx.fillText(a.golden?'⭐ GOLDEN':'💎 DIAMOND',0,-a.r-12);}
    ctx.restore();
    if(a.shake>0)a.shake--;
  }

  // ── ROCKET ────────────────────────────────────────────────────────────
  let rocket=null, drops=[];
  function spawnRocket() {
    if(!gameActive)return;
    const fromLeft=Math.random()<.5;
    rocket={x:fromLeft?-130:canvas.width+130,y:60+Math.random()*(canvas.height-200),
      vx:fromLeft?5+Math.random()*2:-(5+Math.random()*2),dir:fromLeft?1:-1,
      dropped:false,dropAt:canvas.width*(fromLeft?.35+Math.random()*.3:.65-Math.random()*.3),flame:0};
  }
  function drawRocket(rkt) {
    ctx.save(); ctx.translate(rkt.x,rkt.y);
    if(rkt.dir<0)ctx.scale(-1,1);
    ctx.shadowColor='#ff6600';ctx.shadowBlur=22;
    rkt.flame=(rkt.flame+1)%8;
    const fl=28+rkt.flame*5;
    const fg=ctx.createLinearGradient(-38,0,-38-fl,0);
    fg.addColorStop(0,'#ff4400');fg.addColorStop(.4,'#ff9900');fg.addColorStop(1,'transparent');
    ctx.fillStyle=fg;ctx.beginPath();ctx.moveTo(-38,-8);ctx.lineTo(-38,8);ctx.lineTo(-38-fl,0);ctx.closePath();ctx.fill();
    ctx.fillStyle='#e0e0e0';ctx.beginPath();ctx.roundRect(-38,-12,68,24,4);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(30,-12);ctx.lineTo(30,12);ctx.lineTo(52,0);ctx.closePath();ctx.fill();
    ctx.fillStyle='#aaa';ctx.beginPath();ctx.moveTo(-24,-12);ctx.lineTo(-36,-24);ctx.lineTo(-14,-12);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(-24,12);ctx.lineTo(-36,24);ctx.lineTo(-14,12);ctx.closePath();ctx.fill();
    ctx.fillStyle='#87ceeb';ctx.beginPath();ctx.arc(8,0,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#777';ctx.lineWidth=1.5;ctx.stroke();
    ctx.shadowBlur=0;ctx.fillStyle='#111';ctx.font='bold 8px Courier New';ctx.textAlign='center';ctx.fillText('MeteX',-12,4);
    ctx.restore();
  }
  function spawnDrop(x,y) {
    drops.push({x,y:y+(Math.random()-.5)*60,vy:1.5+Math.random()*1.5,landed:false,
      landY:y+60+Math.random()*80,value:100+Math.floor(Math.random()*400),timer:300});
  }
  function drawDrop(d) {
    ctx.save();ctx.translate(d.x,d.y);
    ctx.shadowColor='#00ff88';ctx.shadowBlur=14;
    ctx.fillStyle='#1a6b3c';ctx.fillRect(-14,-14,28,28);
    ctx.strokeStyle='#00ff88';ctx.lineWidth=1.5;ctx.strokeRect(-14,-14,28,28);
    ctx.beginPath();ctx.moveTo(-14,0);ctx.lineTo(14,0);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(0,14);ctx.stroke();
    ctx.shadowBlur=0;ctx.fillStyle='#00ff88';ctx.font='bold 12px Courier New';ctx.textAlign='center';ctx.fillText('$',0,5);
    const ratio=d.timer/300;
    ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(-14,16,28,4);
    ctx.fillStyle=ratio>.5?'#00ff88':ratio>.25?'#ff9800':'#f44336';ctx.fillRect(-14,16,28*ratio,4);
    ctx.restore();
  }
  function scheduleRocket() { setTimeout(()=>{ if(gameActive){spawnRocket();showBonus('🚀 MeteX DELIVERY! Grab the drops!','#00ff88');} scheduleRocket(); },180000+Math.random()*180000); }
  scheduleRocket();

  // ── PARTICLES ─────────────────────────────────────────────────────────
  let particles=[];
  function spawnParticles(x,y,amount,special=false) {
    const n=special?14:6;
    for(let i=0;i<n;i++) particles.push({x,y,vx:(Math.random()-.5)*6,vy:-2-Math.random()*5,life:1,decay:.035+Math.random()*.03,color:special?'#FFD700':'#999',text:i===0?`+${amount}`:null,size:2+Math.random()*4});
  }
  function updateParticles(){particles=particles.filter(p=>p.life>0);particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.12;p.life-=p.decay;});}
  function drawParticles(){particles.forEach(p=>{ctx.globalAlpha=p.life;if(p.text){ctx.fillStyle=p.color;ctx.font='bold 15px Courier New';ctx.textAlign='center';ctx.fillText(p.text,p.x,p.y);}else{ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}});ctx.globalAlpha=1;}

  // ── CUSTOM CURSOR ─────────────────────────────────────────────────────
  let mouseX=-200,mouseY=-200,cursorSwing=0;
  canvas.addEventListener('mousemove',e=>{const r=canvas.getBoundingClientRect();mouseX=e.clientX-r.left;mouseY=e.clientY-r.top;});
  canvas.addEventListener('mouseleave',()=>{mouseX=-200;mouseY=-200;});
  function drawCursor() {
    if(mouseX<0)return;
    const color=PICK_COLORS[pickaxeLv]||'#888';
    const swing=cursorSwing>0;
    ctx.save();
    ctx.translate(mouseX,mouseY);
    if(swing){ctx.rotate(-0.5*(cursorSwing/10));cursorSwing--;}

    // Colored glow ring (always visible regardless of browser emoji rendering)
    ctx.beginPath();
    ctx.arc(13,13,20,0,Math.PI*2);
    ctx.strokeStyle=color;
    ctx.lineWidth=2;
    ctx.globalAlpha=swing?0.9:0.5;
    ctx.shadowColor=color;
    ctx.shadowBlur=12;
    ctx.stroke();
    ctx.shadowBlur=0;
    ctx.globalAlpha=1;

    // Pickaxe emoji
    ctx.font='26px serif';
    ctx.textAlign='left';
    ctx.textBaseline='top';
    ctx.fillText('⛏',0,0);

    ctx.restore();
  }

  // ── CLICK ─────────────────────────────────────────────────────────────
  canvas.addEventListener('click',e=>{
    cursorSwing=10;
    if(!gameActive)return;
    const rect=canvas.getBoundingClientRect();
    const mx=e.clientX-rect.left, my=e.clientY-rect.top;
    // Drops
    for(let i=drops.length-1;i>=0;i--){
      const d=drops[i];if(!d.landed)continue;
      if(Math.abs(mx-d.x)<16&&Math.abs(my-d.y)<16){
        coins+=d.value;showBonus(`📦 DROP! +${d.value}`,'#00ff88');spawnParticles(d.x,d.y,d.value,true);drops.splice(i,1);updateHUD();return;
      }
    }
    // Asteroids
    const targets=[...asteroids,...(goldenMeteor?[goldenMeteor]:[]),...(diamondAst?[diamondAst]:[])];
    for(let a of targets){
      if(Math.hypot(mx-a.x,my-a.y)<=a.r*1.3){
        const power=cur().power;
        const earned=a.golden?power*8:a.diamond?power*20:power;
        a.hp-=power;a.shake=4;coins+=earned;updateHUD();spawnParticles(a.x,a.y,earned,a.golden||a.diamond);
        if(a.hp<=0)destroyAsteroid(a);
        break;
      }
    }
  });

  function destroyAsteroid(a) {
    if(a.golden){const b=50+Math.floor(Math.random()*150);coins+=b;updateHUD();showBonus(`☄️ GOLDEN DESTROYED! +${b}!`,'#FFD700');goldenMeteor=null;scheduleGolden();}
    else if(a.diamond){const b=200+Math.floor(Math.random()*400);coins+=b;updateHUD();showBonus(`💎 DIAMOND! +${b}!`,'#00e5ff');diamondAst=null;scheduleDiamond();}
    else{const idx=asteroids.indexOf(a);if(idx!==-1){asteroids.splice(idx,1);setTimeout(()=>asteroids.push(makeAsteroid()),2000);}}
  }

  // ── UPGRADE ───────────────────────────────────────────────────────────
  document.getElementById('upgrade-btn').addEventListener('click',()=>{
    const nx=next();if(!nx||coins<nx.cost)return;
    coins-=nx.cost;pickaxeLv++;
    updatePickaxeHUD();updateHUD();
    showBonus(`⛏ ${cur().name.toUpperCase()}!`,PICK_COLORS[pickaxeLv]);
  });

  function updatePickaxeHUD() {
    const c=cur(),nx=next();
    document.getElementById('sb-pick-name').textContent=c.name;
    document.getElementById('sb-pick-power').textContent=`+${c.power} coins / hit`;
    const color=PICK_COLORS[pickaxeLv];
    document.getElementById('sb-pick-icon').style.filter=`drop-shadow(0 0 8px ${color})`;
    document.getElementById('sb-pick-name').style.color=color;
    const btn=document.getElementById('upgrade-btn');
    if(!nx){btn.innerHTML='🏆 MAX LEVEL';btn.classList.add('maxed');btn.disabled=true;}
    else{btn.innerHTML=`UPGRADE — <span id="upgrade-cost">${nx.cost.toLocaleString()}</span> coins`;btn.classList.remove('maxed');btn.disabled=false;}
  }

  function updateHUD() {
    const c=coins.toLocaleString();
    document.getElementById('sb-my-coins').textContent=c;
    const btn=document.getElementById('upgrade-btn');
    if(!btn.classList.contains('maxed')){
      const nx=next();
      if(nx){
        btn.disabled=coins<nx.cost;
        btn.classList.toggle('can-afford', coins>=nx.cost);
      }
    }
    localStorage.setItem(saveKey,coins);
    localStorage.setItem(saveKey+'_pick',pickaxeLv);
  }

  // ── BONUS POPUP ───────────────────────────────────────────────────────
  function showBonus(text,color='#FFD700'){
    const el=document.getElementById('bonus-popup');
    el.textContent=text;el.style.color=color;el.style.textShadow=`0 0 20px ${color}`;
    el.style.display='block';el.style.animation='none';void el.offsetWidth;
    el.style.animation='bonusPop 2s ease-out forwards';
    setTimeout(()=>el.style.display='none',2000);
  }

  // ── LEADERBOARD ───────────────────────────────────────────────────────
  function renderLeaderboard(lb) {
    const container=document.getElementById('lb-list');
    if(!container)return;
    container.innerHTML='';
    const medals=['🥇','🥈','🥉'];
    lb.forEach(e=>{
      const prev=prevRanks[e.nickname];
      let arrow='';
      if(prev!==undefined&&prev!==e.rank) arrow=e.rank<prev?'<span class="lb-up">↑</span>':'<span class="lb-down">↓</span>';
      prevRanks[e.nickname]=e.rank;
      const div=document.createElement('div');
      div.className=`lb-item${e.rank<=3?' top'+e.rank:''}${e.nickname===nickname?' is-me':''}`;
      div.innerHTML=`<span class="lb-r">${medals[e.rank-1]||'#'+e.rank}</span><span class="lb-n">${e.nickname}</span><span class="lb-s">${e.score.toLocaleString()}</span>${arrow}`;
      container.appendChild(div);
    });
  }

  // ── TIMER ─────────────────────────────────────────────────────────────
  setInterval(()=>{
    if(!gameActive){if(breakLeft>0)breakLeft-=1000;updateBreakTimer();return;}
    timeLeft=Math.max(0,timeLeft-1000);
    const m=Math.floor(timeLeft/60000),s=Math.floor((timeLeft%60000)/1000);
    const el=document.getElementById('sb-timer');
    el.textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    el.classList.toggle('warn',timeLeft<60000);
  },1000);

  function updateBreakTimer(){
    const m=Math.floor(breakLeft/60000),s=Math.floor((breakLeft%60000)/1000);
    const t=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    const e1=document.getElementById('se-break-timer');if(e1)e1.textContent=t;
    const e2=document.getElementById('break-timer');if(e2)e2.textContent=t;
  }

  // ── SOCKET ────────────────────────────────────────────────────────────
  setInterval(()=>{if(gameActive)socket.emit('update_score',{score:coins});},5000);

  socket.on('leaderboard_update',({leaderboard:lb,timeLeft:tl,seasonNumber:sn})=>{
    timeLeft=tl;seasonNum=sn;
    document.getElementById('season-num').textContent=sn;
    renderLeaderboard(lb);
  });
  socket.on('rank_update',({rank:r})=>{ document.getElementById('sb-my-rank').textContent=`#${r}`; });
  socket.on('break_tick',({breakTimeLeft:bt})=>{breakLeft=bt;updateBreakTimer();});
  socket.on('season_end',({finalLeaderboard,seasonNumber:sn,breakDuration})=>{
    gameActive=false;breakLeft=breakDuration;showSeasonEnd(finalLeaderboard,sn);
  });
  socket.on('season_start',({seasonNumber:sn})=>{
    localStorage.removeItem(saveKey);localStorage.removeItem(saveKey+'_pick');
    gameActive=true;coins=0;pickaxeLv=0;breakLeft=0;seasonNum=sn;timeLeft=60*60*1000;
    document.getElementById('season-num').textContent=sn;
    updatePickaxeHUD();updateHUD();spawnAsteroids();
    document.getElementById('season-end-overlay').style.display='none';
    document.getElementById('break-overlay').style.display='none';
    showBonus(`🚀 ROUND ${sn} STARTED!`,'#4fc3f7');
  });

  function showSeasonEnd(fl,sn) {
    document.getElementById('se-num').textContent=sn;
    const tbody=document.getElementById('se-tbody');tbody.innerHTML='';
    fl.forEach(p=>{
      const tr=document.createElement('tr');tr.className=p.rank<=3?`se-r${p.rank}`:'';
      const medal=p.rank===1?'🥇':p.rank===2?'🥈':p.rank===3?'🥉':`#${p.rank}`;
      const w=p.wallet?`<br><span class="se-wallet">${p.wallet.slice(0,20)}…</span>`:'';
      tr.innerHTML=`<td>${medal}</td><td>${p.nickname}${w}</td><td>${p.score.toLocaleString()}</td><td style="color:#FFD700">${p.prize.toLocaleString()}</td>`;
      tbody.appendChild(tr);
    });
    document.getElementById('season-end-overlay').style.display='flex';
    updateBreakTimer();
  }

  if(startInBreak){
    if(initFinalLB && initFinalLB.length>0){
      showSeasonEnd(initFinalLB, initEndedSeason);
    } else {
      document.getElementById('break-overlay').style.display='flex';
    }
    updateBreakTimer();
  }

  // ── HELP MODAL ────────────────────────────────────────────────────────
  document.getElementById('help-btn').addEventListener('click',()=>document.getElementById('help-overlay').style.display='flex');
  document.getElementById('help-close').addEventListener('click',()=>document.getElementById('help-overlay').style.display='none');
  document.getElementById('help-overlay').addEventListener('click',e=>{if(e.target===document.getElementById('help-overlay'))document.getElementById('help-overlay').style.display='none';});

  // ── INIT ──────────────────────────────────────────────────────────────
  document.getElementById('sb-my-nick').textContent=nickname;
  document.getElementById('season-num').textContent=seasonNum;
  renderLeaderboard(initLB);
  updatePickaxeHUD();updateHUD();

  // ── DRAW LOOP ─────────────────────────────────────────────────────────
  let t=0;
  function draw() {
    try {
      t++;
      ctx.fillStyle='#05050f';ctx.fillRect(0,0,canvas.width,canvas.height);
      stars.forEach(s=>{s.phase+=s.speed;ctx.globalAlpha=s.a*(0.6+0.4*Math.sin(s.phase));ctx.fillStyle='#fff';ctx.fillRect(s.x,s.y,s.r,s.r);});
      ctx.globalAlpha=1;
      drawPlanets();
      const allAst=[...asteroids,...(goldenMeteor?[goldenMeteor]:[]),...(diamondAst?[diamondAst]:[])];
      allAst.forEach(a=>{
        a.x+=a.vx;a.y+=a.vy;a.rot+=a.rotSpd;
        if(a.x<a.r||a.x>canvas.width-a.r){a.vx*=-1;a.x=Math.max(a.r,Math.min(canvas.width-a.r,a.x));}
        if(a.y<a.r||a.y>canvas.height-a.r){a.vy*=-1;a.y=Math.max(a.r,Math.min(canvas.height-a.r,a.y));}
        drawAsteroid(a);
      });
      if(rocket){
        drawRocket(rocket);rocket.x+=rocket.vx;
        if(!rocket.dropped&&((rocket.dir>0&&rocket.x>=rocket.dropAt)||(rocket.dir<0&&rocket.x<=rocket.dropAt))){
          rocket.dropped=true;for(let i=0;i<4;i++)spawnDrop(rocket.x+(i-1.5)*40,rocket.y);
        }
        if(rocket.x<-200||rocket.x>canvas.width+200)rocket=null;
      }
      drops=drops.filter(d=>d.timer>0);
      drops.forEach(d=>{if(!d.landed){d.y+=d.vy;if(d.y>=d.landY){d.y=d.landY;d.landed=true;}}d.timer--;drawDrop(d);});
      updateParticles();drawParticles();
      drawCursor();
    } catch(err){console.error('Draw error:',err);}
    requestAnimationFrame(draw);
  }
  draw();
}
