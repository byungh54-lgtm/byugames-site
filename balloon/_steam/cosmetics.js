'use strict';

function createCosmeticsCatalog() {
  const groups = {
    hull: [
      ['aurora', '오로라 장갑', 'Aurora Plating', 'balloon', 180, 0x89e8ff],
      ['cinder', '잿불 장갑', 'Cinder Plating', 'pirate', 220, 0xff946a],
      ['polar', '극지 도장', 'Polar Livery', 'chaser', 180, 0xc9f0ff],
      ['sunflare', '태양 섬광', 'Sunflare', 'hawk', 220, 0xffdb79],
      ['bronze', '청동 수호자', 'Bronze Guardian', 'guard', 180, 0xdba675],
      ['verdant', '녹빛 수호자', 'Verdant Guardian', 'turtle', 220, 0xa0efa1],
      ['quartz', '수정 망령', 'Quartz Phantom', 'jammer', 180, 0xddb7ff],
      ['eclipse', '월식 망령', 'Eclipse Phantom', 'alchemist', 220, 0x929bff],
    ],
    trail: [
      ['mist', '안개 궤적', 'Mist Trail', '*', 100, 0xd7f8ff],
      ['amber', '호박빛 궤적', 'Amber Trail', '*', 110, 0xffbf54],
      ['rose', '장밋빛 궤적', 'Rose Trail', '*', 120, 0xf28ac7],
      ['jade', '비취 궤적', 'Jade Trail', '*', 120, 0x75ebb0],
      ['violet', '보랏빛 궤적', 'Violet Trail', '*', 130, 0xb192ff],
      ['comet', '혜성 궤적', 'Comet Trail', '*', 140, 0x6fc5ff],
    ],
    banner: [
      ['north', '북극성 깃발', 'North Star Flag', '*', 80, 0xcbdfff],
      ['sun', '태양 문장', 'Sun Crest', '*', 80, 0xffc55c],
      ['moon', '초승달 문장', 'Crescent Crest', '*', 80, 0xf6e5ff],
      ['tide', '물결 깃발', 'Tide Flag', '*', 90, 0x69cbff],
      ['owl', '올빼미 문장', 'Owl Crest', '*', 90, 0xdec09a],
      ['thorn', '가시 깃발', 'Thorn Flag', '*', 100, 0x9fea75],
      ['wind', '돌풍 깃발', 'Gale Flag', '*', 100, 0xb2e5d6],
      ['dawn', '새벽 문장', 'Dawn Crest', '*', 110, 0xff9d93],
    ],
    shell: [
      ['spark', '불꽃 포탄', 'Spark Shell', '*', 120, 0xffa358],
      ['frost', '서리 포탄', 'Frost Shell', '*', 130, 0xa2efff],
      ['pulse', '파동 포탄', 'Pulse Shell', '*', 140, 0xcc99ff],
      ['jade', '비취 포탄', 'Jade Shell', '*', 150, 0x78ffc7],
    ],
    leviathan: [
      ['abyss', '심연의 비늘', 'Abyssal Scales', 'leviathan', null, 0x4458a4],
      ['echo', '심해의 메아리', 'Deep Echo', 'leviathan', null, 0x56dacc],
      ['crown', '리바이어던 왕관', 'Leviathan Crown', 'leviathan', null, 0xb1a4fa],
    ],
  };
  return Object.freeze(Object.entries(groups).flatMap(([category, rows]) => rows.map(
    ([suffix, ko, en, model, price, color]) => Object.freeze({
      id: 'v42-' + category + '-' + suffix,
      category, ko, en, model, price, color,
      condition: price === null ? 'future-boss' : 'coins-dev',
      lock: price === null ? 'disabled' : 'ownership',
      texture:category==='hull'?`v42/hull/hull_${suffix}_${model}_basecolor_1024.png`:undefined,
      preview:category==='hull'?`v42/hull/hull_${suffix}_${model}_basecolor_1024.png`:
        category==='leviathan'?undefined:`v42/${category}/preview_${category}_${suffix}.png`,
      asset:category==='leviathan'?'placeholder:'+category+'/'+suffix:undefined,
    })
  )));
}

const catalog = createCosmeticsCatalog();
const legacy = Object.freeze([
  { id:'steam-hull-1', category:'hull', model:'balloon', ko:'미드나잇 로열', en:'Midnight Royal', texture:'hull-1_midnight-royal_basecolor_2048.png', preview:'preview_hull-1.png', condition:'legacy', lock:'owned', price:0 },
  { id:'steam-hull-2', category:'hull', model:'balloon', ko:'에메랄드 브리즈', en:'Emerald Breeze', texture:'hull-2_emerald-breeze_basecolor_2048.png', preview:'preview_hull-2.png', condition:'legacy', lock:'owned', price:0 },
  { id:'steam-pilot-1', category:'pilot', model:'girl', ko:'루비 · 사파이어', en:'Ruby Sapphire', texture:'pilot-1_ruby-sapphire_basecolor_1024.png', preview:'preview_pilot-1.png', condition:'legacy', lock:'owned', price:0 },
].map(Object.freeze));
const items = [...legacy, ...catalog];
const byId = new Map(items.map(item => [item.id,item]));
const version = 1;

function migrate(snapshot, previous) {
  const data = snapshot.cosmetics;
  if (data?.version > version) throw new Error('Unsupported cosmetics save version');
  const owned = new Set(legacy.map(item => item.id));
  for (const id of Array.isArray(data?.owned) ? data.owned : []) {
    const item = byId.get(id);
    if (item && item.condition !== 'future-boss') owned.add(id);
  }
  const equipped = {};
  const candidates = data?.version === version && data.equipped && typeof data.equipped === 'object'
    ? data.equipped : {hull:previous?.balloon,pilot:previous?.pilot};
  for (const [slot,id] of Object.entries(candidates)) {
    if (owned.has(id) && byId.get(id)?.category === slot) equipped[slot] = id;
  }
  return { ...snapshot, cosmetics: {version, owned:[...owned], equipped} };
}

function compatible(item, loadout) {
  return item.model === '*' || item.model === (item.category === 'pilot' ? loadout.pilot : loadout.hull);
}

function createInventory(adapter) {
  let busy = false;
  const transact = (operation, id, loadout) => {
    if (busy) return 'busy';
    busy = true;
    try {
      const current = adapter.current();
      const next = migrate(current, adapter.legacy());
      const cosmetics = next.cosmetics;
      const item = byId.get(id);
      if (operation === 'buy') {
        if (cosmetics.owned.includes(id)) return 'duplicate';
        if (item?.condition !== 'coins-dev') return 'locked';
        if (!Number.isSafeInteger(next.coins) || next.coins < item.price) return 'insufficient';
        next.coins -= item.price;
        cosmetics.owned.push(id);
      } else if (operation === 'equip') {
        if (!item || !cosmetics.owned.includes(id)) return 'unowned';
        if (!compatible(item, loadout)) return 'incompatible';
        cosmetics.equipped[item.category] = id;
      } else if (operation === 'unequip') {
        if (!item || cosmetics.equipped[item.category] !== id) return 'unowned';
        delete cosmetics.equipped[item.category];
      } else if (operation === 'reset') {
        cosmetics.equipped = {};
      } else if (operation !== 'migrate') {
        return 'invalid';
      }
      if (operation === 'migrate' && JSON.stringify(current.cosmetics) === JSON.stringify(cosmetics)) return 'ok';
      adapter.commit(next);
      return 'ok';
    } catch {
      return 'saveFailed';
    } finally {
      busy = false;
    }
  };
  return {read:()=>migrate(adapter.current(),adapter.legacy()).cosmetics, transact};
}

if (typeof module === 'object' && module.exports) {
  module.exports = {catalog,legacy,migrate,compatible,createInventory};
} else {
  mountSteamCosmetics();
}

function mountSteamCosmetics() {
  const legacyKey = 'balloonBattleSteamCosmetics_v1';
  const backupKey = 'balloonBattleSave_v1_before_cosmetics';
  function oldSelection() {
    try { return JSON.parse(localStorage.getItem(legacyKey)); }
    catch { return null; }
  }
  const inventory = createInventory({
    current:()=>SAVE,
    legacy:oldSelection,
    commit(next) {
      if (!localStorage.getItem(backupKey)) {
        localStorage.setItem(backupKey,JSON.stringify({
          save:localStorage.getItem(SAVE_KEY),
          steamCosmetics:localStorage.getItem(legacyKey),
        }));
      }
      localStorage.setItem(SAVE_KEY,JSON.stringify(next));
      SAVE=next;
      syncCoinDisplay();
    },
  });
  inventory.transact('migrate');
  const t = (ko,en)=>uiLanguage==='en'?en:ko;
  const asset = name => '_steam/cosmetics/' + name;
  const materials = new Map();

  function material(key, make) {
    if (!materials.has(key)) materials.set(key,FlightResources.keep(make()));
    return materials.get(key);
  }

  function currentLook() {
    try { return inventory.read().equipped; }
    catch { return {}; }
  }

  const textures=new Map();
  const textureCopies=new Map();
  const effects=new Set();
  const effectPlane=FlightResources.keep(new THREE.PlaneGeometry(1,1));
  const decorativeOffsets={
    balloon:[-2.5,2,-2.7],pirate:[-2.7,2,-3],chaser:[-2.4,1.5,-3.2],hawk:[-2.4,1.5,-3.2],
    guard:[-3,2,-2.7],turtle:[-3,2,-3],jammer:[-2.7,2.1,-3],alchemist:[-2.7,2.1,-3.2],
  };
  const suffix=item=>item.id.split('-').at(-1);
  function artTexture(name,linear=false,atlas=null) {
    const key=name+'|'+(atlas?.join(',')??'');
    if(textures.has(key))return textures.get(key);
    const configure=tex=>{
      tex.flipY=false;
      tex.encoding=linear?THREE.LinearEncoding:THREE.sRGBEncoding;
    };
    if(atlas){
      const base=artTexture(name,linear);
      const result=new THREE.Texture(base.image);
      configure(result);
      const [columns,rows,index]=atlas;
      result.repeat.set(1/columns,1/rows);
      result.offset.set((index%columns)/columns,1-(Math.floor(index/columns)+1)/rows);
      if(!base.image)textureCopies.get(name)?.push(result);
      else result.needsUpdate=true;
      textures.set(key,result);
      return result;
    }
    const copies=[];
    textureCopies.set(name,copies);
    const tex=new THREE.TextureLoader().load(asset(name),loaded=>{
      for(const copy of copies){
        copy.image=loaded.image;
        copy.needsUpdate=true;
      }
      textureCopies.delete(name);
    });

    configure(tex);
    textures.set(key,tex);
    return tex;
  }
  function effectMaterial(name,atlas=null,soft=false) {
    const key=name+'|'+(atlas?.join(',')??'');
    return material(key,()=>new THREE.SpriteMaterial({map:artTexture(name,false,atlas),
      transparent:true,depthWrite:false,blending:soft?THREE.NormalBlending:THREE.AdditiveBlending}));
  }
  function ribbon(name,soft=false) {
    return new THREE.Mesh(effectPlane,material(name,()=>new THREE.MeshBasicMaterial({
      map:artTexture(name),transparent:true,depthWrite:false,side:THREE.DoubleSide,
      blending:soft?THREE.NormalBlending:THREE.AdditiveBlending,
    })));
  }
  function contains(root) {
    for(let object=root;object;object=object.parent)if(object===scene)return true;
    return false;
  }
  function addTrail(root,item,balloon,showroom) {
    // The hangar deck hides anything at basket height, so the showroom lifts and enlarges the demo.
    if(showroom){const lift=new THREE.Group();lift.position.y=3.8;lift.scale.setScalar(1.7);root.add(lift);root=lift;}
    const name=suffix(item);
    const soft=name==='mist'||name==='rose';
    const band=ribbon(`v42/trail/trail_${name}_ribbon.png`,soft);
    band.rotation.y=Math.PI/2;
    root.add(band);
    const count=IS_TOUCH?4:8;
    const spray=Array.from({length:count},(_,i)=>{
      const sprite=new THREE.Sprite(effectMaterial(`v42/trail/trail_${name}_particles_2x2.png`,[2,2,i%4],soft));
      root.add(sprite);
      return sprite;
    });
    effects.add({root,tick(now){
      const speed=showroom?33:balloon.vel.length();
      const length=.9+Math.min(11,speed*.19);
      band.position.set(0,.5,-3-length/2);
      band.scale.set(length,showroom?1.9:1,1);
      band.visible=speed>3;
      for(const [i,sprite] of spray.entries()){
        const age=(now*.001+i/count)%1;
        sprite.visible=i<Math.min(count,1+Math.floor(speed/5));
        sprite.position.set(Math.sin(i*2+age*4)*age,.6+age*.65,-3-age*length);
        sprite.scale.setScalar((.55+age*.65)*(showroom?1.7:1));
      }
    }});
  }
  let flagSource=null,flagPending=null;
  function addFlag(root,item,balloon,showroom) {
    if(!flagPending){
      flagPending=new Promise(resolve=>{
        new THREE.GLTFLoader().load(asset('v42/banner/banner_flag_common.glb'),
          file=>{flagSource=FlightResources.cache(file.scene);resolve();},undefined,()=>resolve());
      });
    }
    function attach(){
      if(!flagSource||!contains(root))return;
      const flag=flagSource.clone(true);
      const cloth=flag.getObjectByName('Cloth');
      if(!cloth?.isMesh)return;
      // The waving cloth has its own expiry callback.
      cloth.geometry=FlightResources.keep(cloth.geometry.clone());
      const map=`v42/banner/banner_${suffix(item)}_fabric_512x384.png`;
      cloth.material=material(map,()=>new THREE.MeshLambertMaterial({
        map:artTexture(map),side:THREE.DoubleSide,alphaTest:.5,
      }));
      const origin=cloth.geometry.attributes.position.array.slice();
      flag.position.fromArray(decorativeOffsets[balloon.V.model]||decorativeOffsets.balloon);
      flag.scale.setScalar(showroom?1.5:.78);if(showroom)flag.position.y+=1.2;
      root.add(flag);
      effects.add({root,dispose:()=>cloth.geometry.dispose(),tick(now){
        const positions=cloth.geometry.attributes.position;
        for(let i=0;i<positions.count;i++){
          const x=origin[i*3];
          positions.setZ(i,origin[i*3+2]+Math.sin(now*.007-x*3)*Math.abs(x)*.18);
        }
        positions.needsUpdate=true;
      }});
    }
    if(flagSource)attach();
    else void flagPending.then(attach);
  }
  function addShell(root,item) {
    const name=suffix(item);
    const core=new THREE.Sprite(effectMaterial(`v42/shell/shell_${name}_core_256.png`));
    core.scale.setScalar(2);
    const tail=ribbon(`v42/shell/shell_${name}_trail_256x64.png`);
    tail.position.z=-1.4;
    tail.scale.set(2.8,.65,1);
    tail.rotation.y=Math.PI/2;
    root.add(core,tail);
  }
  function shellImpact(position,item) {
    const started=performance.now();
    const name=`v42/shell/shell_${suffix(item)}_impact_8f_4x2.png`;
    const root=new THREE.Sprite(effectMaterial(name,[4,2,0]));
    root.position.copy(position);
    root.scale.setScalar(5.2);
    scene.add(root);
    effects.add({root,tick(now){
      const frame=Math.floor((now-started)*24/1000);
      if(frame>=8)scene.remove(root);
      else root.material=effectMaterial(name,[4,2,Math.max(0,frame)]);
    }});
  }

  function applyOutfit(balloon, equipped=currentLook(), decoration=balloon?.mesh, showroom=false) {
    if (!balloon?.isPlayer) return;
    const loadout={hull:balloon.V.model,pilot:PILOTS[balloon.pilotKey]?.model};
    for (const [slot,root] of [['hull',balloon.body],['pilot',balloon.pilot?.children[0]]]) {
      const item=byId.get(equipped[slot]);
      if (!root || !item?.texture || !compatible(item,loadout)) continue;
      const mat=material(item.id,()=>litMat(artTexture(item.texture,true)));
      root.traverse(mesh=>{ if(mesh.isMesh) mesh.material=mat; });
    }
    const flag=byId.get(equipped.banner);
    const trail=byId.get(equipped.trail);
    const root=new THREE.Group();
    root.name='cosmetic-effects';
    if(flag||trail)decoration.add(root);
    if(flag)addFlag(root,flag,balloon,showroom);
    if(trail)addTrail(root,trail,balloon,showroom);
  }
  const renderPreview=buildPreview;
  buildPreview=function() {
    renderPreview.apply(this,arguments);
    applyOutfit(preview);
  };
  for (const wrap of [
    [startGame,fn=>{startGame=fn;}],
    [netStartMatch,fn=>{netStartMatch=fn;}],
  ]) {
    const [original,assign]=wrap;
    assign(function() {
      const previous=player;
      original.apply(this,arguments);
      if(player!==previous) applyOutfit(player);
    });
  }
  const normalFire=fire;
  fire=function(owner,weapon,target,special,extra) {
    const index=projs.length;
    normalFire.apply(this,arguments);
    if (owner!==player||weapon!=='cannon'||special||projs.length===index) return;
    const shell=byId.get(currentLook().shell);
    if(!shell)return;
    const projectile=projs[index];
    projectile.cosmeticShell=shell;
    projectile.mesh.material=material('cosmetics-hidden-shell',()=>new THREE.MeshBasicMaterial({visible:false}));
    addShell(projectile.mesh,shell);
    effects.add({root:projectile.mesh,tick(){
      projectile.mesh.lookAt(projectile.mesh.position.clone().add(projectile.vel));
    }});
  };
  const normalImpact=impact;
  impact=function(projectile) {
    normalImpact.apply(this,arguments);
    if(projectile.cosmeticShell)shellImpact(projectile.pos,projectile.cosmeticShell);
  };

  const label = document.createElement('button');
  label.type='button';
  label.className='lbIco';
  label.id='steamCosmetics';
  $('lbRight').append(label);
  const dialog=document.createElement('dialog');
  dialog.id='steamCosmeticsPanel';
  dialog.setAttribute('aria-labelledby','steamCosmeticsTitle');
  const style=document.createElement('style');
  style.textContent=`
    #steamCosmeticsPanel{width:min(1460px,96vw);height:min(880px,94dvh);max-width:none;max-height:none;padding:0;border:1px solid #d5ad73;border-radius:20px;background:transparent;color:#fff1da;overflow:hidden;background:none}
    #steamCosmeticsPanel::backdrop{background:rgba(14,10,19,.12);backdrop-filter:none}
    body:has(#steamCosmeticsPanel[open]) #lobby{visibility:hidden}
    #steamCosmeticsPanel[open]{display:grid;grid-template-columns:minmax(0,1fr) minmax(320px,37%);grid-template-rows:auto minmax(0,1fr)}
    .hangar-header{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 16px;background:#241a26}
    .hangar-header h2{margin:0;font-size:clamp(16px,2.5vw,28px)}
    #hangarView{position:relative;touch-action:none;min-height:0;outline-offset:-4px}
    .hangar-view-tools{position:absolute;left:8px;right:8px;bottom:8px;display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:5px;background:#241a26e8;border-radius:10px}
    #hangarModelStatus{position:absolute;top:12px;left:12px;background:#241a26e8;padding:5px 10px;border-radius:8px}
    #hangarModelStatus:empty{display:none}
    .hangar-inventory{display:flex;flex-direction:column;min-height:0;padding:10px;background:#251a28}
    .hangar-loadout,.hangar-actions,.hangar-tabs{display:flex;flex-wrap:wrap;gap:4px}
    .hangar-loadout select{min-width:0;max-width:100%;color:#281923;background:#fff0d5;border-radius:8px;padding:4px}
    .hangar-tabs{margin:5px 0}
    .hangar-tabs [aria-selected=true]{background:#ffd695;color:#432a22}
    .hangar-list{overflow:auto;min-height:0;overscroll-behavior:contain}
    .hangar-row{display:grid;grid-template-columns:38px minmax(0,1fr);gap:6px;padding:6px;margin:3px 0;border:1px solid #745942;border-radius:8px;background:#372a36}
    .hangar-swatch{width:34px;height:34px;border:1px solid #e1c290;border-radius:7px}
    .hangar-row small{display:block}
    .hangar-inventory p{margin:3px 0}
    #steamCosmeticsPanel .chip{padding:4px 8px;font-size:13px;line-height:1.25}
    #steamCosmeticsPanel > .big{position:absolute;top:5px;right:8px;width:auto;padding:3px 10px;font-size:14px;margin:0}
    .hangar-header{padding-right:90px}
    @media(max-width:740px) and (orientation:portrait){
      #lbTop{z-index:2}
      #lbPilot{top:110px}
      #steamCosmeticsPanel[open]{grid-template-columns:1fr;grid-template-rows:auto minmax(0,34%) minmax(0,1fr)}
      .hangar-inventory{padding:5px}
    }
    @media(max-height:510px) and (orientation:landscape){
      #steamCosmeticsPanel[open]{grid-template-columns:minmax(0,1fr) minmax(300px,48%)}
      .hangar-inventory{padding:4px}
    }
  `;
  document.head.append(style);
  document.body.append(dialog);

  function add(tag,text,parent) {
    const el=document.createElement(tag);
    el.textContent=text;
    parent.append(el);
    return el;
  }
  function action(text,parent,fn) {
    const el=add('button',text,parent);
    el.type='button';
    el.className='chip';
    el.onclick=fn;
    return el;
  }
  const header=add('header','',dialog);
  header.className='hangar-header';
  const title=add('h2','',header);
  title.id='steamCosmeticsTitle';
  const coins=add('span','',header);
  const close=action('',dialog,()=>dialog.close());
  close.className='big alt';
  const view=add('section','',dialog);
  view.id='hangarView';
  view.tabIndex=0;
  const modelStatus=add('div','',view);
  modelStatus.id='hangarModelStatus';
  modelStatus.setAttribute('role','status');
  const viewTools=add('div','',view);
  viewTools.className='hangar-view-tools';
  const resetCamera=action('',viewTools,resetView);
  resetCamera.id='hangarResetView';
  const zoomOut=action('−',viewTools,()=>zoom(1.15));
  const zoomIn=action('+',viewTools,()=>zoom(1/1.15));
  const resetTrial=action('',viewTools,clearTrial);
  resetTrial.id='hangarResetTrial';
  const panel=add('section','',dialog);
  panel.className='hangar-inventory';
  const loadouts=add('div','',panel);
  loadouts.className='hangar-loadout';
  const hullSelect=add('select','',loadouts);
  hullSelect.id='hangarHull';
  const pilotSelect=add('select','',loadouts);
  pilotSelect.id='hangarPilot';
  const tabs=add('div','',panel);
  tabs.className='hangar-tabs';
  tabs.setAttribute('role','tablist');
  const progress=add('p','',panel);
  progress.id='hangarProgress';
  const reset=action('',panel,()=>change('reset'));
  reset.id='cosmeticReset';
  const status=add('p','',panel);
  status.id='hangarTransactionStatus';
  status.setAttribute('role','status');
  const confirmPurchase=add('div','',panel);
  confirmPurchase.hidden=true;
  const list=add('div','',panel);
  list.className='hangar-list';
  list.id='hangarItems';
  list.setAttribute('role','tabpanel');

  const categories={
    hull:['기체 스킨','Hull skins'],pilot:['조종사','Pilots'],trail:['비행 궤적','Flight trails'],
    banner:['깃발·엠블럼','Flags and emblems'],shell:['포탄 효과','Shell effects'],leviathan:['리바이어던','Leviathan'],
  };
  const messages={
    ok:['저장했습니다.','Saved.'],
    insufficient:['코인이 부족합니다.','Not enough coins.'],
    duplicate:['이미 보유 중입니다.','Already owned.'],
    incompatible:['이 기체에는 장착할 수 없습니다.','Incompatible with this loadout.'],
    saveFailed:['저장에 실패했습니다. 기존 상태를 유지했습니다.','Could not save. Your previous state was kept.'],
  };
  const hulls=Object.entries(VARIANTS).flatMap(([type,variants])=>variants.map(variant=>({type,...variant})));
  const showroomCamera=new THREE.PerspectiveCamera(38,1,.1,2500);
  const pointers=new Map();
  const trials={};
  let category='hull';
  let hull=null,pilotKey=null,model=null,modelStamp=null;
  let defaults=[],decorations=null,shellSample=null;
  let yaw=0,pitch=.13,distance=1,fit=32,targetY=7;
  let shellHit=null,shellHitName='',demoHeading=0;
  let savedPreview=null,savedPreviewVisibility=true;
  let purchase=null;

  function resetView() {
    yaw=0;
    pitch=.13;
    distance=1;
  }
  function focusPreview(slot) {
    const side=demoHeading+Math.PI/2;
    if(slot==='trail'){yaw=side;pitch=.2;distance=1.35;}
    else if(slot==='shell'){yaw=side;pitch=.16;distance=1.7;}
    else if(slot==='banner'){
      const o=decorativeOffsets[hull?.model]||decorativeOffsets.balloon;
      yaw=demoHeading-Math.atan2(o[0],o[2]);pitch=.24;distance=.8;
    }
  }
  function zoom(factor) {
    distance=clamp(distance*factor,.65,2);
  }
  // Preserve the user's view across any number of automatic preview angles.
  let priorView=null;
  function restoreView(){
    if(priorView)[yaw,pitch,distance]=priorView;
    priorView=null;
  }
  function clearTrial() {
    restoreView();
    for(const slot of Object.keys(trials))delete trials[slot];
    updateOutfit();
    render();
  }
  function releaseModel() {
    if(!model)return;
    model.dispose();
    model=null;
    modelStamp=null;
    defaults=[];
    decorations=null;
    shellSample=null;
    shellHit=null;
  }
  function updateOutfit() {
    if(!model)return;
    for(const [mesh,original] of defaults)mesh.material=original;
    while(decorations.children.length)decorations.remove(decorations.children[0]);
    const look={...currentLook(),...trials};
    applyOutfit(model,look,decorations,true);
    const shell=byId.get(look.shell);
    shellSample=null;shellHit=null;
    if(shell){
      shellSample=new THREE.Group();
      addShell(shellSample,shell);
      shellSample.scale.setScalar(2.6);
      decorations.add(shellSample);
      shellHitName=`v42/shell/shell_${suffix(shell)}_impact_8f_4x2.png`;
      shellHit=new THREE.Sprite(effectMaterial(shellHitName,[4,2,0]));
      shellHit.scale.setScalar(10);
      shellHit.visible=false;
      decorations.add(shellHit);
    }
  }
  function ensureModel() {
    const pilotModel=PILOTS[pilotKey]?.model;
    const stamp=hull.model+'/'+pilotModel;
    if(modelStamp===stamp)return;
    if(!MODELS[hull.model]||!MODELS[pilotModel]){
      releaseModel();
      modelStatus.textContent=MODEL_TOTAL>0&&MODEL_DONE>=MODEL_TOTAL
        ?t('모델을 불러오지 못했습니다. 다른 기체를 선택하거나 다시 실행하세요.','Model unavailable. Select another craft or restart the game.')
        :t('기체와 조종사를 불러오는 중…','Loading craft and pilot…');
      return;
    }
    modelStatus.textContent='';
    releaseModel();
    model=new Balloon({name:'preview',pilotKey,typeKey:hull.type,variant:hull.id,
      pal:palById(TYPES[hull.type].pal),emb:settings.emb,isPlayer:true,pos:PREVIEW_POS.clone(),yaw:0});
    model.mesh.name='steam-hangar-showroom';
    model.mesh.traverse(node=>{if(node.isMesh)defaults.push([node,node.material]);});
    decorations=new THREE.Group();
    model.mesh.add(decorations);
    const bounds=new THREE.Box3().setFromObject(model.mesh);
    const size=bounds.getSize(new V3());
    targetY=bounds.getCenter(new V3()).y;
    fit=Math.max(18,Math.max(size.x,size.y,size.z)*1.75);
    modelStamp=stamp;
    updateOutfit();
  }
  function selectLoadout() {
    hull=hulls.find(item=>item.id===hullSelect.value);
    pilotKey=pilotSelect.value;
    purchase=null;
    clearTrial();
    resetView();
    ensureModel();
  }
  hullSelect.onchange=pilotSelect.onchange=selectLoadout;
  function clearPointers() {
    for(const id of pointers.keys())if(view.hasPointerCapture(id))view.releasePointerCapture(id);
    pointers.clear();
  }
  function separation() {
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  view.onpointerdown=event=>{
    if(event.target.closest('button')||pointers.size===2||event.button!==0)return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    view.setPointerCapture(event.pointerId);
  };
  view.onpointermove=event=>{
    const previous=pointers.get(event.pointerId);
    if(!previous)return;
    const before=pointers.size===2?separation():0;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(before>0)zoom(before/Math.max(5,separation()));
    else{
      yaw=(yaw+(event.clientX-previous.x)*.014)%(Math.PI*2);
      pitch=clamp(pitch+(event.clientY-previous.y)*.006,-.18,.55);
    }
  };
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=event=>pointers.delete(event.pointerId);
  view.addEventListener('wheel',event=>{
    event.preventDefault();
    zoom(Math.exp(clamp(event.deltaY,-240,240)*.002));
  },{passive:false});
  view.onkeydown=event=>{
    const keys={ArrowLeft:()=>{yaw-=.16;},ArrowRight:()=>{yaw+=.16;},
      ArrowUp:()=>zoom(1/1.12),ArrowDown:()=>zoom(1.12),Home:resetView};
    if(event.target!==view||!keys[event.key])return;
    event.preventDefault();
    event.stopPropagation();
    keys[event.key]();
  };
  const normalRender=renderer.render.bind(renderer);
  renderer.render=function(world,viewCamera) {
    if(world!==scene||viewCamera!==camera)return normalRender(world,viewCamera);
    const now=performance.now();
    for(const effect of effects){
      if(contains(effect.root))effect.tick(now);
      if(!contains(effect.root)){effect.dispose?.();effects.delete(effect);}
    }
    if(!dialog.open)return normalRender(world,viewCamera);
    ensureModel();
    // Reuse the game canvas, world and lighting. The view offset puts the optical center
    // inside the transparent panel while the inventory masks the rest of the canvas.
    const box=view.getBoundingClientRect();
    const width=window.innerWidth,height=window.innerHeight;
    showroomCamera.aspect=width/height;
    const viewportScale=Math.max(height/Math.max(box.height,1),height/Math.max(box.width,1));
    showroomCamera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(19))*viewportScale));
    showroomCamera.setViewOffset(width,height,(width-box.width)/2-box.left,(height-box.height)/2-box.top,width,height);
    const radius=fit*distance;
    const heading=HG.base+.48;
    showroomCamera.near=Math.max(.1,radius*.24);
    showroomCamera.updateProjectionMatrix();
    showroomCamera.position.set(PREVIEW_POS.x+Math.sin(heading)*radius*Math.cos(pitch),
      targetY+Math.sin(pitch)*radius,PREVIEW_POS.z+Math.cos(heading)*radius*Math.cos(pitch));
    showroomCamera.lookAt(PREVIEW_POS.x,targetY,PREVIEW_POS.z);
    if(model)model.mesh.rotation.y=yaw;
    demoHeading=heading;
    if(shellSample){
      // 1.7 s loop: fire from the bow, fly, burst, short pause.
      const phase=(now%1700)/1700,fly=Math.min(1,phase/.5);
      shellSample.visible=phase<.5;
      shellSample.position.set(0,4.6,4+fly*11);
      if(shellHit){
        const frame=Math.floor((phase-.5)*1.7*24);
        shellHit.visible=frame>=0&&frame<8;
        shellHit.position.set(0,4.6,15);
        if(shellHit.visible)shellHit.material=effectMaterial(shellHitName,[4,2,frame]);
      }
    }
    if(preview!==savedPreview){
      savedPreview=preview;
      savedPreviewVisibility=preview?.mesh.visible??true;
    }
    if(preview)preview.mesh.visible=false;
    return normalRender(world,showroomCamera);
  };

  function change(op,id) {
    const outcome=inventory.transact(op,id,{hull:hull.model,pilot:PILOTS[pilotKey]?.model});
    if(outcome==='ok'){
      if(op==='reset')for(const slot of Object.keys(trials))delete trials[slot];
      else if(op!=='buy')delete trials[byId.get(id).category];
      if(!Object.keys(trials).length)restoreView();
      buildPreview();
      updateOutfit();
    }
    purchase=null;
    status.textContent=t(...(messages[outcome]||messages.saveFailed));
    render(id);
  }
  function render(focusId) {
    title.textContent=t('왕립 격납고 외형','Royal Hangar Cosmetics');
    coins.textContent=t('보유 코인 ','Coins ')+SAVE.coins;
    close.textContent=t('닫기','Close');
    reset.textContent=t('기본 외형 복원','Restore defaults');
    resetCamera.textContent=t('시점 초기화','Reset view');
    resetTrial.textContent=t('미리보기 취소','Clear preview');
    resetTrial.disabled=!Object.keys(trials).length;
    view.setAttribute('aria-label',t('기체 3D 미리보기','3D craft preview'));
    zoomOut.setAttribute('aria-label',t('축소','Zoom out'));
    zoomIn.setAttribute('aria-label',t('확대','Zoom in'));
    hullSelect.setAttribute('aria-label',t('미리 볼 기체','Preview craft'));
    pilotSelect.setAttribute('aria-label',t('미리 볼 조종사','Preview pilot'));
    tabs.replaceChildren();
    for(const [id,labelText] of Object.entries(categories)){
      const button=action(t(...labelText),tabs,()=>{
        category=id;purchase=null;list.scrollTop=0;render();
        tabs.querySelector('[aria-selected=true]').focus();
      });
      button.dataset.category=id;
      button.setAttribute('role','tab');
      button.setAttribute('aria-controls','hangarItems');
      button.setAttribute('aria-selected',String(category===id));
    }
    let data;
    try { data=inventory.read(); }
    catch { reset.disabled=true;status.textContent=t(...messages.saveFailed);return; }
    reset.disabled=false;
    const collection=items.filter(item=>item.category===category);
    progress.textContent=t('수집 ','Collected ')+collection.filter(item=>data.owned.includes(item.id)).length+' / '+collection.length;
    const scroll=list.scrollTop;
    list.replaceChildren();
    const loadout={hull:hull.model,pilot:PILOTS[pilotKey]?.model};
    for(const item of collection){
      const row=add('article','',list);
      row.className='hangar-row';
      row.dataset.cosmetic=item.id;
      const image=add(item.preview?'img':'span','',row);
      image.className='hangar-swatch';
      if(item.preview){image.src=asset(item.preview);image.alt='';}
      else image.style.background='#'+item.color.toString(16).padStart(6,'0');
      const info=add('div','',row);
      add('strong',t(item.ko,item.en),info);
      const active=data.equipped[item.category]===item.id;
      const owned=data.owned.includes(item.id);
      const fits=compatible(item,loadout);
      const locked=item.condition==='future-boss';
      add('small',locked?t('잠김 · 향후 보스 보상','Locked · future boss reward'):
        active?t('장착 중','Equipped'):owned?t('보유 중','Owned'):item.price+' 🪙',info);
      if(item.category==='shell')add('small',t('외형 전용','Visual only'),info);
      if(item.asset)add('small',t('개발용 임시 외형','Development placeholder'),info);
      {const owner=item.category==='hull'?hulls.find(h=>h.model===item.model):null;
      const ownerName=owner?BalloonI18n.entityName(uiLanguage,'variant',owner.id,owner.name):'';
      add('small',owner?(fits?t('🎈 '+ownerName+' 전용 · 지금 기체','🎈 For '+ownerName+' · current craft'):t('🎈 '+ownerName+' 전용 · 위에서 기체를 바꾸면 미리보기','🎈 For '+ownerName+' · switch craft above to preview')):
        fits?t('현재 기체에 호환','Compatible with selection'):t('현재 기체에 비호환','Incompatible with selection'),info);}
      if(locked)continue;
      const actions=add('div','',info);
      actions.className='hangar-actions';
      const previewButton=action(t('미리보기','Preview'),actions,()=>{
        priorView??=[yaw,pitch,distance];
        trials[item.category]=item.id;
        purchase=null;
        focusPreview(item.category);
        updateOutfit();
        render(item.id);
      });
      previewButton.dataset.preview=item.id;
      previewButton.disabled=!fits;
      previewButton.setAttribute('aria-pressed',String(trials[item.category]===item.id));
      const op=active?'unequip':owned?'equip':'buy';
      const text=active?t('해제','Unequip'):owned?t('장착','Equip'):t('시험 구매','Test buy');
      const button=action(text,actions,()=>{
        if(op!=='buy')return change(op,item.id);
        if(purchase)return;
        if(SAVE.coins<item.price){status.textContent=t(...messages.insufficient);return;}
        purchase=item;
        render();
        confirmPurchase.querySelector('button').focus();
      });
      button.dataset.slot=item.id;
      button.setAttribute('aria-pressed',String(active));
      button.setAttribute('aria-label',t(item.ko,item.en)+' · '+text);
      button.disabled=owned&&!active&&!fits;
      if(focusId===item.id&&!button.disabled)button.focus({preventScroll:true});
    }
    list.scrollTop=scroll;
    confirmPurchase.replaceChildren();
    confirmPurchase.hidden=!purchase;
    if(purchase){
      const item=purchase;
      add('p',t(item.ko,item.en)+' · '+item.price+' 🪙',confirmPurchase);
      const accept=action(t('구매 확인','Confirm purchase'),confirmPurchase,()=>{
        if(purchase!==item)return;
        purchase=null;
        change('buy',item.id);
      });
      accept.id='hangarConfirmPurchase';
      action(t('취소','Cancel'),confirmPurchase,()=>{purchase=null;render(item.id);});
    }
  }
  label.onclick=()=>{
    if(state!=='menu'||NET.on||dialog.open)return;
    hull=hulls.find(item=>item.id===selVar(settings.type).id);
    pilotKey=settings.pilot;
    hullSelect.replaceChildren(...hulls.map(item=>new Option(
      BalloonI18n.entityName(uiLanguage,'variant',item.id,item.name),item.id)));
    pilotSelect.replaceChildren(...Object.entries(PILOTS).map(([id,item])=>new Option(
      BalloonI18n.entityName(uiLanguage,'pilot',id,item.name),id)));
    hullSelect.value=hull.id;
    pilotSelect.value=pilotKey;
    category='hull';
    status.textContent='';
    resetView();
    render();
    dialog.showModal();
    ensureModel();
  };
  dialog.addEventListener('close',()=>{
    clearPointers();
    releaseModel();
    priorView=null;
    for(const slot of Object.keys(trials))delete trials[slot];
    purchase=null;
    if(savedPreview)savedPreview.mesh.visible=savedPreviewVisibility;
    if(preview&&preview!==savedPreview)preview.mesh.visible=true;
    savedPreview=null;
  });
  const normalLanguage=applyLanguage;
  applyLanguage=function() {
    normalLanguage.apply(this,arguments);
    label.textContent=t('🎨 외형','🎨 Cosmetics');
    if(dialog.open)render();
  };
  label.textContent=t('🎨 외형','🎨 Cosmetics');
  if(preview)buildPreview();
}
