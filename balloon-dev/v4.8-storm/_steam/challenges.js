'use strict';

(() => {
  const {challenges, score, improves, champion} = SteamChallengeRules;
  const recordKey = 'balloonBattleSteamChallenges_v1';
  const records = {};
  try {
    const stored = JSON.parse(localStorage.getItem(recordKey)) || {};
    for (const id of Object.keys(challenges)) {
      const row = stored[id];
      if (Number.isInteger(row?.medal) && row.medal >= 0 && row.medal <= 3 && Number.isSafeInteger(row.value) && row.value >= 0) records[id] = row;
    }
  } catch {}
  let run = null;
  const en = () => uiLanguage === 'en';
  const label = (ko, english) => en() ? english : ko;
  const name = id => challenges[id].name[Number(en())];
  const medals = () => en() ? ['No medal', '🥉 Bronze', '🥈 Silver', '🥇 Gold'] : ['메달 없음', '🥉 동', '🥈 은', '🥇 금'];
  const storageNotice = () => label('기록을 디스크에 저장하지 못했습니다.', 'The record could not be saved to disk.');

  const menu = document.createElement('button');
  menu.id = 'steamChallenges';
  menu.textContent = label('🏅 요새 도전', '🏅 Fortress Challenges');
  $('lbSide').append(menu);
  const hud = document.createElement('div');
  hud.id = 'steamChallengeHud';
  hud.hidden = true;
  Object.assign(hud.style,{position:'fixed',left:'50%',bottom:'6px',transform:'translateX(-50%)',zIndex:'35',pointerEvents:'none',padding:'8px 14px',borderRadius:'12px',background:'#231c39',color:'#fff'});
  document.body.append(hud);
  const panel = document.createElement('dialog');
  panel.id = 'steamChallengePanel';
  panel.setAttribute('aria-labelledby','steamChallengeTitle');
  const style = document.createElement('style');
  style.textContent = "\n:is(#steamChallengePanel,#steamCosmeticsPanel){box-sizing:border-box;width:min(1080px,94vw);max-height:90vh;overflow:auto;margin:auto;padding:clamp(20px,3vw,38px);border:1px solid #fff9;border-radius:28px;color:#2d2146;background:linear-gradient(145deg,#fcf7ffef,#e8efffec);box-shadow:0 24px 80px #170d40aa;}\n:is(#steamChallengePanel,#steamCosmeticsPanel)::backdrop{background:#211536a8;backdrop-filter:blur(5px)}\n:is(#steamChallengePanel,#steamCosmeticsPanel) header{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin-bottom:20px}\n:is(#steamChallengePanel,#steamCosmeticsPanel) h2{font-size:clamp(24px,3vw,38px);margin:0}\n:is(#steamChallengePanel,#steamCosmeticsPanel) .sc-badge{padding:6px 12px;border-radius:99px;background:#ffe4a1;color:#563000;font-weight:700}\n:is(#steamChallengePanel,#steamCosmeticsPanel) .sc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}\n:is(#steamChallengePanel,#steamCosmeticsPanel) .sc-card{display:flex;flex-direction:column;gap:10px;padding:18px;word-break:keep-all;border-radius:19px;border:1px solid #aa94c855;background:#ffffffa8}\n:is(#steamChallengePanel,#steamCosmeticsPanel) .sc-icon{font-size:34px}\n:is(#steamChallengePanel,#steamCosmeticsPanel) .sc-criteria{padding-left:20px;line-height:1.45}\n:is(#steamChallengePanel,#steamCosmeticsPanel) .sc-record{margin-top:auto;font-weight:700;color:#604491}\n:is(#steamChallengePanel,#steamCosmeticsPanel) button{min-height:42px;border:0;border-radius:12px;padding:9px 18px;color:#fff;background:linear-gradient(120deg,#6037ae,#385baf);font:inherit;font-weight:700;cursor:pointer}\n:is(#steamChallengePanel,#steamCosmeticsPanel) button:focus-visible{outline:3px solid #a04b00;outline-offset:4px}\n:is(#steamChallengePanel,#steamCosmeticsPanel) > button{margin-top:20px}\n#steamChallengeMedal{width:fit-content;margin-top:16px;padding:12px 20px;border-radius:14px;background:#fff1c2;color:#563000;font-size:1.25rem;font-weight:800}\n@media(max-width:780px){:is(#steamChallengePanel,#steamCosmeticsPanel) .sc-grid{grid-template-columns:1fr}}\n";
  document.head.append(style);
  document.body.append(panel);

  function add(tag, message, parent = panel) {
    const element = document.createElement(tag);
    element.textContent = message;
    parent.append(element);
    return element;
  }
  function button(text, onclick, parent = panel) {
    const element = add('button',text,parent);
    element.type = 'button';
    element.onclick = onclick;
    return element;
  }
  function recordText(id,row) {
    if (!row) return label('기록 없음','No record');
    const details = id === 'precision' ? label('부위 '+Math.floor(row.value/2), 'Parts '+Math.floor(row.value/2)) : row.value+'s';
    return medals()[row.medal]+' · '+details;
  }
  function showMenu() {
    if (state !== 'menu' || NET.on || !modelsReady()) return;
    panel.replaceChildren();
    const header = add('header','');
    add('h2',label('오프라인 요새 도전','Offline Fortress Challenges'),header).id = 'steamChallengeTitle';
    const gold = Object.values(records).filter(row=>row.medal===3).length;
    add('p',label('🥇 금 '+gold+'/3','🥇 Gold '+gold+'/3'),header).className = 'sc-badge';
    if (champion(records)) add('p',label('🏅 요새의 정복자','🏅 Fortress Conqueror'),header).className = 'sc-badge';
    const grid = add('div','');
    grid.className = 'sc-grid';
    const cards = {"time":["⏱️","요새를 빠르게 격파하세요.","Defeat the fortress against the clock.",["격파 ≤ 360초","격파 ≤ 240초","격파 ≤ 150초"],["Win in ≤ 360s","Win in ≤ 240s","Win in ≤ 150s"]],"precision":["🎯","부위부터 노려 코어를 직접 공격하세요.","Target the parts, then hit the exposed core.",["승리 + 코어 적중","승리 + 코어 적중 + 부위 2개 파괴","부위 3개 파괴 + 코어 마무리"],["Win + hit the core","Win + hit the core + break 2 parts","Break all 3 parts + land the finishing core hit"]],"survival":["🛡️","요새의 공격을 피하며 살아남으세요.","Stay airborne under fortress fire.",["60초 생존","90초 생존","120초 생존"],["Survive 60s","Survive 90s","Survive 120s"]]};
    for (const id of Object.keys(challenges)) {
      const [icon,ko,enText,koCriteria,enCriteria] = cards[id];
      const row = add('section','',grid);
      row.className = 'sc-card';
      add('span',icon,row).className = 'sc-icon';
      add('h3',name(id),row);
      add('p',label(ko,enText),row);
      const list = add('ul','',row);
      list.className = 'sc-criteria';
      label(koCriteria,enCriteria).forEach((criterion,index)=>add('li',medals()[index+1]+' · '+criterion,list));
      add('p',label('최고 기록: ','Best: ')+recordText(id,records[id]),row).className = 'sc-record';
      const start = button(label('시작','Start'),()=>begin(id),row);
      start.dataset.challenge = id;
    }
    button(label('닫기','Close'),()=>panel.close());
    if (!panel.open) panel.showModal();
  }
  menu.onclick = showMenu;
  const normalLanguage = applyLanguage;
  applyLanguage = function () {
    normalLanguage.apply(this, arguments);
    menu.textContent = label('🏅 요새 도전', '🏅 Fortress Challenges');
  };

  const normalSave = saveGame;
  saveGame = function () {
    if (!run) return normalSave.apply(this, arguments);
  };
  const normalMenu = openMenu;
  openMenu = function () {
    if (run) {
      SAVE = run.save;
      Object.assign(settings,run.settings);
      run = null;
      hud.hidden = true;
      if (panel.open) panel.close();
    }
    menu.textContent = label('🏅 요새 도전', '🏅 Fortress Challenges');
    return normalMenu.apply(this, arguments);
  };
  const normalDamage = applyDamage;
  applyDamage = function (target, damage, part, attacker) {
    const track = run?.id === 'precision' && !run.done && target === boss && attacker === player;
    const before = track ? {...target.fortressState.parts} : null;
    const hp = track ? target.env : 0;
    const core = track && target.fortressState.core && player.pos.y > target.pos.y + 12;
    const result = normalDamage.apply(this, arguments);
    if (before && target.env < hp) {
      for (const key of Object.keys(before)) if (before[key] > 0 && target.fortressState.parts[key] === 0) run.parts.add(key);
      if (core) { run.coreHits++; if (!target.alive) run.coreFinish = true; }
    }
    return result;
  };

  function begin(id) {
    if (state !== 'menu' || NET.on || !modelsReady()) return;
    if (NET.ws || NET.room) netDisconnect();
    run = {id,save:SAVE,settings:{...settings},parts:new Set(),coreHits:0,coreFinish:false,done:false};
    SAVE = structuredClone(SAVE);
    SAVE.lv.cannon = 1;
    SAVE.vsel.cannon = 'royal';
    Object.assign(settings,{mode:'boss',size:4,diff:'normal',map:'sky',type:'cannon',pilot:'ruby',pal:'ruby',emb:'crown'});
    if (panel.open) panel.close();
    startGame();
    hud.hidden = false;
  }
  function finish(win) {
    if (!run || run.done) return;
    run.done = true;
    state = 'over';
    resultShown = true;
    unlockPtr();
    burnerAud(false);
    hud.hidden = true;
    $('touch').classList.add('hidden');
    const {id} = run;
    const result = score(id,{...run,win,seconds:matchTime});
    let storageFailed = false;
    if (improves(id,result,records[id])) {
      records[id] = result;
      try { localStorage.setItem(recordKey,JSON.stringify(records)); } catch { storageFailed = true; }
    }
    panel.replaceChildren();
    add('h2',name(id)).id = 'steamChallengeTitle';
    add('p',recordText(id,result)).id = 'steamChallengeMedal';
    if (champion(records)) add('p',label('🏅 요새의 정복자','🏅 Fortress Conqueror'));
    if (storageFailed) add('p',storageNotice());
    button(label('격납고로','Back to Hangar'),()=>openMenu()).id = 'steamChallengeBack';
    panel.showModal();
  }
  const normalResult = showResult;
  showResult = function (win) {
    if (run) return finish(win);
    return normalResult.apply(this, arguments);
  };
  const restart = $('pRestart').onclick;
  $('pRestart').onclick = function () {
    if (!run) return restart.apply(this, arguments);
    const {id} = run;
    openMenu();
    begin(id);
  };
  panel.addEventListener('cancel',event => {
    if (run) {event.preventDefault();openMenu();}
  });
  function update() {
    requestAnimationFrame(update);
    if (!run || run.done || state !== 'play' || paused) return;
    hud.textContent = name(run.id)+' · '+Math.floor(matchTime)+'s'+(run.id==='precision'?' · '+run.parts.size+'/3':'');
    if (run.id === 'survival' && player.alive && matchTime >= 120) finish(false);
    else if (!player.alive || (run.id==='time' && matchTime > 360)) finish(false);
  }
  requestAnimationFrame(update);
})();
