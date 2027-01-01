'use strict';
/* First Flight: the very first battle of a new player. One easy target, then the Abyssal Leviathan with two allies.
   The player cannot lose it. Offline only. Everything here is inactive unless FirstFlight.begin() was called. */
(() => {
  const T=(ko,en)=>uiLanguage==='en'?en:ko;
  const JOURNEY=['volcano','storm','night','ice','bloom','sunset','gear','sky'];
  const F={on:false,stage:0,t:0,hintKey:'',fired:0,rescues:0,saved:null,next:null,allies:[],foe:null,ready:false,bossT:0,ultGiven:false};
  const css=document.createElement('style');
  css.textContent=`#ffGoal{position:absolute;left:50%;top:84px;transform:translateX(-50%);z-index:23;pointer-events:none;text-align:center;padding:10px 24px 11px;border-radius:22px;background:rgba(32,22,66,.82);color:#fff;font-size:25px;line-height:1.25;white-space:nowrap;box-shadow:0 8px 26px rgba(30,16,70,.35);border:2px solid rgba(255,222,120,.85)}
body.ffres #rCoins,body.ffres #rHint,body.ffres #rDiff{display:none!important}body.ffboss #ffGoal{top:122px}#ffEdge{position:fixed;top:44%;z-index:30;padding:9px 13px;border-radius:999px;background:rgba(48,34,84,.86);border:2px solid #ffdc63;color:#ffdc63;font:20px Jua,sans-serif;pointer-events:none;opacity:0;transition:opacity .2s}#ffEdge.on{opacity:1}#ffEdge[data-k=l]{left:10px}#ffEdge[data-k=r]{right:10px}body:not(.ffboss) #ffEdge{display:none}
#ucut .uc-t{white-space:nowrap}@media (max-width:560px){#ucut .uc-in{gap:12px}#ucut .uc-p{width:92px;height:92px;border-width:4px;font-size:60px}#ucut .uc-v{width:74px;height:74px}#ucut .uc-t b{font-size:34px;letter-spacing:0}#ucut .uc-t small{font-size:14px}}
@media (max-height:480px){body.ffres #result .box{padding:10px 18px;width:420px;max-height:96vh;overflow:auto}body.ffres #rTitle{font-size:26px!important;line-height:1.15;margin:0 0 4px!important}body.ffres #result .box button{padding-top:8px!important;padding-bottom:8px!important;margin-top:6px!important;font-size:17px!important}body.ffres #result .box>div:not(#rTitle):not(#ffPrize){font-size:13px;line-height:1.3;margin:2px 0!important}}
#ffGoal b{color:#ffdc63;font-weight:normal}#ffGoal small{display:block;font-size:15px;opacity:.9;margin-top:1px}#ffGoal.pop{animation:ffpop .45s cubic-bezier(.2,1.6,.4,1)}#ffGoal.hide{display:none}
#ffKeys{position:absolute;left:14px;bottom:14px;z-index:23;display:none;flex-direction:column;gap:7px;padding:11px 15px;border-radius:18px;background:rgba(32,22,66,.82);color:#fff;font-size:15px;pointer-events:none}#ffKeys.on{display:flex}#ffKeys div{display:flex;align-items:center;gap:8px;transition:opacity .4s}#ffKeys span{display:flex;gap:2px;min-width:94px}#ffKeys kbd{font:inherit;min-width:21px;text-align:center;padding:2px 5px;border-radius:7px;background:#fff;color:#33264f;box-shadow:0 2px 0 #b9add6}#ffKeys .ok{opacity:.45}#ffKeys .ok::after{content:'✓';color:#8dffb0}@media (max-height:420px){#ffKeys{font-size:13px;padding:7px 10px;gap:4px}#ffKeys span{min-width:92px}}
@media (min-width:561px) and (min-height:481px) and (max-height:620px){body.ffboss #flightAlerts{top:74px!important}body.ffboss #ffGoal{top:112px}}
@keyframes ffpop{from{transform:translateX(-50%) scale(.6);opacity:0}}
body.ff #enemies,body.ff #khBtn,body.ff #camBtn,body.ff #assistMode,body.ff #keyhint,body.ff #wind .evbox,body.ff #hiBadge,body.ff #teamBanner,body.ff #focusHint,body.ff #crArrow,body.ff #crLbl,body.ff #uwarn,body.ff #arrows,body.ff #radar,body.ff #alt,body.ff #fheat,body.ff #tb_skill,body.ff #tb_pilot,body.ff #tb_item,body.ff .tb[data-act=target],body.ff #rtDist,body.ff .lbl.ffboss,body.ff #wind>:not(#pauseBtn):not(#timer),body.ff #pname span{display:none!important}
body.ff #bossIntro .bi{width:100%}body.ff #bossIntro b{white-space:nowrap;font-size:min(56px,9.5vw);letter-spacing:.04em}body.ff #bossIntro small{font-size:min(16px,4vw)}
#ffPrize{margin:8px 0 4px;padding:11px 12px;border-radius:16px;background:linear-gradient(120deg,#fff3c4,#ffe0ef);color:#5a3a12;font-size:17px;line-height:1.35}#ffPrize b{color:#c8481c;font-size:20px}
@media (max-height:480px){body.ffboss #ffGoal{top:78px!important}#ffGoal{top:58px;font-size:17px;padding:6px 16px 7px}#ffGoal small{font-size:12px}#ffPrize{padding:6px 10px;font-size:14px;margin:4px 0}#ffPrize b{font-size:16px}}
@media (max-width:560px){body.ff #feed{display:none!important}body.ff #flightAlerts{top:108px!important}body.ffboss #ffGoal{top:150px!important}#ffGoal{top:118px;font-size:18px;padding:8px 14px;white-space:normal;width:88vw}#ffGoal small{font-size:13px}}`;
  document.head.append(css);
  const goal=document.createElement('div');goal.id='ffGoal';goal.className='hide';$('hud').append(goal);

  function hint(key,main,sub){
    if(F.hintKey===key)return;F.hintKey=key;
    goal.innerHTML=main+(sub?`<small>${sub}</small>`:'');goal.classList.remove('hide','pop');void goal.offsetWidth;goal.classList.add('pop');
    document.querySelectorAll('.tutGlow').forEach(e=>e.classList.remove('tutGlow'));
    const el={shoot:$('tb_cannon'),up:document.querySelector('.tb[data-act=up]'),ult:$('tb_ult'),ult0:$('tb_ult')}[key];
    if(el&&window.__touch)el.classList.add('tutGlow');
  }
  // Keyboard players were never told how to move. The card stays until every control has been used once.
  const keysEl=document.createElement('div');keysEl.id='ffKeys';$('hud').append(keysEl);
  const KEYS=[['move',['W','A','S','D'],'이동','Move',()=>['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].some(k=>keys[k])],['aim',['🖱'],'클릭해서 발사','Click to shoot',()=>F.clicked],['up',['Space'],'위로','Fly up',()=>keys.Space]];
  function keyCard(on){
    if(!on||window.__touch){keysEl.className='';return;}
    keysEl.innerHTML=KEYS.map(k=>`<div data-k="${k[0]}"><span>${k[1].map(x=>`<kbd>${x}</kbd>`).join('')}</span>${T(k[2],k[3])}</div>`).join('');keysEl.className='on';F.keys={};F.clicked=false;
  }
  addEventListener('mousedown',e=>{if(!F.on||e.button)return;F.clicked=true;if(F.hintKey==='ult'&&F.t-F.ultT>5&&player?.ult>=100)useUlt(player);},true);
  function keyTick(){
    if(!keysEl.className)return;let left=0;
    for(const k of KEYS){if(!F.keys[k[0]]&&k[4]()){F.keys[k[0]]=1;keysEl.querySelector(`[data-k=${k[0]}]`).classList.add('ok');}if(!F.keys[k[0]])left++;}
    if(!left||F.stage===3&&F.t>40)keysEl.className='';
  }
  const noHint=()=>{F.hintKey='';goal.classList.add('hide');document.querySelectorAll('.tutGlow').forEach(e=>e.classList.remove('tutGlow'));};
  function clearOf(p){for(const is of islands){if(Math.hypot(is.c.x-p.x,is.c.z-p.z)<is.r+16&&p.y<is.top+16)p.y=is.top+20;}p.y=clamp(p.y,30,CEIL-20);return p;}
  function ahead(dist,side,dy){const f=player.forward(new V3()).setY(0).normalize();return clearOf(player.pos.clone().addScaledVector(f,dist).add(new V3(-f.z*side,dy,f.x*side)));}
  const variant=k=>{const vs=varAvail(k).filter(v=>MODELS[v.model]);return (vs[0]||varAvail(k)[0]).id;};
  function add(o){const b=new Balloon(Object.assign({emb:'star',isPlayer:false,yaw:player.yaw+Math.PI},o));balloons.push(b);return b;}

  function begin(){
    if(NET.on||!modelsReady())return false;
    F.saved={mode:settings.mode,size:settings.size,diff:settings.diff,map:settings.map};
    Object.assign(settings,{mode:'ffa',size:2,diff:'easy',map:'sky'});
    Object.assign(F,{on:true,stage:1,t:0,hintKey:'',rescues:0,allies:[],bossT:0,ultGiven:false,next:null});
    document.body.classList.add('ff','rotok');
    startGame();
    for(const b of balloons.slice())if(b!==player)b.dispose();
    balloons.length=0;balloons.push(player);
    const foe=add({team:1,name:T('연습 상대','Rookie'),typeKey:'guard',variant:variant('guard'),pal:palById('mint'),pos:ahead(58,0,10)});
    foe.dummy=true;foe.homeY=foe.pos.y;foe.maxEnv=foe.env=62;F.foe=foe;player.manualLock=foe;
    zoneMesh.visible=nextMesh.visible=false;
    buildHUD();
    hint('shoot',window.__touch?T('<b>💣 버튼</b>을 눌러 쏘세요!','Tap <b>💣</b> to shoot!'):T('<b>클릭</b>해서 쏘세요!','<b>Click</b> to shoot!'),T('앞에 있는 열기구를 격추하세요','Shoot down the balloon in front of you'));
    keyCard(true);window.Leviathan?.load();
    return true;
  }
  function whale(){
    F.stage=3;F.t=0;noHint();
    settings.mode='boss';player.team=0;document.body.classList.add('ffboss');
    const a1=add({team:0,name:T('동료 스카이','Ally Sky'),typeKey:'chaser',variant:variant('chaser'),pal:palById('sky'),pos:ahead(4,26,6),yaw:player.yaw});
    const a2=add({team:0,name:T('동료 라벤더','Ally Lavender'),typeKey:'jammer',variant:variant('jammer'),pal:palById('lav'),pos:ahead(4,-26,2),yaw:player.yaw});
    F.allies=[a1,a2];
    for(const a of F.allies){a.mods=Object.assign({},a.mods,{dmg:.35,dmgTaken:.2});}
    Leviathan.spawn(3.6);
    {const f=player.forward(new V3()).setY(0).normalize();boss.pos.copy(player.pos).addScaledVector(f,125).setY(clamp(player.pos.y+12,60,130));}boss.yaw=player.yaw+Math.PI;boss.maxEnv=boss.env=F.hp||(camera.aspect<.8?3300:4600);boss.syncMesh?.();
    for(const m of boss.leviathan.ownedMaterials.values())if(!m.name.startsWith('Glow_')){m.emissive.copy(m.color).multiplyScalar(.42);if(m.map){m.emissiveMap=m.map;m.emissive.setScalar(.38);}}
    F.uPrev=player.ult=0;F.mega=0;F.megaN=0;F.anchor=player.pos.clone();F.theta=Math.atan2(boss.pos.x-player.pos.x,boss.pos.z-player.pos.z);F.swimT=0;F.turnNo=0;F.focus=null;
    bxStart(boss);buildHUD();{const l=$('lb'+balloons.indexOf(boss));if(l)l.classList.add('ffboss');}setMusic('boss');player.manualLock=boss;sfx('roar');
  }
  // Nobody should lose sight of the target: while the player is not steering, the view drifts back to it.
  // When the whale is outside the picture a small arrow at the edge says which way it went.
  let edgeEl=null;
  function edgeArrow(){
    if(!edgeEl){edgeEl=document.createElement('div');edgeEl.id='ffEdge';document.body.appendChild(edgeEl);}
    const live=F.on&&F.stage===3&&boss?.alive&&camYaw!==null&&state==='play';
    const d=live?angDiff(camYaw,Math.atan2(boss.pos.x-player.pos.x,boss.pos.z-player.pos.z)):0,out=live&&Math.abs(d)>(camera.aspect<.8?.42:.85);
    if(out){const v=new V3(boss.pos.x,boss.pos.y,boss.pos.z).applyMatrix4(camera.matrixWorldInverse),left=v.x<0,k=left?'l':'r';if(edgeEl.dataset.k!==k){edgeEl.dataset.k=k;edgeEl.textContent=left?'◀ 🐋':'🐋 ▶';}}
    edgeEl.classList.toggle('on',out);
  }
  function follow(dt){
    const q=boss?.alive?boss:F.foe?.alive?F.foe:null;if(!q||camYaw===null)return;
    if(performance.now()-lastLookT<2200||(joy.id!==null&&Math.abs(joy.x)>.2)||keys.KeyA||keys.KeyD||keys.ArrowLeft||keys.ArrowRight){F.look=false;return;}
    // The view is only nudged once the target has really left the picture, and then only until it is back.
    const d=angDiff(camYaw,Math.atan2(q.pos.x-player.pos.x,q.pos.z-player.pos.z)),edge=F.stage===1?.1:camera.aspect<.8?.3:.62;
    if(Math.abs(d)>edge)F.look=true;else if(Math.abs(d)<(F.stage===1?.02:.1))F.look=false;
    if(F.look)camYaw+=clamp(d*Math.min(1,dt*2.4),-1.5*dt,1.5*dt);
  }
  // The whale lives its own life: it sweeps back and forth across the sky on its own course, turns on whoever it is
  // attacking (allies and player by turns) and does not chase the player.
  function aim(targets){
    if(!F.on||!targets.length)return;
    const atk=boss?.leviathan?.attack;
    if(!atk&&F.hadAtk){F.turnNo=(F.turnNo||0)+1;}F.hadAtk=!!atk;
    const order=[F.allies[0],player,F.allies[1]],pick=order[(F.turnNo||0)%3];
    const i=targets.indexOf(pick);if(i>0)targets.unshift(targets.splice(i,1)[0]);
    F.focus=targets[0];
  }
  function swim(dt){
    const b=boss,p=player,tall=camera.aspect<.8;F.swimT+=dt;const t=F.swimT;
    const ax=p.pos.x-F.anchor.x,az=p.pos.z-F.anchor.z,ad=Math.hypot(ax,az);
    if(ad>34){const k=Math.min(ad-34,16*dt)/ad;F.anchor.x+=ax*k;F.anchor.z+=az*k;}
    const th=F.theta+(tall?.62:.9)*Math.sin(t*.2),R=(tall?126:114)+12*Math.sin(t*.33);
    const want=new V3(F.anchor.x+Math.sin(th)*R,clamp(p.pos.y+11+8*Math.sin(t*.42),50,CEIL+8),F.anchor.z+Math.cos(th)*R);
    const ox=b.pos.x,oz=b.pos.z;b.pos.lerp(want,Math.min(1,dt*.9));
    const dx=b.pos.x-p.pos.x,dz=b.pos.z-p.pos.z,d=Math.hypot(dx,dz)||1;const near=tall?98:92;if(d<near){b.pos.x+=dx/d*(near-d)*Math.min(1,dt*3);b.pos.z+=dz/d*(near-d)*Math.min(1,dt*3);}
    b.vel.set(0,0,0);b.input.thrust=b.input.turn=b.input.lift=0;
    const atk=b.leviathan?.attack?.kind,q=F.focus,vx=b.pos.x-ox,vz=b.pos.z-oz;
    let yaw=b.yaw;if(atk&&atk!=='tail'&&q)yaw=Math.atan2(q.pos.x-b.pos.x,q.pos.z-b.pos.z);else if(Math.hypot(vx,vz)>dt*2.5)yaw=Math.atan2(vx,vz);
    b.yaw+=clamp(angDiff(b.yaw,yaw)*Math.min(1,dt*1.6),-1.1*dt,1.1*dt);
    for(const a of F.allies)if(a.alive){const ex=a.pos.x-p.pos.x,ez=a.pos.z-p.pos.z,e=Math.hypot(ex,ez)||1;if(e<34){a.pos.x+=ex/e*(34-e)*Math.min(1,dt*2);a.pos.z+=ez/e*(34-e)*Math.min(1,dt*2);}}
  }
  function tick(dt){
    F.t+=dt;const p=player;if(!p)return;
    zoneMesh.visible=nextMesh.visible=false;
    follow(dt);keyTick();
    p.basket=Math.max(p.basket,p.maxBasket*.5);
    if(F.stage===1){
      if(F.foe&&!F.foe.alive){F.stage=2;F.t=0;hint('nice',T('<b>명중!</b> 잘했어요','<b>Nice shot!</b>'),T('…그런데 구름 속에서 뭔가 다가옵니다','…but something huge is coming')+(window.__touch?'':T('<br><b>W A S D</b>로 움직여 보세요','<br>Try <b>W A S D</b> to move')));sfx('warn');}
      else if(F.t>9&&F.foe){const d=F.foe.pos.distanceTo(p.pos);if(d>70)F.foe.pos.lerp(ahead(55,0,6),Math.min(1,dt*.8)),F.foe.homeY=F.foe.pos.y;}
      if(F.t>26&&F.foe?.alive)killBalloon(F.foe,p);
    }else if(F.stage===2){
      if(F.t>2.2&&(window.Leviathan?.ready()||F.t>14)){if(window.Leviathan?.ready())whale();else finishPlain();}
    }else if(F.stage===3&&boss){
      if(BX.intro>0){F.t=0;return;}
      F.bossT+=dt;if(boss.alive)swim(dt);edgeArrow();
      const atk=boss.leviathan?.attack?.kind;
      if(!boss.alive)noHint();
      else{ // the first ultimate is a planned moment; after it the gauge fills slowly, so the whale is not over in half a minute
        const up=F.uPrev??p.ult,g=p.ult-up;if(g>0)p.ult=up+g*.2;if(!F.ultGiven)p.ult=Math.min(p.ult,95);
        if(!F.ultGiven&&(boss.L<=.75||F.t>13)){F.ultGiven=true;p.ult=100;F.ultT=F.t;}
        else if(F.ultGiven&&p.ult<100&&F.t-F.ultT>24){p.ult=100;F.ultT=F.t;sfx('ready');}F.uPrev=p.ult;
      }
      if(boss.alive){
        if(F.ultGiven&&p.ult>=100&&F.t-F.ultT<20)hint(F.t-F.ultT>5&&!window.__touch?'ult':'ult0',window.__touch?T('<b>필살기!</b> 💥 버튼을 누르세요','<b>ULTIMATE!</b> Tap 💥'):F.t-F.ultT>5?T('<b>클릭</b> 또는 <b>R</b> — <b>필살기!</b>','<b>Click</b> or <b>R</b> — <b>ULTIMATE!</b>'):T('<b>R</b> 키로 <b>필살기!</b>','Press <b>R</b> — <b>ULTIMATE!</b>'),T('고래에게 메가 포탄을 날려요','Launch the Mega Cannonball at the whale'));
        else if(atk==='breath')hint('breath',window.__touch?T('⚡ <b>번개 브레스!</b> 옆으로 피하세요','⚡ <b>Lightning breath!</b> Dodge sideways'):T('⚡ <b>번개 브레스!</b> <b>A</b>나 <b>D</b>로 피하세요','⚡ <b>Lightning breath!</b> Dodge with <b>A</b> or <b>D</b>'));
        else if(boss.L<=.4)hint('core',T('<b>코어가 드러났어요!</b> 계속 쏘세요','<b>The core is exposed!</b> Keep firing'),T('거의 다 이겼어요','You are almost there'));
        else if(F.t<7)hint('whale',T('🐋 <b>고래를 쏘세요!</b>','🐋 <b>Shoot the whale!</b>'),T('동료 두 대가 함께 싸웁니다','Two allies are fighting with you'));
        else if(F.t<15)hint('up',window.__touch?T('<b>▲</b>로 올라가면 더 세게 맞혀요','Hold <b>▲</b> to climb and hit harder'):T('<b>스페이스</b>로 올라가면 더 세게 맞혀요','Hold <b>Space</b> to climb and hit harder'),T('높은 곳에서 쏘면 피해 +20%','Higher ground: damage +20%'));
        else hint('win',T('🐋 <b>고래를 쓰러뜨리세요!</b>','🐋 <b>Bring down the whale!</b>'),SAVE.types.includes('chaser')?'':T('🎁 이기면 새 열기구 <b>블루 팔콘</b>','🎁 Win a new balloon: <b>Blue Falcon</b>'));
      }
    }
  }
  function end(){keyCard(false);F.on=false;F.stage=0;noHint();document.body.classList.remove('ff','ffboss');}
  // Settings return to normal only when the finished battle is left, so allies stay allies behind the result card.
  function leave(){F.over=false;document.body.classList.remove('ffres');if(F.saved){Object.assign(settings,F.saved);F.saved=null;}}
  function finishPlain(){player.win=true;player.place=1;state='over';setTimeout(()=>showResult(true),900);}

  // The first flight is filmed from further back: the player's own balloon sits low in the picture, the enemy above it.
  const view=()=>camera.aspect<.8?{m:1.95,up:17,intro:92,rise:40}:{m:1.4,up:9,intro:64,rise:26};
  const _cam=updateCamera;updateCamera=function(){
    const r=_cam.apply(this,arguments);
    if(!(F.on||F.over)||state==='menu'||!player||BX.intro>0)return r;
    const V=view();F.zoom=(F.zoom||V.m)+(V.m-(F.zoom||V.m))*.05;
    camera.position.sub(camLook).multiplyScalar(F.zoom).add(camLook);if(camera.position.y<3)camera.position.y=3;
    camera.lookAt(camLook.x+Math.sin(camYaw)*60,camLook.y+V.up,camLook.z+Math.cos(camYaw)*60);
    return r;
  };
  const _bxCam=bxCam;bxCam=function(){
    if(!F.on)return _bxCam.apply(this,arguments);
    if(!BX.on||BX.intro<=0||!BX.boss||!player)return false;
    const V=view(),b=BX.boss.pos,p=player.pos,d=new V3(b.x-p.x,0,b.z-p.z).normalize(),u=1-BX.intro/3.4;
    const to=new V3(p.x,p.y+V.rise-u*6,p.z).addScaledVector(d,-V.intro+u*10);
    // An island behind the player must not swallow the camera: come closer and rise until the way is clear.
    const blocked=q=>islands.some(is=>Math.hypot(is.c.x-q.x,is.c.z-q.z)<is.r+14&&q.y<is.top+34);
    for(let i=0;i<9&&blocked(to);i++){to.x+=d.x*7;to.z+=d.z*7;to.y+=5;}
    camera.position.lerp(to,.1);for(let i=0;i<8&&blocked(camera.position);i++)camera.position.y+=6;
    camera.lookAt(p.x+d.x*70,p.y+16,p.z+d.z*70);return true;
  };

  const _zone=updateZone;updateZone=function(dt){if(F.on||F.over){if(F.on&&state==='play'&&F.stage)tick(dt);return;}return _zone.apply(this,arguments);};
  const _wx=updateWeather;updateWeather=function(){if(F.on||F.over)return;return _wx.apply(this,arguments);};
  const _crates=updateCrates;updateCrates=function(){if(F.on)return;return _crates.apply(this,arguments);};
  if(window.MapEffects){const _fx=MapEffects.tick;try{MapEffects.tick=function(){if(F.on)return;return _fx.apply(this,arguments);};}catch(e){}}
  const _feed=feed;feed=function(m){if((F.on&&(F.stage<3||/미션|mission/i.test(m)))||F.over)return;return _feed.call(this,uiLanguage==='en'&&typeof m==='string'?m.replace(/[가-힣]+\(나\)/g,'You'):m);};
  // Skill names shouted over the sky are noise in the first minute; damage numbers and repairs stay.
  const _float=floatText;floatText=function(pos,txt){if(F.on&&F.stage===3&&/[A-Za-z가-힣]/.test(String(txt))&&!/수리|repair/.test(txt))return;return _float.apply(this,arguments);};
  const _kill=killBalloon;killBalloon=function(b,src,reason){
    if(F.on&&b===boss)noHint();
    if(!F.on||b===boss)return _kill.apply(this,arguments);
    if(b===player){ // the first flight cannot be lost
      F.rescues++;b.env=b.maxEnv*.6;b.basket=Math.max(b.basket,b.maxBasket*.6);b.shieldT=3;b.stunT=0;if(b.pos.y<58){b.pos.y=58;b.vel.y=8;}
      floatText(b.envCenter(new V3()).add(new V3(0,12,0)),T('💚 긴급 수리!','💚 Emergency repair!'),'#a8ffbf',16,1.6);sfx('shield',null,.8);return;}
    TUT.on=true;try{return _kill.apply(this,arguments);}finally{TUT.on=false;}
  };
  const _open=openMenu;openMenu=function(){if(F.on)end();leave();F.next=null;return _open.apply(this,arguments);};

  // The ultimate has to feel like one: when the mega cannonball reaches the whale it goes off along the hull.
  const _ult=useUlt;useUlt=function(b){if(F.on&&F.stage===3&&b===player&&b.ult>=100&&!paused)F.mega=matchTime+4;return _ult.apply(this,arguments);};
  function megaHit(at){
    const c=(at||boss.envCenter(new V3())).clone(),side=new V3(Math.cos(boss.yaw),0,-Math.sin(boss.yaw)),fwd=new V3(Math.sin(boss.yaw),0,Math.cos(boss.yaw));
    const to=player.pos.clone().sub(c).normalize();
    [[0,0,0,24],[.13,16,6,15],[.25,-15,3,17],[.4,5,-10,14],[.56,-5,13,19]].forEach(([t,a,y,r])=>setTimeout(()=>{if(!F.on&&!F.over)return;
      const q=c.clone().addScaledVector(fwd,a).add(new V3(0,y,0)).addScaledVector(to,15);explosion(q,r);for(let i=0;i<6;i++)puff(q.clone().add(new V3(rand(-r,r)*.5,rand(-r,r)*.5,rand(-r,r)*.5)),[0xffe27a,0xffa23a,0xff6a2a][i%3],r*.34,.55+Math.random()*.35,new V3(rand(-7,7),rand(2,12),rand(-7,7)),2.2,.95);ringFx(q,t?0xffc04a:0xffffff,3,r*2.6,.5);camShake=Math.max(camShake,t?.8:1.6);sfx('boom',q,t?.8:1.5);},t*1000));
    ringFx(c.clone().addScaledVector(to,8),0xffd76a,6,78,.8);flash=Math.max(flash,.3);
  }
  const _dmg=applyDamage;applyDamage=function(b,dmg,part,src,at){
    if(F.on&&F.mega&&b===boss&&src===player&&dmg>48){const ok=matchTime<F.mega;F.mega=0;if(ok){megaHit(at);const a=[...arguments];a[1]=dmg*(F.megaN++?1.5:3);return _dmg.apply(this,a);}}
    return _dmg.apply(this,arguments);
  };

  // ---- after the match: a prize and one clear way forward ----
  const again=$('againBtn'),prize=document.createElement('div');prize.id='ffPrize';again.before(prize);prize.style.display='none';
  const mapName=k=>MAPS[k].name;
  const _res=showResult;showResult=function(win){
    const first=F.on;let stay=false;
    const r=_res.apply(this,arguments);
    if(NET.on){prize.style.display='none';F.next=null;return r;}
    if(first){
      let html='';const gift=!SAVE.types.includes('chaser');
      if(!SAVE.types.includes('chaser')){SAVE.types.push('chaser');html=T('🎁 새 열기구 획득!<br><b>블루 팔콘</b>','🎁 New balloon unlocked!<br><b>Blue Falcon</b>');}
      {const c=$('rCoins').querySelector('.tot b');html=(html?html+'<br>':'')+(c?c.textContent:'');}
      SAVE.firstFlight=1;SAVE.tour=0;saveGame();end();F.over=true;
      F.saved={mode:'ffa',size:6,diff:'easy',map:F.saved?.map||'sky'};if(gift)Object.assign(F.saved,{type:'chaser',pal:TYPES.chaser.pal||settings.pal});
      F.next=JOURNEY[0];document.body.classList.add('ffres');$('rDiff').style.display='none';
      prize.innerHTML=html;prize.style.display=html?'':'none';
    }else if(SAVE.firstFlight&&(SAVE.tour||0)<JOURNEY.length-1){
      stay=!(win||player?.place<=2);if(!stay)SAVE.tour=(SAVE.tour||0)+1;saveGame();
      F.next=JOURNEY[SAVE.tour];prize.style.display='none';
    }else{F.next=null;prize.style.display='none';}
    again.textContent=F.next?(stay?T('다시 도전: ','Try again: '):T('다음 마을: ','Next: '))+mapName(F.next)+' ▶':tr('playAgain');
    return r;
  };
  const _again=again.onclick;again.onclick=function(e){
    if(F.next&&!NET.on){leave();settings.map=F.next;F.next=null;prize.style.display='none';again.textContent=tr('playAgain');if(settings.mode==='boss')settings.mode='ffa';startGame();return;}
    return _again&&_again.call(this,e);
  };
  window.FirstFlight={begin,aim,state:F};
})();
