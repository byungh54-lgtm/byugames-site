/* ByuGames 열기구 배틀 — 지역별 대표 랜드마크 (Blender 제작 GLB)
   전장(반지름 300) 바깥 배경 장식. 충돌·게임 규칙에는 영향 없음.
   사용: buildWorld 끝에서 MapLandmarks.attach(WORLD, id) — 파일이 없거나 실패하면 아무 일도 안 함. */
window.MapLandmarks = (() => {
  const CFG = {
    // [x, y, z, 크기] — 정면(+Z)이 전장 중심을 보도록 자동 회전
    sky:     { file: 'landmark_sky.glb',     at: [[-150, 45, -520, 1.4]] },
    storm:   { file: 'landmark_storm.glb',   at: [[330, -9, -380, 1.7]] },
    ice:     { file: 'landmark_ice.glb',     at: [[-360, -9, -340, 1.8]] },
    volcano: { file: 'landmark_volcano.glb', at: [[100, -9, -560, 1.6]] },
    night:   { file: 'landmark_night.glb',   at: [[270, 40, -470, 1.5]] },
    sunset:  { file: 'landmark_sunset.glb',  at: [[-50, -9, -500, 1.7]] },
    bloom:   { file: 'landmark_bloom.glb',   at: [[-340, 35, -400, 1.5]] },
    gear:    { file: 'landmark_gear.glb',    at: [[230, -9, -470, 1.7]] },
  };
  const cache = {};
  const off = new URLSearchParams(location.search).has('no-landmarks');

  function toGameMaterials(root) {
    const made = new Map();
    root.traverse(o => {
      if (!o.isMesh) return;
      const s = o.material;
      if (!made.has(s)) {
        const color = s.color.clone(); // Blender에서 넣은 값 그대로(게임은 선형 출력)
        const emissive = s.emissive ? s.emissive.clone().multiplyScalar(Math.min(1, (s.emissiveIntensity || 0) * .35)) : new THREE.Color(0);
        made.set(s, new THREE.MeshLambertMaterial({ name: s.name, color, emissive, side: THREE.FrontSide }));
      }
      o.material = made.get(s);
      o.castShadow = false; o.receiveShadow = false; o.matrixAutoUpdate = false; o.updateMatrix();
    });
    for (const s of made.keys()) s.dispose();
  }

  function load(id) {
    if (cache[id]) return cache[id];
    const c = CFG[id];
    cache[id] = new Promise(resolve => {
      new THREE.GLTFLoader().load('assets/landmarks/' + c.file, g => { toGameMaterials(g.scene); resolve(FlightResources.cache(g.scene)); }, undefined, () => resolve(null));
    });
    return cache[id];
  }

  function attach(world, id) {
    if (off || !CFG[id] || typeof THREE === 'undefined' || !THREE.GLTFLoader) return;
    world.userData.landmarkFor = id;
    load(id).then(src => {
      if (!src || world.userData.landmarkFor !== id) return;
      for (const [x, y, z, s] of CFG[id].at) {
        const rotY = Math.atan2(-x, -z);
        const g = src.clone(true);
        g.position.set(x, y, z); g.rotation.y = rotY; g.scale.setScalar(s);
        g.name = 'landmark-' + id; world.add(g);
      }
    });
  }

  return { attach, maps: Object.keys(CFG) };
})();
