'use strict';
/* Glacion, Heart of the Glacier: the sea dragon under the ice of the Ice Kingdom (offline boss).
   Glowing heart = weak point: closed it shrugs off part of the damage, open (after each attack) it takes double. */
(() => {
  const T=(ko,en)=>uiLanguage==='en'?en:ko,BASE='/balloon-dev/v5.3-glacion/';
  const NAME=()=>T('빙하의 심장, 글라키온','Glacion, Heart of the Glacier'),SHORT=()=>T('글라키온','Glacion');
  const SEA=-10.5,HP=5200,SCALE=3.55,OPEN=1.7,SHUT=.7,DIST=102,INTRO=8.4,BURST=3.5,FAR=[0,102,96,90],RUSH=[0,1,1.2,1.45],FLAP=[0,3,2.4,1.8];
  const mobile=IS_TOUCH,url=BASE+(mobile?'glacion_mobile.glb':'glacion.glb')+'?v=3';
  let sheet=null,pieces=[],template=null,loading=null,failed=false,next=false,active=null;
  const WHITE=new THREE.Color(0xdff6ff),E3=new THREE.Euler(),Q=new THREE.Quaternion();
  const ease=k=>{k=clamp(k,0,1);return k*k*(3-2*k);};

  function load(){
    if(template)return Promise.resolve(true);if(loading)return loading;failed=false;
    const get=u=>new Promise(ok=>new THREE.GLTFLoader().load(u,r=>ok(r.scene),undefined,()=>ok(null)));
    return loading=Promise.all([get(url),get(BASE+'ice_sheet.glb?v=1')]).then(([d,i])=>{
      if(i&&!sheet){ // unlit: the light is already in the picture
        const M={};i.traverse(n=>{if(!n.isMesh)return;const o=n.material,k=o.name;M[k]=M[k]||new THREE.MeshBasicMaterial({map:o.map||null,vertexColors:!o.map,color:o.map?0xffffff:0xe8f6ff});if(o.map){o.map.encoding=THREE.LinearEncoding;o.map.anisotropy=4;o.map.needsUpdate=true;FlightResources.keep(o.map);iceMat.map=o.map;iceMat.color.set(0xd8f1ff);iceMat.emissive.set(0x1f5f88);iceMat.needsUpdate=true;}n.material=M[k];n.frustumCulled=false;FlightResources.keep(n.geometry);});
        for(const m of Object.values(M))FlightResources.keep(m);sheet=i;pieces=i.children.filter(c=>c.name.startsWith('Mid'));
      }
      template=d;failed=!d;return !!d;}).finally(()=>{loading=null;});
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

  let _crack=null;function crackTex(){if(_crack)return _crack;const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.translate(128,128);x.strokeStyle='#fff';x.lineCap='round';
    const g=x.createRadialGradient(0,0,0,0,0,70);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(-128,-128,256,256);
    for(let i=0;i<11;i++){let a=i/11*6.28+.2*Math.sin(i*7),px=0,py=0;for(let k=0;k<6;k++){const nx=px+Math.cos(a)*20,ny=py+Math.sin(a)*20;x.lineWidth=6-k*.9;x.beginPath();x.moveTo(px,py);x.lineTo(nx,ny);x.stroke();if(k===2||k===3){x.lineWidth=2;x.beginPath();x.moveTo(nx,ny);x.lineTo(nx+Math.cos(a+.9)*24,ny+Math.sin(a+.9)*24);x.stroke();}px=nx;py=ny;a+=.55*Math.sin(i*3.1+k*2.3);}}
    return _crack=FlightResources.keep(new THREE.CanvasTexture(c));}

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
    b.pilot=null;b.flame=new THREE.Object3D();b.boss=true;b.size=5.4;b.mesh.scale.setScalar(1);
    b.mods=Object.assign({},b.mods,{dmgTaken:1});
    b.maxEnv=b.env=Math.round(HP*({easy:.75,normal:1,hard:1.25,hell:1.6}[DIFF.id]||1));b.bs={phase:1,warn:[]};
    const art=template.clone(true);art.name='GlacionModel';art.rotation.order='YXZ';art.rotation.y=Math.PI;art.scale.set(SCALE*1.2,SCALE*1.14,SCALE);b.mesh.add(art);
    const nodes=new Map(),mats=new Map(),glow={};
    art.traverse(n=>{
      nodes.set(n.name,n);n.userData.rest=n.quaternion.clone();
      if(!n.isMesh)return;n.castShadow=false;n.frustumCulled=false;const o=n.material;
      if(!mats.has(o)){
        const g=o.name.startsWith('Glow_'),m=g?new THREE.MeshBasicMaterial({color:o.name==='Glow_Heart'?0x7dfff4:o.name==='Glow_Eye'?0xffd84a:0x4ff4f2,fog:false}):
          new THREE.MeshLambertMaterial({color:o.name==='Pupil'?0x060a1c:o.name==='Tooth'?0xfffbf0:o.name==='Mouth'?0x0c1c4c:o.name==='Tongue'?0x2c7fb0:o.name==='Horn'?0xffc648:o.name==='Fin'?0xd2c4ff:o.name==='Scale'?0xcfdcff:o.vertexColors?0xffffff:o.color.clone(),vertexColors:!!o.vertexColors&&!['Pupil','Mouth','Tongue'].includes(o.name),side:o.side,emissive:o.name==='Pupil'?0x000000:o.name==='Horn'?0x5a3a08:o.name==='Mouth'?0x07123a:o.name==='Tooth'?0x6a6658:o.name==='Tongue'?0x123a5c:o.name==='Fin'?0x1c2470:0x0c2450});
        m.name=o.name;m.fog=false;if(m.emissive)m.userData.e0=m.emissive.clone();mats.set(o,m);if(g)glow[o.name]=m;
      }
      n.material=mats.get(o);
    });
    nodes.get('Head').scale.setScalar(1.42);const mouth=new THREE.Object3D();mouth.position.set(0,-.5,-4.6);nodes.get('Head').add(mouth);const throat=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0x3fe9ff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));throat.position.set(0,-.75,-1.5);throat.scale.setScalar(2.4);nodes.get('Head').add(throat);
    const eyes=[1,-1].map(k=>{const e=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0xffa21e,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));e.position.set(k*1.24,.52,-2.86);e.scale.setScalar(.9);nodes.get('Head').add(e);return e;});
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:0x59fff0,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));halo.scale.setScalar(7);nodes.get('Heart').add(halo);
    const G={boss:b,art,nodes,mats,glow,mouth,throat,eyes,halo,phase:1,attack:null,nextIn:1.6,seq:0,age:0,open:0,openT:0,jaw:0,sink:0,pitch:0,flap:1,under:false,turn:0,theta:0,swim:0,wv:0,fl:0,bank:0,wind:0,windT:0,burstT:0,hit:0,hitCd:0,rushIn:9,roarT:0,combo:0,tr:0,anchor:null,entry:0,burst:false,props:[],heart:new V3()};
    b.glacion=G;G.sink=-(pos.y+86);
    b.envCenter=v=>(v||new V3()).copy(G.heart);
    const sh=new THREE.Mesh(shadowGeo,shadowMat);shadowMat.opacity=.6;sh.rotation.x=-Math.PI/2;sh.renderOrder=1;scene.add(sh);G.shadow=sh;
    b.syncMesh();pose(G,0);
    const base=b.dispose.bind(b);
    b.dispose=()=>{for(const p of G.props)scene.remove(p.m);G.props.length=0;dropIce(G);scene.remove(G.shadow);b.mesh.remove(art);halo.material.dispose();throat.material.dispose();for(const e of eyes)e.material.dispose();for(const m of mats.values())FlightResources.free(m);base();};
    balloons.push(b);boss=b;active=G;document.body.classList.add('glac');$('assistMode').textContent=assistLabel(assistMode);
    $('bossBar').classList.remove('hidden');$('bossBar').querySelector('b').textContent=NAME();
    feed(T('얼음 바다 밑에서 심장 소리가 들립니다…','A heartbeat echoes under the frozen sea…'));
  }
  let _glow=null;function glowTex(){if(_glow)return _glow;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.35,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return _glow=FlightResources.keep(new THREE.CanvasTexture(c));}

  // ---- hooks into the game
  const _spawn=spawnBoss;
  spawnBoss=function(){if(!next||NET.on||!template)return _spawn.apply(this,arguments);next=false;spawn();};
  const _start=bxStart;
  bxStart=function(b){_start.apply(this,arguments);if(b?.glacion){const el=$('bossIntro');el.querySelector('b').textContent=NAME();el.querySelector('small').textContent=T('얼음 바다 밑에서 깨어난 용','The dragon that woke under the frozen sea');BX.intro=INTRO;document.body.classList.add('glcine');}};
  const _dmg=applyDamage;
  applyDamage=function(b,d,part,src){
    const G=b?.glacion;if(!G)return _dmg.apply(this,arguments);
    if(G.under||G.entry<INTRO)return;
    const a=[...arguments];if(src&&src!==b)a[1]=d*(G.open>.5?OPEN:SHUT);if(a[2]==='basket')a[2]='env';
    if(G.open>.5&&src===player)a[6]='💙';
    const e0=b.env;_dmg.apply(this,a);const S=G.attack?.stuck;if(S&&b.alive&&src&&src!==b)S.hp-=(e0-b.env)*(src===player?1:.3);
    if(src===player&&d>=8&&G.hitCd<=0){G.hit=1;G.hitCd=.45;G.hitSide=Math.random()<.5?-1:1;}
    if(!b.alive){end(G);return;}
    turnPhase(G);
  };
  function turnPhase(G){const b=G.boss,L=b.env/b.maxEnv;if(L<=.66&&G.phase===1)phase(G,2);if(L<=.33&&G.phase===2)phase(G,3);}
  function phase(G,n){
    G.phase=n;G.roarT=1.5;G.combo=0;G.boss.bs.phase=n;BX.phase=n;sfx('roar',G.heart);flash=Math.max(flash,.35);frost(.8);camShake=Math.max(camShake,.5);
    feed(n===2?T('❄️ 글라키온이 화났어요! 얼음 기둥이 많아집니다','❄️ Glacion is enraged! More ice pillars'):T('💙 심장이 폭주합니다! 마지막 힘을 다해요','💙 The heart is overloading! Final stand'));
    ringFx(G.heart.clone(),0x35707a,4,56,.9,false);shards(G.heart,14);
  }
  function end(G){for(const p of G.props)p.t=Math.max(p.t,p.end-.6);if(G.attack)clear(G.attack);G.attack=null;G.under=false;shards(G.heart,24);if(!G.dead)die(G);}

  // ---- effects
  function shards(p,n){for(let i=0;i<n;i++){const a=rand(0,6.28);puff(p.clone().add(new V3(rand(-5,5),rand(-3,3),rand(-5,5))),i%3?0xe9fbff:0x7ff0ff,rand(1,2.2),rand(.6,1.2),new V3(Math.cos(a)*rand(10,26),rand(6,24),Math.sin(a)*rand(10,26)),1.6,.9);}}
  // a slab of sea ice flung into the air
  function floes(x,z,n,pow){for(let i=0;i<n;i++){const real=pieces.length,m=real?pieces[Math.floor(rand(0,pieces.length-.01))].clone(true):new THREE.Mesh(slabGeo,slabMat),a=i/n*6.28+rand(-.2,.2),r=rand(6,13);if(real)m.scale.setScalar(rand(.35,.7));else m.scale.set(rand(3,6.5),rand(2,4),rand(3,6.5));m.position.set(x+Math.cos(a)*r,SEA+1,z+Math.sin(a)*r);scene.add(m);active.props.push({m,k:'floe',t:0,end:3.2,v:new V3(Math.cos(a)*rand(8,20),rand(26,46)*pow,Math.sin(a)*rand(8,20)),w:new V3(rand(-3,3),rand(-2,2),rand(-3,3))});}}
  function splash(x,z,s){const p=new V3(x,SEA+1,z);ringFx(p.clone(),0x6f98aa,5,46*s,1.1,true);ringFx(p.clone(),0x4a93a8,3,28*s,.8,true);for(let i=0;i<20;i++){const a=i/20*6.28;puff(p.clone().add(new V3(Math.cos(a)*7,2,Math.sin(a)*7)),0xf4fdff,2.6*s,1.3,new V3(Math.cos(a)*14*s,rand(18,40)*s,Math.sin(a)*14*s),2.4,.85);}floes(x,z,mobile?6:10,s);sfx('boom',p,1);}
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
      if(o.t>=o.end){if(o.ring)FlightResources.drop(o.ring);if(o.k==='pillar'&&o.beam){o.beam.geometry.dispose();o.beam.material.dispose();}scene.remove(o.m);G.props.splice(i,1);}
    }
  }
  function chill(q,s){if(q.shieldT>0)return;q.slowT=Math.max(q.slowT||0,s);for(let i=0;i<5;i++)puff(q.envCenter(new V3()).add(new V3(rand(-4,4),rand(-4,4),rand(-4,4))),0xbff4ff,1.2,.9,null,2,.8);}
  const note=document.createElement('div');note.id='glNote';$('flightAlerts').append(note);
  const css=document.createElement('style');css.textContent=`#glFrost{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;display:none}#glNote{display:none}.glOwn{display:none!important}
body.glac #glNote.on{display:block;max-width:100%;box-sizing:border-box;padding:5px 14px;border-radius:12px;background:rgba(20,18,58,.86);color:#d9f7ff;font-weight:800;font-size:16px;line-height:1.2;white-space:nowrap;text-align:center;animation:glIn .25s ease-out}
body.glac #glNote.hot{background:rgba(255,214,92,.95);color:#3a2305}
body.glac #glNote.bar{background:linear-gradient(90deg,#ff9a3c var(--p,0%),rgba(255,226,140,.95) var(--p,0%))}body.glac #glNote.big{font-size:22px;padding:8px 20px}
@keyframes glIn{from{opacity:0;transform:scale(.8)}}
body.glcine #hud,body.glcine .tb,body.glcine #joy{opacity:0!important}body.glac #bossIntro.go .bi{animation-delay:4.2s;top:76%;width:100%}body.glac #bossIntro b{white-space:nowrap;font-size:min(52px,8.6vw);letter-spacing:.03em}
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
  let noteT=0;function say(t,hot,ms){note.textContent=t;note.className='';note.style.removeProperty('--p');void note.offsetWidth;note.className='on'+(hot?' hot':'');clearTimeout(noteT);noteT=setTimeout(()=>{note.className='';},ms||(hot?2600:2200));}
  // allies' own battle cries stay out of the way of the boss
  let mute=false;const _float=floatText;floatText=function(){if(!mute)return _float.apply(this,arguments);};
  const _ult=useUlt;useUlt=function(b){if(!active||b===player)return _ult.apply(this,arguments);mute=true;try{return _ult.apply(this,arguments);}finally{mute=false;}};
  // no weather during this battle, and the safe zone closes at half speed
  const _wx=updateWeather;updateWeather=function(dt){if(active&&!WX.cur&&!WX.pend)WX.next=30;return _wx.apply(this,arguments);};
  // the camera button already shows the view, so no second line about it
  const _feed=feed;feed=function(t){if(active&&String(t).startsWith('📷'))return;return _feed.apply(this,arguments);};
  const _zone=updateZone;updateZone=function(dt){return _zone.call(this,active?dt*.5:dt);};

  // ---- attacks
  const LIST={1:['devour','pillars','breath','dive'],2:['breath','devour','pillars','dive'],3:['dive','devour','pillars','breath']};
  function open(G,s){G.openT=s;say(T('💙 심장이 열렸다! 지금!','💙 Heart exposed! Fire!'),true);sfx('ready',null,.6);}
  // frost creeping in from the edges of the screen
  const fr=document.createElement('canvas');fr.id='glFrost';fr.width=360;fr.height=640;document.body.append(fr);let frostT=0;
  {const x=fr.getContext('2d'),W=360,H=640,g=x.createRadialGradient(W/2,H/2,H*.24,W/2,H/2,H*.60);g.addColorStop(0,'rgba(225,246,255,0)');g.addColorStop(.6,'rgba(215,242,255,.38)');g.addColorStop(1,'rgba(240,251,255,.96)');x.fillStyle=g;x.fillRect(0,0,W,H);
    const grow=(px,py,a,l,w)=>{if(l<5)return;const nx=px+Math.cos(a)*l,ny=py+Math.sin(a)*l;x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=w;x.beginPath();x.moveTo(px,py);x.lineTo(nx,ny);x.stroke();grow(nx,ny,a+rand(-.2,.2),l*.8,w*.8);if(Math.random()<.85)grow(nx,ny,a+1.05,l*.5,w*.6);if(Math.random()<.85)grow(nx,ny,a-1.05,l*.5,w*.6);};
    for(let i=0;i<54;i++){const e=i%4,q=Math.random(),px=e===0?0:e===1?W:q*W,py=e===2?0:e===3?H:q*H;grow(px,py,Math.atan2(H/2-py,W/2-px)+rand(-.5,.5),rand(16,30),1.7);}}
  function frost(v){frostT=Math.max(frostT,v);}
  function tickFrost(dt){frostT=Math.max(0,frostT-dt*.75);fr.style.opacity=Math.min(1,frostT).toFixed(2);fr.style.display=frostT>.01?'block':'none';}
  const fanGeo=FlightResources.keep(new THREE.CircleGeometry(150,20,Math.PI/2-.55,1.1));
  const jetGeo=FlightResources.keep((()=>{const g=new THREE.ConeGeometry(1,1,18,1,true);g.translate(0,-.5,0);g.rotateX(-Math.PI/2);return g;})()); // tip at the mouth, opens along +z
  function think(G,tg,dt){
    let A=G.attack;const b=G.boss,others=tg.filter(q=>q!==player),focus=tg.length?(G.turn%2&&others.length||!player?.alive?others[(G.turn>>1)%others.length]:player):null;
    G.rushIn-=dt;
    if(!A){
      if(G.roarT>0){G.roarT-=dt;G.windT=0;G.jaw=G.roarT>.2?.55:0;return focus;} // new phase: wings wide, roars at the sky
      if(G.openT>0)return focus;G.nextIn-=dt;if(!focus)return focus;
      if(G.rushIn<=0&&!G.combo){G.rushIn=rand(12,16);A=G.attack={k:'rush',t:0,hit:new Set(),who:player?.alive?player:focus,s:Math.random()<.5?-1:1};sfx('roar',G.heart);return focus;}
      if(G.nextIn>0)return focus;
      const L=LIST[G.phase],k=L[G.seq++%L.length];A=G.attack={k,t:0,hit:new Set(),who:(k==='breath'||k==='devour')&&player?.alive?player:focus,s:Math.random()<.5?-1:1};sfx('warn');
      say(k==='devour'?T('🐲 덮쳐서 삼키려 해요! 뒤로 도망쳐요!','🐲 It wants to swallow you! Back away!'):k==='breath'?T('❄️ 얼음 숨결! 위나 아래로 피해요','❄️ Ice breath! Go up or down'):k==='pillars'?T('🧊 얼음 기둥! 빨간 원에서 나와요','🧊 Ice pillars! Leave the red rings'):T('🌊 잠수! 빨간 원에서 벗어나요','🌊 Diving! Leave the red ring'));
    }
    if(!A.stuck)A.t+=dt;
    if(A.k==='rush'){ // charge up close, bank hard past the player, swing back out. No damage, pure menace.
      const t=A.t*RUSH[G.phase];G.windT=t<.7?1:0;if(t>=.7&&!A.go){A.go=true;G.burstT=1;sfx('boost',G.heart,.9);}G.jaw=t>.7&&t<2.2?.42:0;
      if(t>=5){G.attack=null;G.jaw=0;G.nextIn=G.phase>1?.1:.8;}
    }else if(A.k==='devour'){ // the signature: rears up, throws itself at the player with its jaws wide open, sucks the air in, and snaps
      const q=A.who,m=G.mouth.getWorldPosition(new V3());
      const S=A.stuck;
      if(S){stuck(G,A,S,m,dt);return q;}
      G.windT=A.t<1.15?1:0;G.jaw=A.t<.9?.15:A.t<3?.74:Math.max(0,.74-(A.t-3)*14);G.recoil=A.t>3.05?ease((A.t-3.05)/.25)*(1-ease((A.t-3.5)/.7)):.75*ease((A.t-1.2)/.5);
      G.flareT=A.t<3?1:0;if(A.t>.35&&!A.gr){A.gr=true;sfx('roar',m,.35);}
      if(A.t>1.2&&!A.go){A.go=true;G.burstT=1;sfx('roar',m);sfx('boost',m,1);}
      if(!A.ring&&A.t>.2){A.ring=brandMarker(q.pos.clone(),30);A.zone=q.pos.clone();}
      const f=A.dir||new V3(0,0,1),calm=A.t>2.68; // just before the bite everything goes still
      if(A.t>.6&&A.t<2.68)for(let i=0;i<(mobile?2:4);i++){const a=rand(0,6.28),k=clamp((A.t-.6)/1.3,0,1),R=rand(14,22+16*k),p=m.clone().addScaledVector(f,rand(14,40)).add(new V3(Math.cos(a)*R,Math.sin(a)*R,Math.sin(a+1)*R*.4));puff(p,i%2?0xf4fdff:0x9ff2ff,rand(.6,1.5),.5,m.clone().sub(p).multiplyScalar(2.1),.3,.8);}
      if(A.t>1.5&&!calm){ // everything near is dragged into the throat
        frost(.3+.4*(A.t-1.5));camShake=Math.max(camShake,.18);G.pull=Math.min(1,(A.t-1.5)/.7);
        for(const o of tg){const v=m.clone().sub(o.envCenter(new V3())),d=v.length();if(d<62)o.vel.addScaledVector(v.normalize(),dt*(16+G.phase*3));}
      }
      if(calm&&A.t<3)camShake=0;
      if(q===player&&A.zone&&A.t<3)arrow(A,m);
      if(A.t>=3&&!A.bit){A.bit=true;G.pull=0;hideArrow();sfx('boom',m,1);camShake=Math.max(camShake,.55);shards(m,16);if(A.ring){FlightResources.drop(A.ring);A.ring=null;}
        let got=false;for(const o of tg)if(o.envCenter(new V3()).distanceTo(m)<31){if(o===q)got=true;const v=o.pos.clone().sub(m).setY(0).normalize().multiplyScalar(30);v.y=6;o.vel.add(v);chill(o,3);bxDmg(b,o,34+G.phase*4,T('얼음 이빨','Ice fangs'),'🐲');if(o===player)frost(1.25);}
        if(!got&&q===player&&player.alive&&b.alive)jam(G,A);}
      if(A.t>4.4){G.recoil=0;done(G,A.broke?2.4:A.freed?1.2:3.6);}
    }else if(A.k==='breath'){ // breathes in, then sweeps the ice across 60 degrees
      const m=G.mouth.getWorldPosition(new V3()),P=.95,E=2.75;
      G.windT=A.t<P-.1?1:0;G.jaw=A.t<.35?0:A.t<E?.5:Math.max(0,.5-(A.t-E)*1.6);G.recoil=A.t>E?ease((A.t-E)/.2)*(1-ease((A.t-E-.25)/.4)):0;
      if(!A.dir){const to=(A.who.alive?A.who.envCenter(new V3()):m.clone().add(b.forward(new V3()))).sub(m);A.mid=Math.atan2(to.x,to.z);A.up=clamp(Math.atan2(to.y,Math.hypot(to.x,to.z)),-.7,.5);A.dir=to.normalize();
        const f=new THREE.Mesh(fanGeo,new THREE.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,fog:false}));f.rotation.order='YXZ';f.rotation.set(-A.up-Math.PI/2,A.mid+Math.PI,0);scene.add(f);A.fan=f;
        A.jet=new THREE.Group();A.jet.visible=false;for(const [w,c,o] of [[21,0x6fdcff,.42],[12,0x9defff,.7],[5,0xffffff,.95]]){const j=new THREE.Mesh(jetGeo,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,side:THREE.DoubleSide,depthWrite:false,fog:false}));j.userData={w,o};A.jet.add(j);}scene.add(A.jet);}
      const u=A.t<P?0:clamp((A.t-P)/(E-P),0,1),an=A.mid+A.s*(-.52+1.04*u),c=Math.cos(A.up);A.dir.set(Math.sin(an)*c,Math.sin(A.up),Math.cos(an)*c);A.aim=m.clone().addScaledVector(A.dir,80);
      if(A.fan){A.fan.position.copy(m);A.fan.material.opacity=A.t<P?.10+.16*Math.abs(Math.sin(A.t*9)):.10*(1-u);}
      if(A.t<P){if(Math.random()<dt*36)puff(m.clone().add(new V3(rand(-9,9),rand(-7,7),rand(-9,9))),0xbff4ff,.9,.35,null,.6,.9);}
      else if(A.t<E){
        const front=Math.min(150,(A.t-P)*190),look=A.dir.dot(new V3().copy(camera.position).sub(m).normalize()),fade=Math.min(1,(E-A.t)*4)*(1-.82*ease((look-.93)/.06)); // thin when it points at the camera, so the screen never whites out
        A.jet.visible=true;A.jet.position.copy(m);A.jet.lookAt(A.aim);for(const j of A.jet.children){const wob=1+.10*Math.sin(A.t*38+j.userData.w);j.scale.set(j.userData.w*wob*front/150,j.userData.w*wob*front/150,front);j.material.opacity=j.userData.o*fade;}
        for(let i=0;i<(mobile?3:6);i++){const v=A.dir.clone().multiplyScalar(rand(110,160)).add(new V3(rand(-9,9),rand(-7,7),rand(-9,9)));puff(m.clone().addScaledVector(A.dir,rand(0,14)),i%2?0xf2fdff:0x86eaff,rand(1.4,2.4),rand(.6,.9),v,4,.8);}
        for(const q of tg){if(A.hit.has(q))continue;const v=q.envCenter(new V3()).sub(m),d=v.length();if(d<front&&v.dot(A.dir)/d>.988){A.hit.add(q);chill(q,3);bxDmg(b,q,20+G.phase*3,T('얼음 숨결','Ice breath'),'❄️');}}
        if(!A.snd){A.snd=true;G.burstT=1;sfx('boost',m,1);sfx('roar',m);}
      }
      if(A.t>=E&&A.jet)A.jet.visible=false;
      if(A.t>E+.65){G.recoil=0;done(G,3);}
    }else if(A.k==='pillars'){ // rears up, then beats both wings down: the sea answers
      G.windT=A.t<.5?1:0;if(A.t>=.5&&!A.slam){A.slam=true;G.burstT=1;}G.jaw=A.t<1?.4*Math.sin(A.t*Math.PI):0;
      if(!A.n)A.n=0;const waves=G.phase===1?1:G.phase===2?2:3;
      if(A.n<waves&&A.t>=.6+A.n*1.05){
        if(A.n)G.burstT=1;A.n++;for(const q of tg){const p=q.pos.clone().addScaledVector(q.vel,A.n>1?.7:0);pillar(p,1.55);
          if(q===player&&G.phase>1){const a0=rand(0,6.28);for(let i=0;i<G.phase;i++){const a=a0+i/G.phase*6.28;pillar(p.clone().add(new V3(Math.cos(a)*30,0,Math.sin(a)*30)),1.8);}}}
      }
      if(A.n>=waves&&A.t>.6+waves*1.05+1.2)done(G,3);
    }else dive(G,A,tg,dt);
    return A.who?.alive?A.who:focus;
  }
  // dodge the bite and the air it swallowed freezes solid between its teeth: shoot the heart to break a horn off
  const JAM=3.8,PLUG=.05;let _arrow=null;
  function arrow(A,m){
    if(!_arrow){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.lineCap=x.lineJoin='round';for(const [w,k] of [[26,'rgba(30,16,60,.8)'],[15,'#ffd65c']]){x.strokeStyle=k;x.lineWidth=w;for(const o of [0,38]){x.beginPath();x.moveTo(28+o,26);x.lineTo(62+o,64);x.lineTo(28+o,102);x.stroke();}}
      _arrow=new THREE.Sprite(FlightResources.keep(new THREE.SpriteMaterial({map:FlightResources.keep(new THREE.CanvasTexture(c)),transparent:true,depthTest:false,depthWrite:false,fog:false})));_arrow.renderOrder=998;_arrow.scale.setScalar(9);}
    const p=player.envCenter(new V3()),safe=p.distanceTo(m)>33;if(!_arrow.parent)scene.add(_arrow);_arrow.visible=!safe;if(safe)return;
    const v=p.clone().sub(m).setY(0).normalize(),q=p.clone().addScaledVector(v,14),a=p.clone().project(camera),z=q.clone().project(camera);
    let dx=(z.x-a.x)*camera.aspect,dy=z.y-a.y;const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;_arrow.material.rotation=Math.atan2(dy,dx);_arrow.material.opacity=.55+.45*Math.sin(time*14);
    const right=new V3().setFromMatrixColumn(camera.matrixWorld,0),up=new V3().setFromMatrixColumn(camera.matrixWorld,1),k=11+2*Math.sin(time*9);_arrow.position.copy(p).addScaledVector(right,dx*k).addScaledVector(up,dy*k);
  }
  function hideArrow(){if(_arrow?.parent)scene.remove(_arrow);}
  function jam(G,A){
    const g=new THREE.Group();for(let i=0;i<7;i++){const c=new THREE.Mesh(spikeGeo,i%3?iceThin:iceMat),a=i/7*6.28;c.scale.set(rand(.5,.8),rand(1.3,2.3),rand(.5,.8));c.position.set(Math.cos(a)*.35,Math.sin(a)*.2,.8+rand(-.7,.5));c.rotation.set(rand(-.6,.6),0,-a+Math.PI/2+rand(-.4,.4));g.add(c);}
    G.nodes.get('Head').add(g);g.position.set(0,-.75,-3.4);A.stuck={t:0,hp:G.boss.maxEnv*PLUG,max:G.boss.maxEnv*PLUG,g};
    G.flareT=0;sfx('hit',null,.8);sfx('ready',null,.8);frost(.5);say(T('🧊 헛물었다! 턱이 얼어붙었어요. 심장을 쏴요!','🧊 It missed! Jaws frozen shut. Shoot the heart!'),true,JAM*1000);note.classList.add('bar');
  }
  function stuck(G,A,S,m,dt){
    S.t+=dt;G.jaw=.36+.05*Math.sin(S.t*31);G.shk=1;G.openT=.25;G.windT=0;G.recoil=.25;note.style.setProperty('--p',Math.round(100*(1-clamp(S.hp/S.max,0,1)))+'%');
    if(Math.random()<dt*10)puff(m.clone().add(new V3(rand(-3,3),rand(-3,3),rand(-3,3))),0xeafcff,rand(.6,1.2),.6,new V3(rand(-6,6),rand(-10,2),rand(-6,6)),1.5,.8);
    if(S.hp<=0)snap(G,A,m);else if(S.t>JAM){free(G,A);A.freed=true;shards(m,14);sfx('boom',m,.7);say(T('얼음이 깨졌어요! 다음 기회를 노려요','The ice broke! Wait for the next chance'));}
  }
  function free(G,A){G.nodes.get('Head').remove(A.stuck.g);A.stuck=null;G.shk=0;G.jaw=0;note.classList.remove('bar');}
  function snap(G,A,m){ // the frost runs back into the dragon and a horn bursts off
    const b=G.boss,n=['BigHorn_R','BigHorn_L'].map(k=>G.nodes.get(k)).find(o=>o?.visible);free(G,A);A.broke=true;
    if(n){const h=n.clone();n.updateWorldMatrix(true,false);n.matrixWorld.decompose(h.position,h.quaternion,h.scale);h.traverse(o=>{o.frustumCulled=false;});n.visible=false;scene.add(h);const sd=n.name.endsWith('R')?-1:1,rt=new V3().setFromMatrixColumn(G.art.matrixWorld,0).normalize();
      G.props.push({m:h,k:'floe',t:0,end:6,v:rt.multiplyScalar(sd*13).add(new V3(0,30,0)).addScaledVector(A.dir||new V3(),12),w:new V3(rand(2,4),rand(-2,2),sd*rand(3,5))});shards(h.position,18);ringFx(h.position.clone(),0x6a5630,3,34,.6,false);}
    shards(G.heart,26);shards(m,10);ringFx(G.heart.clone(),0x2c6670,4,56,.8,false);sfx('boom',G.heart,1.2);sfx('roar',G.heart);sfx('kill');flash=Math.max(flash,.5);camShake=Math.max(camShake,.9);G.hit=1;G.recoil=1;
    say(n?T('💥 내가 뿔을 부러뜨렸다!','💥 You broke a horn!'):T('💥 냉기가 심장으로 역류했다!','💥 The frost burst back into its heart!'),true);note.classList.add('big');
    _dmg.call(null,b,b.maxEnv*.035/(b.mods.dmgTaken||1),'env',player,G.heart.clone(),undefined,'💥');if(!b.alive){end(G);return;}turnPhase(G);
  }

  // ---- the fall: the heart overloads, one last roar, then back down through the ice it came from
  const FALL=6.2;
  function die(G){
    const b=G.boss,D=G.dead={t:0,pos:b.pos.clone(),from:b.pos.clone(),yaw:b.yaw,beat:0,c0:camera.position.clone(),q0:camera.quaternion.clone()};
    b.smokeT=1e9;b.splashed=true;b.vel.set(0,0,0);hideArrow();G.pull=0;note.className='';document.body.classList.add('glcine');
    let v=1e9,sx=b.pos.x,sz=b.pos.z;for(let R=0;R<=90;R+=15)for(let i=0;i<(R?12:1);i++){const a=i/12*6.283,x=b.pos.x+Math.cos(a)*R,z=b.pos.z+Math.sin(a)*R;let m=99;for(const is of islands)m=Math.min(m,Math.hypot(is.c.x-x,is.c.z-z)-is.r-40);const c=R+Math.max(0,-m)*4;if(c<v){v=c;sx=x;sz=z;}}
    D.x=sx;D.z=sz;dropIce(G);freeze(G);G.ice.position.set(sx,ICE-14,sz);G.iGap.material.opacity=0;
    let w=-1e9;const f=Math.atan2(camera.position.x-sx,camera.position.z-sz),R0=camera.aspect<.8?150:112;
    for(let i=-10;i<=10;i++){const a=f+i*.3;let m=26;for(const [R,y,ty] of [[R0,D.from.y+6,D.from.y],[R0*.92,60,20],[R0*.66,SEA+86,SEA]]){const p=cp.set(sx+Math.sin(a+.25)*R,y,sz+Math.cos(a+.25)*R),q=cl.set(sx,ty,sz);for(const is of islands){const e=is.r*1.35+4;m=Math.min(m,segDist(p,q,is.c)-e,Math.hypot(is.c.x-p.x,is.c.z-p.z)-e-6);}}
      m-=Math.abs(i)*.7;if(m>w){w=m;D.cam=a;}}
  }
  function fall(G,dt){
    const b=G.boss,D=G.dead,t=D.t+=dt,g=ease((t-2.1)/1.5),mv=ease(t/3.2);
    b.pos.set(D.from.x+(D.x-D.from.x)*mv,D.from.y,D.from.z+(D.z-D.from.z)*mv);b.vel.set(0,0,0);b.yaw=D.yaw+angDiff(D.yaw,D.cam-.5)*ease(t/1.5);
    while(D.beat<2&&t>=[.15,.8][D.beat]){D.beat++;G.boom=1;sfx('boom',G.heart,.8);camShake=Math.max(camShake,.45);shards(G.heart,12);ringFx(G.heart.clone(),0x3f8a94,3,30+20*D.beat,.7,false);flash=Math.max(flash,.18);}
    if(t>1.25&&!D.roar){D.roar=true;sfx('roar',G.heart);}
    G.openT=1;G.roarT=t<1.9?.5:0;G.jaw=t<1.2?.2:t<1.95?.74:.3*(1-g);G.shk=t<2?1:0;G.limp=ease((t-1.7)/.7);G.dim=ease((t-1.8)/2.2);
    G.pitch=.28*ease(t/1.2)*(1-g)-1.25*g;G.roll=.55*g;const k=clamp((t-2)/1.9,0,1);G.sink=-(b.pos.y+95)*k*k;
    pose(G,dt);
    if(!D.hit&&G.heart.y<SEA+12){D.hit=true;D.th0=t;splash(D.x,D.z,1.35);sfx('boom',b.pos,1.3);camShake=Math.max(camShake,.9);floes(D.x,D.z,mobile?8:14,1);
      for(const p of G.plates){if(p.mid&&p.r<30){p.gone=1;p.p.visible=false;}else{p.out+=12*Math.exp(-p.r/40)+1;p.tv+=1.6*Math.exp(-(p.r-24)/26);}}
      for(let i=0;i<(mobile?14:26);i++){const a=rand(0,6.28);puff(new V3(D.x+Math.cos(a)*rand(3,20),SEA+rand(4,20),D.z+Math.sin(a)*rand(3,20)),i%3?0xf4fdff:0xbfeefa,rand(1.6,3),rand(.8,1.4),new V3(Math.cos(a)*rand(8,22),rand(10,30),Math.sin(a)*rand(8,22)),2,.7);}}
    // under the ice the shadow shrinks away and the light of the heart goes out
    G.ice.position.y=ICE-14*(1-ease(t/1.6));
    if(D.hit){const u=t-D.th0,d=ease(u/2.4);G.iShade.rotation.z=b.yaw+u*.25;G.iShade.scale.set(105-52*d,125-62*d,1);G.iShade.material.opacity=Math.min(1,u*2.5)*.8*(1-ease((u-1)/1.5));
      const bt=Math.max(0,Math.sin(u*(6-1.5*u)));G.iGlow.material.opacity=(u<2.35?.4+.6*bt:0)*(1-ease((u-1.5)/.9));G.iGlow.scale.setScalar(74-34*d+12*bt);G.iGap.material.opacity=.8*(1-ease(u/2));
      if(u>1.5){if(!D.seal){D.seal=true;sfx('hit',b.pos,.5);}for(const p of G.plates){p.out+=(0-p.out)*Math.min(1,dt*2.4);if(p.gone){p.p.visible=true;p.gone=Math.max(0,p.gone-dt*(1.1+.5*Math.sin(p.ph)));p.tilt=0;}}}}
    tickIce(G,dt);
    for(const o of balloons)if(o!==b)o.mesh.visible=false; // nothing stands between the camera and the fall
    // camera
    const tall=camera.aspect<.8,R=(tall?150:112)*(1-.34*ease((t-3)/2)),a=D.cam+.07*t,down=ease((t-2.6)/1.8);
    cp.set(D.x+Math.sin(a)*R,D.from.y+6+(SEA+86-D.from.y-6)*down,D.z+Math.cos(a)*R);cl.set(b.pos.x,Math.max(SEA+2,G.heart.y+(tall?8:6)*(1-down)),b.pos.z);
    if(camShake>0)cp.add(new V3(rand(-1,1),rand(-1,1),rand(-1,1)).multiplyScalar(camShake));
    cm.lookAt(cp,cl,UP);cq.setFromRotationMatrix(cm);const w=ease(t/.8);
    { // swing round the dragon instead of cutting through it
      const p0=D.c0,ax=Math.atan2(p0.x-b.pos.x,p0.z-b.pos.z),bx=Math.atan2(cp.x-b.pos.x,cp.z-b.pos.z),r0=Math.hypot(p0.x-b.pos.x,p0.z-b.pos.z),r1=Math.hypot(cp.x-b.pos.x,cp.z-b.pos.z),h=ax+angDiff(ax,bx)*w,rr=r0+(r1-r0)*w;
      camera.position.set(b.pos.x+Math.sin(h)*rr,p0.y+(cp.y-p0.y)*w,b.pos.z+Math.cos(h)*rr);camera.quaternion.copy(D.q0).slerp(cq,w);}
    if(t>=FALL||(D.skip&&t>1.2)){D.over=true;for(const o of balloons)if(o!==b&&!o.removed)o.mesh.visible=true;b.removed=true;scene.remove(b.mesh);document.body.classList.remove('glcine');if(D.result)showResult(true);}
  }
  const _show=showResult;showResult=function(w){const D=active?.dead;if(D&&!D.over){D.result=true;return;}return _show.apply(this,arguments);};
  const _boom=explosion;explosion=function(p){if(active&&!active.boss.alive)return;return _boom.apply(this,arguments);};
  const _ring=ringFx,rc=new THREE.Color();ringFx=function(p,col,...a){if(active)col=rc.set(col).multiplyScalar(Math.max(rc.r,rc.g,rc.b)>.75?.42:1).getHex();return _ring(p,col,...a);}; // thinner light, the dragon stays visible
  const _hole=addHole;addHole=function(b){if(b.glacion)return;return _hole.apply(this,arguments);};
  const _emo=emote;emote=function(){if(!active)return _emo.apply(this,arguments);}; // no cheerful faces while the predator is out
  function dive(G,A,tg,dt){
    const b=G.boss,deep=-(b.pos.y+92),y0=b.pos.y+48;
    if(A.t<2){ // gathers itself upwards, then the head goes first
      if(A.t<.55){const k=ease(A.t/.55);G.pitch=.42*k;G.sink=10*k;G.windT=1;}
      else{const k=(A.t-.55)/1.45;G.windT=0;G.pitch=.42-1.75*ease(k*2);G.sink=10+(deep-10)*k*k;if(!A.fl){A.fl=true;G.burstT=1;}}
      if(!A.in&&G.heart.y<SEA+4){A.in=true;splash(G.heart.x,G.heart.z,.8);}
    }else if(A.t<4){ // only the shadow travels under the ice, then it waits ahead of its prey, 25 degrees to one side
      G.under=true;G.sink=deep;const q=A.who.alive?A.who:tg[0];
      if(q&&A.t<3){const th=(q===player&&camYaw!==null?camYaw:q.yaw)+A.s*.44,x=q.pos.x+Math.sin(th)*30,z=q.pos.z+Math.cos(th)*30;b.pos.x+=(x-b.pos.x)*Math.min(1,dt*3.2);b.pos.z+=(z-b.pos.z)*Math.min(1,dt*3.2);A.ty=q.pos.y;}
      else if(!A.ring){A.p=b.pos.clone();A.ring=brandMarker(new V3(A.p.x,A.ty||60,A.p.z),34);sfx('warn');
        A.crack=new THREE.Mesh(shadowGeo,new THREE.MeshBasicMaterial({map:crackTex(),color:0x9ffcff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));A.crack.rotation.x=-Math.PI/2;A.crack.position.set(A.p.x,SEA+2.4,A.p.z);scene.add(A.crack);
        A.col=new THREE.Mesh(new THREE.CylinderGeometry(15,19,(A.ty||60)+26-SEA,20,1,true),new THREE.MeshBasicMaterial({color:0x59f6ff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,fog:false}));A.col.position.set(A.p.x,((A.ty||60)+26+SEA)/2,A.p.z);scene.add(A.col);shards(new V3(A.p.x,SEA+3,A.p.z),10);}
      if(Math.random()<dt*24)puff(new V3(b.pos.x+rand(-8,8),SEA+1.5,b.pos.z+rand(-8,8)),0x7dfff4,2.2,.8,new V3(0,5,0),2.2,.75);
      if(A.ring){const u=clamp(A.t-3,0,1);A.ring.material.opacity=.6+.4*Math.abs(Math.sin(time*7));A.crack.material.opacity=Math.min(1,u*2.5);A.crack.scale.setScalar(26+74*ease(u));A.col.material.opacity=.10+.26*u;A.col.scale.x=A.col.scale.z=.35+.65*ease(u);}
    }else{ // leaps out, twists in the air and lands back at its distance
      if(!A.out){A.out=true;G.under=false;if(A.ring){FlightResources.drop(A.ring);A.ring=null;}G.burstT=1;splash(A.p.x,A.p.z,1.25);sfx('roar',A.p);camShake=Math.max(camShake,.5);
        const p=player?.alive?player:A.who;const a=Math.atan2(A.p.x-p.pos.x,A.p.z-p.pos.z);A.to=new V3(p.pos.x+Math.sin(a)*FAR[G.phase],0,p.pos.z+Math.cos(a)*FAR[G.phase]);b.yaw=Math.atan2(p.pos.x-A.p.x,p.pos.z-A.p.z);}
      const k=Math.min(1,(A.t-4)/1.9),e=ease((k-.12)/.88);b.pos.x=A.p.x+(A.to.x-A.p.x)*e;b.pos.z=A.p.z+(A.to.z-A.p.z)*e;
      if(A.col){const o=Math.max(0,1-k*2.6);A.col.material.opacity=.36*o;A.crack.material.opacity=o;}
      G.sink=-(y0-12)*(1-ease(k*1.9+.12))+20*Math.sin(Math.PI*clamp((k-.1)/.9,0,1));G.pitch=1.15*(1-ease((k-.25)/.4))-.35*Math.sin(Math.PI*clamp((k-.55)/.45,0,1));G.roll=A.s*.75*Math.sin(Math.PI*clamp((k-.15)/.8,0,1));G.jaw=.5*(1-ease(k*1.3));
      if(k<.5)for(const q of tg)if(!A.hit.has(q)&&Math.hypot(q.pos.x-A.p.x,q.pos.z-A.p.z)<34){A.hit.add(q);const v=new V3(q.pos.x-A.p.x,0,q.pos.z-A.p.z);v.normalize().multiplyScalar(26);v.y=14;q.vel.add(v);bxDmg(b,q,28+G.phase*2,T('솟구치기','Breach'),'🌊');}
      if(k>=1){G.sink=G.pitch=G.roll=0;done(G,3.4);}
    }
  }
  function clear(A){if(A.stuck&&active)free(active,A);hideArrow();for(const k of ['crack','col'])if(A[k]){scene.remove(A[k]);A[k].material.dispose();if(k==='col')A[k].geometry.dispose();A[k]=null;}if(A.jet){scene.remove(A.jet);for(const j of A.jet.children)j.material.dispose();A.jet=null;}if(A.fan){scene.remove(A.fan);A.fan.material.dispose();A.fan=null;}for(const k of ['ring','ring2'])if(A[k]){FlightResources.drop(A[k]);A[k]=null;}}
  function done(G,s){clear(G.attack);G.attack=null;G.turn++;G.windT=0;if(G.phase===3&&!G.combo){G.combo=1;G.nextIn=.15;G.jaw=0;return;}G.combo=0;G.nextIn=G.phase===3?.5:G.phase===2?.9:1.4;G.jaw=0;open(G,s);}

  // ---- movement and body
  function move(G,focus,tg,dt){
    const b=G.boss,p=player?.alive?player:focus;if(!p)return;
    if(!G.anchor){G.anchor=p.pos.clone();G.theta=Math.atan2(b.pos.x-p.pos.x,b.pos.z-p.pos.z);}
    b.vel.set(0,0,0);b.input.thrust=b.input.turn=b.input.lift=0;G.swim+=dt;const t=G.swim;
    const ax=p.pos.x-G.anchor.x,az=p.pos.z-G.anchor.z,ad=Math.hypot(ax,az);if(ad>15){const k=Math.min(ad-15,26*dt)/ad;G.anchor.x+=ax*k;G.anchor.z+=az*k;}
    const A=G.attack?.k,ox=b.pos.x,oz=b.pos.z,oy=b.yaw,D=FAR[G.phase],V=RUSH[G.phase];
    let near=78;
    if(A==='rush'){
      const u=G.attack.t*V,w=G.attack;if(w.th===undefined){w.th=Math.atan2(b.pos.x-p.pos.x,b.pos.z-p.pos.z);w.R=Math.hypot(b.pos.x-p.pos.x,b.pos.z-p.pos.z);
        if(room(p.pos,w.th+w.s*.8,D)<room(p.pos,w.th-w.s*.8,D)-3)w.s*=-1;}
      const R=u<.7?w.R+5*ease(u/.7):u<2?w.R+5+(68-w.R-5)*ease((u-.7)/1.3):u<3?68+8*(u-2):76+(D-76)*ease((u-3)/1.6),th=w.th+w.s*(u<1.25?0:.85*ease((u-1.25)/2.3));
      b.pos.x=p.pos.x+Math.sin(th)*R;b.pos.z=p.pos.z+Math.cos(th)*R;b.pos.y+=(clamp(p.pos.y+(u<2?4:16),44,CEIL-20)-b.pos.y)*Math.min(1,dt*1.8);near=62;
      G.theta=th;G.anchor.x=p.pos.x;G.anchor.z=p.pos.z;G.swim=0;G.goal=undefined;
    }else if(A==='devour'){
      const w=G.attack,u=w.t,o=w.who;if(!w.from){w.from=b.pos.clone();w.th=Math.atan2(b.pos.x-o.pos.x,b.pos.z-o.pos.z);}
      const gz=w.zone||o.pos,m=G.mouth.getWorldPosition(new V3()),off=m.sub(b.pos),near2=w.stuck?1:u<1.2?0:u<3?ease((u-1.2)/.7):1-ease((u-3.15)/1.1);
      const back=b.pos.clone().lerp(new V3(o.pos.x+Math.sin(w.th)*(D+8),clamp(o.pos.y+20,48,CEIL-14),o.pos.z+Math.cos(w.th)*(D+8)),Math.min(1,dt*2));
      const hb=w.stuck?34:21,at=new V3(gz.x+Math.sin(w.th)*hb-off.x,gz.y+(w.stuck?31:23)-off.y,gz.z+Math.cos(w.th)*hb-off.z);
      if(near2>0){if(!w.p0)w.p0=b.pos.clone();const home=u<3?w.p0:back;b.pos.lerp(home.clone().lerp(at,near2),Math.min(1,dt*(w.stuck?3:u<3?9:4)));}else b.pos.copy(back);
      w.dir=new V3(-Math.sin(w.th),0,-Math.cos(w.th));near=0;G.theta=w.th;G.anchor.x=o.pos.x;G.anchor.z=o.pos.z;G.swim=0;G.goal=undefined;
    }else if(A!=='dive'){
      if(G.back){G.theta=Math.atan2(b.pos.x-G.anchor.x,b.pos.z-G.anchor.z);G.swim=0;G.back=false;}
      if((G.look2=(G.look2||0)-dt)<=0){G.look2=.6;G.goal=best(p.pos,G.theta,D,1.5);}
      if(G.goal!==undefined)G.theta+=clamp(angDiff(G.theta,G.goal),-.25*V*dt,.25*V*dt);
      // drifts from side to side in front of the player; keeps still while the heart is open
      const th=G.theta+.34*Math.sin(t*.55*V),R=D+9*Math.sin(t*.4*V),hold=(G.openT>0?.4:A==='breath'?.12:1.1*V);
      const w=new V3(G.anchor.x+Math.sin(th)*R,clamp(p.pos.y+12+9*Math.sin(t*.62*V),48,CEIL-20),G.anchor.z+Math.cos(th)*R);
      b.pos.lerp(w,Math.min(1,dt*hold));
    }else G.back=true;
    if(A!=='dive'){
      const dx=b.pos.x-p.pos.x,dz=b.pos.z-p.pos.z,d=Math.hypot(dx,dz)||1;if(d<near){b.pos.x+=dx/d*(near-d)*Math.min(1,dt*1.6);b.pos.z+=dz/d*(near-d)*Math.min(1,dt*1.6);}
      const zx=b.pos.x-ZONE.cx,zz=b.pos.z-ZONE.cz,zd=Math.hypot(zx,zz);if(zd>ZONE.r-6){const k=(ZONE.r-6)/zd;b.pos.x=ZONE.cx+zx*k;b.pos.z=ZONE.cz+zz*k;}
    }
    const vx=b.pos.x-ox,vz=b.pos.z-oz,q=focus||p,f=Math.atan2(p.pos.x-b.pos.x,p.pos.z-b.pos.z);
    let yaw=b.yaw,rate=2;
    if(A==='devour'){yaw=G.attack.th+Math.PI;rate=6;}
    else if(A==='rush'){const u=G.attack.t*V;yaw=u>1.4&&u<3.1?Math.atan2(vx,vz):f;rate=4;}
    else if((G.attack||G.openT>0)&&A!=='dive')yaw=Math.atan2(q.pos.x-b.pos.x,q.pos.z-b.pos.z);
    else if(A!=='dive'){const s=Math.hypot(vx,vz)>dt*3?angDiff(f,Math.atan2(vx,vz)):0;yaw=f+clamp(s,-1.05,1.05);}
    else if(G.attack.t>4)yaw=f;
    b.yaw+=clamp(angDiff(b.yaw,yaw)*Math.min(1,dt*rate),-1.9*dt,1.9*dt);
    // leans into its turns like a heavy flyer
    const side=dt>0?(vx*Math.cos(b.yaw)-vz*Math.sin(b.yaw))/dt:0,lean=clamp(angDiff(oy,b.yaw)/Math.max(dt,.001)*.55+side*.018,-.62,.62);
    G.bank+=(lean-G.bank)*Math.min(1,dt*3);
  }
  const turn=(n,x,y,z)=>{if(n)n.quaternion.copy(n.userData.rest).multiply(Q.setFromEuler(E3.set(x,y,z)));};
  function pose(G,dt){
    G.age+=dt;const t=G.age,N=k=>G.nodes.get(k),V=RUSH[G.phase],A=G.attack,fast=A?.k==='rush'||A?.k==='dive'?1.5:1;
    G.wv+=dt*2.1*V*fast;const w=G.wv;
    // one long S wave runs from the chest to the tail; each joint is a little later and wider than the one before
    G.wind+=(G.windT-G.wind)*Math.min(1,dt*(G.windT?6:14));G.burstT=Math.max(0,G.burstT-dt*2.2);G.hit=Math.max(0,G.hit-dt*5);G.hitCd-=dt;
    const W=G.wind,B=G.burstT,H=G.hit*(G.hitSide||1),R=G.roarT>0&&!A?ease(Math.min(1,G.roarT*3)):0;
    // wing beat: slow rise, hard fall; the body lifts on the fall
    G.fl=(G.fl+dt/FLAP[G.phase]*(A?.k==='rush'?1.7:G.openT>0?.8:1))%1;const beatWing=p=>{p=((p%1)+1)%1;return p<.66?-1+2*ease(p/.66):1-2*ease((p-.66)/.34);};
    const f=beatWing(G.fl),g=beatWing(G.fl-.11),lift=G.fl>.66?Math.sin((G.fl-.66)/.34*Math.PI):-.25*Math.sin(G.fl/.66*Math.PI);
    G.heave=(G.heave||0)+(lift-(G.heave||0))*Math.min(1,dt*8);
    G.art.position.y=G.sink+Math.sin(w*.7)*1.2+G.heave*3.4-W*2.5-(G.entry<INTRO?0:11);G.art.rotation.x=G.pitch+Math.sin(w-.5)*.045+W*.10-B*.12+R*.22;
    G.art.rotation.y=Math.PI+Math.sin(w)*.13+H*.05;G.art.rotation.z=G.bank+(G.roll||0)+Math.sin(w+.6)*.05;
    for(let i=1;i<=5;i++)turn(N('Tail_'+i),Math.sin(w*.9-i*.75)*(.09+.015*i)+B*.05,Math.sin(w-i*.8)*(.17+.05*i)-G.bank*.22,Math.sin(w-i*.8)*.05);
    turn(N('Fluke'),Math.sin(w*.9-4.6)*.3,Math.sin(w-4.8)*.35,0);
    const under=A?.k==='dive'&&A.t>.7&&A.t<4.1?.9:0,tuck=A?.k==='rush'?.62*ease((A.t*V-1.5)/.4)*(1-ease((A.t*V-2.7)/.5)):0,fold=Math.max(under,W*.72,tuck,(G.limp||0)*.8)*(1-B),hurt=G.phase===3?.34*Math.max(0,Math.sin(t*.9)):0,up=.12+f*.46+B*.25+R*.45,tip=g*.42+B*.3+R*.2;
    turn(N('Wing_L'),0,-fold,up*(1-under)-fold*.25);turn(N('Wing_R'),0,fold,-(up-hurt)*(1-under)+fold*.25);turn(N('WingTip_L'),0,-fold*.8,tip*(1-under));turn(N('WingTip_R'),0,fold*.8,-(tip-hurt*1.3)*(1-under));
    turn(N('BellyFin_L'),0,0,Math.sin(t*3)*.2);turn(N('BellyFin_R'),0,0,-Math.sin(t*3)*.2);
    // the head follows whoever is being attacked, the neck sways
    let hy=0,hx=0;const q=G.attack?.aim?G.attack.aim:G.look;if(q){const b=G.boss,dx=q.x-b.pos.x,dz=q.z-b.pos.z;hy=clamp(angDiff(b.yaw,Math.atan2(dx,dz)),-.9,.9);hx=clamp((q.y-b.pos.y-14)/Math.max(40,Math.hypot(dx,dz)),-.45,.45);}
    G.hy=(G.hy||0)+(hy-(G.hy||0))*Math.min(1,dt*(A?.k==='breath'?9:3.5));G.hx=(G.hx||0)+(hx-(G.hx||0))*Math.min(1,dt*3);
    G.w2=(G.w2||0)+(W-(G.w2||0))*Math.min(1,dt*9);G.w3=(G.w3||0)+(G.w2-(G.w3||0))*Math.min(1,dt*9);const last=G.boss.alive&&G.boss.L<.12?.45:0,sk=Math.max(G.shk||0,last)*.07; // each neck joint follows the one below a moment later
    const lift2=W*.34+R*.30+(G.recoil||0)*.26-B*.16,rc=G.recoil||0;
    turn(N('Neck_1'),Math.sin(w*.9+.6)*.06+lift2,G.hy*.25-Math.sin(w+.5)*.12+H*.10,0);turn(N('Neck_2'),Math.sin(w*.9)*.06+lift2*.6,G.hy*.28+Math.sin(w-.4)*.10+H*.10,0);
    turn(N('Neck_3'),Math.sin(w*.9-.6)*.05-G.w2*.25+R*.12,G.hy*.24+Math.sin(w-1.1)*.10-H*.06,0);turn(N('Head'),G.hx*.8+Math.sin(t*37)*sk-G.w3*.38+R*.18+rc*.2+B*.10,G.hy*.3+Math.sin(w-1.7)*.07-H*.12,Math.sin(w-1.2)*.06+H*.14+Math.sin(t*29)*sk*1.4);
    G.jawN=(G.jawN||0)+(G.jaw-(G.jawN||0))*Math.min(1,dt*9);turn(N('Jaw'),.2-G.jawN,0,0);G.throat.material.opacity=clamp((G.jawN-.15)*1.7,0,.95);G.throat.scale.setScalar(1.6+G.jawN*2+.3*Math.sin(t*22));
    {const b=G.boss,h=clamp((G.sink+b.pos.y-SEA)/90,0,1),z=G.entry<BURST?.35+.65*ease(G.entry/BURST):1;G.shadow.position.set(b.pos.x,SEA+1.9,b.pos.z);G.shadow.rotation.z=b.yaw+Math.PI;{const u=G.under?1.25:1;G.shadow.scale.set(120*u*z*(1-.15*h),135*u*z*(1-.15*h),1);shadowMat.opacity+=((G.under?.9:.6)-shadowMat.opacity)*Math.min(1,dt*4);}G.shadow.visible=b.alive;}
    // ribs open around the heart, heart beats
    if(G.openT>0){G.openT-=dt;G.open+=(1-G.open)*Math.min(1,dt*7);}else G.open+=(0-G.open)*Math.min(1,dt*6);
    turn(N('HeartCover_L'),0,-G.open*.75,0);turn(N('HeartCover_R'),0,G.open*.75,0);
    G.flare=(G.flare||0)+((G.flareT||0)-(G.flare||0))*Math.min(1,dt*5);G.boom=Math.max(0,(G.boom||0)-dt*2.2);const dim=1-(G.dim||0),rate=G.boss.L<.12?4.6:G.phase===3?3.2:G.phase===2?2.4:1.7,bt=(t*rate)%1,beat=Math.exp(-bt*7)+.6*Math.exp(-Math.abs(bt-.22)*14),s=.82+.12*beat+(.26+.22*beat)*G.open+.2*W+1.3*(G.boom||0);
    N('Heart').scale.setScalar(s);G.halo.material.opacity=Math.min(.75,.26+.25*beat+.2*G.open+.35*W);G.halo.scale.setScalar(5+1.5*beat+(2.5+3*beat)*G.open+5*W+16*(G.boom||0));G.halo.material.opacity*=Math.max(.15,dim);
    G.glow.Glow_Heart.color.setRGB(.35+.5*beat*.6+.35*G.open,.95,1);for(const e of G.eyes){e.material.color.setHex(G.phase===3?0xff5a2a:0xffc22e);e.scale.setScalar((.95+.3*W+.2*beat+1.5*G.flare)*Math.max(.01,dim));}const v=.55+.45*beat;{const x=[0,0,.35,.75][G.phase]+(G.boom||0);G.glow.Glow_Vein.color.setRGB((.12*v+x*.8*v)*dim,(.86*v+.1)*dim,(.95*v+.05)*dim);}
    if(G.phase===3&&!G.under&&G.boss.alive&&(G.leak=(G.leak||0)-dt)<=0){G.leak=mobile?.16:.09;const n=['Body','Neck_1','Tail_1','Tail_2'][Math.floor(rand(0,3.99))];puff(N(n).localToWorld(new V3(rand(-1.8,1.8),rand(0,4),1.6)),0x9ff6ff,rand(.8,1.5),.9,new V3(rand(-3,3),7,rand(-3,3)),1.6,.6);}
    if(G.phase===3)G.glow.Glow_Eye.color.setRGB(1,.25+.3*beat,.2);
    for(const m of G.mats.values())if(m.userData.e0)m.emissive.copy(m.userData.e0).lerp(WHITE,Math.min(.5,G.hit*.2+.4*(G.boom||0)));
    G.boss.syncMesh();G.art.updateWorldMatrix(true,true);
    // thin frost off the wing tips and the tail
    if(!G.under&&G.entry>BURST+.3&&(G.tr-=dt)<=0){G.tr=mobile?.13:.07;for(const [n,x,z] of [['WingTip_L',5.6,1.6],['WingTip_R',-5.6,1.6],['Fluke',0,2.4]])puff(N(n).localToWorld(new V3(x,0,z)),0xe6fbff,n==='Fluke'?1.3:1,mobile?.8:1.1,new V3(0,-3,0),1.5,.55);}N('Heart').getWorldPosition(G.heart);
  }

  // ---- entrance: the frozen sea and the camera
  const ICE=SEA+4.6;
  function freeze(G){
    const b=G.boss,g=new THREE.Group();g.position.set(b.pos.x,ICE,b.pos.z);G.ice=g;G.plates=[];G.beat=0;
    if(sheet){const c=sheet.clone(true);g.add(c);for(const p of c.children){const r=Math.hypot(p.position.x,p.position.z)||1;G.plates.push({p,r,x:p.position.x,z:p.position.z,ux:p.position.x/r,uz:p.position.z/r,mid:p.name.startsWith('Mid'),d:0,tilt:0,tv:0,ph:rand(0,6.28),out:0});}}
    const plane=(map,color,add,y,size)=>{const m=new THREE.Mesh(shadowGeo,new THREE.MeshBasicMaterial({map,color,transparent:true,opacity:0,depthWrite:false,depthTest:y<0,fog:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending}));m.rotation.x=-Math.PI/2;m.position.y=y;m.scale.setScalar(size);m.renderOrder=y<0?0:4;g.add(m);return m;};
    G.iCrack=plane(crackTex(),0x8ffcff,true,.6,1);
    G.iShade=plane(shadowMat.map,0x021020,false,.35,1);G.iGlow=plane(glowTex(),0x4ff4f2,true,.5,60);G.iGap=plane(glowTex(),0x36e6ff,true,-3.4,150);
    scene.add(g);
  }
  function under(G,t,dt){ // t: 0..BURST
    const b=G.boss,go=ease(t/1.7),far=(1-go)*105,a=b.yaw+.9,sx=-Math.sin(a)*far,sz=-Math.cos(a)*far,rise=ease((t-1.2)/2.2);
    G.iShade.position.x=G.iGlow.position.x=sx;G.iShade.position.z=G.iGlow.position.z=sz;G.iShade.rotation.z=(1-go)*(a+Math.PI)+go*(b.yaw+Math.PI)+Math.sin(t*3)*.08;G.iShade.scale.set(78+26*rise,96+26*rise,1);G.iShade.material.opacity=Math.min(1,t*2)*(.62+.2*rise);
    const BT=[1.4,2,2.5,2.85],n=G.beat;if(n<BT.length&&t>=BT[n]){G.beat++;G.thump=1;sfx('boom',b.pos,.3+n*.18);if(n){camShake=Math.max(camShake,.12+.08*n);for(let k=0;k<6+n*3;k++){const e=rand(0,6.28),d=rand(5,30);puff(new V3(b.pos.x+Math.cos(e)*d,ICE+1,b.pos.z+Math.sin(e)*d),0xf2fbff,rand(.8,1.6),rand(.7,1.2),new V3(Math.cos(e)*4,rand(5,14),Math.sin(e)*4),2,.8);}}
      for(const p of G.plates){const w=Math.max(0,1-p.r/(34+n*14));p.tv+=(p.mid?1:.4)*w*(n+1)*.16*(Math.random()<.5?-1:1);p.out+=w*(n+1)*.55;}}
    G.iCrack.material.opacity=ease((t-1.9)/.5);G.iCrack.scale.setScalar(20+75*ease((t-1.9)/1));
    G.thump=Math.max(0,(G.thump||0)-dt*2.6);
    G.iGlow.material.opacity=Math.min(1,t*1.4)*(.30+.25*rise+.45*G.thump);G.iGlow.scale.setScalar(34+22*rise+30*G.thump);G.iGap.material.opacity=Math.min(1,(G.beat*.2)+.5*G.thump);
    for(const p of G.plates)p.lift=(p.mid?1:.35)*Math.max(0,1-p.r/48)*(rise*2.2+G.thump*1.5);
  }
  function burst(G){
    const b=G.boss;G.burst=true;if(!G.ice)freeze(G);
    for(const p of G.plates.slice()){
      if(p.mid&&p.r<30){const m=p.p,v=rand(13,30);m.getWorldPosition(cpv);G.ice.children[0].remove(m);m.position.copy(cpv);m.position.y+=1;scene.add(m);G.plates.splice(G.plates.indexOf(p),1);
        G.props.push({m,k:'floe',t:0,end:4,v:new V3(p.ux*v,rand(24,46)*(1.15-p.r/60),p.uz*v),w:new V3(p.uz*rand(.8,2.2)+rand(-.5,.5),rand(-.6,.6),-p.ux*rand(.8,2.2)+rand(-.5,.5))});}
      else{p.out+=16*Math.exp(-p.r/40)+2;p.tv+=1.5*Math.exp(-(p.r-24)/26);p.lift=0;}
    }
    G.iShade.material.opacity=G.iGlow.material.opacity=G.iCrack.material.opacity=0;G.iGap.material.opacity=.9;
    splash(b.pos.x,b.pos.z,1.35);sfx('roar',b.pos);camShake=Math.max(camShake,.6);G.burstT=1;
    for(let i=0;i<(mobile?18:34);i++){const a=rand(0,6.28);puff(new V3(b.pos.x+Math.cos(a)*rand(4,24),SEA+rand(4,30),b.pos.z+Math.sin(a)*rand(4,24)),i%3?0xf4fdff:0xbfeefa,rand(2,3.8),rand(.9,1.6),new V3(Math.cos(a)*rand(12,30),rand(10,34),Math.sin(a)*rand(12,30)),2,.8);}
  }
  const cpv=new V3();
  // plates rock on the swell, drift apart, and after the entrance they slowly go under
  function tickIce(G,dt){
    if(!G.ice)return;const gone=G.dead?0:G.entry-INTRO-1.5;
    if(G.burst)G.iGap.material.opacity=Math.max(0,G.iGap.material.opacity-dt*.7);
    if(gone>0){G.ice.position.y=ICE-gone*2.4;if(gone>4.5){dropIce(G);return;}}
    for(const p of G.plates){
      p.d+=(p.out-p.d)*Math.min(1,dt*(G.burst?2.2:7));p.tv+=(-p.tilt*9-p.tv*1.5)*dt;p.tilt+=p.tv*dt;p.up=(p.up||0)+((p.lift||0)-(p.up||0))*Math.min(1,dt*9);
      if(G.dead&&p===G.plates[0])G.still=(G.still??1)+((G.dead.seal?0:1)-(G.still??1))*Math.min(1,dt*2);const wv=G.dead?G.still??1:1,s=G.burst?Math.sin((G.dead?time:G.entry)*1.7+p.ph)*.025*wv:0,q=clamp(p.tilt,-.75,.75)+s;
      p.p.position.set(p.x+p.ux*p.d,p.up-(p.gone||0)*9+Math.abs(q)*3+(G.burst?Math.sin((G.dead?time:G.entry)*1.4+p.ph)*.5*wv:0),p.z+p.uz*p.d);p.p.rotation.set(-p.uz*q,0,p.ux*q);
    }
  }
  function dropIce(G){if(!G.ice)return;scene.remove(G.ice);for(const m of [G.iShade,G.iGlow,G.iGap,G.iCrack])m.material.dispose();G.ice=null;G.plates=[];G.burst=true;}
  const _bcam=bxCam;bxCam=function(){return active&&active.entry<INTRO?false:_bcam.apply(this,arguments);};
  const _ucam=updateCamera,cp=new V3(),cl=new V3(),cq=new THREE.Quaternion(),cm=new THREE.Matrix4(),UP=new V3(0,1,0);
  updateCamera=function(dt){
    _ucam.apply(this,arguments);const G=active;if(G?.dead){if(!G.dead.over)fall(G,dt);return;}
    if(G&&player?.alive){G.lean=(G.lean||0)+((G.pull||0)-(G.lean||0))*Math.min(1,dt*4);if(G.lean>.01){const w=G.attack?.th??G.theta,rel=angDiff(player.yaw,w);player.mesh.rotation.x+=G.lean*.42*Math.cos(rel);player.mesh.rotation.z-=G.lean*.42*Math.sin(rel);}
      const h=G.attack?.k==='devour';for(const o of balloons)if(o.teamTag&&o!==player&&o!==G.boss)o.teamTag.visible=!h;}
    if(!G||state!=='play'||G.entry>=INTRO||!player)return;
    const b=G.boss,t=G.entry,tall=camera.aspect<.8,R0=tall?150:112;
    if(G.cam===undefined){ // the side with the clearest view of the iceberg
      const f=Math.atan2(player.pos.x-b.pos.x,player.pos.z-b.pos.z);let v=-1e9;for(const d of [.5,-.5,.8,-.8,1.2,-1.2,.25]){const a=f+d,p=cp.set(b.pos.x+Math.sin(a)*R0,20,b.pos.z+Math.cos(a)*R0);let m=30;for(const is of islands)m=Math.min(m,segDist(p,cl.set(b.pos.x,40,b.pos.z),is.c)-is.r*1.05,Math.hypot(is.c.x-p.x,is.c.z-p.z)-is.r-8);m-=Math.abs(d)*3;if(m>v){v=m;G.cam=a;}}
    }
    const rise=ease((t-BURST)/1.9),near=ease((t-BURST-1.45)/.75),R=R0*(1-.12*ease(t/BURST)-(tall?.22:.2)*near),a=G.cam+.10*t/INTRO;
    const top=G.heart.y+(tall?13:15),low=ease((t-1.9)/1.5),y0=SEA+4+16*low;G.camY=G.camY===undefined?y0:G.camY+((t<BURST?y0:Math.max(SEA+20,top))-G.camY)*Math.min(1,dt*3.4);
    cp.set(b.pos.x+Math.sin(a)*R,SEA+78-50*low+(b.pos.y-SEA-41)*rise,b.pos.z+Math.cos(a)*R);cl.set(b.pos.x,G.camY,b.pos.z);
    if(near>0){const m=G.mouth.getWorldPosition(new V3());cl.lerp(m,near);cp.y+=(m.y+3-cp.y)*near;}
    if(camShake>0)cp.add(new V3(rand(-1,1),rand(-1,1),rand(-1,1)).multiplyScalar(camShake));
    cm.lookAt(cp,cl,UP);cq.setFromRotationMatrix(cm);const w=ease((t-(INTRO-1.1))/1.1);
    cp.lerp(camera.position,w);cq.slerp(camera.quaternion,w);camera.position.copy(cp);camera.quaternion.copy(cq);
  };
  const skip=()=>{if(active&&active.entry>.6&&active.entry<INTRO-1.1)active.skip=true;if(active?.dead&&active.dead.t>1.2)active.dead.skip=true;};addEventListener('pointerdown',skip);addEventListener('keydown',skip);

  // nobody shoots during the entrance: the allies simply hover
  const _ai=aiThink;aiThink=function(b){if(active&&active.entry<INTRO-.2&&!b.boss){b.input.thrust=b.input.turn=b.input.lift=0;return;}return _ai.apply(this,arguments);};

  const _think=bossThink;
  bossThink=function(b,dt){
    const G=b?.glacion;if(!G)return _think.apply(this,arguments);
    const tg=bossTargets(b);G.entry+=dt;
    if(G.entry<INTRO){ // entrance: a shadow glides in under the frozen sea, its heart beats, the ice splits and the dragon breaks out
      const q=player;if(q){const p=Math.atan2(q.pos.x-b.pos.x,q.pos.z-b.pos.z),f=G.cam===undefined?0:ease((G.entry-BURST-.9)/.9)*(1-ease((G.entry-INTRO+1)/.9));b.yaw=p+angDiff(p,G.cam===undefined?p:G.cam+.08)*f;}
      b.vel.set(0,0,0);b.input.thrust=b.input.turn=b.input.lift=0;
      if(player?.teamTag)player.teamTag.visible=false;if(b.teamRing)b.teamRing.visible=false;
      for(const o of balloons)if(o!==b&&o!==player)o.mesh.visible=G.entry>INTRO-1; // allies stay out of the shot
      if(!G.ice&&!G.burst)freeze(G);if(G.skip&&G.entry<INTRO-1.1){G.skip=false;if(!G.burst)burst(G);G.entry=INTRO-1.1;BX.intro=1.1;}
      const t=G.entry;
      if(t<BURST){G.sink=-(b.pos.y+100);under(G,t,dt);}
      else{if(!G.burst)burst(G);const k=(t-BURST)/2;G.sink=-(b.pos.y+24)*(1-ease(k*1.1+.06));G.pitch=1.0*(1-ease((k-.45)/.5));const face=t>BURST+1.7&&t<INTRO-1,HOWL=BURST+2.95;G.flareT=face&&t>BURST+2?1:0;G.jaw=face?(t>HOWL?.74:.04):t<BURST+1.4?.55:0;G.windT=0;if(face){G.look=camera.position;if(t>BURST+1.95&&!G.stare){G.stare=true;sfx('roar',G.heart,.3);}if(t>HOWL){if(!G.howl){G.howl=true;sfx('roar',G.heart);G.burstT=1;camShake=Math.max(camShake,.5);frost(.62);}const m=G.mouth.getWorldPosition(new V3()),c=camera.position.clone().sub(m).normalize();if(t<HOWL+.6)for(let i=0;i<(mobile?1:2);i++)puff(m.clone().add(new V3(rand(-4,4),rand(-3,3),rand(-4,4))),i%2?0xffffff:0xa8f0ff,rand(1.2,2),rand(.4,.6),c.clone().multiplyScalar(rand(60,120)).add(new V3(rand(-26,26),rand(-22,22),rand(-26,26))),3.4,.75);}}}
      tickIce(G,dt);
      tickProps(G,dt);pose(G,dt);return;
    }
    tickIce(G,dt);if(!G.on){G.on=true;for(const o of balloons)if(o!==b)o.mesh.visible=true;G.roarT=0;document.body.classList.remove('glcine');G.roll=0;if(player?.teamTag)player.teamTag.visible=false;$('lb'+balloons.indexOf(b))?.classList.add('glOwn');G.sink=G.pitch=G.jaw=0;}
    const focus=BX.intro<=0?think(G,tg,dt):null;G.look=focus?.pos;move(G,focus,tg,dt);tickProps(G,dt);pose(G,dt);
  };
  // after the fall the leftover ice still has to finish
  const _bx=bxTick;bxTick=function(dt){if(frostT>0)tickFrost(dt);_bx.apply(this,arguments);if(active&&!active.boss.alive){tickProps(active,dt);}};
  const _clear=clearGame;
  clearGame=function(){hideArrow();if(active){if(active.attack)clear(active.attack);for(const p of active.props){if(p.ring)FlightResources.drop(p.ring);scene.remove(p.m);}active.props.length=0;scene.remove(active.shadow);dropIce(active);active=null;frostT=0;fr.style.display='none';document.body.classList.remove('glac','glcine');note.className='';}_clear.apply(this,arguments);};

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
