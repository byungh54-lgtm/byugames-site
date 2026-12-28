'use strict';
/* First Flight: the very first battle of a new player. One easy target, then the Abyssal Leviathan with two allies.
   The player cannot lose it. Offline only. Everything here is inactive unless FirstFlight.begin() was called. */
(() => {
  const T=(ko,en)=>uiLanguage==='en'?en:ko;
  const JOURNEY=['volcano','storm','night','ice','bloom','sunset','gear','sky'];
  const F={on:false,stage:0,t:0,hintKey:'',fired:0,rescues:0,saved:null,next:null,allies:[],foe:null,ready:false,bossT:0,ultGiven:false};
  const css=document.createElement('style');
  css.textContent=`#ffGoal{position:absolute;left:50%;top:84px;transform:translateX(-50%);z-index:23;pointer-events:none;text-align:center;padding:10px 24px 11px;border-radius:22px;background:rgba(32,22,66,.82);color:#fff;font-size:25px;line-height:1.25;white-space:nowrap;box-shadow:0 8px 26px rgba(30,16,70,.35);border:2px solid rgba(255,222,120,.85)}
body.ffres #rCoins,body.ffres #rHint,body.ffres #rDiff{display:none!important}body.ffboss #ffGoal{top:122px}#ffGoal b{color:#ffdc63}#ffGoal small{display:block;font-size:15px;opacity:.9;margin-top:1px}#ffGoal.pop{animation:ffpop .45s cubic-bezier(.2,1.6,.4,1)}#ffGoal.hide{display:none}
@keyframes ffpop{from{transform:translateX(-50%) scale(.6);opacity:0}}
body.ff #enemies,body.ff #khBtn,body.ff #camBtn,body.ff #assistMode,body.ff #keyhint,body.ff #wind .evbox,body.ff #hiBadge,body.ff #teamBanner,body.ff #focusHint,body.ff #crArrow,body.ff #crLbl,body.ff #uwarn{display:none!important}
#ffPrize{margin:8px 0 4px;padding:11px 12px;border-radius:16px;background:linear-gradient(120deg,#fff3c4,#ffe0ef);color:#5a3a12;font-size:17px;line-height:1.35}#ffPrize b{color:#c8481c;font-size:20px}
@media (max-height:480px){body.ffboss #ffGoal{top:78px!important}#ffGoal{top:58px;font-size:17px;padding:6px 16px 7px}#ffGoal small{font-size:12px}#ffPrize{padding:6px 10px;font-size:14px;margin:4px 0}#ffPrize b{font-size:16px}}
@media (max-width:560px){body.ffboss #ffGoal{top:150px!important}#ffGoal{top:112px;font-size:18px;padding:8px 14px;white-space:normal;width:88vw}#ffGoal small{font-size:13px}}`;
  document.head.append(css);
  const goal=document.createElement('div');goal.id='ffGoal';goal.className='hide';$('hud').append(goal);

  function hint(key,main,sub){
    if(F.hintKey===key)return;F.hintKey=key;
    goal.innerHTML=main+(sub?`<small>${sub}</small>`:'');goal.classList.remove('hide','pop');void goal.offsetWidth;goal.classList.add('pop');
    document.querySelectorAll('.tutGlow').forEach(e=>e.classList.remove('tutGlow'));
    const el={shoot:$('tb_cannon'),up:document.querySelector('.tb[data-act=up]'),ult:$('tb_ult')}[key];
    if(el&&window.__touch)el.classList.add('tutGlow');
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
    document.body.classList.add('ff');
    startGame();
    for(const b of balloons.slice())if(b!==player)b.dispose();
    balloons.length=0;balloons.push(player);
    const foe=add({team:1,name:T('연습 상대','Rookie'),typeKey:'guard',variant:variant('guard'),pal:palById('mint'),pos:ahead(62,4,11)});
    foe.dummy=true;foe.homeY=foe.pos.y;foe.maxEnv=foe.env=62;F.foe=foe;player.manualLock=foe;
    zoneMesh.visible=nextMesh.visible=false;
    buildHUD();
    hint('shoot',window.__touch?T('<b>💥 버튼</b>을 눌러 쏘세요!','Tap <b>💥</b> to shoot!'):T('<b>클릭</b>해서 쏘세요!','<b>Click</b> to shoot!'),T('앞에 있는 열기구를 격추하세요','Shoot down the balloon in front of you'));
    window.Leviathan?.load();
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
    {const f=player.forward(new V3()).setY(0).normalize();boss.pos.copy(player.pos).addScaledVector(f,125).setY(clamp(player.pos.y+12,60,130));}boss.yaw=player.yaw+Math.PI;boss.maxEnv=boss.env=F.hp||4200;boss.syncMesh?.();
    for(const m of boss.leviathan.ownedMaterials.values())if(!m.name.startsWith('Glow_')){m.emissive.copy(m.color).multiplyScalar(.42);if(m.map){m.emissiveMap=m.map;m.emissive.setScalar(.38);}}
    bxStart(boss);buildHUD();setMusic('boss');player.manualLock=boss;sfx('roar');
  }
  // Nobody should lose sight of the target: while the player is not steering, the view drifts back to it.
  function follow(dt){
    const q=boss?.alive?boss:F.foe?.alive?F.foe:null;if(!q||camYaw===null)return;
    if(performance.now()-lastLookT<1100||(joy?.on&&Math.abs(joy.x)>.2)||keys.KeyA||keys.KeyD||keys.ArrowLeft||keys.ArrowRight)return;
    const d=angDiff(camYaw,Math.atan2(q.pos.x-player.pos.x,q.pos.z-player.pos.z)-(q===boss?.17:0));
    if(Math.abs(d)>.12)camYaw+=d*Math.min(1,dt*1.7);
  }
  function tick(dt){
    F.t+=dt;const p=player;if(!p)return;
    zoneMesh.visible=nextMesh.visible=false;
    follow(dt);
    p.basket=Math.max(p.basket,p.maxBasket*.5);
    if(F.stage===1){
      if(F.foe&&!F.foe.alive){F.stage=2;F.t=0;hint('nice',T('<b>명중!</b> 잘했어요','<b>Nice shot!</b>'),T('…그런데 구름 속에서 뭔가 다가옵니다','…but something huge is coming'));sfx('warn');}
      else if(F.t>9&&F.foe){const d=F.foe.pos.distanceTo(p.pos);if(d>70)F.foe.pos.lerp(ahead(55,4,3),Math.min(1,dt*.8)),F.foe.homeY=F.foe.pos.y;}
      if(F.t>26&&F.foe?.alive)killBalloon(F.foe,p);
    }else if(F.stage===2){
      if(F.t>2.2&&(window.Leviathan?.ready()||F.t>14)){if(window.Leviathan?.ready())whale();else finishPlain();}
    }else if(F.stage===3&&boss){
      if(BX.intro>0){F.t=0;return;}
      F.bossT+=dt;
      // The whale never drifts out of the fight.
      const dx=boss.pos.x-p.pos.x,dz=boss.pos.z-p.pos.z,d=Math.hypot(dx,dz)||1,want=d>135?135:d<72?72:0;
      if(want){const k=Math.min(1,dt*2.5)*(want-d)/d;boss.pos.x+=dx*k;boss.pos.z+=dz*k;}
      // …and stays in frame, just above the player's own balloon.
      {const y=clamp(p.pos.y+9,52,CEIL-26);boss.pos.y+=(y-boss.pos.y)*Math.min(1,dt*1.3);}
      
      const atk=boss.leviathan?.attack?.kind;
      if(!boss.alive)noHint();
      else if(!F.ultGiven&&boss.L<=.7){F.ultGiven=true;p.ult=100;F.ultT=F.t;}
      if(boss.alive){
        if(F.ultGiven&&p.ult>=100&&F.t-F.ultT<14)hint('ult',window.__touch?T('<b>필살기</b> 준비 완료! 반짝이는 버튼을 누르세요','<b>ULTIMATE</b> ready! Tap the glowing button'):T('<b>L</b> 키로 <b>필살기</b>!','Press <b>L</b> for your <b>ULTIMATE</b>!'),T('고래에게 메가 포탄을 날려요','Launch the Mega Cannonball at the whale'));
        else if(atk==='breath')hint('breath',T('⚡ <b>번개 브레스!</b> 옆으로 피하세요','⚡ <b>Lightning breath!</b> Dodge sideways'));
        else if(boss.L<=.4)hint('core',T('<b>코어가 드러났어요!</b> 계속 쏘세요','<b>The core is exposed!</b> Keep firing'),T('거의 다 이겼어요','You are almost there'));
        else if(F.t<7)hint('whale',T('🐋 <b>고래를 쏘세요!</b>','🐋 <b>Shoot the whale!</b>'),T('동료 두 대가 함께 싸웁니다','Two allies are fighting with you'));
        else if(F.t<15)hint('up',window.__touch?T('<b>▲</b>로 올라가면 더 세게 맞혀요','Hold <b>▲</b> to climb and hit harder'):T('<b>스페이스</b>로 올라가면 더 세게 맞혀요','Hold <b>Space</b> to climb and hit harder'),T('높은 곳에서 쏘면 피해 +20%','Higher ground: damage +20%'));
        else if(F.hintKey&&F.hintKey!=='')noHint();
      }
    }
  }
  function end(){F.on=false;F.stage=0;noHint();document.body.classList.remove('ff','ffboss');}
  // Settings return to normal only when the finished battle is left, so allies stay allies behind the result card.
  function leave(){F.over=false;document.body.classList.remove('ffres');if(F.saved){Object.assign(settings,F.saved);F.saved=null;}}
  function finishPlain(){player.win=true;player.place=1;state='over';setTimeout(()=>showResult(true),900);}

  const _zone=updateZone;updateZone=function(dt){if(F.on||F.over){if(F.on&&state==='play'&&F.stage)tick(dt);return;}return _zone.apply(this,arguments);};
  const _wx=updateWeather;updateWeather=function(){if(F.on||F.over)return;return _wx.apply(this,arguments);};
  const _crates=updateCrates;updateCrates=function(){if(F.on)return;return _crates.apply(this,arguments);};
  if(window.MapEffects){const _fx=MapEffects.tick;try{MapEffects.tick=function(){if(F.on)return;return _fx.apply(this,arguments);};}catch(e){}}
  const _feed=feed;feed=function(m){if((F.on&&F.stage<3)||F.over)return;return _feed.call(this,uiLanguage==='en'&&typeof m==='string'?m.replace(/[가-힣]+\(나\)/g,'You'):m);};
  const _kill=killBalloon;killBalloon=function(b,src,reason){
    if(F.on&&b===boss)noHint();
    if(!F.on||b===boss)return _kill.apply(this,arguments);
    if(b===player){ // the first flight cannot be lost
      F.rescues++;b.env=b.maxEnv*.6;b.basket=Math.max(b.basket,b.maxBasket*.6);b.shieldT=3;b.stunT=0;if(b.pos.y<58){b.pos.y=58;b.vel.y=8;}
      floatText(b.envCenter(new V3()).add(new V3(0,12,0)),T('💚 긴급 수리!','💚 Emergency repair!'),'#a8ffbf',16,1.6);sfx('shield',null,.8);return;}
    TUT.on=true;try{return _kill.apply(this,arguments);}finally{TUT.on=false;}
  };
  const _open=openMenu;openMenu=function(){if(F.on)end();leave();F.next=null;return _open.apply(this,arguments);};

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
  window.FirstFlight={begin,state:F};
})();
