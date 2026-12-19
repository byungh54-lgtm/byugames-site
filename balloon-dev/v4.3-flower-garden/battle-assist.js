(function(root){
  'use strict';
  const modes=['manual','semi','full'];
  const labels={manual:'수동',semi:'반자동',full:'완전 자동'};
  const actions=['fire','skill','pilot','ultimate','item'];
  const cooldowns={fire:180,skill:900, pilot:900,ultimate:2000,item:500};
  const roomPolicy=Object.freeze({allowAssists:true, queue:'casual', ranked:false});
  function allows(mode,action){
    return actions.includes(action)&&(mode==='full'||(mode==='semi'&&action==='fire'));
  }
  function next(mode){return modes[(modes.indexOf(mode)+1)%modes.length];}
  function admit(control,message,now){
    if(!Number.isSafeInteger(message.seq)||message.seq<=control.seq||!allows(control.mode,message.action))return false;
    control.seq=message.seq;
    if(now<(control.until[message.action]||0))return false;
    control.until[message.action]=now+cooldowns[message.action];
    return true;
  }
  function approach(parts,core){
    if(core)return {angle:Math.PI/2,altitude:30};
    if(parts.armor>0)return {angle:Math.PI/2,altitude:14};
    if(parts.engine>0)return {angle:Math.PI,altitude:9};
    return {angle:0,altitude:8};
  }
  function movement(yaw, right, forward) {
    return {yaw:yaw-Math.atan2(right,forward),thrust:Math.min(1,Math.hypot(right,forward))};
  }
  function hazardExit(position,velocity,hazards,yaw) {
    for(const hazard of hazards){
      const lead=Math.min(.65,Math.max(0,hazard.remaining||0));
      for(const p of hazard.points){
        if(Math.abs(position[1]-p[1])>38)continue;
        const x=position[0]+velocity[0]*lead-p[0],z=position[2]+velocity[2]*lead-p[2];
        if(Math.hypot(x,z)>hazard.radius+10)continue;
        return {yaw:Math.hypot(x,z)<.5?yaw+Math.PI/2:Math.atan2(x,z),altitude:p[1]+37};
      }
    }
    return null;
  }
  const rules={modes,labels,roomPolicy,allows,next,admit,approach,movement,hazardExit};
  if(typeof module==='object'&&module.exports)module.exports=rules;
  else root.BattleAssist=rules;
})(globalThis);
