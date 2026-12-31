'use strict';
/* Glacion, Heart of the Glacier: the sea dragon under the ice of the Ice Kingdom (offline boss).
   Glowing heart = weak point: closed it shrugs off part of the damage, open (after each attack) it takes double. */
(() => {
  const T=(ko,en)=>uiLanguage==='en'?en:ko,BASE='/balloon-dev/v5.3-glacion/';
  const NAME=()=>T('빙하의 심장, 글라키온','Glacion, Heart of the Glacier'),SHORT=()=>T('글라키온','Glacion');
  const SEA=-10.5,HP=5200,SCALE=2.85,OPEN=1.7,SHUT=.7,DIST=96;
  const mobile=IS_TOUCH,url=BASE+(mobile?'glacion_mobile.glb':'glacion.glb')+'?v=1';
  let template=null,loading=null,failed=false,next=false,active=null;
  const E3=new THREE.Euler(),Q=new THREE.Quaternion();
  const ease=k=>{k=clamp(k,0,1);return k*k*(3-2*k);};

  function load(){
    if(template)return Promise.resolve(true);if(loading)return loading;failed=false;
    return loading=new Promise(ok=>new THREE.GLTFLoader().load(url,r=>{template=r.scene;ok(true);},undefined,()=>{failed=true;ok(false);})).finally(()=>{loading=null;});
  }

  // ---- shared geometry (kept for the whole session)
  const spikeGeo=FlightResources.keep((()=>{const g=new THREE.ConeGeometry(1,1,6,1);g.translate(0,.5,0);return g.toNonIndexed();})());spikeGeo.computeVertexNormals();
  const slabGeo=FlightResources.keep(new THREE.CylinderGeometry(1,1.08,.35,6).toNonIndexed());slabGeo.computeVertexNormals();
  const iceMat=FlightResources.keep(new THREE.MeshLambertMaterial({color:0x9fdcf8,emissive:0x2468a0,flatShading:true,transparent:true,opacity:.78}));
  const iceThin=FlightResources.keep(new THREE.MeshLambertMaterial({color:0x9fdcf8,emissive:0x2f7fb4,flatShading:true,transparent:true,opacity:.34,depthWrite:false}));
  const slabMat=FlightResources.keep(new THREE.MeshLambertMaterial({color:0xe6f7ff,emissive:0x4c7fa0,flatShading:true}));

  // how free the view is from p towards an angle (island distance to the line of sight), and the best angle near th
  const _a=new V3(),_b=new V3();
  function room(p,th,R){_a.set(p.x,p.y+16,p.z);_b.set(p.x+Math.sin(th)*R,p.y+18,p.z+Math.cos(th)*R);let m=40;for(const is of islands){const q=is.kind==='pillar'?tmpC.set(is.c.x,Math.min(is.top,p.y+16),is.c.z):is.c;m=Math.min(m,segDist(_a,_b,q)-is.r*1.1);m=Math.min(m,Math.hypot(is.c.x-_b.x,is.c.z-_b.z)-is.r-24);}
    const out=Math.hypot(_b.x-ZONE.cx,_b.z-ZONE.cz)-(ZONE.r-10);return m-Math.max(0,out)*.6-(Math.hypot(_b.x+372,_b.z+372)<240?30:0);}
  function best(p,th,R,span){let v=-1e9,o=th;for(let i=-8;i<=8;i++){const a=th+i/8*span,q=Math.min(room(p,a,R),18)-Math.abs(i)*.7;if(q>v){v=q;o=a;}}return o;}

  const shadowGeo=FlightResources.keep(new THREE.PlaneGeometry(1,1));
  const shadowMat=FlightResources.keep((()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);
    const blob=(px,py,rx,ry,a)=>{x.save();x.translate(px,py);x.scale(rx,ry);const g=x.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(.6,`rgba(255,255,255,${a*.75})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.beginPath();x.arc(0,0,1,0,7);x.fill();x.restore();};
    blob(0,0,15,60,1);blob(-26,-14,34,15,.9);blob(26,-14,34,15,.9);const t=new THREE.CanvasTexture(c);return new THREE.MeshBasicMaterial({map:t,color:0x05082e,transparent:true,opacity:.6,depthWrite:false,fog:false});})());

  function spawn(){
    const a=Math.PI*1.25,pos=new V3(Math.cos(a)*20,62,Math.sin(a)*20);
    if(player){ // start the team where no island hides the dragon, which comes up a little beside the player's balloon
      let v=-1e9,th=0;const P=new V3(),back=new V3();
      for(let i=0;i<24;i++)for(const R of [70,110,150]){const w=i/24*6.283;P.set(ZONE.cx+Math.cos(w)*R,66,ZONE.cz+Math.sin(w)*R);
        for(let k=0;k<12;k++){const t=k/12*6.283;back.copy(P);back.x-=Math.sin(t)*42;back.z-=Math.cos(t)*42;let m=60;for(const is of islands)m=Math.min(m,Math.hypot(is.c.x-back.x,is.c.z-back.z)-is.r-14,Math.hypot(is.c.x-P.x,is.c.z-P.z)-is.r-22);
          const q=Math.min(room(P,t,DIST),m,26)+Math.cos(t-w)*0-(R-70)*.02+(Math.sin(t)<-.3&&Math.cos(t)<-.3?2:0);if(q>v){v=q;th=t;pos.copy(P);}}}
      player.pos.copy(pos);player.yaw=th+(camera.aspect<.8?.16:.42);const f=player.forward(new V3()),side=new V3(f.z,0,-f.x);
      balloons.filter(o=>o!==player&&!isEnemy(player,o)).forEach((o,i)=>{o.pos.copy(player.pos).addScaledVector(side,[34,-34,62][i%3]).addScaledVector(f,[6,10,-6][i%3]);o.pos.y+=[6,-2,10][i%3];o.yaw=player.yaw;o.syncMesh();});
      pos.set(player.pos.x+Math.sin(th)*DIST,player.pos.y+10,player.pos.z+Math.cos(th)*DIST);player.syncMesh();
      camPos.copy(player.pos).add(new V3(0,20,0)).addScaledVector(player.forward(),-40);camLook.set(pos.x,10,pos.z);
    }
    const b=new Balloon({team:1,name:SHORT(),typeKey:'jammer',variant:'alchemist',pal:palById('night'),emb:'crown',isPlayer:false,pos,yaw:player?Math.atan2(player.pos.x-pos.x,player.pos.z-pos.z):a+Math.PI});
    for(const o of b.mesh.children)o.visible=false;
    b.pilot=null;b.flame=new THREE.Object3D();b.boss=true;b.size=4.6;b.mesh.scale.setScalar(1);
    b.mods=Object.assign({},b.mods,{dmgTaken:1});
    b.maxEnv=b.env=Math.round(HP*({easy:.75,normal:1,hard:1.25,hell:1.6}[DIFF.id]||1));b.bs={phase:1,warn:[]};
    const art=template.clone(true);art.name='GlacionModel';art.rotation.order='YXZ';art.rotation.y=Math.PI;art.scale.setScalar(SCALE);b.mesh.add(art);
    const nodes=new Map(),mats=new Map(),glow={};
    art.traverse(n=>{
      nodes.set(n.name,n);n.userData.rest=n.quaternion.clone();
      if(!n.isMesh)return;n.castShadow=false;n.frustumCulled=false;const o=n.material;
      if(!mats.has(o)){
        const g=o.name.startsWith('Glow_'),m=g?new THREE.MeshBasicMaterial({color:o.name==='Glow_Heart'?0x7dfff4:o.name==='Glow_Eye'?0xffd84a:0x4ff4f2,fog:false}):
          new THREE.MeshLambertMaterial({color:o.name==='Horn'?0xffc648:o.name==='Fin'?0xb07cff:o.name==='Scale'?0x8c80e6:o.vertexColors?0xffffff:o.color.clone(),vertexColors:!!o.vertexColors,side:o.side,emissive:o.name==='Horn'?0x5a3a08:o.name==='Mouth'?0x1a3c86:o.name==='Fin'?0x2a1060:0x120e3e});
        m.name=o.name;m.fog=false;mats.set(o,m);if(g)glow[o.name]=m;
      }
      n.material=mats.get(o);
    });
    const mouth=new THREE.Object3D();mouth.position.set(0,-.5,-4.6);nodes.get('Head').add(mouth);
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0x59fff0,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));halo.scale.setScalar(7);nodes.get('Heart').add(halo);
    const G={boss:b,art,nodes,mats,glow,mouth,halo,phase:1,attack:null,nextIn:1.6,seq:0,age:0,open:0,openT:0,jaw:0,sink:0,pitch:0,flap:1,under:false,turn:0,theta:0,swim:0,anchor:null,entry:0,burst:false,props:[],heart:new V3()};
    b.glacion=G;G.sink=-(pos.y+86);
    b.envCenter=v=>(v||new V3()).copy(G.heart);
    const sh=new THREE.Mesh(shadowGeo,shadowMat);sh.rotation.x=-Math.PI/2;sh.renderOrder=1;scene.add(sh);G.shadow=sh;
    b.syncMesh();pose(G,0);
    const base=b.dispose.bind(b);
    b.dispose=()=>{for(const p of G.props)scene.remove(p.m);G.props.length=0;scene.remove(G.shadow);b.mesh.remove(art);halo.material.dispose();for(const m of mats.values())FlightResources.free(m);base();};
    balloons.push(b);boss=b;active=G;document.body.classList.add('glac');$('assistMode').textContent=assistLabel(assistMode);
    $('bossBar').classList.remove('hidden');$('bossBar').querySelector('b').textContent=NAME();
    feed(T('얼음 바다 밑에서 심장 소리가 들립니다…','A heartbeat echoes under the frozen sea…'));
  }
  let _glow=null;function glowTex(){if(_glow)return _glow;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.35,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return _glow=FlightResources.keep(new THREE.CanvasTexture(c));}

  // ---- hooks into the game
  const _spawn=spawnBoss;
  spawnBoss=function(){if(!next||NET.on||!template)return _spawn.apply(this,arguments);next=false;spawn();};
  const _start=bxStart;
  bxStart=function(b){_start.apply(this,arguments);if(b?.glacion){const el=$('bossIntro');el.querySelector('b').textContent=NAME();el.querySelector('small').textContent=T('얼음 바다 밑에서 깨어난 용','The dragon that woke under the frozen sea');BX.intro=4.2;}};
  const _dmg=applyDamage;
  applyDamage=function(b,d,part,src){
    const G=b?.glacion;if(!G)return _dmg.apply(this,arguments);
    if(G.under||G.entry<3.2)return;
    const a=[...arguments];if(src&&src!==b)a[1]=d*(G.open>.5?OPEN:SHUT);if(a[2]==='basket')a[2]='env';
    if(G.open>.5&&src===player)a[6]='💙';
    _dmg.apply(this,a);
    if(!b.alive){end(G);return;}
    if(b.L<=.66&&G.phase===1)phase(G,2);if(b.L<=.33&&G.phase===2)phase(G,3);
  };
  function phase(G,n){
    G.phase=n;G.boss.bs.phase=n;BX.phase=n;sfx('roar',G.heart);flash=Math.max(flash,.35);camShake=Math.max(camShake,.9);
    feed(n===2?T('❄️ 글라키온이 화났어요! 얼음 기둥이 많아집니다','❄️ Glacion is enraged! More ice pillars'):T('💙 심장이 폭주합니다! 마지막 힘을 다해요','💙 The heart is overloading! Final stand'));
    ringFx(G.heart.clone(),0x8ff6ff,4,60,.9,false);shards(G.heart,14);
  }
  function end(G){for(const p of G.props)p.t=Math.max(p.t,p.end-.6);if(G.attack)G.attack=null;G.under=false;shards(G.heart,24);}

  // ---- effects
  function shards(p,n){for(let i=0;i<n;i++){const a=rand(0,6.28);puff(p.clone().add(new V3(rand(-5,5),rand(-3,3),rand(-5,5))),i%3?0xe9fbff:0x7ff0ff,rand(1,2.2),rand(.6,1.2),new V3(Math.cos(a)*rand(10,26),rand(6,24),Math.sin(a)*rand(10,26)),1.6,.9);}}
  // a slab of sea ice flung into the air
  function floes(x,z,n,pow){for(let i=0;i<n;i++){const m=new THREE.Mesh(slabGeo,slabMat),a=i/n*6.28+rand(-.2,.2),r=rand(6,13);m.scale.set(rand(3,6.5),rand(2,4),rand(3,6.5));m.position.set(x+Math.cos(a)*r,SEA+1,z+Math.sin(a)*r);scene.add(m);active.props.push({m,k:'floe',t:0,end:3.2,v:new V3(Math.cos(a)*rand(8,20),rand(26,46)*pow,Math.sin(a)*rand(8,20)),w:new V3(rand(-3,3),rand(-2,2),rand(-3,3))});}}
  function splash(x,z,s){const p=new V3(x,SEA+1,z);ringFx(p.clone(),0xe8fbff,5,46*s,1.1,true);ringFx(p.clone(),0x7fe9ff,3,28*s,.8,true);for(let i=0;i<20;i++){const a=i/20*6.28;puff(p.clone().add(new V3(Math.cos(a)*7,2,Math.sin(a)*7)),0xf4fdff,2.6*s,1.3,new V3(Math.cos(a)*14*s,rand(18,40)*s,Math.sin(a)*14*s),2.4,.85);}floes(x,z,mobile?6:10,s);sfx('boom',p,1);}
  function pillar(p,wait){ // marked on the water and in the air, then an ice spike shoots up through the marked height
    const r=13,m=new THREE.Group(),top=p.y+16,ring=brandMarker(new V3(p.x,p.y,p.z),r);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(r*.8,r*.8,p.y-SEA,18,1,true),new THREE.MeshBasicMaterial({color:0x7fefff,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false,fog:false}));beam.position.set(p.x,(p.y+SEA)/2,p.z);m.add(beam);
    const s=new THREE.Group();for(let i=0;i<5;i++){const c=new THREE.Mesh(spikeGeo,i?iceThin:iceMat),a=i/4*6.28,d=i?r*.52:0,h=(top-SEA)*(i?rand(.5,.78):1);c.scale.set(i?r*.28:r*.42,h,i?r*.28:r*.42);c.position.set(Math.cos(a)*d,0,Math.sin(a)*d);if(i){c.rotation.z=-Math.cos(a)*.10;c.rotation.x=Math.sin(a)*.10;}s.add(c);}
    s.position.set(p.x,SEA-2,p.z);s.scale.y=.001;s.visible=false;m.add(s);scene.add(m);
    active.props.push({m,k:'pillar',t:0,wait,end:wait+2.6,ring,beam,s,p:p.clone(),r,top,hit:new Set()});
  }
  function tickProps(G,dt){
    for(let i=G.props.length-1;i>=0;i--){
      const o=G.props[i];o.t+=dt;
      if(o.k==='floe'){o.v.y-=34*dt;o.m.position.addScaledVector(o.v,dt);o.m.rotation.x+=o.w.x*dt;o.m.rotation.y+=o.w.y*dt;o.m.rotation.z+=o.w.z*dt;if(o.m.position.y<SEA-3)o.t=o.end;}
      else{
        if(o.ring){const k=o.t/o.wait;o.ring.material.opacity=.6+.4*Math.abs(Math.sin(time*(6+k*10)));o.beam.material.opacity=.10+.18*k;}
        if(o.t>=o.wait&&!o.up){o.up=true;FlightResources.drop(o.ring);o.ring=null;o.beam.visible=false;o.s.visible=true;ringFx(new V3(o.p.x,SEA+1,o.p.z),0xe8fbff,3,24,.6,true);shards(new V3(o.p.x,o.p.y,o.p.z),6);sfx('boom',o.p,.8);}
        if(o.up){
          const u=o.t-o.wait,k=u<.22?ease(u/.22):o.t>o.end-.7?ease((o.end-o.t)/.7):1;o.s.scale.y=Math.max(.001,k);
          if(u<.9)for(const q of bossTargets(G.boss)){if(o.hit.has(q)||Math.hypot(q.pos.x-o.p.x,q.pos.z-o.p.z)>o.r||q.pos.y>o.top+4)continue;o.hit.add(q);q.vel.y+=16;chill(q,1.8);bxDmg(G.boss,q,20+G.phase*2,T('얼음 기둥','Ice pillar'),'❄️');}
        }
      }
      if(o.t>=o.end){if(o.ring)FlightResources.drop(o.ring);if(o.beam){o.beam.geometry.dispose();o.beam.material.dispose();}scene.remove(o.m);G.props.splice(i,1);}
    }
  }
  function chill(q,s){if(q.shieldT>0)return;q.slowT=Math.max(q.slowT||0,s);for(let i=0;i<5;i++)puff(q.envCenter(new V3()).add(new V3(rand(-4,4),rand(-4,4),rand(-4,4))),0xbff4ff,1.2,.9,null,2,.8);}
  const note=document.createElement('div');note.id='glNote';$('flightAlerts').append(note);
  const css=document.createElement('style');css.textContent=`#glNote{display:none}.glOwn{display:none!important}
body.glac #glNote.on{display:block;max-width:100%;box-sizing:border-box;padding:5px 14px;border-radius:12px;background:rgba(20,18,58,.86);color:#d9f7ff;font-weight:800;font-size:16px;line-height:1.2;white-space:nowrap;text-align:center;animation:glIn .25s ease-out}
body.glac #glNote.hot{background:rgba(255,214,92,.95);color:#3a2305}
@keyframes glIn{from{opacity:0;transform:scale(.8)}}
body.glac #hiBadge,body.glac #uwarn{display:none!important}
body.glac #feed .fmsg:not(:last-child){display:none}
body.glac #pname{white-space:nowrap;font-size:16px}body.glac #pname>span:first-child{display:none}
@media(max-height:600px),(max-width:940px){body.glac #glNote.on{font-size:13px;padding:3px 10px}}
@media(orientation:portrait) and (max-width:700px){
 body.glac #flightAlerts:has(#bossBar:not(.hidden)){top:calc(43px + env(safe-area-inset-top));left:auto;right:6px;transform:none;width:calc(100vw - 122px);align-items:stretch}
 body.glac #bossBar{width:100%;gap:6px;padding:3px 8px!important}body.glac #bossBar b{font-size:11px}body.glac #bossBar .bb-t{flex:1;width:auto}
 body.glac #glNote.on{font-size:13px;white-space:normal}
 body.glac #ultBar{top:92px!important}body.glac #radar{margin-top:4px}
}`;document.head.append(css);
  let noteT=0;function say(t,hot){note.textContent=t;note.className='';void note.offsetWidth;note.className='on'+(hot?' hot':'');clearTimeout(noteT);noteT=setTimeout(()=>{note.className='';},hot?2600:2200);}
  // allies' own battle cries stay out of the way of the boss
  let mute=false;const _float=floatText;floatText=function(){if(!mute)return _float.apply(this,arguments);};
  const _ult=useUlt;useUlt=function(b){if(!active||b===player)return _ult.apply(this,arguments);mute=true;try{return _ult.apply(this,arguments);}finally{mute=false;}};
  // no weather during this battle, and the safe zone closes at half speed
  const _wx=updateWeather;updateWeather=function(dt){if(active&&!WX.cur&&!WX.pend)WX.next=30;return _wx.apply(this,arguments);};
  // the camera button already shows the view, so no second line about it
  const _feed=feed;feed=function(t){if(active&&String(t).startsWith('📷'))return;return _feed.apply(this,arguments);};
  const _zone=updateZone;updateZone=function(dt){return _zone.call(this,active?dt*.5:dt);};

  // ---- attacks
  const LIST={1:['pillars','breath','pillars','dive'],2:['breath','pillars','dive'],3:['dive','pillars','breath','pillars']};
  function open(G,s){G.openT=s;say(T('💙 심장이 열렸다! 지금!','💙 Heart exposed! Fire!'),true);sfx('ready',null,.6);}
  function think(G,tg,dt){
    let A=G.attack;const b=G.boss,focus=tg.length?tg[G.turn%tg.length]:null;
    if(!A){
      if(G.openT>0)return focus;G.nextIn-=dt;if(G.nextIn>0||!focus)return focus;
      const L=LIST[G.phase],k=L[G.seq++%L.length];A=G.attack={k,t:0,hit:new Set(),who:focus};sfx('warn');
      say(k==='breath'?T('❄️ 얼음 숨결! 옆으로 피해요','❄️ Ice breath! Dodge sideways'):k==='pillars'?T('🧊 얼음 기둥! 빨간 원에서 나와요','🧊 Ice pillars! Leave the red rings'):T('🌊 잠수! 아래를 조심해요','🌊 Diving! Watch below'));
    }
    A.t+=dt;
    if(A.k==='breath'){
      G.jaw=A.t<1?ease(A.t)*.5:.5;const m=G.mouth.getWorldPosition(new V3());
      if(!A.dir){const to=A.who.alive?A.who.envCenter(new V3()):m.clone().add(b.forward(new V3()));A.aim=to;if(A.t>=1.05)A.dir=to.sub(m).normalize();else if(Math.random()<dt*40)puff(m.clone().add(new V3(rand(-9,9),rand(-7,7),rand(-9,9))),0xbff4ff,.9,.35,null,.6,.9);}
      if(A.dir&&A.t<2.75){
        const reach=150,front=Math.min(reach,(A.t-1.05)*170);
        for(let i=0;i<(mobile?3:6);i++){const v=A.dir.clone().multiplyScalar(rand(100,150)).add(new V3(rand(-13,13),rand(-10,10),rand(-13,13)));puff(m.clone().addScaledVector(A.dir,rand(0,10)),i%2?0xf2fdff:0x86eaff,rand(1.4,2.4),rand(.7,1),v,4.2,.8);}
        for(const q of tg){if(A.hit.has(q))continue;const v=q.envCenter(new V3()).sub(m),d=v.length();if(d<front&&v.dot(A.dir)/d>.955){A.hit.add(q);chill(q,3);bxDmg(b,q,20+G.phase*3,T('얼음 숨결','Ice breath'),'❄️');}}
        if(!A.snd){A.snd=true;sfx('boost',m,1);sfx('roar',m);}
      }
      if(A.t>2.75)done(G,3.2);
    }else if(A.k==='pillars'){
      G.jaw=A.t<.9?.32*Math.sin(A.t/.9*Math.PI):0;
      if(!A.n)A.n=0;const waves=G.phase===1?1:G.phase===2?2:3;
      if(A.n<waves&&A.t>=.5+A.n*1.05){
        A.n++;for(const q of tg){const p=q.pos.clone().addScaledVector(q.vel,A.n>1?.7:0);pillar(p,1.55);
          if(q===player&&G.phase>1){const a0=rand(0,6.28);for(let i=0;i<G.phase;i++){const a=a0+i/G.phase*6.28;pillar(p.clone().add(new V3(Math.cos(a)*30,0,Math.sin(a)*30)),1.8);}}}
      }
      if(A.n>=waves&&A.t>.5+waves*1.05+1.2)done(G,3);
    }else dive(G,A,tg,dt);
    return A.who?.alive?A.who:focus;
  }
  function dive(G,A,tg,dt){
    const b=G.boss,deep=-(b.pos.y+92);
    if(A.t<1.7){const k=A.t/1.7;G.pitch=-1.15*ease(k*2);G.sink=deep*k*k;if(!A.in&&G.heart.y<SEA+4){A.in=true;splash(G.heart.x,G.heart.z,.8);}}
    else if(A.t<4.1){
      G.under=true;G.sink=deep;const q=A.who.alive?A.who:tg[0];
      if(q&&A.t<3.1){b.pos.x+=(q.pos.x-b.pos.x)*Math.min(1,dt*2.6);b.pos.z+=(q.pos.z-b.pos.z)*Math.min(1,dt*2.6);}
      else if(!A.ring){A.p=b.pos.clone();A.ring=brandMarker(new V3(A.p.x,q?q.pos.y:60,A.p.z),24);A.ring2=brandMarker(new V3(A.p.x,SEA+1.5,A.p.z),24);sfx('warn');}
      if(Math.random()<dt*24)puff(new V3(b.pos.x+rand(-8,8),SEA+1.5,b.pos.z+rand(-8,8)),0x7dfff4,2.2,.8,new V3(0,5,0),2.2,.75);
      if(A.ring){A.ring.material.opacity=.5+.5*Math.abs(Math.sin(time*14));}
    }else{
      if(!A.out){A.out=true;G.under=false;clear(A);b.pos.x=A.p.x;b.pos.z=A.p.z;G.sink=-(b.pos.y+48);splash(A.p.x,A.p.z,1.25);sfx('roar',A.p);camShake=Math.max(camShake,1);}
      const k=(A.t-4.1)/1.5;G.sink=-(b.pos.y+48)*(1-ease(Math.min(1,k*1.35)));G.pitch=1.05*(1-ease((k-.45)/.55));G.jaw=.5*(1-ease(k));
      if(k<.62)for(const q of tg)if(!A.hit.has(q)&&Math.hypot(q.pos.x-A.p.x,q.pos.z-A.p.z)<24){A.hit.add(q);const v=new V3(q.pos.x-A.p.x,0,q.pos.z-A.p.z);v.normalize().multiplyScalar(26);v.y=14;q.vel.add(v);bxDmg(b,q,28+G.phase*2,T('솟구치기','Breach'),'🌊');}
      if(k>=1){G.sink=G.pitch=0;done(G,3.6);}
    }
  }
  function clear(A){for(const k of ['ring','ring2'])if(A[k]){FlightResources.drop(A[k]);A[k]=null;}}
  function done(G,s){clear(G.attack);G.attack=null;G.turn++;G.nextIn=G.phase===3?.5:G.phase===2?.9:1.4;G.jaw=0;open(G,s);}

  // ---- movement and body
  function move(G,focus,tg,dt){
    const b=G.boss,p=player?.alive?player:focus;if(!p)return;
    if(!G.anchor){G.anchor=p.pos.clone();G.theta=Math.atan2(b.pos.x-p.pos.x,b.pos.z-p.pos.z);}
    b.vel.set(0,0,0);b.input.thrust=b.input.turn=b.input.lift=0;G.swim+=dt;const t=G.swim;
    const ax=p.pos.x-G.anchor.x,az=p.pos.z-G.anchor.z,ad=Math.hypot(ax,az);if(ad>15){const k=Math.min(ad-15,18*dt)/ad;G.anchor.x+=ax*k;G.anchor.z+=az*k;}
    const A=G.attack?.k,ox=b.pos.x,oz=b.pos.z;
    if(A!=='dive'){
      if(G.back){G.theta=Math.atan2(b.pos.x-G.anchor.x,b.pos.z-G.anchor.z);G.swim=0;G.back=false;}
      if((G.look2=(G.look2||0)-dt)<=0){G.look2=.6;G.goal=best(p.pos,G.theta,DIST,1.5);}
      if(G.goal!==undefined)G.theta+=clamp(angDiff(G.theta,G.goal),-.22*dt,.22*dt);
      const th=G.theta+.22*Math.sin(t*.23),R=DIST+8*Math.sin(t*.31),hold=A==='breath'?.15:.75;
      const w=new V3(G.anchor.x+Math.sin(th)*R,clamp(p.pos.y+12+5*Math.sin(t*.4),48,CEIL-20),G.anchor.z+Math.cos(th)*R);
      b.pos.lerp(w,Math.min(1,dt*hold));
      const dx=b.pos.x-p.pos.x,dz=b.pos.z-p.pos.z,d=Math.hypot(dx,dz)||1;if(d<78){b.pos.x+=dx/d*(78-d)*Math.min(1,dt*1.6);b.pos.z+=dz/d*(78-d)*Math.min(1,dt*1.6);}
      const zx=b.pos.x-ZONE.cx,zz=b.pos.z-ZONE.cz,zd=Math.hypot(zx,zz);if(zd>ZONE.r-6){const k=(ZONE.r-6)/zd;b.pos.x=ZONE.cx+zx*k;b.pos.z=ZONE.cz+zz*k;}
    }else G.back=true;
    const vx=b.pos.x-ox,vz=b.pos.z-oz,q=focus||p;
    let yaw=b.yaw;if((G.attack||G.openT>0)&&A!=='dive')yaw=Math.atan2(q.pos.x-b.pos.x,q.pos.z-b.pos.z);else if(A!=='dive'){const f=Math.atan2(p.pos.x-b.pos.x,p.pos.z-b.pos.z),s=Math.hypot(vx,vz)>dt*3?angDiff(f,Math.atan2(vx,vz)):0;yaw=f+clamp(s,-.95,.95);}
    else if(G.attack.t>4.1)yaw=Math.atan2(p.pos.x-b.pos.x,p.pos.z-b.pos.z);
    b.yaw+=clamp(angDiff(b.yaw,yaw)*Math.min(1,dt*2),-1.3*dt,1.3*dt);
  }
  const turn=(n,x,y,z)=>{if(n)n.quaternion.copy(n.userData.rest).multiply(Q.setFromEuler(E3.set(x,y,z)));};
  function pose(G,dt){
    G.age+=dt;const t=G.age,N=k=>G.nodes.get(k);
    G.art.position.y=G.sink+Math.sin(t*1.5)*1.4+2;G.art.rotation.x=G.pitch;
    for(let i=1;i<=5;i++)turn(N('Tail_'+i),Math.sin(t*1.7-i*.7)*.07,Math.sin(t*2.1-i*.75)*(.10+.035*i),0);
    turn(N('Fluke'),Math.sin(t*2.1-4.4)*.2,Math.sin(t*2.1-4.4)*.2,0);
    const f=Math.sin(t*2.7),g=Math.sin(t*2.7-.9),fold=G.attack?.k==='dive'&&G.attack.t<4.1?.9:0;
    turn(N('Wing_L'),0,-fold,f*.34-fold*.3);turn(N('Wing_R'),0,fold,-f*.34+fold*.3);turn(N('WingTip_L'),0,-fold*.7,g*.30);turn(N('WingTip_R'),0,fold*.7,-g*.30);
    turn(N('BellyFin_L'),0,0,Math.sin(t*3)*.2);turn(N('BellyFin_R'),0,0,-Math.sin(t*3)*.2);
    // the head follows whoever is being attacked, the neck sways
    let hy=0,hx=0;const q=G.attack?.aim?G.attack.aim:G.look;if(q){const b=G.boss,dx=q.x-b.pos.x,dz=q.z-b.pos.z;hy=clamp(angDiff(b.yaw,Math.atan2(dx,dz)),-.9,.9);hx=clamp((q.y-b.pos.y-14)/Math.max(40,Math.hypot(dx,dz)),-.45,.45);}
    G.hy=(G.hy||0)+(hy-(G.hy||0))*Math.min(1,dt*3);G.hx=(G.hx||0)+(hx-(G.hx||0))*Math.min(1,dt*3);
    turn(N('Neck_1'),Math.sin(t*1.5)*.05,G.hy*.25+Math.sin(t*1.1)*.05,0);turn(N('Neck_2'),Math.sin(t*1.5-.6)*.05,G.hy*.25,0);turn(N('Neck_3'),Math.sin(t*1.5-1.2)*.04,G.hy*.2,0);turn(N('Head'),G.hx*.8,G.hy*.3,0);
    G.jawN=(G.jawN||0)+(G.jaw-(G.jawN||0))*Math.min(1,dt*9);turn(N('Jaw'),.2-G.jawN,0,0);
    {const b=G.boss,h=clamp((G.sink+b.pos.y-SEA)/90,0,1),z=G.entry<1.8?.35+.65*ease(G.entry/1.7):1;G.shadow.position.set(b.pos.x,SEA+1.9,b.pos.z);G.shadow.rotation.z=b.yaw+Math.PI;G.shadow.scale.set(120*z*(1-.15*h),135*z*(1-.15*h),1);G.shadow.visible=b.alive;}
    // ribs open around the heart, heart beats
    if(G.openT>0){G.openT-=dt;G.open+=(1-G.open)*Math.min(1,dt*7);}else G.open+=(0-G.open)*Math.min(1,dt*6);
    turn(N('HeartCover_L'),0,-G.open*.75,0);turn(N('HeartCover_R'),0,G.open*.75,0);
    const rate=G.phase===3?3.2:G.phase===2?2.4:1.7,bt=(t*rate)%1,beat=Math.exp(-bt*7)+.6*Math.exp(-Math.abs(bt-.22)*14),s=.82+.12*beat+.32*G.open;
    N('Heart').scale.setScalar(s);G.halo.material.opacity=.28+.3*beat+.35*G.open;G.halo.scale.setScalar(5+2*beat+6*G.open);
    G.glow.Glow_Heart.color.setRGB(.35+.5*beat*.6+.35*G.open,.95,1);const v=.55+.45*beat;G.glow.Glow_Vein.color.setRGB(.12*v,.86*v+.1,.95*v+.05);
    if(G.phase===3)G.glow.Glow_Eye.color.setRGB(1,.25+.3*beat,.2);
    G.boss.syncMesh();G.art.updateWorldMatrix(true,true);N('Heart').getWorldPosition(G.heart);
  }

  const _think=bossThink;
  bossThink=function(b,dt){
    const G=b?.glacion;if(!G)return _think.apply(this,arguments);
    const tg=bossTargets(b);G.entry+=dt;
    if(G.entry<4.2){ // entrance: the heart glows under the ice, then the dragon breaks through
      const t=G.entry,q=player;if(q)b.yaw=Math.atan2(q.pos.x-b.pos.x,q.pos.z-b.pos.z);
      b.vel.set(0,0,0);b.input.thrust=b.input.turn=b.input.lift=0;
      if(t<1.7){G.sink=-(b.pos.y+86);if(Math.random()<dt*30)puff(new V3(b.pos.x+rand(-9,9),SEA+1.5,b.pos.z+rand(-9,9)),0x7dfff4,2.6,.9,new V3(0,4,0),2.4,.8);if(!G.tap&&t>.5){G.tap=1;ringFx(new V3(b.pos.x,SEA+1.5,b.pos.z),0x7dfff4,3,34,.9,true);}if(G.tap===1&&t>1.1){G.tap=2;ringFx(new V3(b.pos.x,SEA+1.5,b.pos.z),0x7dfff4,3,40,.8,true);camShake=Math.max(camShake,.4);}}
      else{if(!G.burst){G.burst=true;splash(b.pos.x,b.pos.z,1.35);sfx('roar',b.pos);camShake=Math.max(camShake,1.1);}const k=(t-1.7)/2.1;G.sink=-(b.pos.y+50)*(1-ease(k*1.15));G.pitch=.95*(1-ease((k-.4)/.6));G.jaw=k<.95?.5:0;}
      tickProps(G,dt);pose(G,dt);return;
    }
    if(!G.on){G.on=true;if(player?.teamTag)player.teamTag.visible=false;$('lb'+balloons.indexOf(b))?.classList.add('glOwn');G.sink=G.pitch=G.jaw=0;}
    const focus=BX.intro<=0?think(G,tg,dt):null;G.look=focus?.pos;move(G,focus,tg,dt);tickProps(G,dt);pose(G,dt);
  };
  // after the fall the leftover ice still has to finish
  const _bx=bxTick;bxTick=function(dt){_bx.apply(this,arguments);if(active&&!active.boss.alive){tickProps(active,dt);if(active.boss.removed===false){active.art.rotation.x+=dt*.25;active.nodes.get('Heart').visible=Math.random()>.4;}}};
  const _clear=clearGame;
  clearGame=function(){if(active){if(active.attack)clear(active.attack);for(const p of active.props){if(p.ring)FlightResources.drop(p.ring);scene.remove(p.m);}active.props.length=0;scene.remove(active.shadow);active=null;document.body.classList.remove('glac');note.className='';}_clear.apply(this,arguments);};

  // ---- menu: boss selection window, plus "again" after the battle
  function begin(){const keep=settings.map;next=true;settings.mode='boss';settings.map='ice';try{startGame();}finally{next=false;settings.map=keep;}}
  const panel=$('steamBossPicker'),btn=document.createElement('button');btn.type='button';btn.id='steamBossGlacion';btn.className='chip';
  btn.onclick=()=>{if(state!=='menu'||NET.on||!modelsReady()||!template)return;panel.close();begin();};
  $('steamBossLeviathan').after(btn);
  function label(){btn.textContent=(template?'❄️ ':failed?'⚠️ ':'… ')+NAME();btn.disabled=!template;}
  $('steamBossSelect').addEventListener('click',()=>{label();load().then(label);});
  const _lang=applyLanguage;applyLanguage=function(){_lang.apply(this,arguments);label();};
  const again=$('againBtn').onclick;$('againBtn').onclick=function(e){if(!active||NET.on)return again.call(this,e);begin();};
  label();
  window.Glacion={load,ready:()=>!!template,begin,state:()=>active};
})();
