'use strict';

(() => {
  const text=(ko,en)=>uiLanguage==='en'?en:ko;
  const name=()=>text('심연의 리바이어던','Abyssal Leviathan');
  const mobile=IS_TOUCH;
  const modelUrl='assets/boss/'+(mobile?'leviathan_mobile.glb':'leviathan.glb');
  const phaseTwoArmor=new Set(['Armor_Side_L','Armor_Side_R','Armor_Back_1','Armor_Back_2']);
  const turretNames=['Front','L','R','Rear'];
  const attackLabels={
    volley:['포탑 일제 사격','Turret volley'],
    suction:['흡입 준비 · 사거리 밖으로','Suction charging · move out of range'],
    tail:['꼬리 휘두르기 · 후방을 피하세요','Tail sweep · clear the rear'],
    breath:['번개 브레스 · 측면으로 피하세요','Lightning breath · dodge sideways'],
  };
  const colors={
    Glow_Eye:[1,.08,.05],Glow_Core:[.6,.1,1],Glow_Mouth:[1,.15,.1],Glow_Pipe:[.7,.3,1],
  };
  let template=null,loading=null,loadFailed=false;
  let next=null,active=null;

  function loadModel() {
    if(template)return Promise.resolve(true);
    if(loading)return loading;
    loadFailed=false;
    loading=new Promise(resolve=>{
      new THREE.GLTFLoader().load(modelUrl,result=>{
        template=result.scene;
        resolve(true);
      },undefined,()=>{
        loadFailed=true;
        resolve(false);
      });
    }).finally(()=>{loading=null;});
    return loading;
  }

  function createBoss(scale) {
    const angle=Math.PI*1.25;
    const position=new V3(Math.cos(angle)*145,90,Math.sin(angle)*145);
    const leviathan=new Balloon({team:1,name:name(),typeKey:'jammer',variant:'alchemist',
      pal:palById('night'),emb:'crown',isPlayer:false,pos:position,yaw:angle+Math.PI});
    for(const object of leviathan.mesh.children)object.visible=false;
    leviathan.pilot=null;
    leviathan.flame=new THREE.Object3D();
    leviathan.boss=true;
    leviathan.size=scale*2.15;
    leviathan.envCenter=result=>result.copy(leviathan.pos).add(new V3(0,scale*2,0));
    leviathan.mesh.scale.setScalar(1);
    const difficulty={easy:.75,normal:1,hard:1.25,hell:1.6}[DIFF.id]||1;
    leviathan.maxEnv=leviathan.env=Math.round(3400*difficulty);
    leviathan.bs={phase:1,warn:[]};
    const art=template.clone(true);
    art.name='AbyssalLeviathanModel';
    art.rotation.y=Math.PI;
    art.scale.setScalar(scale);
    leviathan.mesh.add(art);
    const nodes=new Map(),glows=new Map(),ownedMaterials=new Map();
    art.traverse(node=>{
      nodes.set(node.name,node);
      if(!node.isMesh||!node.material)return;
      const original=node.material;
      if(!ownedMaterials.has(original)){
        const glowing=original.name.startsWith('Glow_');
        const color=original.color.clone();
        // The battlefield has ambient and directional light but no PBR environment map.
        const material=new THREE.MeshLambertMaterial({name:original.name,color,map:original.map,
          side:original.side,emissive:glowing?original.emissive:color.clone().multiplyScalar(.18),
          emissiveMap:original.emissiveMap,emissiveIntensity:glowing?original.emissiveIntensity:1,
          alphaTest:original.alphaTest,transparent:original.transparent,opacity:original.opacity});
        ownedMaterials.set(original,material);
        if(glowing)glows.set(original.name,material);
      }
      node.material=ownedMaterials.get(original);
    });
    const mouth=new THREE.Object3D();
    mouth.position.set(0,-2.8,-6.7);
    nodes.get('Body').add(mouth);
    const turrets=turretNames.map(side=>{
      const turret=nodes.get('Turret_'+side);
      const barrels=nodes.get('Turret_'+side+'_Barrels');
      const muzzle=new THREE.Object3D();
      muzzle.position.set(0,0,-.85);
      barrels.add(muzzle);
      return {turret,barrels,muzzle,rest:barrels.position.z};
    });
    const encounter={boss:leviathan,art,nodes,mouth,turrets,glows,ownedMaterials,
      phase:1,scale,attack:null,nextIn:1.4,sequence:0,age:0,
      debris:[],flukes:[nodes.get('Fluke_L'),nodes.get('Fluke_R')],sparks:0};
    leviathan.leviathan=encounter;
    const baseDispose=leviathan.dispose.bind(leviathan);
    leviathan.dispose=()=>{
      // The GLB template owns the cloned geometry. This encounter owns the materials.
      leviathan.mesh.remove(art);
      for(const material of ownedMaterials.values())FlightResources.free(material);
      baseDispose();
    };
    balloons.push(leviathan);
    boss=leviathan;
    $('bossBar').classList.remove('hidden');
    $('bossBar').querySelector('b').textContent=name();
    active=encounter;
  }

  const fortressSpawn=spawnBoss;
  spawnBoss=function() {
    if(!next||NET.on||!template){
      $('bossBar').querySelector('b').textContent=tr('bossName');
      return fortressSpawn.apply(this,arguments);
    }
    const choice=next;
    next=null;
    createBoss(choice.scale);
  };

  const baseIntro=bxStart;
  bxStart=function(target){
    baseIntro.apply(this,arguments);
    if(target?.leviathan){
      $('bossIntro').querySelector('b').textContent=name();
      $('bossIntro').querySelector('small').textContent=text('심연에서 온 비행 요새','A flying fortress from the abyss');
    }
  };

  function changePhase(encounter,phase) {
    encounter.phase=phase;
    encounter.boss.bs.phase=phase;
    BX.phase=phase;
    for(const [id,node] of encounter.nodes){
      const drops=phase===2?phaseTwoArmor.has(id):
        (/^Armor_(?!Jaw_)/.test(id)||/^CoreCover_/.test(id));
      if(!drops||node.userData.leviathanDetached)continue;
      node.userData.leviathanDetached=true;
      encounter.debris.push({node,age:0,side:id.endsWith('_L')?-1:1});
    }
    for(const [id,material] of encounter.glows){
      if(!colors[id])continue;
      material.emissive.setRGB(...(phase===2?[.55,.35,1]:colors[id]));
      material.emissiveIntensity=phase===2?1.35:2.05;
    }
    feed(phase===2?text('심연의 폭풍 · 장갑 탈락','Abyssal Storm · armor shedding'):
      text('심연의 분노 · 코어 노출','Abyssal Rage · core exposed'));
    flash=Math.max(flash,.45);
    sfx('roar');
  }

  const baseDamage=applyDamage;
  applyDamage=function(target){
    baseDamage.apply(this,arguments);
    if(!target.leviathan||!target.alive)return;
    const encounter=target.leviathan;
    if(target.L<=.7&&encounter.phase===1)changePhase(encounter,2);
    if(target.L<=.4&&encounter.phase===2)changePhase(encounter,3);
  };

  function distanceToSegment(point,from,to){
    const offset=to.clone().sub(from);
    const fraction=clamp(point.clone().sub(from).dot(offset)/Math.max(.001,offset.lengthSq()),0,1);
    return point.distanceTo(from.clone().addScaledVector(offset,fraction));
  }

  function alignTurrets(encounter,target) {
    const look=target.envCenter(new V3());
    for(const {turret} of encounter.turrets){
      const local=turret.parent.worldToLocal(look.clone()).sub(turret.position);
      turret.rotation.y=Math.atan2(-local.x,-local.z);
    }
  }

  function fireTurrets(encounter,target) {
    const weapon={...WEAPONS.cannon,dmg:17+encounter.phase*2,life:4};
    const destination=target.envCenter(new V3());
    for(const station of encounter.turrets){
      const pos=station.muzzle.getWorldPosition(new V3());
      const vel=destination.clone().sub(pos).normalize().multiplyScalar(weapon.speed);
      const mesh=new THREE.Mesh(PGEO.ball,PMAT.gold);
      mesh.position.copy(pos);
      scene.add(mesh);
      projs.push({w:'cannon',W:weapon,mesh,owner:encounter.boss,life:weapon.life,
        pos,prev:pos.clone(),vel,special:false,orient:false,trail:0});
      station.barrels.position.z=station.rest+.75;
      puff(pos,0xe9c3ff,1.15,.35,null,2,.8);
    }
    sfx('cannon',encounter.boss.pos);
  }

  function mouthAttack(encounter,targets,attack,dt) {
    const opening=encounter.mouth.getWorldPosition(new V3());
    const heading=encounter.boss.forward();
    const reach=attack.kind==='breath'?175:125;
    for(const target of targets){
      const toward=target.envCenter(new V3()).sub(opening);
      const length=toward.length();
      if(length>reach||length<.001||toward.dot(heading)/length<.82)continue;
      if(attack.kind==='suction')target.vel.addScaledVector(toward.normalize(),-dt*(21+encounter.phase*5));
      else if(!attack.hit.has(target)){
        attack.hit.add(target);
        bxDmg(encounter.boss,target,24+encounter.phase*2,text('번개 브레스','Lightning breath'),'⚡');
      }
    }
    if(attack.kind==='breath'&&!attack.fired){
      attack.fired=true;
      const end=opening.clone().addScaledVector(heading,reach);
      bolt(opening,end,0xb791ff,5,10);
      sfx('zap',opening);
    }else if(attack.kind==='suction'&&Math.floor(attack.time*12)!==Math.floor((attack.time-dt)*12)){
      const start=opening.clone().addScaledVector(heading,22).add(new V3(rand(-9,9),rand(-6,6),rand(-9,9)));
      puff(start,0x7ce4f4,1,.42,opening.clone().sub(start).multiplyScalar(2.3),.9,.75);
    }
  }

  function attackTick(encounter,targets,dt) {
    let attack=encounter.attack;
    if(!attack){
      encounter.nextIn-=dt;
      if(encounter.nextIn>0||!targets.length)return;
      const list=encounter.phase===1?['volley','suction','tail']:['volley','suction','tail','breath'];
      const kind=list[encounter.sequence++%list.length];
      attack={kind,time:0,fired:false,hit:new Set(),last:encounter.flukes.map(node=>node.getWorldPosition(new V3()))};
      encounter.attack=attack;
      feed(text(...attackLabels[kind]));
      sfx('warn');
    }
    attack.time+=dt;
    if(attack.kind==='volley'){
      if(targets[0])alignTurrets(encounter,targets[0]);
      if(!attack.fired&&attack.time>=.7&&targets[0]){
        attack.fired=true;
        fireTurrets(encounter,targets[0]);
      }
    }else if(attack.kind==='tail'){
      const swing=attack.time<.8?-.42*attack.time/.8:Math.sin(clamp((attack.time-.8)/.9,0,1)*Math.PI*1.4)*1.16;
      encounter.nodes.get('Tail_1').rotation.y=swing;
      encounter.nodes.get('Tail_2').rotation.y=swing*.58;
      encounter.art.updateMatrixWorld(true);
      for(const [i,node] of encounter.flukes.entries()){
        const end=node.getWorldPosition(new V3());
        if(attack.time>=.8&&attack.time<1.65){
          for(const target of targets){
            if(attack.hit.has(target))continue;
            if(distanceToSegment(target.envCenter(new V3()),attack.last[i],end)<6.5){
              attack.hit.add(target);
              bxDmg(encounter.boss,target,22,text('꼬리 휘두르기','Tail sweep'),'⚡');
            }
          }
        }
        attack.last[i].copy(end);
      }
    }else{
      encounter.nodes.get('Jaw').rotation.x=-THREE.MathUtils.degToRad(28)*clamp(attack.time/.62,0,1);
      if(attack.time>=.78&&attack.time<1.65)mouthAttack(encounter,targets,attack,dt);
    }
    if(attack.time>=1.85){
      encounter.attack=null;
      encounter.nextIn=encounter.phase===3?1.2:encounter.phase===2?1.8:2.3;
    }
  }

  function animate(encounter,dt) {
    encounter.age+=dt;
    const time=encounter.age;
    const {nodes}=encounter;
    nodes.get('Body').position.y=Math.sin(time*1.8)*.7;
    nodes.get('Fin_L').rotation.z=Math.sin(time*4)*.32;
    nodes.get('Fin_R').rotation.z=-Math.sin(time*4)*.32;
    nodes.get('CoreGear_L').rotation.x+=dt*(2+encounter.phase);
    nodes.get('CoreGear_R').rotation.x-=dt*(2+encounter.phase);
    if(encounter.attack?.kind!=='tail'){
      nodes.get('Tail_1').rotation.y=Math.sin(time*2)*.23;
      nodes.get('Tail_2').rotation.y=Math.sin(time*2-.8)*.28;
    }
    if(!['suction','breath'].includes(encounter.attack?.kind)){
      const jaw=nodes.get('Jaw');
      jaw.rotation.x*=Math.max(0,1-dt*12);
    }
    for(const station of encounter.turrets)station.barrels.position.z+=
      (station.rest-station.barrels.position.z)*Math.min(1,dt*13);
    for(let i=encounter.debris.length-1;i>=0;i--){
      const fragment=encounter.debris[i];
      fragment.age+=dt;
      fragment.node.position.x+=dt*fragment.side*4.8;
      fragment.node.position.y+=dt*(2-fragment.age*5);
      fragment.node.rotation.z+=dt*fragment.side*1.35;
      if(fragment.age>.9){
        fragment.node.visible=false;
        encounter.debris.splice(i,1);
      }
    }
    if(encounter.phase>=2){
      encounter.sparks-=dt;
      if(encounter.sparks<=0){
        encounter.sparks=mobile?.48:.24;
        const core=nodes.get(Math.random()<.5?'Core_L':'Core_R').getWorldPosition(new V3());
        bolt(core,core.clone().add(new V3(rand(-9,9),rand(-5,6),rand(-6,6))),0xb281ff,2,5);
        puff(core,0x754ac8,.7,.42,new V3(0,3,0),1.8,.65);
      }
    }
  }

  const fortressThink=bossThink;
  bossThink=function(target,dt) {
    if(!target.leviathan)return fortressThink.apply(this,arguments);
    const encounter=target.leviathan;
    const targets=bossTargets(target).sort((a,b)=>a.pos.distanceToSquared(target.pos)-b.pos.distanceToSquared(target.pos));
    window.FirstFlight?.aim?.(targets);
    const near=targets[0];
    if(near){
      const delta=near.pos.clone().sub(target.pos);
      const committing=encounter.attack?.kind==='tail'||encounter.attack?.kind==='breath';
      target.input.turn=committing?0:clamp(angDiff(target.yaw,Math.atan2(delta.x,delta.z))*1.25,-1,1);
      target.input.thrust=delta.length()>95?.52:.12;
      target.input.lift=clamp((clamp(near.pos.y+14,60,145)-target.pos.y)*.07-target.vel.y*.16,-1,1);
    }
    animate(encounter,dt);
    if(BX.intro<=0)attackTick(encounter,targets,dt);
  };
  const baseClear=clearGame;
  clearGame=function(){
    active=null;
    baseClear.apply(this,arguments);
  };

  function button(parent,id,label,action){
    const element=document.createElement('button');
    element.type='button';
    element.id=id;
    element.className='chip';
    element.textContent=label;
    element.onclick=action;
    parent.append(element);
    return element;
  }
  const panel=document.createElement('dialog');
  panel.id='steamBossPicker';
  panel.style.cssText='width:min(500px,92vw);max-height:90vh;border:1px solid #b59dfe;border-radius:18px;padding:20px;background:#231d39;color:white';
  document.body.append(panel);
  const heading=document.createElement('h2');
  const status=document.createElement('p');
  status.setAttribute('role','status');
  panel.append(heading,status);
  const scale=document.createElement('select');
  for(const ratio of [1.5,2])scale.add(new Option(ratio+'×',String(ratio)));
  panel.append(scale);
  const fortressButton=button(panel,'steamBossFortress','',()=>startBoss(false));
  const leviathanButton=button(panel,'steamBossLeviathan','',()=>startBoss(true));
  const close=button(panel,'steamBossClose','',()=>panel.close());
  function startBoss(leviathan){
    if(state!=='menu'||NET.on||!modelsReady()||(leviathan&&!template))return;
    next=leviathan?{scale:Number(scale.value)}:null;
    settings.mode='boss';
    panel.close();
    startGame();
    next=null;
  }
  const open=button($('lbRight'),'steamBossSelect','',async()=>{
    if(state!=='menu'||NET.on)return;
    render();
    panel.showModal();
    await loadModel();
    render();
  });
  function render(){
    open.textContent=text('보스 선택','Boss selection');
    heading.textContent=open.textContent;
    fortressButton.textContent=tr('bossName');
    leviathanButton.textContent=name();
    close.textContent=text('닫기','Close');
    scale.setAttribute('aria-label',text('리바이어던 비교 크기','Leviathan comparison scale'));
    leviathanButton.disabled=!template;
    status.textContent=template?text('오프라인 보스전','Offline boss battles'):
      loadFailed?text('모델을 불러오지 못했습니다. 다시 열어 재시도하세요.','Could not load the model. Reopen to retry.'):
      text('리바이어던 모델 불러오는 중…','Loading the Leviathan model…');
  }
  const baseLanguage=applyLanguage;
  applyLanguage=function(){
    baseLanguage.apply(this,arguments);
    render();
  };
  const normalRetry=$('againBtn').onclick;
  $('againBtn').onclick=function(event){
    if(!active||NET.on)return normalRetry.call(this,event);
    next={scale:active.scale};
    startGame();
    next=null;
  };
  window.Leviathan={load:loadModel,ready:()=>!!template,spawn(size){next={scale:size};spawnBoss();next=null;}};
  render();
})();
