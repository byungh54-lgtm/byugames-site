/* ByuGames 열기구 배틀 — v4.3 「하늘 마을 이야기」 테스트: 손그림 코지 섬 (Blender 제작 GLB)
   makeIsland 끝에서 CozyIslands.decorate(g, r, collide, deco, mapId) 호출.
   모델이 있으면 기존 섬 장식을 숨기고 코지 섬으로 바꾼다. 충돌·게임 규칙(islands 배열)은 그대로.
   ?no-cozy 를 붙이면 꺼진다. 파일이 없거나 실패하면 기존 섬이 그대로 보인다. */
window.CozyIslands = (() => {
  const CFG = {
    night: { file:'cozy_night.glb' },
    ice: { file:'cozy_pengki.glb' },
    storm: { file:'cozy_coral.glb' },
    gear: { file:'cozy_toto.glb' },
    sunset: { file:'cozy_bolt.glb' },
    volcano: { file:'cozy_piko.glb' },
    sky: { file: 'cozy_kingdom.glb' },
    bloom: { file: 'cozy_garden.glb' }
  };
  const off = new URLSearchParams(location.search).has('no-cozy');
  const cache = {};
  function srgb(c) { return c.clone().convertLinearToSRGB(); }
  const OUTLINE = (() => { const m = new THREE.MeshBasicMaterial({ color: 0x9a7460, side: THREE.BackSide }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.04;'); }; return m; })();
  function toGame(root,id) {
    const made = new Map(), outlines = [];
    root.traverse(o => {
      if (!o.isMesh) return;
      const s = o.material;
      if (!made.has(s)) {
        let map = s.map || null;
        if (map) { map.encoding = THREE.LinearEncoding; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; map.needsUpdate = true; }
        const color = map ? (/grass/.test(s.name) ? new THREE.Color(.66, .7, .62) : new THREE.Color(.8, .78, .76)) : srgb(s.color).multiplyScalar(.86);
        const em = (s.emissive && (s.emissive.r + s.emissive.g + s.emissive.b) > 0) ? srgb(s.emissive).multiplyScalar(.75) : new THREE.Color(0);
        if(id==='ice'){
          if (/^(snow|ice|lake)/.test(s.name)) color.copy(srgb(s.color)).multiplyScalar(/^snow/.test(s.name)?.97:.92);
          else if (/^rocki/.test(s.name)) color.setRGB(1.0,1.12,1.4);
          if (/^wini/.test(s.name)) em.multiplyScalar(1.4);
        }
        if(id==='volcano'){ color.multiplyScalar(1.5); em.add(new THREE.Color(.10,.05,.04)); if (/^(lava|or\d|fl\d|spring)/.test(s.name)) em.multiplyScalar(1.4); }
        if(id==='gear'){ color.multiplyScalar(1.4); em.add(new THREE.Color(.09,.07,.05)); }
        if(id==='storm'){ if (/grass/.test(s.name)) color.setRGB(.62,.57,.58); else color.multiplyScalar(1.45); em.add(new THREE.Color(.07,.08,.1)); }
        if(id==='night'){
          if (/^(winn|lant|golde|cry|cball|starf|page)/.test(s.name)) em.multiplyScalar(1.45);
          else if (map) color.multiplyScalar(.83);
        }
        // Soften the near-black soil rim and unlit undersides that read as black edges.
        if (/^soil/.test(s.name)) { color.multiplyScalar(1.45); em.add(new THREE.Color(.09,.06,.05)); }
        if (id==='night' && /^(rock|soil)/.test(s.name)) em.add(new THREE.Color(.07,.07,.16));
        const opt = { color, map, emissive: em };
        const m = new THREE.MeshLambertMaterial(opt);
        m.name = 'cozy-' + s.name; made.set(s, m);
      }
      o.material = made.get(s);
      o.castShadow = false; o.receiveShadow = true;
      if (id === 'night' || id === 'ice' || ((id === 'storm' || id === 'gear' || id === 'sunset' || id === 'volcano') && IS_TOUCH)) return;
      if (id === 'bloom' && (IS_TOUCH || !/^(roof|pinktrim|plaster|wood)/.test(s.name))) return;
      if (!/^(f\d|path|fence|gold|win|glass|spark|lf\d|coin|crest|fg\d)/.test(s.name)) outlines.push(o);
    });
    for (const o of outlines) { const e = new THREE.Mesh(o.geometry, OUTLINE); e.name = 'cozy-outline'; e.castShadow = e.receiveShadow = false; o.add(e); }
    for (const s of made.keys()) s.dispose();
  }
  // Collision uses the authored turf, rim and underside. No collision on props,
  // outlines or distant villages. Share triangles between copies of a variant.
  const terrainCache = new WeakMap();
  function terrain(src,model) {
    if (!terrainCache.has(src)) {
      const faces=[], box=new THREE.Box3();
      src.traverse(o=>{
        if (!o.isMesh || !/^cozy-(rock|rocki|soil|grass|snow|sand|redsand|ash|basalt)$/.test(o.material.name)) return;
        const {index,attributes:{position}}=o.geometry;
        const vertex=i=>new THREE.Vector3().fromBufferAttribute(position,index?index.getX(i):i);
        for(let i=0;i<(index?index.count:position.count);i+=3){
          const f=new THREE.Triangle(vertex(i),vertex(i+1),vertex(i+2));
          if(f.getArea()<1e-9)continue;
          box.expandByPoint(f.a).expandByPoint(f.b).expandByPoint(f.c);
          faces.push(f);
        }
      });
      terrainCache.set(src,{faces,box});
    }
    const {faces,box}=terrainCache.get(src);
    if(!faces.length)return null;
    const inverse=model.matrixWorld.clone().invert(), scale=model.scale.x;
    const bounds=box.clone().applyMatrix4(model.matrixWorld);
    const p=new THREE.Vector3(), q=p.clone(), near=p.clone(), normal=p.clone();
    const ray=new THREE.Ray(), hit=p.clone(), pathBox=new THREE.Box3();
    function cast(origin,dir,limit){
      ray.set(origin,dir);
      let best=Infinity;
      for(const f of faces){
        if(ray.intersectTriangle(f.a,f.b,f.c,false,hit)){
          const d=hit.distanceToSquared(origin);
          if(d<best)best=d;
        }
      }
      return best<=limit*limit ? Math.sqrt(best) : Infinity;
    }
    function distance(from,to){
      pathBox.makeEmpty().expandByPoint(from).expandByPoint(to);
      if(!pathBox.intersectsBox(bounds))return Infinity;
      p.copy(from).applyMatrix4(inverse);
      q.copy(to).applyMatrix4(inverse).sub(p);
      const length=q.length();
      return cast(p,q.normalize(),length)*scale;
    }
    function resolve(b) {
      const radius=7.5/scale;
      p.copy(b.pos);p.y+=6;
      if(bounds.distanceToPoint(p)>7.5)return;
      p.applyMatrix4(inverse);
      // A newly loaded island may already contain a craft. Choose the nearest
      // surface and push outward, including when approaching from below.
      for(let pass=0;pass<3;pass++){
        let best=Infinity,face;
        for(const f of faces){
          f.closestPointToPoint(p,q);
          const d=q.distanceToSquared(p);
          if(d<best){best=d;near.copy(q);face=f;}
        }
        const inside=box.containsPoint(p)
          && isFinite(cast(p,q.set(0,1,0),Infinity))
          && isFinite(cast(p,q.set(0,-1,0),Infinity));
        const d=Math.sqrt(best);
        if(!inside && d>=radius-1e-6)break;
        if(d>1e-7)normal.subVectors(p,near).multiplyScalar((inside?-1:1)/d);
        else face.getNormal(normal);
        p.copy(near).addScaledVector(normal,radius);
        b.pos.copy(p).applyMatrix4(model.matrixWorld);b.pos.y-=6;
        normal.transformDirection(model.matrixWorld);
        const vn=b.vel.dot(normal);
        if(vn<0)b.vel.addScaledVector(normal,-vn*1.3);
      }
    }
    return {distance,resolve,bounds};
  }
  function load(id) {
    if (cache[id]) return cache[id];
    cache[id] = new Promise(resolve => {
      // GLTFLoader can finish a scene even after one of its images fails.
      const manager = new THREE.LoadingManager();
      let broken = false;
      manager.onError = () => { broken = true; };
      new THREE.GLTFLoader(manager).load('assets/cozy/' + CFG[id].file, g => {
        try {
          const v = {};
          g.scene.traverse(o => {
            if (/^V\d+$/.test(o.name) && o.getObjectByProperty('isMesh',true)) v[o.name] = o;
          });
          if (broken || !v.V0) return resolve(null);
          if (id === 'bloom' || id === 'night' || id === 'ice' || id === 'storm' || id === 'gear' || id === 'sunset' || id === 'volcano') {
            const valid = o => Number.isFinite(o.userData.R) && o.userData.R > 0;
            if (!Object.values(v).every(valid)) return resolve(null);
            v.islands = Object.keys(v).filter(k => k !== 'V0').sort();
            if (!v.islands.length) return resolve(null);
          }
          toGame(g.scene,id);
          FlightResources.cache(g.scene);
          resolve(v);
        } catch (_) { resolve(null); }
      }, undefined, () => resolve(null));
    }).catch(() => null);
    return cache[id];
  }
  function pick(list, g) { const h = Math.abs(Math.floor(g.position.x * 7.13 + g.position.z * 3.71 + g.position.y)); return list[h % list.length]; }
  function decorate(g, r, collide, deco, id, island) {
    if (off || !CFG[id] || typeof THREE === 'undefined' || !THREE.GLTFLoader) return;
    load(id).then(v => {
      if (!v || !g.parent || curMap !== id) return;
      const key = v.islands ? pick(v.islands,g) : deco === 'castle' ? 'V0' : collide ? pick(['V6', 'V7', 'V8', 'V1', 'V2', 'V5', 'V6', 'V8'], g) : pick(['V6', 'V8', 'V2'], g);
      const src = v[key]; if (!src) return;
      const R = (src.userData && src.userData.R) || 8;
      for (const c of g.children) c.visible = false;
      const m = src.clone(true);
      // Same center, deck height and footprint as makeIsland's collision data.
      const radius = v.islands && collide ? r * .9 : r;
      m.scale.setScalar(radius / R); m.position.set(0, r * .14, 0);
      if (id === 'bloom' && collide) m.userData.gardenRadius = radius;
      m.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); });
      g.add(m); g.updateMatrixWorld(true);
      if(island && v.islands)island.surface=terrain(src,m);
    });
  }
  // 손그림 뭉게구름: 각진 구름·바다 위 납작한 구름을 둥글고 부드러운 구름으로 교체 (Blender cloud() 모양과 같은 배치)
  let CG = null, CM = null, gardenCloud = null, blossom = null;
  function gardenParticles() {
    if (!blossom) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      const ctx = canvas.getContext('2d');
      ctx.translate(24,24);
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 5; i++) {
        ctx.rotate(2*Math.PI/5);
        ctx.beginPath(); ctx.ellipse(0,10,6,11,0,0,2*Math.PI); ctx.fill();
      }
      blossom = new THREE.CanvasTexture(canvas);
    }
    if (SCENERY.snow) {
      const m = SCENERY.snow.material;
      m.map = FlightResources.keep(blossom); m.size = 2.5; m.needsUpdate = true;
    }
  }
  function puffCluster(s, n, seed) {
    let t = seed * 9301 + 49297; const rnd = () => { t = (t * 9301 + 49297) % 233280; return t / 233280; };
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(curMap === 'bloom' ? gardenCloud : CG, CM); const r = s * (.45 + rnd() * .4);
      m.scale.set(r, r * .72, r); m.position.set((rnd() * 3.4 - 1.7) * s, (rnd() * .7 - .15) * s, (rnd() * 1.2 - .6) * s);
      m.castShadow = false; m.receiveShadow = false; g.add(m);
    }
    return g;
  }
  // A broken collar of small puffs beneath each garden, batched across islands.
  function gardenMist(world) {
    const perIsland = 11;
    const mesh = new THREE.InstancedMesh(gardenCloud,CM,islands.length*perIsland);
    const pose = new THREE.Object3D();
    islands.forEach(({c,r},i)=>{
      for (let j=0;j<perIsland;j++) {
        const a = j*2*Math.PI/perIsland+i, size = .30+.10*Math.sin(4*a);
        pose.position.set(c.x+Math.cos(a)*r*.88,c.y-r*(.45+.09*Math.cos(3*a)),c.z+Math.sin(a)*r*.88);
        pose.scale.set(r*size*1.5,r*size*.68,r*size);
        pose.rotation.y=-a+Math.PI/2; pose.updateMatrix();
        mesh.setMatrixAt(i*perIsland+j,pose.matrix);
      }
    });
    mesh.frustumCulled=false;
    mesh.name='garden-mist';
    world.add(mesh);
  }
  function cozyClouds(world) {
    if (typeof SPH === 'undefined') return;
    if (!CG) { CG = new THREE.SphereGeometry(1, 20, 14); CM = new THREE.MeshLambertMaterial({ color: 0xfffaf6, emissive: 0x4a4658 }); CM.name = 'cozy-cloud'; }
    FlightResources.keep(CG); FlightResources.keep(CM);
    if (curMap === 'bloom' && !gardenCloud) gardenCloud = FlightResources.keep(new THREE.SphereGeometry(1,IS_TOUCH?8:12,IS_TOUCH?6:8));
    const kids = world.children.slice(); let k = 0;
    for (const o of kids) {
      if (o.isGroup && o.children.length && o.children.every(c => c.isMesh && c.geometry === SPH && c.material.transparent)) {
        const s = 6 + (k % 5) * 1.6; const cl = puffCluster(s, 10 + (k % 4), k + 7);
        cl.position.copy(o.position); cl.rotation.y = o.rotation.y; world.remove(o); world.add(cl); k++;
      } else if (o.isMesh && o.geometry === SPH && !o.material.transparent && o.position.y < 6 && o.scale.y < o.scale.x * .6) {
        if (k++ % 2) { world.remove(o); continue; }
        const cl = puffCluster(o.scale.x * .32, 5, k + 3); cl.position.set(o.position.x, 3 + (k % 7) * 1.4, o.position.z); world.remove(o); world.add(cl);
      }
    }
  }
  // 맵 전체 분위기: 파스텔 하늘·바다·산, 가운데 랜드마크 성 → 손그림 성 마을
  const LOOK = {
    volcano: { sky:['#3a0d14','#8a2a1a','#ff8a3a'],fog:0x6a2a1e,seaBase:'#ff5a10',shal:0xffa040,peak:0x5a2a22,peakK:.3,clouds:false,landmark:[-280,35,-450,100] },
    sunset: { sky:['#ee7f55','#ffbf88','#ffe8c6'],fog:0xf7c79a,seaBase:'#c98a55',shal:0xffc890,peak:0xdc8c62,peakK:.3,clouds:true,landmark:[280,35,-450,100] },
    gear: { sky:['#e59a5c','#f6d3a0','#fff0d4'],fog:0xf2d6ad,seaBase:'#4f8f98',shal:0xffd8a0,peak:0xd6b08a,peakK:.3,clouds:true,landmark:[-300,35,-440,100] },
    storm: { sky:['#162038','#2f4a66','#5f8792'],fog:0x45607a,seaBase:'#0e4660',shal:0x2f8c98,wave:0x124a5e,peak:0x3c4d66,peakK:.3,clouds:false,landmark:[300,35,-430,100] },
    ice: { sky:['#5c9be0','#bfe0fb','#e2f1fd'],fog:0xcfe5f6,seaBase:'#3f9fd8',shal:0x9fdcff,peak:0xeaf4ff,peakK:.3,clouds:true,landmark:[-260,40,-470,100] },
    night: { sky:['#100d36','#372377','#856bbc'],fog:0x443972,seaBase:'#151443',shal:0x806bea,peak:0x7162ad,peakK:.28,clouds:false,landmark:[270,40,-470,100] },
    bloom: { sky: ['#91b4f6','#ffdeee','#fff4dd'], fog: 0xffe2ef, seaBase: '#70c7ca', shal: 0xffb4d7, peak: 0xffd9f1, peakK: .3, clouds: true, landmark: [-340,35,-400,95] },
    sky: { sky: ['#5ea4ec', '#cfe6fb', '#ffe6cf'], fog: 0xe6eef8, seaBase: '#4f9fbf', shal: 0xcff2f0, peak: 0xdfe2f6, peakK: .25, clouds: true, landmark: [-150, 45, -520, 95] } };
  function afterWorld(world, id) {
    const session = world.userData.cozySession = { id, ready: Promise.resolve(false) };
    if (off || !LOOK[id] || typeof THREE === 'undefined' || !THREE.GLTFLoader) return;
    session.ready = load(id).then(v => {
      if (session !== world.userData.cozySession || curMap !== id) return false;
      if (!v) return false;
      applyLook(world,id,v);
      return true;
    });
  }
  function ready(world,id) {
    const session = world.userData.cozySession;
    return session?.id === id ? session.ready : Promise.resolve(false);
  }
  function moonlight(){
    // Reuse the stock sun sprite and canvas so teardown still owns one texture.
    const moon=SCENERY.sunSprite, map=moon.material.map;
    const cv=map.image,x=cv.getContext('2d');
    x.clearRect(0,0,256,256);
    x.save();
    const halo=x.createRadialGradient(128,128,22,128,128,124);
    halo.addColorStop(0,'rgba(255,205,158,.55)');
    halo.addColorStop(1,'rgba(151,129,255,0)');
    x.fillStyle=halo;x.fillRect(0,0,256,256);
    x.fillStyle='#ffedb9';x.beginPath();x.arc(128,128,44,0,Math.PI*2);x.fill();
    x.globalCompositeOperation='destination-out';
    x.beginPath();x.arc(144,113,42,0,Math.PI*2);x.fill();x.restore();
    map.needsUpdate=true;
    moon.position.set(-770,385,-1400);moon.scale.setScalar(570);
    const stars=SCENERY.stars;
    if(stars){stars.material.color.set(0xfff2cb);stars.material.opacity=.98;}
  }
  function applyLook(world,id,v) {
    const L = LOOK[id];
    const c = document.createElement('canvas'); c.width = 2; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, L.sky[0]); g.addColorStop(.55, L.sky[1]); g.addColorStop(1, L.sky[2]); x.fillStyle = g; x.fillRect(0, 0, 2, 256);
    if (scene.background?.isTexture) scene.background.dispose();
    scene.background = new THREE.CanvasTexture(c);
    scene.fog.color.set(L.fog); if (typeof FOG_CLEAR !== 'undefined') FOG_CLEAR.set(L.fog);
    const pk = new THREE.Color(L.peak);
    world.children.forEach(o => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m && m.isMeshPhongMaterial && m.map) {
        const cv = m.map.image;
        if (cv && cv.getContext) {
          const x2 = cv.getContext('2d'), W = cv.width, H = cv.height;
          x2.fillStyle = L.seaBase; x2.fillRect(0, 0, W, H);
          for (let i = 0; i < 220; i++) { const px = Math.random() * W, py = Math.random() * H, w = 6 + Math.random() * 26; x2.strokeStyle = `rgba(225,245,250,${(id==='night' ? .16 : 1)*(.10 + Math.random() * .22)})`; x2.lineWidth = 1 + Math.random() * 2; x2.beginPath(); x2.moveTo(px, py); x2.quadraticCurveTo(px + w / 2, py - 3, px + w, py); x2.stroke(); }
          m.map.needsUpdate = true;
        }
        m.color.set(0xffffff); m.emissive.set(0x000000); m.specular.set(0x8fb8c4); m.shininess = 60;
      }
      else if (L.wave && m && m.isMeshPhongMaterial && !m.map && o.geometry.type === 'PlaneGeometry') { m.color.set(L.wave); m.specular.set(0x4f8494); }
      else if (m && m.isMeshBasicMaterial && m.transparent && o.geometry.type === 'RingGeometry') m.color.set(L.shal);
      else if (m && m.vertexColors && m.fog === false && o.geometry.attributes.color) {
        const ca = o.geometry.attributes.color, t = new THREE.Color();
        for (let i = 0; i < ca.count; i++) { t.setRGB(ca.getX(i), ca.getY(i), ca.getZ(i)).lerp(pk, L.peakK); if(id==='bloom'){
            const a=o.geometry.attributes.position;
            t.multiplyScalar(.86 + .11*Math.cos(Math.atan2(a.getZ(i),a.getX(i))+.7));
          }
          ca.setXYZ(i, t.r, t.g, t.b); }
        ca.needsUpdate = true;
      }
    });
    if (id === 'night') moonlight();
    if (id === 'bloom') gardenParticles();
    if (L.clouds) cozyClouds(world);
    if (id === 'bloom') gardenMist(world);
    if (L.landmark) world.userData.landmarkFor = 'cozy';
    if (L.landmark) {
      const [lx, ly, lz, rad] = L.landmark;
      world.children.forEach(o => { if (o.name === 'landmark-' + id) o.visible = false; });
      const m = v.V0.clone(true); m.scale.setScalar(rad / ((v.V0.userData && v.V0.userData.R) || 12));
      m.position.set(lx, ly, lz); m.rotation.y = Math.atan2(-lx, -lz); m.name = 'cozy-landmark';
      m.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); }); world.add(m); m.updateMatrixWorld(true);
    }
  }
  // 보스전 폭풍 구름 고리: 각진 덩어리 → 둥근 먹구름 뭉치
  let BXM = null;
  setInterval(() => {
    if (off || typeof BX === 'undefined' || !BX.g || window.SkyPalace?.info().on || window.ClockCity?.info().on || window.VolcanoForge?.info().on || window.FrozenWave?.info().on || window.StormHarbor?.info().on || window.BloomGarden?.info().on || window.MoonSchool?.info().on || window.BearCanyon?.info().on || BX.g.userData.cozy || !LOOK[curMap] || WORLD.userData.landmarkFor !== 'cozy') return;
    if (!CG) { CG = new THREE.SphereGeometry(1, 20, 14); CM = new THREE.MeshLambertMaterial({ color: 0xfffaf6, emissive: 0x4a4658 }); }
    if (!BXM) BXM = new THREE.MeshLambertMaterial({ color: 0xaaa4c8, emissive: 0x3a3652, transparent: true, opacity: .9 });
    FlightResources.keep(CG); FlightResources.keep(CM); FlightResources.keep(BXM);
    BX.g.userData.cozy = true;
    let t = 12345; const rnd = () => { t = (t * 9301 + 49297) % 233280; return t / 233280; };
    for (const c of BX.g.children.slice()) {
      if (!c.isMesh || c.geometry !== SPH) continue;
      const s = c.scale.x * .55, cx = c.position.x, cy = c.position.y, cz = c.position.z;
      BX.g.remove(c);
      const n = 6 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const p = new THREE.Mesh(CG, BXM); const r = s * (.5 + rnd() * .45);
        p.scale.set(r, r * .78, r);
        p.position.set(cx + (rnd() * 2 - 1) * s * 1.3, cy + (rnd() * .8 - .2) * s * .6, cz + (rnd() * 2 - 1) * s * .7);
        BX.g.add(p);
      }
    }
  }, 800);
  return { decorate, afterWorld, ready, maps: Object.keys(CFG), off };
})();
