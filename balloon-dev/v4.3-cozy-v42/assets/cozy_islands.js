/* ByuGames 열기구 배틀 — v4.3 「하늘 마을 이야기」 테스트: 손그림 코지 섬 (Blender 제작 GLB)
   makeIsland 끝에서 CozyIslands.decorate(g, r, collide, deco, mapId) 호출.
   모델이 있으면 기존 섬 장식을 숨기고 코지 섬으로 바꾼다. 충돌·게임 규칙(islands 배열)은 그대로.
   ?no-cozy 를 붙이면 꺼진다. 파일이 없거나 실패하면 기존 섬이 그대로 보인다. */
window.CozyIslands = (() => {
  const CFG = { sky: 'cozy_kingdom.glb' };
  const off = new URLSearchParams(location.search).has('no-cozy');
  const cache = {};
  function srgb(c) { return c.clone().convertLinearToSRGB(); }
  const OUTLINE = (() => { const m = new THREE.MeshBasicMaterial({ color: 0x5a3a2e, side: THREE.BackSide }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.085;'); }; return m; })();
  function toGame(root) {
    const made = new Map(), outlines = [];
    root.traverse(o => {
      if (!o.isMesh) return;
      const s = o.material;
      if (!made.has(s)) {
        let map = s.map || null;
        if (map) { map.encoding = THREE.LinearEncoding; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; map.needsUpdate = true; }
        const color = map ? (/grass/.test(s.name) ? new THREE.Color(.66, .7, .62) : new THREE.Color(.8, .78, .76)) : srgb(s.color).multiplyScalar(.86);
        const em = (s.emissive && (s.emissive.r + s.emissive.g + s.emissive.b) > 0) ? srgb(s.emissive).multiplyScalar(.75) : new THREE.Color(0);
        const opt = { color, map, emissive: em };
        const m = new THREE.MeshLambertMaterial(opt);
        m.name = 'cozy-' + s.name; made.set(s, m);
      }
      o.material = made.get(s);
      o.castShadow = false; o.receiveShadow = true;
      if (!/^(f\d|path|fence|gold|win|glass|spark|lf\d|coin|crest|fg\d)/.test(s.name)) outlines.push(o);
    });
    for (const o of outlines) { const e = new THREE.Mesh(o.geometry, OUTLINE); e.name = 'cozy-outline'; e.castShadow = e.receiveShadow = false; o.add(e); }
    for (const s of made.keys()) s.dispose();
  }
  function load(id) {
    if (cache[id]) return cache[id];
    cache[id] = new Promise(resolve => {
      new THREE.GLTFLoader().load('assets/cozy/' + CFG[id], g => {
        toGame(g.scene);
        const v = {};
        g.scene.traverse(o => { if (/^V\d$/.test(o.name)) v[o.name] = o; });
        resolve(v);
      }, undefined, () => resolve(null));
    });
    return cache[id];
  }
  function pick(list, g) { const h = Math.abs(Math.floor(g.position.x * 7.13 + g.position.z * 3.71 + g.position.y)); return list[h % list.length]; }
  function decorate(g, r, collide, deco, id) {
    if (off || !CFG[id] || typeof THREE === 'undefined' || !THREE.GLTFLoader) return;
    load(id).then(v => {
      if (!v || !g.parent) return;
      const key = deco === 'castle' ? 'V0' : collide ? pick(['V6', 'V7', 'V8', 'V1', 'V2', 'V5', 'V6', 'V8'], g) : pick(['V6', 'V8', 'V2'], g);
      const src = v[key]; if (!src) return;
      const R = (src.userData && src.userData.R) || 8;
      for (const c of g.children) c.visible = false;
      const m = src.clone(true);
      m.scale.setScalar(r / R); m.position.set(0, r * .14, 0);
      m.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); });
      g.add(m); g.updateMatrixWorld(true);
    });
  }
  // 손그림 뭉게구름: 각진 구름·바다 위 납작한 구름을 둥글고 부드러운 구름으로 교체 (Blender cloud() 모양과 같은 배치)
  let CG = null, CM = null;
  function puffCluster(s, n, seed) {
    let t = seed * 9301 + 49297; const rnd = () => { t = (t * 9301 + 49297) % 233280; return t / 233280; };
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(CG, CM); const r = s * (.45 + rnd() * .4);
      m.scale.set(r, r * .72, r); m.position.set((rnd() * 3.4 - 1.7) * s, (rnd() * .7 - .15) * s, (rnd() * 1.2 - .6) * s);
      m.castShadow = false; m.receiveShadow = false; g.add(m);
    }
    return g;
  }
  function cozyClouds(world) {
    if (typeof SPH === 'undefined') return;
    if (!CG) { CG = new THREE.SphereGeometry(1, 20, 14); CM = new THREE.MeshLambertMaterial({ color: 0xfffaf6, emissive: 0x4a4658 }); CM.name = 'cozy-cloud'; }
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
  const LOOK = { sky: { sky: ['#5ea4ec', '#cfe6fb', '#ffe6cf'], fog: 0xe6eef8, seaBase: '#4f9fbf', shal: 0xcff2f0, peak: 0xdfe2f6, peakK: .25, clouds: true, landmark: [-150, 45, -520, 95] } };
  function afterWorld(world, id) {
    if (off || !LOOK[id] || typeof THREE === 'undefined') return;
    const L = LOOK[id];
    const c = document.createElement('canvas'); c.width = 2; c.height = 256; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, L.sky[0]); g.addColorStop(.55, L.sky[1]); g.addColorStop(1, L.sky[2]); x.fillStyle = g; x.fillRect(0, 0, 2, 256);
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
          for (let i = 0; i < 220; i++) { const px = Math.random() * W, py = Math.random() * H, w = 6 + Math.random() * 26; x2.strokeStyle = `rgba(225,245,250,${.10 + Math.random() * .22})`; x2.lineWidth = 1 + Math.random() * 2; x2.beginPath(); x2.moveTo(px, py); x2.quadraticCurveTo(px + w / 2, py - 3, px + w, py); x2.stroke(); }
          m.map.needsUpdate = true;
        }
        m.color.set(0xffffff); m.emissive.set(0x000000); m.specular.set(0x8fb8c4); m.shininess = 60;
      }
      else if (m && m.isMeshBasicMaterial && m.transparent && o.geometry.type === 'RingGeometry') m.color.set(L.shal);
      else if (m && m.vertexColors && m.fog === false && o.geometry.attributes.color) {
        const ca = o.geometry.attributes.color, t = new THREE.Color();
        for (let i = 0; i < ca.count; i++) { t.setRGB(ca.getX(i), ca.getY(i), ca.getZ(i)).lerp(pk, L.peakK); ca.setXYZ(i, t.r, t.g, t.b); }
        ca.needsUpdate = true;
      }
    });
    if (L.clouds) cozyClouds(world);
    if (L.landmark) world.userData.landmarkFor = 'cozy';
    if (L.landmark && THREE.GLTFLoader) load(id).then(v => {
      if (!v || !v.V0 || curMap !== id) return;
      const [lx, ly, lz, rad] = L.landmark;
      world.children.forEach(o => { if (o.name === 'landmark-' + id) o.visible = false; });
      const m = v.V0.clone(true); m.scale.setScalar(rad / ((v.V0.userData && v.V0.userData.R) || 12));
      m.position.set(lx, ly, lz); m.rotation.y = Math.atan2(-lx, -lz); m.name = 'cozy-landmark';
      m.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); }); world.add(m); m.updateMatrixWorld(true);
    });
  }
  // 보스전 폭풍 구름 고리: 각진 덩어리 → 둥근 먹구름 뭉치
  let BXM = null;
  setInterval(() => {
    if (off || typeof BX === 'undefined' || !BX.g || BX.g.userData.cozy || !LOOK[curMap]) return;
    if (!CG) { CG = new THREE.SphereGeometry(1, 20, 14); CM = new THREE.MeshLambertMaterial({ color: 0xfffaf6, emissive: 0x4a4658 }); }
    if (!BXM) BXM = new THREE.MeshLambertMaterial({ color: 0xaaa4c8, emissive: 0x3a3652, transparent: true, opacity: .9 });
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
  return { decorate, afterWorld, maps: Object.keys(CFG) };
})();
