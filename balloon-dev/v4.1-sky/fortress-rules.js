(function (root, build) {
  const rules = build();
  if (typeof module === 'object' && module.exports) module.exports = rules;
  else root.FortressRules = rules;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const id = 'storm-fortress';
  const regions = {
    sky: '천공의 황제', storm: '심해의 해적왕', ice: '빙하의 수호룡',
    volcano: '불멸의 화염조', night: '월식의 마왕', sunset: '황혼의 거대매',
    bloom: '꽃구름의 여왕', gear: '태엽의 거신', eye: '폭풍의 대왕'
  };
  const phases = [
    { name: '하늘의 지배자', color: 0xffc668, cadence: 4.6, attacks: ['barrage', 'homing'] },
    { name: '폭풍의 각성', color: 0xc173ff, cadence: 3.9, attacks: ['wall', 'sweep', 'homing'] },
    { name: '폭풍의 폭군', color: 0xff4d38, cadence: 3.1, attacks: ['vortex', 'inferno', 'sweep'] }
  ];
  const labels = { cannon: '대포', armor: '장갑', engine: '추진기', core: '에너지 코어' };
  const attacks = {
    barrage: { label: '대포 연사', delay: 1.5, radius: 20, damage: 27 },
    homing: { label: '유도 미사일', delay: 1.9, radius: 17, damage: 33 },
    wall: { label: '번개 장벽', delay: 2, radius: 17, damage: 40 },
    sweep: { label: '회전 포격', delay: 1.7, radius: 22, damage: 36 },
    vortex: { label: '폭풍 소용돌이', delay: 2.2, radius: 31, damage: 48 },
    inferno: { label: '광폭 화염', delay: 1.6, radius: 24, damage: 46 }
  };
  function create(hp) {
    return { phase: 1, cursor: 0, core: false, parts: {
      cannon: Math.ceil(hp * .095), armor: Math.ceil(hp * .12), engine: Math.ceil(hp * .085)
    }};
  }
  function view(state) {
    return { id, phase: state.phase, core: state.core, parts: { ...state.parts } };
  }
  function hit(state, hp, max, damage, origin, position, yaw, thresholds = [.70, .30]) {
    const angle = Math.atan2(origin[0] - position[0], origin[2] - position[2]) - yaw;
    const bearing = Math.cos(angle);
    const part = bearing > .5 ? 'cannon' : bearing < -.5 ? 'engine' : 'armor';
    const exposed = state.core && origin[1] > position[1] + 12;
    const broken = [];
    if (state.parts[part] > 0) {
      state.parts[part] = Math.max(0, state.parts[part] - damage);
      if (state.parts[part] === 0) broken.push(part);
    }
    if (!state.core && Object.values(state.parts).every(value => value === 0)) {
      state.core = true;
      broken.push('core');
    }
    const floor = state.core ? 0 : max * .15;
    const next = Math.max(floor, hp - damage * (exposed ? 1.8 : state.core ? .8 : .66));
    const phase = next <= max * thresholds[1] ? 3 : next <= max * thresholds[0] ? 2 : 1;
    const changed = phase !== state.phase;
    if (changed) { state.phase = phase; state.cursor = 0; }
    return { hp: next, part: exposed ? 'core' : part, broken, changed };
  }
  function plan(state, position, targets) {
    const phase = phases[state.phase - 1];
    const kind = phase.attacks[state.cursor++ % phase.attacks.length];
    const attack = attacks[kind];
    const points = targets.slice(0, 4).map(target => [...target]);
    if (kind === 'wall') {
      const [x, y, z] = points[0];
      points.length = 0;
      for (let i = -2; i <= 2; i++) points.push([x + i * 25, y, z + i * 14]);
    }
    if (kind === 'vortex') {
      const [x,y,z] = points[0];
      points.length = 0;
      points.push([x,y,z]);
    }
    if (kind === 'barrage') {
      const [x,y,z] = points[0];
      points.push([x-20,y,z], [x+20,y,z]);
    }
    if (kind === 'sweep') {
      const [x, y, z] = position;
      points.push([x + 36, y, z], [x - 36, y, z]);
    }
    return {
      kind, points, label: attack.label, delay: attack.delay, radius: attack.radius, innerRadius: kind === 'vortex' ? 9 : 0,
      damage: attack.damage * (state.parts.cannon ? 1 : .63),
      cooldown: phase.cadence + (state.parts.cannon ? 0 : .65)
    };
  }
  function inside(point, attack) {
    return attack.points.some(p => {
      const distance = Math.hypot(point[0] - p[0], point[2] - p[2]);
      return distance >= (attack.innerRadius || 0) && distance <= attack.radius && Math.abs(point[1] - p[1]) <= 32;
    });
  }
  return { id, regions, phases, labels, create, view, hit, plan, inside };
});
