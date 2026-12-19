'use strict';

(() => {
  const padKey = 'steam-pad-focus';
  const style = document.createElement('style');
  style.textContent = '.steam-pad-focus{outline:3px solid #f8a633!important;outline-offset:4px!important}#steamPadHints{position:fixed;bottom:8px;right:12px;z-index:40;max-width:70vw;padding:8px 14px;border-radius:14px;background:#241c43ef;color:white;font:600 13px system-ui;pointer-events:none}#steamPadHints[data-mode=lobby]{right:auto;left:50%;bottom:36px;transform:translateX(-50%);max-width:min(520px,90vw);text-align:center}#steamPadHints kbd{display:inline-block;padding:2px 5px;margin:0 2px;border-radius:6px;background:#4e4172;color:#fff}';
  document.head.append(style);
  const hints = document.createElement('div');
  hints.id = 'steamPadHints';
  hints.hidden = true;
  document.body.append(hints);
  let connected = null, previous = [], focused = null, direction = '', repeatAt = 0, hintMode = '';
  const axis = value => Math.abs(value || 0) >= .22 ? value : 0;
  const pressed = (pad,i) => Boolean(pad.buttons[i]?.pressed || pad.buttons[i]?.value > .45);
  const visible = element => element && element.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && !element.matches(':disabled,[aria-disabled=true]');
  const playing = () => state === 'play' && !paused && !visible($('pauseOv'));
  let pad = null;

  function focus(element) {
    focused?.classList.remove(padKey);
    focused = element;
    if (!element) return;
    if (!element.matches('button,input,select,a,[tabindex]')) element.tabIndex = -1;
    element.classList.add(padKey);
    element.focus({preventScroll:true});
    element.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function scope() {
    return [...document.querySelectorAll('dialog[open]')].at(-1) ||
      ['buyModal','pauseOv','result','story','wmap','codex','netPanel','sSkip'].map($).find(visible) ||
      (LB.sheet ? $('menu') : $('lobby'));
  }
  function candidates(root) {
    const selector = 'button,select,input:not([type=hidden]),a[href],[role=button],.cxIt,.wmN,#lbSum';
    return [...(root.matches(selector)?[root]:[]),...root.querySelectorAll(selector)].filter(visible);
  }
  function move(dir, list) {
    if (!list.includes(focused)) return focus(list[0]);
    if (focused.matches('select') && (dir==='left'||dir==='right')) {
      focused.selectedIndex = Math.max(0,Math.min(focused.options.length-1,focused.selectedIndex+(dir==='left'?-1:1)));
      focused.dispatchEvent(new Event('change',{bubbles:true}));
      return;
    }
    const center = e => {const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};
    const [x,y] = center(focused);
    const horizontal = dir==='left'||dir==='right', sign = dir==='left'||dir==='up'?-1:1;
    const ranked = list.filter(e=>e!==focused).map(e=>{
      const [ex,ey]=center(e),dx=ex-x,dy=ey-y;
      return {e,along:(horizontal?dx:dy)*sign,cross:Math.abs(horizontal?dy:dx)};
    }).filter(item=>item.along>3).sort((a,b)=>(a.along+a.cross*2)-(b.along+b.cross*2));
    if (ranked.length) focus(ranked[0].e);
  }
  function cancel(root) {
    if (root instanceof HTMLDialogElement) {
      if(root.dispatchEvent(new Event('cancel',{cancelable:true}))) root.close();
      return;
    }
    const close = root.querySelector('#buyNo,#pResume,#menuBtn,#sSkip,#wmClose,#cxClose,#netClose,#shClose');
    if (visible(close)) close.click();
    else if (root.id==='story') storyClose();
  }
  function poll(now) {
    requestAnimationFrame(poll);
    const pads = [...(navigator.getGamepads?.() || [])].filter(p=>p?.connected&&p.mapping==='standard');
    pad = document.hasFocus() ? (pads.find(p=>p.index===connected) || pads[0]) : null;
    if (!pad) {
      connected=null; previous=[]; direction=''; hintMode=''; hints.hidden=true;focus(null);return;
    }
    if (connected!==pad.index) {connected=pad.index;previous=[];}
    const buttons = Array.from({length:17},(_,i)=>pressed(pad,i));
    const edge = i=>buttons[i]&&!previous[i];
    const inBattle = playing();
    const mode = state+String(inBattle)+uiLanguage;
    hints.hidden=false;
    if (mode!==hintMode) {
      hintMode=mode;
      hints.dataset.mode=state==='menu'?'lobby':inBattle?'battle':'overlay';
      hints.innerHTML = uiLanguage==='en'
        ? (inBattle?'<kbd>LS</kbd> Turn/Throttle <kbd>RS</kbd> Look <kbd>LT/B</kbd> Rise/Descend <kbd>RT</kbd> Fire <kbd>X</kbd> Skill <kbd>Y</kbd> Pilot <kbd>LB</kbd> Item <kbd>RB</kbd> Ultimate <kbd>R3</kbd> Camera <kbd>☰</kbd> Pause':'<kbd>✚</kbd> Move <kbd>A</kbd> Select <kbd>B</kbd> Back')
        : (inBattle?'<kbd>LS</kbd> 회전/전후진 <kbd>RS</kbd> 시점 <kbd>LT/B</kbd> 상승/하강 <kbd>RT</kbd> 공격 <kbd>X</kbd> 스킬 <kbd>Y</kbd> 조종사 <kbd>LB</kbd> 아이템 <kbd>RB</kbd> 필살기 <kbd>R3</kbd> 카메라 <kbd>☰</kbd> 일시정지':'<kbd>✚</kbd> 이동 <kbd>A</kbd> 선택 <kbd>B</kbd> 뒤로');
      hints.insertAdjacentHTML('afterbegin',uiLanguage==='en'?'<kbd>🎮 Xbox controller connected</kbd> ':'<kbd>🎮 Xbox 패드 연결됨</kbd> ');
    }
    if (edge(9) && state==='play') setPause(inBattle);
    else if (inBattle && player?.alive) {
      focus(null);
      if ([2,3,4,5,11].some(edge) && assistMode!=='manual') assistManual();
      if (edge(2)) useSkill(player,player.lock);
      if (edge(3)) usePilot(player,player.lock||nearestEnemy(player,300));
      if (edge(4)) useItem(player);
      if (edge(5)) useUlt(player,player.lock||nearestEnemy(player,300));
      if (edge(11)) cycleCam();
      if (edge(10)) cycleTarget();
    } else {
      const root = scope(), list = candidates(root);
      const x=axis(pad.axes[0]), y=axis(pad.axes[1]);
      const next = buttons[12]||y<-.55?'up':buttons[13]||y>.55?'down':buttons[14]||x<-.55?'left':buttons[15]||x>.55?'right':'';
      if (next && (next!==direction||now>=repeatAt)) {
        move(next,list);
        repeatAt=now+(next===direction?115:330);
      }
      direction=next;
      if (edge(0)) {
        if (!list.includes(focused)) focus(list[0]);
        if (focused instanceof HTMLElement) focused.click();
        else focused?.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      }
      if (edge(1)) cancel(root);
    }
    previous=buttons;
  }

  const normalInput = updatePlayerInput;
  updatePlayerInput = function(dt) {
    if (!pad || !playing()) return normalInput.apply(this,arguments);
    const x=axis(pad.axes[0]), y=axis(pad.axes[1]), lookX=axis(pad.axes[2]), lookY=axis(pad.axes[3]);
    const fire=pressed(pad,7), up=pressed(pad,6), down=pressed(pad,1);
    if ((x||y||lookX||lookY||fire||up||down) && assistMode==='full') assistManual();
    if (lookX||lookY) lookBy(lookX,lookY,(dt||1/60)*2.6);
    const original = [joy.x,joy.y,tbs.fire,tbs.up,tbs.down];
    if (!joy.id && x) lookBy(x,0,(dt||1/60)*1.9);
    if (!joy.id && y) {joy.x=0;joy.y=y;}
    if (fire) tbs.fire=true;
    if (up) tbs.up=true;
    if (down) tbs.down=true;
    try { return normalInput.apply(this,arguments); }
    finally { [joy.x,joy.y,tbs.fire,tbs.up,tbs.down]=original; }
  };
  requestAnimationFrame(poll);
})();
