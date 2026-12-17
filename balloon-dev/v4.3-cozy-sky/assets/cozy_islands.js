/* ByuGames 열기구 배틀 — v4.3 「하늘 마을 이야기」 테스트: 손그림 코지 섬 (Blender 제작 GLB)
   makeIsland 끝에서 CozyIslands.decorate(g, r, collide, deco, mapId) 호출.
   모델이 있으면 기존 섬 장식을 숨기고 코지 섬으로 바꾼다. 충돌·게임 규칙(islands 배열)은 그대로.
   ?no-cozy 를 붙이면 꺼진다. 파일이 없거나 실패하면 기존 섬이 그대로 보인다. */
window.CozyIslands = (() => {
  const CFG = { sky: 'cozy_kingdom.glb' };
  const off = new URLSearchParams(location.search).has('no-cozy');
  const cache = {};
  function srgb(c) { return c.clone().convertLinearToSRGB(); }
  function toGame(root) {
    const made = new Map();
    root.traverse(o => {
      if (!o.isMesh) return;
      const s = o.material;
      if (!made.has(s)) {
        let map = s.map || null;
        if (map) { map.encoding = THREE.LinearEncoding; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; map.needsUpdate = true; }
        const color = map ? new THREE.Color(.78, .78, .78) : srgb(s.color).multiplyScalar(.86);
        const em = (s.emissive && (s.emissive.r + s.emissive.g + s.emissive.b) > 0) ? srgb(s.emissive).multiplyScalar(.75) : new THREE.Color(0);
        const opt = { color, map, emissive: em };
        const m = new THREE.MeshLambertMaterial(opt);
        m.name = 'cozy-' + s.name; made.set(s, m);
      }
      o.material = made.get(s);
      o.castShadow = false; o.receiveShadow = true;
    });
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
  return { decorate, maps: Object.keys(CFG) };
})();
