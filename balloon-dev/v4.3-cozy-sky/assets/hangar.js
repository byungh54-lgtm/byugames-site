/* The original procedural hangar remains available until the local GLB is ready. */
window.RoyalHangar = (() => {
  let asset = null;
  let mounted = null;
  const comparison = new URLSearchParams(location.search).has('compare-original');

  function useBakedMaterials(root) {
    const palette = new Map();
    root.traverse(object => {
      if (!object.isMesh) return;
      const source = object.material;
      const colors = object.geometry.getAttribute('color');
      if (!colors) return;
      if (!palette.has(source)) {
        palette.set(source, new THREE.MeshBasicMaterial({ name: source.name, side: source.side, vertexColors: true }));
      }
      // This r128 game renders with linear output. Encode the baked colors
      // once on load so the room needs no extra lights or PBR passes.
      const tint = new THREE.Color();
      const glow = source.emissive.clone().multiplyScalar(source.emissiveIntensity * .37);
      const scale = colors.normalized ? 1 / (colors.array instanceof Uint16Array ? 65535 : 255) : 1;
      const baked = new Float32Array(colors.count * 3);
      for (let i = 0; i < colors.count; i++) {
        tint.setRGB(colors.getX(i) * scale, colors.getY(i) * scale, colors.getZ(i) * scale);
        tint.add(glow);
        tint.convertLinearToSRGB();
        tint.toArray(baked, i * 3);
      }
      object.geometry.setAttribute('color', new THREE.BufferAttribute(baked, 3));
      object.material = palette.get(source);
    });
    for (const source of palette.keys()) source.dispose();
  }

  function useTexturedMaterials(root) {
    const palette = new Map();
    root.traverse(object => {
      if (!object.isMesh) return;
      const source = object.material;
      if (!palette.has(source)) {
        palette.set(source, new THREE.MeshLambertMaterial({
          name: source.name, side: source.side, color: source.color, map: source.map,
          emissive: source.emissive, emissiveMap: source.emissiveMap,
          emissiveIntensity: source.emissiveIntensity, opacity: source.opacity,
          transparent: source.transparent, alphaTest: source.alphaTest, depthWrite: source.depthWrite,
        }));
      }
      object.material = palette.get(source);
    });
    for (const source of palette.keys()) source.dispose();
  }

  function load() {
    if (new URLSearchParams(location.search).has('legacy-hangar')) return;
    const mobile = IS_TOUCH || QL < 2;
    const filename = mobile ? 'hangar-mobile.glb' : 'hangar-desktop.glb';
    const started = performance.now();
    new THREE.GLTFLoader().load((comparison ? 'comparison/' : 'assets/') + filename, gltf => {
      asset = gltf.scene;
      if (mobile || comparison) useBakedMaterials(asset);
      else useTexturedMaterials(asset);
      performance.measure('royal-hangar-load', { start: started, end: performance.now() });
      if (state === 'menu') buildHangar();
    }, undefined, error => console.warn('Royal hangar unavailable; original hangar retained.', error));
  }

  function restoreWorld() {
    for (const object of HG.hidden) object.visible = true;
    HG.hidden.length = 0;
  }

  function attach() {
    if (!asset) return false;
    restoreWorld();
    if (mounted !== HG.g || !mounted) {
      if (HG.g) {
        scene.remove(HG.g);
        HG.g.traverse(object => {
          if (object.geometry && object.geometry !== SPH) object.geometry.dispose();
        });
        // Original toon materials and textures are shared with the game.
      }
      mounted = new THREE.Group();
      mounted.name = 'Royal Aerodrome';
      mounted.add(asset);
      scene.add(mounted);
    }
    HG.g = mounted;
    Object.assign(HG.P, { gears: [], props: [], bal: [], steam: [], lamps: [], shafts: [],
      dust: null, crane: null, hook: null, spot: null });
    mounted.position.copy(PREVIEW_POS);
    HG.base = Math.abs(PREVIEW_POS.x) + Math.abs(PREVIEW_POS.z) > 1
      ? Math.atan2(PREVIEW_POS.x, PREVIEW_POS.z) : 0;
    mounted.rotation.y = HG.base;
    LB.ang = HG.base;
    setVisible(!HG.peek);
    HG.on = true;
    hgDeck();
    return true;
  }
  function setVisible(show) {
    if (mounted && HG.g === mounted) {
      WORLD.visible = !show;
      if (!comparison && preview?.deck) preview.deck.visible = !show;
    }
  }
  function cameraOffset(angle, closeup) {
    if (comparison || !mounted || HG.g !== mounted || HG.peek) return null;
    const relative = angle - HG.base;
    const orbit = HG.base - .3383 + Math.max(-.43, Math.min(.43, relative));
    const distance = (camera.aspect < .8 ? 48 : 28.623) * (1 + closeup * .25);
    return [Math.sin(orbit)*distance, 13.2 + closeup*4, Math.cos(orbit)*distance];
  }
  return { load, attach, setVisible, cameraOffset };
})();
