'use strict';

(function (root) {
  const challenges = {
    time: {name: ['시간의 한계', 'Time Attack'], goal: ['요새 격파: 동 360초 / 은 240초 / 금 150초 이내', 'Defeat the fortress: bronze 360s / silver 240s / gold 150s']},
    precision: {name: ['정밀 공략', 'Precision Strike'], goal: ['승리하고 코어에 직접 적중: 동 / 내 공격으로 부위 2개 파괴: 은 / 3개 파괴 후 코어 마무리: 금', 'Win and hit the core: bronze. Break 2 parts yourself: silver. Break all 3 and land the finishing core hit: gold.']},
    survival: {name: ['최후의 생존자', 'Last Survivor'], goal: ['생존: 동 60초 / 은 90초 / 금 120초', 'Survive: bronze 60s / silver 90s / gold 120s']}
  };
  function score(id, run) {
    const seconds = Math.max(0, Math.ceil(run.seconds));
    if (id === 'time') return { medal: run.win && run.seconds <= 360 ? (run.seconds <= 150 ? 3 : run.seconds <= 240 ? 2 : 1) : 0, value: seconds };
    if (id === 'precision') {
      const parts = run.parts.size;
      return { medal: run.win && run.coreHits ? (parts === 3 && run.coreFinish ? 3 : parts >= 2 ? 2 : 1) : 0, value: parts * 2 + Number(run.coreFinish) };
    }
    if (id === 'survival') return {medal: run.seconds >= 120 ? 3 : run.seconds >= 90 ? 2 : run.seconds >= 60 ? 1 : 0, value: Math.floor(run.seconds)};
    throw new Error('Unknown challenge');
  }
  function improves(id, next, old) {
    if (!old || next.medal !== old.medal) return !old || next.medal > old.medal;
    return id === 'time' ? next.medal > 0 && next.value < old.value : next.value > old.value;
  }
  function champion(records) {
    return Object.keys(challenges).every(id => records[id]?.medal === 3);
  }

  const rules = { challenges, score, improves, champion };
  if (typeof module === 'object' && module.exports) module.exports = rules;
  else root.SteamChallengeRules = rules;
})(globalThis);
