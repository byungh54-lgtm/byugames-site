/* Local environmental effects. Wind displaces a craft without feeding back into
   its engine velocity, burner heat, weather objectives, or network snapshots. */
(function (root) {
  'use strict';
  const CFG = {
    // Ice Kingdom: lower drag with equally lower thrust keeps top speed but lengthens turns and stops.
    ice:{kind:'glide',factor:.5},
    // Storm Sea: a telegraphed gust shoves every craft sideways. Position only, like the updraft.
    // Clockwork City: chimney vents puff a warning, then a short strong burst lifts any craft inside.
    gear:{kind:'steam',vents:4,ring:95,radius:13,every:9,warning:1.4,burst:1.8,speed:20},
    storm:{kind:'gust',first:9,every:15,warning:2.5,blow:3,speed:10},
    night:{kind:'meteor',max:3,fraction:.25,duration:3,minDelay:8,maxDelay:12,warning:1,fall:1.4,radius:11},
    bloom: {
      kind: 'pollen', radius: 15, centers: [[55, 55], [-92, -65], [106, -111]],
      fraction: .30, enter: .18, release: .32
    }
  };

  function inside(cfg, pos) {
    return cfg.centers.some(([x,z]) => (pos.x-x)**2 + (pos.z-z)**2 <= cfg.radius**2);
  }

  // Integrate the exponential response analytically, including the first tick.
  // Base vertical acceleration / damping at full envelope = 14 / 1.2 m/s.
  function pollen(cfg) {
    const strength = new WeakMap();
    const speed = 14 / 1.2 * cfg.fraction;
    return function displacement(b, dt, weather) {
      if (weather || b.boss || b.falling || b.removed) {
        strength.delete(b);
        return 0;
      }
      const target = inside(cfg,b.pos) ? 1 : 0;
      const prev = strength.get(b) || 0;
      if (!target && !prev) return 0;
      const tau = target ? cfg.enter : cfg.release;
      const change = (target-prev) * -Math.expm1(-dt/tau);
      const next = prev + change;
      if (next < 1e-7 && !target) strength.delete(b);
      else strength.set(b,next);
      return speed * (target*dt - change*tau);
    };
  }

  // Two batches for all three columns. Render the edge from either side,
  // with gaps between ascending ribbons so opponents remain readable.
  function pollenView(T, cfg, ceiling, mobile) {
    const group = new T.Group();
    group.name = 'pollen-updrafts';
    const clock = {value:0};
    const bands = new T.CylinderGeometry(cfg.radius,cfg.radius,ceiling,mobile?24:40,1,true);
    const silk = new T.ShaderMaterial({
      uniforms:{seconds:clock}, transparent:true, depthWrite:false, side:T.DoubleSide,
      vertexShader:`
        varying vec2 st;
        void main(){
          st=uv;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        uniform float seconds;
        void main(){
          float v=st.y;
          float wave=fract(5.*v-2.*st.x-seconds*.42);
          float line=1.-smoothstep(0.,.034,abs(wave-.5));
          float glow=1.-smoothstep(0.,.27,abs(wave-.5));
          float root=1.-smoothstep(.01,.12,v);
          float a=(.025+.06*glow+.29*line+.22*root)*(1.-smoothstep(.92,1.,v));
          vec3 c=mix(vec3(1.,.35,.66),vec3(1.,.98,.73),line+root*.2);
          gl_FragColor=vec4(c,a);
        }`
    });
    const columns = new T.InstancedMesh(bands,silk,cfg.centers.length);
    columns.frustumCulled=false;
    const matrix=new T.Matrix4();
    cfg.centers.forEach(([x,z],i)=>columns.setMatrixAt(i,matrix.makeTranslation(x,ceiling/2,z)));
    group.add(columns);

    const n=mobile?72:132;
    const shape=new T.PlaneGeometry(1,1);
    const petals=new T.ShaderMaterial({
      uniforms:{seconds:clock, radius:{value:cfg.radius}, height:{value:ceiling}},
      transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec4 orbit;
        uniform float seconds,radius,height;
        varying vec2 st;
        varying float hue,fade;
        void main(){
          float t=seconds;
          float a=orbit.x+t*(.82+orbit.z*.3);
          float y=fract(orbit.y+t*(.085+.042*orbit.z));
          float r=radius*(.53+.44*orbit.w+.035*sin(3.*a));
          vec3 p=vec3(r*cos(a),height*y,r*sin(a));
          vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
          float spin=2.*a+orbit.z*8.;
          vec2 d=position.xy*vec2(1.4+.72*cos(spin),2.65)*(.55+orbit.w*.65);
          mv.xy+=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*d;
          gl_Position=projectionMatrix*mv;
          st=uv*2.-1.;hue=orbit.z;
          fade=smoothstep(0.,.04,y)*(1.-smoothstep(.92,1.,y));
        }`,
      fragmentShader:`
        varying vec2 st;
        varying float hue,fade;
        void main(){
          vec2 p=st;
          p.x*=1.1-.36*p.y;
          p.y+=.25*exp(-40.*p.x*p.x)*max(0.,p.y);
          float a=1.-smoothstep(.72,1.,dot(p,p));
          vec3 c=mix(vec3(1.,.18,.5),vec3(1.,.93,.86),.5+.45*st.y);
          if(hue<.26)c=vec3(1.,.91,.43);
          gl_FragColor=vec4(c,a*fade);
        }`
    });
    const count=n*cfg.centers.length;
    const flowers=new T.InstancedMesh(shape,petals,count);
    flowers.frustumCulled=false;
    const data=new Float32Array(count*4);
    for(let i=0;i<count;i++){
      const [x,z]=cfg.centers[Math.floor(i/n)];
      flowers.setMatrixAt(i,matrix.makeTranslation(x,0,z));
      data.set([i*2.39996,(i%n)/n,(i*.3819)%1,(i*.75488)%1],4*i);
    }
    shape.setAttribute('orbit',new T.InstancedBufferAttribute(data,4));
    group.add(flowers);
    return {
      group,
      tick(dt){clock.value+=dt;},
      dispose(){
        group.removeFromParent ? group.removeFromParent() : group.parent?.remove(group);
        for(const mesh of [flowers,columns]){
          mesh.dispose();
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
      }
    };
  }

  // Each slot has its own warning, fall, pickup and respawn timer. No state
  // is serialized or accumulated in a balloon's velocity.
  function meteors(cfg,{zone,islands,notify},random=Math.random) {
    const buffs=new WeakMap();
    const slots=Array.from({length:cfg.max},(_,i)=>({index:i,phase:'wait',left:i*2.5}));
    function reset(s){
      s.phase='wait';
      s.left=cfg.minDelay+(cfg.maxDelay-cfg.minDelay)*random()-cfg.warning-cfg.fall;
    }
    function place(s){
      for(let attempt=0;attempt<32;attempt++){
        // Spread retries even when the RNG repeats the same obstructed point.
        const angle=(random()+attempt*.381966)*Math.PI*2;
        const r=random();
        const d=Math.sqrt(attempt?(r+attempt*.618034)%1:r)*Math.max(0,zone.r-14)*.8;
        const first=s.index===0&&!s.spawned&&attempt===0&&zone.r>130;
        const x=first?52:zone.cx+d*Math.cos(angle),z=first?52:zone.cz+d*Math.sin(angle);
        const y=first?68:38+random()*95;
        if(islands.some(i=>Math.hypot(x-i.c.x,z-i.c.z)<i.r*1.5+12&&y<i.top+12))continue;
        if(slots.some(o=>o!==s&&o.phase!=='wait'&&Math.hypot(x-o.x,z-o.z,y-o.y)<22))continue;
        Object.assign(s,{x,y,z,phase:'warn',spawned:true,left:cfg.warning});
        return;
      }
      s.left=1;
    }
    function tick(dt){
      for(const s of slots){
        if(s.phase!=='wait' && Math.hypot(s.x-zone.cx,s.z-zone.cz)>zone.r){reset(s);continue;}
        if(s.phase==='ready')continue;
        s.left-=dt;
        if(s.left>1e-8)continue;
        const over=-s.left;
        if(s.phase==='wait'){place(s);s.left-=over;}
        else if(s.phase==='warn'){s.phase='fall';s.left=cfg.fall-over;}
        else s.phase='ready';
      }
    }
    function move(b,dt){
      if(b.boss||b.falling||b.removed||!b.alive){buffs.delete(b);return 0;}
      let left=buffs.get(b)||0;
      if(!left && !(b.boostT>0)){
        for(const s of slots){
          if(s.phase!=='ready'||Math.hypot(b.pos.x-s.x,b.pos.y+7-s.y,b.pos.z-s.z)>cfg.radius)continue;
          reset(s);left=cfg.duration;notify(b);break;
        }
      }
      if(left>0){
        const extra=b.boostT>0?0:Math.min(dt,left)*cfg.fraction;
        b.pos.x+=b.vel.x*extra;b.pos.z+=b.vel.z*extra;
        buffs.set(b,left-dt<1e-7?0:left-dt);
      }
      return 0;
    }
    return {slots,tick,move};
  }

  function starView(T,cfg,ceiling,mobile,sim){
    const group=new T.Group();
    group.name='shooting-stars';
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');ctx.translate(64,64);
    const aura=ctx.createRadialGradient(0,0,8,0,0,64);
    aura.addColorStop(0,'#fff5ab');aura.addColorStop(.5,'rgba(255,173,37,.6)');
    aura.addColorStop(1,'rgba(255,148,20,0)');ctx.fillStyle=aura;ctx.fillRect(-64,-64,128,128);
    ctx.beginPath();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,r=i%2?18:39;
      ctx.lineTo(r*Math.sin(a),-r*Math.cos(a));
    }
    ctx.closePath();ctx.fillStyle='#ffe261';ctx.fill();
    ctx.strokeStyle='#fffde4';ctx.lineWidth=4;ctx.stroke();
    const texture=new T.CanvasTexture(canvas);
    const tail=new T.ConeGeometry(1.3,26,7);
    const visuals=sim.slots.map(s=>{
      const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,fog:false}));
      sprite.name='star-'+s.index;
      const streak=new T.Mesh(tail,new T.MeshBasicMaterial({color:0xffdc79,transparent:true,opacity:.62,depthWrite:false,blending:T.AdditiveBlending}));
      group.add(sprite,streak);
      return {sprite,streak};
    });
    let t=0;
    function tick(dt){
      sim.tick(dt);t+=dt;
      sim.slots.forEach((s,i)=>{
        const {sprite,streak}=visuals[i];
        sprite.userData.phase=s.phase;
        streak.visible=s.phase==='fall';sprite.visible=s.phase!=='wait';
        if(!sprite.visible)return;
        const pulse=Math.sin(15*t+i);
        const h=s.phase==='warn'?1:streak.visible?Math.max(0,s.left/cfg.fall):0;
        const y=s.y+(ceiling+20-s.y)*h;
        sprite.position.set(s.x,y,s.z);
        sprite.scale.setScalar(s.phase==='warn'?13+8*pulse:15+Math.sin(4*t+i));
        sprite.material.rotation=Math.sin(t*3)*.23;
        if(streak.visible)streak.position.set(s.x,y+13,s.z);
      });
    }
    tick(0);
    return {group,tick,dispose(){
      group.parent?.remove(group);
      for(const o of group.children)o.material.dispose();
      tail.dispose();texture.dispose();
    }};
  }

  // One shared timer and direction for the whole arena.
  function gusts(cfg,context,random=Math.random){
    const g={phase:'wait',left:cfg.first,x:1,z:0,power:0};
    function tick(dt){
      g.left-=dt;
      if(g.phase==='wait'&&g.left<=0){
        const a=random()*Math.PI*2;g.x=Math.sin(a);g.z=Math.cos(a);
        g.phase='warn';g.left=cfg.warning;
        context?.say?.('🌬️ 돌풍 예고! 바람 줄기 방향으로 곧 밀려요','🌬️ Gust incoming! You will be pushed along the wind streaks');
      }else if(g.phase==='warn'&&g.left<=0){g.phase='blow';g.left=cfg.blow;}
      else if(g.phase==='blow'&&g.left<=0){g.phase='wait';g.left=cfg.every-cfg.warning-cfg.blow;}
      // Ease in and out so the shove never snaps.
      const target=g.phase==='blow'?Math.min(1,g.left/.5,(cfg.blow-g.left)/.5):0;
      g.power=Math.max(0,target);
    }
    function push(b,dt,weather){
      if(!g.power||b.boss||b.falling||b.removed)return;
      b.pos.x+=g.x*cfg.speed*g.power*dt;b.pos.z+=g.z*cfg.speed*g.power*dt;
    }
    return {move:()=>0,push,tick,state:g,focus:context?.focus};
  }
  function gustView(T,cfg,ceiling,mobile,sim){
    const n=mobile?60:110,span=150,len=22;
    const seeds=Array.from({length:n},(_,i)=>[(i*.61803)%1,(i*.75488)%1,(i*.38197)%1]);
    const pos=new Float32Array(n*6);
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));
    const mat=new T.LineBasicMaterial({color:0xeaf6ff,transparent:true,opacity:0,depthWrite:false});
    const lines=new T.LineSegments(geo,mat);lines.frustumCulled=false;lines.name='gust-streaks';
    const group=new T.Group();group.add(lines);
    let travel=0;
    return {group,
      tick(dt){
        sim.tick(dt);
        const g=sim.state,show=g.phase==='warn'?.5:g.phase==='blow'?1:0;
        mat.opacity+=(show-mat.opacity)*Math.min(1,dt*6);
        lines.visible=mat.opacity>.02;
        if(!lines.visible)return;
        travel+=dt*(g.phase==='blow'?70:28);
        const c=sim.focus?.();if(c)group.position.set(c.x,0,c.z);
        const sx=g.z,sz=-g.x; // perpendicular
        for(let i=0;i<n;i++){
          const [a,b,h]=seeds[i];
          const along=((a*span+travel)%span)-span/2,side=(b-.5)*span,y=(c?c.y:60)+(h-.5)*70;
          const x=g.x*along+sx*side,z=g.z*along+sz*side;
          pos.set([x,y,z,x+g.x*len,y,z+g.z*len],i*6);
        }
        geo.attributes.position.needsUpdate=true;
      },
      dispose(){group.parent?.remove(group);geo.dispose();mat.dispose();}};
  }
  function steam(cfg,context){
    const isles=context?.islands||[];
    const free=(x,z)=>isles.every(({c,r})=>Math.hypot(c.x-x,c.z-z)>r+cfg.radius+8);
    const vents=[];
    for(let i=0;i<cfg.vents;i++){
      let x=0,z=0;
      for(let k=0;k<40;k++){
        const a=i*2*Math.PI/cfg.vents+.6+k*.37,d=cfg.ring+(k%5)*14-(k%3)*10;
        x=Math.sin(a)*d;z=Math.cos(a)*d;
        if(free(x,z))break;
      }
      vents.push({x,z,phase:'wait',left:3+i*cfg.every/cfg.vents,power:0});
    }
    let told=false;
    function tick(dt){
      for(const v of vents){
        v.left-=dt;
        if(v.phase==='wait'&&v.left<=0){v.phase='warn';v.left=cfg.warning;}
        else if(v.phase==='warn'&&v.left<=0){v.phase='burst';v.left=cfg.burst;}
        else if(v.phase==='burst'&&v.left<=0){v.phase='wait';v.left=cfg.every-cfg.warning-cfg.burst;}
        v.power=v.phase==='burst'?Math.max(0,Math.min(1,v.left/.35,(cfg.burst-v.left)/.25)):0;
      }
      if(!told){told=true;context?.say?.('♨️ 굴뚝 증기: 하얀 기둥이 솟을 때 올라타면 순간 상승!','♨️ Chimney steam: ride a white column when it bursts for a quick lift!');}
    }
    function move(b,dt,weather){
      if(b.boss||b.falling||b.removed)return 0;
      let up=0;
      for(const v of vents)if(v.power&&(b.pos.x-v.x)**2+(b.pos.z-v.z)**2<=cfg.radius**2)up=Math.max(up,v.power);
      return up*cfg.speed*dt;
    }
    return {move,tick,vents};
  }
  function steamView(T,cfg,ceiling,mobile,sim){
    const group=new T.Group();group.name='steam-vents';
    const tube=new T.CylinderGeometry(cfg.radius,cfg.radius*.8,ceiling,mobile?16:28,1,true);
    const ringGeo=new T.TorusGeometry(cfg.radius,.5,6,mobile?24:40);
    const parts=sim.vents.map(v=>{
      const mat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
      const col=new T.Mesh(tube,mat);col.position.set(v.x,ceiling/2,v.z);col.frustumCulled=false;
      const rmat=new T.MeshBasicMaterial({color:0xffe2b0,transparent:true,opacity:.5,depthWrite:false});
      const rings=[.12,.4,.7].map(h=>{const r=new T.Mesh(ringGeo,rmat);r.rotation.x=Math.PI/2;r.position.set(v.x,ceiling*h,v.z);group.add(r);return r;});
      group.add(col);
      return {v,mat,rmat,col,rings};
    });
    let clock=0;
    return {group,
      tick(dt){
        sim.tick(dt);clock+=dt;
        for(const p of parts){
          const target=p.v.phase==='burst'?.42*p.v.power+.1:p.v.phase==='warn'?.1+.08*Math.sin(clock*18):0;
          p.mat.opacity+=(target-p.mat.opacity)*Math.min(1,dt*10);
          p.col.visible=p.mat.opacity>.01;
          p.rmat.opacity=p.v.phase==='wait'?.28:.75;
          const rise=p.v.phase==='burst'?(clock*.9)%1:0;
          p.rings.forEach((r,i)=>{r.position.y=ceiling*(((i+1)/4+rise)%1);});
        }
      },
      dispose(){group.parent?.remove(group);tube.dispose();ringGeo.dispose();for(const p of parts){p.mat.dispose();p.rmat.dispose();}}};
  }
  const drivers={
    pollen:{physics:cfg=>({move:pollen(cfg)}),view:pollenView},
    meteor:{physics:meteors,view:starView},
    gust:{physics:gusts,view:gustView},
    steam:{physics:steam,view:steamView},
    glide:{physics:(cfg,context)=>{context?.intro?.();return {move:()=>0,glide:cfg.factor};},
      view:T=>({group:new T.Group(),tick(){},dispose(){this.group.parent?.remove(this.group);}})}
  };
  let active=null;
  function stop(){
    if(active)active.view.dispose();
    active=null;
  }
  function start(world,id,online,ready,ceiling,mobile,context){
    stop();
    const cfg=CFG[id];
    if(!cfg || online || !ready)return;
    const driver=drivers[cfg.kind];
    const sim=driver.physics(cfg,context);
    const view=driver.view(root.THREE,cfg,ceiling,mobile,sim);
    world.add(view.group);
    active={id,view,move:sim.move,glide:sim.glide||1,push:sim.push};
  }
  function tick(dt,id,online){
    if(!active)return;
    if(online || id!==active.id)return stop();
    active.view.tick(dt);
  }
  function apply(b,dt,id,online,weather){
    if(active && !online && active.id===id){b.pos.y+=active.move(b,dt,weather);if(active.push)active.push(b,dt,weather);}
  }
  if(typeof module==='object'&&module.exports)module.exports={CFG,inside,pollen,meteors,gusts,steam};
  else root.MapEffects={start,stop,tick,apply,glide:id=>active&&active.id===id?active.glide:1};
})(globalThis);
