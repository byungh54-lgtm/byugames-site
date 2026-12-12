/* Balloon Battle v4.1 — Sky Isles renewal (Claude)
 * Terraced rock-cliff islands, sea-reaching waterfalls with foam,
 * clearer turquoise shallows with caustics, fuller cumulus clouds.
 * Visual only: island collision (islands[]), positions and gameplay are unchanged.
 * Loaded after the main game script. Disable with ?no-sky41
 */
(function () {
  if (/[?&]no-sky41\b/.test(location.search)) return;
  var origBody = islandBody;
  var MAPS41 = { sky: true, night: true, bloom: true, storm: true, sunset: true, ice: true, volcano: true };
  // private PRNG so the shared rnd() sequence (island layout) stays identical to v4.0
  var _s = 1;
  function rnd() { _s = (_s * 16807) % 2147483647; return (_s - 1) / 2147483646; }
  var on = function () { return MAPS41[curMap]; };

  // ---------- geometry merge (non-indexed, position + color) ----------
  function mergeInto(list) {
    var total = 0, i, g;
    for (i = 0; i < list.length; i++) total += list[i].attributes.position.count;
    var pos = new Float32Array(total * 3), col = new Float32Array(total * 3), o = 0;
    for (i = 0; i < list.length; i++) {
      g = list[i];
      pos.set(g.attributes.position.array, o * 3);
      col.set(g.attributes.color.array, o * 3);
      o += g.attributes.position.count;
      g.dispose();
    }
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeVertexNormals();
    return out;
  }

  var C = function (a) { return a.map(function (c) { return new THREE.Color(c); }); };
  var PALS = {
    sky:     { rock: C([0xb8a98a, 0xa39679, 0xc2b394, 0x958a72, 0xad9f82]), top: C([0x5f9e3c, 0x7dbb4c]), shade: 0x4e4a42, fall: 0xffffff, sea: 0x5ff0e6, caus: 0xbff8ff },
    night:   { rock: C([0x7a86b8, 0x6c78a8, 0x8a96c6, 0x62709e]), top: C([0x4f9a86, 0x63b39c]), shade: 0x2e3656, fall: 0xa8dcff, sea: 0x3a5aff, caus: 0x7fa8ff },
    bloom:   { rock: C([0xc9a3b8, 0xb48ea8, 0xd6b4c6, 0xa88099]), top: C([0xffa8cf, 0xffc6e0]), shade: 0x6e4f66, fall: 0xffe6f2, sea: 0xffb8dc, caus: 0xffe0f0 },
    storm:   { rock: C([0x8f9aaa, 0xa0abba, 0x828d9c, 0xb0bac8]), top: C([0x5e8a56, 0x6f9a62]), shade: 0x4a5260 },
    sunset:  { rock: C([0xc8643c, 0xe39a5c, 0xb4543a, 0xf0c48a, 0xd27a48]), top: C([0xf3c98e, 0xe8b070]), shade: 0x6a2e22, mesa: true },
    ice:     { rock: C([0xa8d8f5, 0xd6f0ff, 0x8cc4ea, 0xeefaff]), top: C([0xffffff, 0xf2fbff]), shade: 0x5a86ad },
    volcano: { rock: C([0x4a3434, 0x5a3e3a, 0x40302e, 0x684a42]), top: C([0x6a5650, 0x7a625a]), shade: 0x1e1212, lava: true }
  };
  var PAL = PALS.sky, ROCK = PAL.rock, MOSS = PAL.top[0], MOSS2 = PAL.top[1], SHADE = new THREE.Color(PAL.shade);
  function usePal(id) { PAL = PALS[id] || PALS.sky; ROCK = PAL.rock; MOSS = PAL.top[0]; MOSS2 = PAL.top[1]; SHADE = new THREE.Color(PAL.shade); }
  var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();

  // one chunky rock block, transformed and coloured (moss on upward faces)
  function chunk(list, x, y, z, w, h, d, ry, tone, dark) {
    // rounded low-poly boulder (not a box) — stretched sideways so stacks read as rock strata
    var g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
      var k = 1 + nz(px * 2.1 + x * .1, py * 2.1 + y * .05, pz * 2.1 + z * .1) * .22;
      py = py > 0 ? py * .85 : py;                       // slightly flatter tops = ledges
      p.setXYZ(i, px * k * w * .5, py * k * h * .5, pz * k * d * .5);
    }
    e.set((rnd() - .5) * .12, ry, (rnd() - .5) * .12); q.setFromEuler(e);
    m4.compose(p3.set(x, y, z), q, s3.set(1, 1, 1)); g.applyMatrix4(m4);
    g.computeVertexNormals();
    var n = g.attributes.normal, base = ROCK[tone % ROCK.length], c = new THREE.Color(), col = new Float32Array(p.count * 3);
    for (i = 0; i < p.count; i++) {
      var ny = n.getY(i);
      if (ny > .72 && rnd() < .6) c.copy(base).lerp(rnd() < .5 ? MOSS : MOSS2, .75);
      else if (ny > .3 && rnd() < .25) c.copy(base).lerp(MOSS, .45);
      else if (ny < -.4) c.copy(base).lerp(SHADE, .55);
      else c.copy(base).lerp(SHADE, Math.max(0, -nz(p.getX(i) * .2, p.getY(i) * .5, p.getZ(i) * .2)) * .45);
      if (dark) c.lerp(SHADE, dark);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    list.push(g);
  }

  // terraced cliff body: stepped ledges of rock blocks, tapering to a point
  function terracedBody(g, r, opts) {
    opts = opts || {};
    // consume exactly the rnd() calls the original body would, then discard it
    var tmp = new THREE.Group(); origBody(tmp, r, opts); tmp.traverse(function (o) { if (o.geometry && o.geometry !== SPH) o.geometry.dispose(); });
    _s = (Math.floor(r * 1000) % 2147483646) + 1;
    // grass cap (same look as before so trees/houses sit right)
    var top = new THREE.CylinderGeometry(r, r * .97, r * .16, 28, 2), p = top.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z) / r, n = nz(x / r * 3, 0, z / r * 3), k = 1 + n * .08;
      p.setXYZ(i, x * k, y > 0 ? y + (1 - d * d) * r * .06 * (1 + n * .4) : y, z * k);
    }
    top.translate(0, r * .06, 0); top.computeVertexNormals();
    vcol(top, function (c, x, y, z) { var n = nz(x * .35, y, z * .35); c.copy(GR_A).lerp(GR_B, Math.max(0, n) * .9).lerp(GR_C, Math.max(0, -n) * .6); });
    g.add(new THREE.Mesh(top, VC()));

    var list = [], y0 = -r * .02, levels = r < 8 ? 3 : (opts.tall ? 7 : 5) + Math.floor(rnd() * 2);
    var depth = r * (opts.tall ? 2.1 : 1.7), stepH = depth / levels;
    for (var L = 0; L < levels; L++) {
      var t = L / (levels - 1);
      var rr = r * (1.0 - Math.pow(t, 1.6) * .82);             // taper
      var jut = (L % 2 ? .06 : -.02) * r;                     // alternating ledges
      var cnt = Math.max(4, Math.round(rr / r * (r < 8 ? 6 : 9)));
      for (var k2 = 0; k2 < cnt; k2++) {
        var a = k2 / cnt * 6.283 + rnd() * .35 + L * .4;
        var rad = Math.max(rr * .5, rr + jut - r * .2);
        var w = rr * (6.283 / cnt) * (1.5 + rnd() * .4), h = stepH * (1.7 + rnd() * .5), dd = rr * (.65 + rnd() * .25);
        chunk(list, Math.cos(a) * rad, y0 - L * stepH - h * .35, Math.sin(a) * rad, w, h, dd, -a, L + k2, t * .45);
      }
      // core column so there are no holes
      if (rr > r * .2) {
        var core = new THREE.CylinderGeometry(rr * .82, rr * .7, stepH * 1.1, 7, 1).toNonIndexed();
        core.translate(0, y0 - L * stepH - stepH * .5, 0);
        var cc = new Float32Array(core.attributes.position.count * 3), cs = ROCK[L % ROCK.length].clone().lerp(SHADE, .4);
        for (i = 0; i < core.attributes.position.count; i++) { cc[i * 3] = cs.r; cc[i * 3 + 1] = cs.g; cc[i * 3 + 2] = cs.b; }
        core.setAttribute('color', new THREE.BufferAttribute(cc, 3)); core.deleteAttribute('normal'); core.deleteAttribute('uv');
        list.push(core);
      }
    }
    var body = new THREE.Mesh(mergeInto(list), new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 6, specular: 0x222222 }));
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    // hanging vines
    for (i = 0; i < 5 + Math.floor(rnd() * 5); i++) {
      var va = rnd() * 6.283, vl = r * (.25 + rnd() * .5);
      var vine = new THREE.Mesh(new THREE.CylinderGeometry(.18, .08, vl, 4), toon(0x4f9a3c));
      vine.position.set(Math.cos(va) * r * .98, -vl / 2 - r * .05, Math.sin(va) * r * .98); g.add(vine);
    }
    return r * .14;   // deck height (same as v4.0) (top of grass cap)
  }

  // stacked boulder column for pillar maps (storm / sunset / ice / volcano)
  function pillarColumn(x, z, r, top) {
    var list = [], H = top + 10, levels = Math.max(4, Math.round(H / (PAL.mesa ? 9 : 12))), stepH = H / levels, i, k2;
    for (var L = 0; L < levels; L++) {
      var t = L / (levels - 1), rr = r * (1.08 - t * .08) * (PAL.mesa ? (L % 2 ? 1.04 : .97) : 1);
      var cnt = PAL.mesa ? Math.max(5, Math.round(r * .35)) : Math.max(6, Math.round(r * .55));
      for (k2 = 0; k2 < cnt; k2++) {
        var a = k2 / cnt * 6.283 + rnd() * .4 + L * .5, rad = rr * (.72 + rnd() * .1);
        var w = rr * (6.283 / cnt) * (PAL.mesa ? 1.9 : 1.5 + rnd() * .4), h = stepH * (PAL.mesa ? 1.05 + rnd() * .1 : 1.6 + rnd() * .5), dd = rr * (PAL.mesa ? .8 : .65 + rnd() * .25);
        chunk(list, Math.cos(a) * rad, -10 + L * stepH + stepH * .5, Math.sin(a) * rad, w, h, dd, -a, L + k2, (1 - t) * .4);
      }
      var core = new THREE.CylinderGeometry(rr * .78, rr * .8, stepH * 1.05, 8, 1).toNonIndexed();
      core.translate(0, -10 + L * stepH + stepH * .5, 0);
      var cc = new Float32Array(core.attributes.position.count * 3), cs = ROCK[L % ROCK.length].clone().lerp(SHADE, .45);
      for (i = 0; i < core.attributes.position.count; i++) { cc[i * 3] = cs.r; cc[i * 3 + 1] = cs.g; cc[i * 3 + 2] = cs.b; }
      core.setAttribute('color', new THREE.BufferAttribute(cc, 3)); core.deleteAttribute('normal'); core.deleteAttribute('uv'); list.push(core);
    }
    var g = new THREE.Group();
    var m = new THREE.Mesh(mergeInto(list), new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: curMap === 'ice' ? 40 : 6, specular: curMap === 'ice' ? 0x88aacc : 0x222222 }));
    m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (PAL.lava) {   // glowing lava seams between the strata
      for (L = 1; L < levels; L += 2) {
        var seam = new THREE.Mesh(new THREE.TorusGeometry(r * (1.14 - L / levels * .06), .55, 4, 20), new THREE.MeshBasicMaterial({ color: 0xff5a10 }));
        seam.rotation.x = Math.PI / 2; seam.position.y = -10 + L * stepH; g.add(seam);
      }
    }
    g.position.set(x, 0, z); WORLD.add(g);
  }

  // ---------- textures ----------
  var FOAM = null;
  function foamTex() {
    if (FOAM) return FOAM;
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.45, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 90; i++) { x.fillStyle = 'rgba(255,255,255,' + (.3 + Math.random() * .5) + ')'; var a = Math.random() * 6.28, d = 20 + Math.random() * 38; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + Math.random() * 4, 0, 6.28); x.fill(); }
    FOAM = new THREE.CanvasTexture(c); return FOAM;
  }
  var CAUS = null;
  function causTex() {
    if (CAUS) return CAUS;
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
    var pts = []; for (var i = 0; i < 46; i++) pts.push([Math.random() * 256, Math.random() * 256]);
    var img = x.getImageData(0, 0, 256, 256), D = img.data;
    for (var py = 0; py < 256; py++) for (var px = 0; px < 256; px++) {
      var d1 = 1e9, d2 = 1e9;
      for (var k = 0; k < pts.length; k++) for (var oy = -256; oy <= 256; oy += 256) for (var ox = -256; ox <= 256; ox += 256) {
        var dx = px - pts[k][0] - ox, dy = py - pts[k][1] - oy, dd = dx * dx + dy * dy;
        if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
      }
      var e = Math.sqrt(d2) - Math.sqrt(d1), v = Math.max(0, 1 - e / 5) * 255;
      var o = (py * 256 + px) * 4; D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    CAUS = new THREE.CanvasTexture(c); CAUS.wrapS = CAUS.wrapT = THREE.RepeatWrapping; CAUS.repeat.set(14, 14); return CAUS;
  }
  var EXTRA = { foams: [], mists: [], caus: null };

  // replace each island waterfall with a wide one that reaches the sea, plus foam + mist
  function upgradeFalls() {
    var SEA = -8.3, wp = new THREE.Vector3(), wq = new THREE.Quaternion();
    var old = SCENERY.falls.slice();
    for (var i = 0; i < old.length; i++) {
      var f = old[i]; if (f.geometry.type !== 'PlaneGeometry') continue;
      f.updateWorldMatrix(true, false); f.getWorldPosition(wp); f.getWorldQuaternion(wq);
      var topY = wp.y + 35, len = topY - SEA, w = f.geometry.parameters.width * 1.9;
      f.visible = false;
      var fw = new THREE.Mesh(new THREE.PlaneGeometry(w, len, 1, 1), new THREE.MeshBasicMaterial({ map: fallTex(), alphaMap: fallAlpha(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .95, color: PAL.fall }));
      fw.position.set(wp.x, SEA + len / 2, wp.z); fw.quaternion.copy(wq);
      fw.geometry.attributes.uv.array.forEach(function () {});
      var uv = fw.geometry.attributes.uv; for (var k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * len / 70); uv.needsUpdate = true;
      WORLD.add(fw); SCENERY.falls.push(fw);
      // second, narrower brighter core
      var core = new THREE.Mesh(new THREE.PlaneGeometry(w * .45, len, 1, 1), fw.material.clone());
      core.material.opacity = 1; core.position.copy(fw.position); core.quaternion.copy(wq); core.translateZ(.25);
      var uv2 = core.geometry.attributes.uv; for (k = 0; k < uv2.count; k++) uv2.setY(k, uv2.getY(k) * len / 50); uv2.needsUpdate = true;
      WORLD.add(core);
      // foam disc on the sea
      var fm = new THREE.Mesh(new THREE.CircleGeometry(w * 1.25, 24), new THREE.MeshBasicMaterial({ map: foamTex(), transparent: true, depthWrite: false }));
      fm.rotation.x = -Math.PI / 2; fm.position.set(wp.x, SEA + .15, wp.z); WORLD.add(fm); EXTRA.foams.push(fm);
      // mist puffs at the base
      for (k = 0; k < 3; k++) {
        var mi = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45, depthWrite: false }));
        var sc = w * (.35 + rnd() * .35); mi.scale.set(sc, sc * .6, sc);
        mi.position.set(wp.x + (rnd() - .5) * w * 1.2, SEA + 2 + rnd() * 6, wp.z + (rnd() - .5) * w * 1.2);
        mi.userData.ph = rnd() * 6.28; WORLD.add(mi); EXTRA.mists.push(mi);
      }
    }
  }

  // brighter turquoise shallows + moving caustics over the playable area
  function upgradeSea() {
    var sh = new THREE.Mesh(new THREE.CircleGeometry(700, 64), new THREE.MeshBasicMaterial({ color: PAL.sea, transparent: true, opacity: curMap === 'night' ? .12 : .22, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = -8.2; WORLD.add(sh);
    var ca = new THREE.Mesh(new THREE.CircleGeometry(650, 64), new THREE.MeshBasicMaterial({ map: causTex(), color: PAL.caus, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending }));
    ca.rotation.x = -Math.PI / 2; ca.position.y = -8.1; WORLD.add(ca); EXTRA.caus = ca;
  }

  // fuller cumulus clouds (merged per cloud for draw-call economy)
  function upgradeClouds() {
    var mat = toon(0xffffff, { transparent: true, opacity: .96 });
    var sph = new THREE.SphereGeometry(1, 8, 6);
    for (var i = 0; i < 18; i++) {
      var a = rnd() * 6.283, d = 380 + rnd() * 900, cy = 40 + rnd() * 170, S = 10 + rnd() * 14;
      var parts = [], n = 8 + Math.floor(rnd() * 5);
      for (var k = 0; k < n; k++) {
        var g = sph.clone(), sz = S * (.6 + rnd() * .7), ox = (rnd() - .5) * S * 4.2, oz = (rnd() - .5) * S * 1.6;
        var oy = Math.max(0, (1 - Math.abs(ox) / (S * 2.4))) * S * .9 * rnd();
        g.scale(sz, sz * .8, sz); g.translate(ox, oy, oz); parts.push(g.toNonIndexed());
      }
      var tot = 0; parts.forEach(function (p) { tot += p.attributes.position.count; });
      var pos = new Float32Array(tot * 3), o = 0;
      parts.forEach(function (p) { pos.set(p.attributes.position.array, o * 3); o += p.attributes.position.count; p.dispose(); });
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals();
      // flatten the bottom
      var P = geo.attributes.position; for (k = 0; k < P.count; k++) if (P.getY(k) < -S * .25) P.setY(k, -S * .25 + (P.getY(k) + S * .25) * .2);
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, mat); m.position.set(Math.cos(a) * d, cy, Math.sin(a) * d); m.rotation.y = rnd() * 6.28;
      WORLD.add(m);
    }
  }

  // ---------- hooks ----------
    islandBody = function (g, r, opts) { return on() ? terracedBody(g, r, opts) : origBody(g, r, opts); };

  var origPillar = makePillar;
  makePillar = function (x, z, r, top, M, kind) {
    var n0 = WORLD.children.length;
    origPillar(x, z, r, top, M, kind);
    if (!on() || curMap === 'gear') return;
    var g = WORLD.children[n0]; if (!g) return;
    // hide the old stacked cylinders (vertex-coloured CylinderGeometry segments); keep caps, crystals, lava pools
    g.children.forEach(function (c) { if (c.isMesh && c.material && c.material.vertexColors && c.geometry.type === 'CylinderGeometry' && c.position.y < top - 1) c.visible = false; });
    if (curMap === 'volcano') g.children.forEach(function (c) { if (c.isMesh && c.geometry.type === 'TorusGeometry') c.visible = false; });
    _s = (Math.floor(Math.abs(x * 31 + z * 17 + r * 1000)) % 2147483646) + 1;
    pillarColumn(x, z, r, top);
  };

  var origBuild = buildWorld;
  buildWorld = function (id) {
    var was = curMap;
    if (MAPS41[id]) usePal(id);
    origBuild(id);
    if (was === id) return;
    EXTRA.foams = []; EXTRA.mists = []; EXTRA.caus = null; _s = 777;
    if (!on()) return;
    if (id === 'sky' || id === 'bloom' || id === 'night') { upgradeSea(); upgradeFalls(); if (id !== 'night') upgradeClouds(); }
    THUMB_DIRTY = true;
  };

  var origScen = updateScenery;
  updateScenery = function (dt) {
    origScen(dt);
    if (!on()) return;
    var t = time;
    for (var i = 0; i < EXTRA.foams.length; i++) { var f = EXTRA.foams[i]; f.rotation.z += dt * .25; f.scale.setScalar(1 + Math.sin(t * 2.2 + i) * .06); }
    for (i = 0; i < EXTRA.mists.length; i++) { var m = EXTRA.mists[i]; m.material.opacity = .32 + Math.sin(t * 1.5 + m.userData.ph) * .12; m.position.y += Math.sin(t + m.userData.ph) * dt * .6; }
    if (EXTRA.caus) { EXTRA.caus.material.map.offset.x = (EXTRA.caus.material.map.offset.x + dt * .02) % 1; EXTRA.caus.material.map.offset.y = (EXTRA.caus.material.map.offset.y + dt * .013) % 1; }
  };

  // if the sky map was already built before this file loaded, rebuild it
  if (MAPS41[curMap]) { var c = curMap; curMap = null; buildWorld(c); }
  window.Sky41 = { maps: MAPS41 };
})();
