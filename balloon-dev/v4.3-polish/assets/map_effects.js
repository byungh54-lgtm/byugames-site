/* Local environmental effects. Wind displaces a craft without feeding back into
   its engine velocity, burner heat, weather objectives, or network snapshots. */
(function (root) {
  'use strict';
  const CFG = {
    // Sky Kingdom (starter map): a royal fanfare opens three rainbow rings. Flying through one adds a little ultimate charge. No damage, no pushing.
    sky:{kind:'festival',first:12,every:28,announce:3,open:10,rings:3,radius:20,charge:5,cap:10,near:80,far:150,low:70,high:120},
    // Ice Kingdom: lower drag with equally lower thrust keeps top speed but lengthens turns and stops.
    ice:{kind:'glide',factor:.5},
    // Storm Sea: a telegraphed gust shoves every craft sideways. Position only, like the updraft.
    // Clockwork City: chimney vents puff a warning, then a short strong burst lifts any craft inside.
    gear:{kind:'steam',vents:6,ring:80,radius:18,every:8,warning:2,burst:2.5,speed:32,maxLift:40,cycle:30,rallyWarn:3,rallyBurst:3},
    // Sunset Canyon: one-way wind lanes marked by brass rings. Fly through with the flow for a tailwind.
    sunset:{kind:'lane',rings:12,course:200,radius:22,height:80,wave:14,speeds:[15,22,30],window:6,release:1.5,corridor:48},
    // Lava Land: marked vents on the lava floor flash a warning, then a lava column burns any craft flying low inside it.
    volcano:{kind:'eruption',spots:8,ring:70,radius:17,height:78,every:5,pair:2,warning:2.5,blast:2.2,dps:17},
    // Storm Sea: gusts plus telegraphed lightning. Strikes are timed apart from the gust so the wind never shoves a craft into a marked zone.
    storm:{kind:'gust',first:9,every:15,warning:2.5,blow:3,speed:10,bolts:3,boltFirst:2,boltWarn:3,boltRadius:16,boltDamage:.07,boltNear:26,boltReach:150},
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
    // Lightning: each event marks zones for boltWarn seconds, then strikes once.
    const L={phase:'wait',left:cfg.boltFirst,spots:[],event:0,flash:0};
    const struck=new WeakMap();
    function place(){
      const spots=[];
      for(let i=0;i<(cfg.bolts||0);i++){
        const a=random()*Math.PI*2;
        // The first bolt lands near one random living craft (player or AI alike); the rest scatter.
        const crafts=i===0?(context?.crafts?.()||[]):[];
        const t=crafts.length?crafts[Math.floor(random()*crafts.length)].pos:null;
        const d=i===0&&t?random()*cfg.boltNear:40+random()*cfg.boltReach;
        const ox=i===0&&t?t.x:0,oz=i===0&&t?t.z:0;
        spots.push({x:ox+Math.sin(a)*d,z:oz+Math.cos(a)*d});
      }
      return spots;
    }
    function bolt(dt){
      if(!cfg.bolts)return;
      L.left-=dt;L.flash=Math.max(0,L.flash-dt);
      if(L.phase==='wait'&&L.left<=0){
        L.phase='warn';L.left=cfg.boltWarn;L.spots=place();L.event++;L.alerted=false;
        context?.say?.('⚡ 낙뢰 예고! 노란 빛기둥 밖으로 피하세요','⚡ Lightning incoming! Leave the yellow columns','thunder');
      }else if(L.phase==='warn'&&L.left<=0){
        L.inside=false;L.phase='strike';L.left=.25;L.flash=.45;context?.thunder?.();
      }else if(L.phase==='strike'&&L.left<=0){L.phase='wait';L.left=cfg.every-cfg.boltWarn-.25;}
    }
    function inside(){
      const c=context?.focus?.();
      return !!c&&L.spots.some(s=>(c.x-s.x)**2+(c.z-s.z)**2<=cfg.boltRadius**2);
    }
    const tickAll=dt=>{
      tick(dt);bolt(dt);
      if(L.phase==='warn'){L.inside=inside();if(L.inside&&!L.alerted){L.alerted=true;context?.danger?.();}}
    };
    function push(b,dt,weather){
      if(b.boss||b.falling||b.removed)return;
      if(L.phase==='strike'&&struck.get(b)!==L.event){
        for(const s of L.spots){
          if((b.pos.x-s.x)**2+(b.pos.z-s.z)**2>cfg.boltRadius**2)continue;
          struck.set(b,L.event);context?.zap?.(b,cfg.boltDamage);break;
        }
      }
      if(!g.power)return;
      b.pos.x+=g.x*cfg.speed*g.power*dt;b.pos.z+=g.z*cfg.speed*g.power*dt;
    }
    return {move:()=>0,push,tick:tickAll,state:g,bolts:L,focus:context?.focus};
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
    // Rain: one reused line batch that follows the player.
    const rn=mobile?80:140,rspan=130,rpos=new Float32Array(rn*6);
    const rgeo=new T.BufferGeometry();rgeo.setAttribute('position',new T.BufferAttribute(rpos,3));
    const rmat=new T.LineBasicMaterial({color:0xbfe2f5,transparent:true,opacity:.42,depthWrite:false});
    const rain=new T.LineSegments(rgeo,rmat);rain.frustumCulled=false;rain.name='storm-rain';
    const rseed=Array.from({length:rn},(_,i)=>[(i*.61803)%1,(i*.75488)%1,(i*.38197)%1]);
    const world=new T.Group();world.name='storm-bolts';if(cfg.bolts)group.add(rain);
    let fall=0;
    // Lightning markers and bolts, built once and reused every event.
    const L=sim.bolts,R=cfg.boltRadius,H=460;
    const colG=new T.CylinderGeometry(R,R,H,mobile?16:28,1,true);
    const posts=mobile?10:16,pv=[];
    for(let k=0;k<posts;k++){const a=k/posts*Math.PI*2;pv.push(Math.sin(a)*R,-10,Math.cos(a)*R,Math.sin(a)*R,H-10,Math.cos(a)*R);}
    const postG=new T.BufferGeometry();postG.setAttribute('position',new T.BufferAttribute(new Float32Array(pv),3));
    const ringG=new T.TorusGeometry(R,.8,6,mobile?24:40);
    const zig=[];for(let k=0;k<=9;k++)zig.push((k===0||k===9)?0:(((k*7919)%13)/13-.5)*.9);
    const bv=[];
    for(const axis of [0,1])for(let k=0;k<9;k++){
      const y0=.5-k/9,y1=.5-(k+1)/9,a=zig[k],b=zig[k+1],w=.09;
      const P=(o,y,side)=>axis?[0,y,o+side*w]:[o+side*w,y,0];
      bv.push(...P(a,y0,-1),...P(a,y0,1),...P(b,y1,1),...P(a,y0,-1),...P(b,y1,1),...P(b,y1,-1));
    }
    const boltG=new T.BufferGeometry();boltG.setAttribute('position',new T.BufferAttribute(new Float32Array(bv),3));
    const marks=Array.from({length:cfg.bolts||0},()=>{
      const cm=new T.MeshBasicMaterial({color:0xffe45a,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
      const rm=new T.MeshBasicMaterial({color:0xffe45a,transparent:true,opacity:0,depthWrite:false});
      const bm=new T.MeshBasicMaterial({color:0xf4fbff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
      const pm=new T.LineBasicMaterial({color:0xffe45a,transparent:true,opacity:0,depthWrite:false});
      const post=new T.LineSegments(postG,pm);post.frustumCulled=false;
      const col=new T.Mesh(colG,cm),ring=new T.Mesh(ringG,rm),bolt=new T.Mesh(boltG,bm);
      col.position.y=H/2-10;ring.rotation.x=Math.PI/2;bolt.scale.set(R*1.6,H,R*1.6);bolt.position.y=H/2-10;
      const g=new T.Group();g.add(col,ring,bolt,post);g.visible=false;
      for(const o of [col,ring,bolt])o.frustumCulled=false;
      world.add(g);return {g,cm,rm,bm,pm,ring};
    });
    group.add(world);
    let clock=0;
    function storm(dt,c){
      clock+=dt;fall=(fall+dt*95)%120;
      for(let i=0;i<rn;i++){
        const [a,b,h]=rseed[i];
        const x=(c?c.x:0)+(a-.5)*rspan,z=(c?c.z:0)+(b-.5)*rspan,y=(c?c.y:60)+60-((h*120+fall)%120);
        rpos.set([x,y,z,x+1.2,y-7,z+.6],i*6);
      }
      rgeo.attributes.position.needsUpdate=true;
      const warn=L.phase==='warn',hit=L.flash>0;
      marks.forEach((m,i)=>{
        const s=L.spots[i];m.g.visible=!!s&&(warn||hit);
        if(!m.g.visible)return;
        m.g.position.set(s.x,0,s.z);m.ring.position.y=c?c.y:60;
        const urgency=warn?1-L.left/cfg.boltWarn:1;
        // Outline-led warning: a faint fill that almost vanishes for a craft standing inside it.
        const mine=c&&(c.x-s.x)**2+(c.z-s.z)**2<=(R+6)**2;
        m.cm.opacity=warn?(mine?.04:.07+.04*urgency):(mine?.08:.22)*L.flash/.45;
        m.pm.opacity=warn?.5+.4*Math.sin(clock*(8+urgency*16)):0;
        m.rm.opacity=warn?.55+.4*Math.sin(clock*(8+urgency*16)):0;
        m.bm.opacity=hit?Math.min(1,L.flash/.2):0;
      });
    }
    return {group,
      tick(dt){
        sim.tick(dt);
        const g=sim.state,show=g.phase==='warn'?.5:g.phase==='blow'?1:0;
        mat.opacity+=(show-mat.opacity)*Math.min(1,dt*6);
        lines.visible=mat.opacity>.02;
        const c=sim.focus?.();
        if(cfg.bolts)storm(dt,c);
        if(!lines.visible)return;
        travel+=dt*(g.phase==='blow'?70:28);
        if(c)lines.position.set(c.x,0,c.z);
        const sx=g.z,sz=-g.x; // perpendicular
        for(let i=0;i<n;i++){
          const [a,b,h]=seeds[i];
          const along=((a*span+travel)%span)-span/2,side=(b-.5)*span,y=(c?c.y:60)+(h-.5)*70;
          const x=g.x*along+sx*side,z=g.z*along+sz*side;
          pos.set([x,y,z,x+g.x*len,y,z+g.z*len],i*6);
        }
        geo.attributes.position.needsUpdate=true;
      },
      dispose(){group.parent?.remove(group);geo.dispose();mat.dispose();rgeo.dispose();rmat.dispose();colG.dispose();ringG.dispose();boltG.dispose();postG.dispose();for(const m of marks){m.cm.dispose();m.rm.dispose();m.bm.dispose();m.pm.dispose();}}};
  }
  // Clockwork City. Every vent follows one arena clock, so the pattern is
  // identical for all crafts: staggered single bursts, then a bell and a
  // full "grand run" where all vents fire together. Lift is a capped
  // position offset; it never accumulates in a craft's velocity.
  function steam(cfg,context){
    const isles=context?.islands||[];
    const free=(x,z)=>isles.every(({c,r})=>Math.hypot(c.x-x,c.z-z)>r+cfg.radius+6);
    const vents=[];
    for(let i=0;i<cfg.vents;i++){
      let x=0,z=0;
      for(let k=0;k<60;k++){
        const a=i*2*Math.PI/cfg.vents+.5+k*.29,d=(i%2?cfg.ring*1.45:cfg.ring)+(k%5)*12-(k%3)*9;
        x=Math.sin(a)*d;z=Math.cos(a)*d;
        if(free(x,z))break;
      }
      vents.push({x,z,phase:'wait',power:0,burst:0});
    }
    const lifted=new WeakMap();
    const calm=cfg.cycle-cfg.rallyWarn-cfg.rallyBurst;
    let clock=0,rally='calm',told=false;
    function tick(dt){
      clock+=dt;
      const t=clock%cfg.cycle;
      const now=t<calm?'calm':t<calm+cfg.rallyWarn?'warn':'burst';
      if(now!==rally){
        rally=now;
        if(now==='warn')context?.say?.('🔔 시계탑 대가동! 곧 모든 굴뚝이 한꺼번에 터져요','🔔 Clock tower grand run! Every chimney is about to burst','bell');
      }
      vents.forEach((v,i)=>{
        let phase='wait',left=0,span=cfg.burst;
        if(now==='warn')phase='warn';
        else if(now==='burst'){phase='burst';span=cfg.rallyBurst;left=cfg.cycle-t;}
        else{
          const u=(t+cfg.every-i*cfg.every/vents.length)%cfg.every;
          // Skip a single burst that would run into the grand run's warning.
          const ends=t-u+cfg.warning+cfg.burst;
          if(ends<=calm){
            if(u<cfg.warning)phase='warn';
            else if(u<cfg.warning+cfg.burst){phase='burst';left=cfg.warning+cfg.burst-u;}
          }
        }
        if(phase==='burst'&&v.phase!=='burst')v.burst++;
        v.phase=phase;
        v.power=phase==='burst'?Math.max(0,Math.min(1,left/.35,(span-left)/.25)):0;
      });
      if(!told&&clock>2){told=true;context?.say?.('♨️ 굴뚝 증기: 주황 원이 깜빡이면 곧 터져요. 올라타면 순간 상승!','♨️ Chimney steam: a blinking orange ring bursts next. Ride it for a quick lift!');}
    }
    function move(b,dt,weather){
      if(b.boss||b.falling||b.removed)return 0;
      let best=null;
      for(const v of vents)if(v.power&&(b.pos.x-v.x)**2+(b.pos.z-v.z)**2<=cfg.radius**2&&(!best||v.power>best.power))best=v;
      if(!best)return 0;
      let ride=lifted.get(b);
      if(!ride||ride.vent!==best||ride.burst!==best.burst){
        ride={vent:best,burst:best.burst,sum:0};lifted.set(b,ride);
        context?.ride?.(b);
      }
      const step=Math.min(best.power*cfg.speed*dt,cfg.maxLift-ride.sum);
      if(step<=0)return 0;
      ride.sum+=step;
      return step;
    }
    return {move,tick,vents,rally:()=>rally};
  }
  function gearShape(T,teeth,r){
    const shape=new T.Shape(),n=teeth*4;
    for(let k=0;k<=n;k++){
      const a=k/n*2*Math.PI,rr=(k%4<2)?r:r*.84;
      k?shape.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):shape.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);
    }
    const hole=new T.Path();hole.absarc(0,0,r*.34,0,2*Math.PI,true);shape.holes.push(hole);
    return shape;
  }
  function steamView(T,cfg,ceiling,mobile,sim){
    const group=new T.Group();group.name='steam-vents';
    const owned=[];
    const keep=o=>{owned.push(o);return o;};
    const disc=keep(new T.CircleGeometry(cfg.radius,mobile?24:40));
    const rim=keep(new T.TorusGeometry(cfg.radius,.7,6,mobile?28:48));
    const ball=keep(new T.SphereGeometry(1,mobile?8:12,mobile?6:8));
    const tube=keep(new T.CylinderGeometry(cfg.radius*.9,cfg.radius*.7,ceiling,mobile?14:24,1,true));
    const puffs=mobile?8:12;
    const parts=sim.vents.map((v,vi)=>{
      const pad=keep(new T.MeshBasicMaterial({color:0xffa24a,transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide}));
      const ring=keep(new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.55,depthWrite:false}));
      const fog=keep(new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      const cloud=keep(new T.MeshLambertMaterial({color:0xffffff,emissive:0x8a8a92,transparent:true,opacity:0,depthWrite:false}));
      const floor=new T.Mesh(disc,pad);floor.rotation.x=-Math.PI/2;floor.position.set(v.x,1.5,v.z);
      const rings=[.02,.35,.7].map(h=>{const r=new T.Mesh(rim,ring);r.rotation.x=Math.PI/2;r.position.set(v.x,Math.max(2,ceiling*h),v.z);return r;});
      const col=new T.Mesh(tube,fog);col.position.set(v.x,ceiling/2,v.z);
      const balls=Array.from({length:puffs},(_,k)=>{const m=new T.Mesh(ball,cloud);m.userData={seed:(k*.61803+vi*.37)%1,a:k*2.4+vi};return m;});
      for(const o of [floor,...rings,col,...balls]){o.frustumCulled=false;group.add(o);}
      return {v,pad,ring,fog,cloud,balls,col,rings};
    });
    // Big brass gears turning between the islands. Decoration only.
    const brass=keep(new T.MeshLambertMaterial({color:0xd9a441,emissive:0x4a3210,side:T.DoubleSide}));
    const dark=keep(new T.MeshLambertMaterial({color:0x9a6a34,emissive:0x2a1a08,side:T.DoubleSide}));
    const gears=[[150,70,.4,26,14,1],[-175,105,2.3,32,16,-1],[60,135,3.9,22,12,1],[-40,55,5.3,28,14,-1]].slice(0,mobile?3:4).map(([d,y,a,r,teeth,dir],k)=>{
      const g=keep(new T.ExtrudeGeometry(gearShape(T,teeth,r),{depth:r*.16,bevelEnabled:false,curveSegments:mobile?6:10}));
      g.translate(0,0,-r*.08);
      const wheel=new T.Mesh(g,k%2?dark:brass);
      const hub=new T.Mesh(keep(new T.CylinderGeometry(r*.2,r*.2,r*.3,12)),k%2?brass:dark);hub.rotation.x=Math.PI/2;
      const holder=new T.Group();holder.add(wheel,hub);
      holder.position.set(Math.sin(a)*d*1.35,y,Math.cos(a)*d*1.35);
      holder.rotation.y=a+Math.PI/2;holder.name='clockwork-gear';
      group.add(holder);
      return {wheel,dir,rate:(6+k*2)*Math.PI/180};
    });
    let clock=0;
    return {group,
      tick(dt){
        sim.tick(dt);clock+=dt;
        const rally=sim.rally();
        for(const g of gears)g.wheel.rotation.z+=g.dir*g.rate*(rally==='calm'?1:2)*dt;
        for(const p of parts){
          const {v}=p,warn=v.phase==='warn',burst=v.phase==='burst';
          p.pad.opacity=burst?.42:warn?.28+.22*Math.sin(clock*16):.14;
          p.ring.opacity=burst?.9:warn?.75:.4;
          const fogTarget=burst?.16+.16*v.power:0;
          p.fog.opacity+=(fogTarget-p.fog.opacity)*Math.min(1,dt*8);
          p.col.visible=p.fog.opacity>.01;
          const cloudTarget=burst?.9*v.power+.05:warn?.35:0;
          p.cloud.opacity+=(cloudTarget-p.cloud.opacity)*Math.min(1,dt*8);
          const show=p.cloud.opacity>.02;
          const rise=burst?clock*.75:warn?clock*.12:0;
          const top=burst?ceiling*.85:ceiling*.12;
          p.rings.forEach((r,i)=>{r.position.y=burst?Math.max(2,ceiling*(((i+1)/4+clock*.6)%1)):Math.max(2,ceiling*[.02,.35,.7][i]);});
          for(const m of p.balls){
            m.visible=show;
            if(!show)continue;
            const {seed,a}=m.userData,f=(seed+rise)%1;
            const spread=cfg.radius*(.25+.5*f);
            m.position.set(v.x+Math.cos(a+f*3)*spread,2+f*top,v.z+Math.sin(a+f*3)*spread);
            m.scale.setScalar((burst?7:3.5)*(.7+f*.9));
          }
        }
      },
      dispose(){group.parent?.remove(group);for(const o of owned)o.dispose();}};
  }
  // Sunset Canyon: one looped racing line of rings around the arena. Passing
  // rings in order builds a capped tailwind (position offset only) that steers
  // toward the next ring. Entry and exit are free; flying it backwards gives nothing.
  function lanes(cfg,context){
    const isles=context?.islands||[];
    // Clearance from the nearest island edge; negative means the ring would overlap it.
    const room=(x,z)=>isles.reduce((m,{c,r})=>Math.min(m,Math.hypot(c.x-x,c.z-z)-r-cfg.radius-6),Infinity);
    const rings=[];
    for(let i=0;i<cfg.rings;i++){
      const a=i*2*Math.PI/cfg.rings;
      // First clear radius wins; if none is clear, keep the one with the most room.
      let d=cfg.course,best=-Infinity;
      for(const step of [0,14,-14,28,-28,42,-40,56]){
        const q=cfg.course+step,gap=room(Math.sin(a)*q,Math.cos(a)*q);
        if(gap>=0){d=q;break;}
        if(gap>best){best=gap;d=q;}
      }
      rings.push({i,x:Math.sin(a)*d,z:Math.cos(a)*d,y:cfg.height+cfg.wave*Math.sin(2*a),tx:Math.cos(a),tz:-Math.sin(a)});
    }
    const runs=new WeakMap();
    let clock=0,told=false;
    const level=n=>n>=6?cfg.speeds[2]:n>=3?cfg.speeds[1]:n>=1?cfg.speeds[0]:0;
    function tick(dt){
      clock+=dt;
      if(!told&&clock>2){told=true;context?.say?.('🏁 볼트의 비행 훈련장: 황금 고리를 순서대로 통과하면 점점 빨라져요','🏁 Bolt\'s flight course: pass the golden rings in order to keep gaining speed');}
    }
    function push(b,dt,weather){
      if(b.boss||b.falling||b.removed){runs.delete(b);return;}
      let run=runs.get(b);
      if(!run){run={combo:0,left:0,next:-1,last:-1,bonus:0,px:b.pos.x,py:b.pos.y,pz:b.pos.z};runs.set(b,run);}
      const ox=b.pos.x-run.px,oz=b.pos.z-run.pz; // the craft's own motion this frame
      let target=0;
      if(run.left>0){
        run.left-=dt;
        if(run.left<=0){run.combo=0;run.last=-1;}
        else{
          // On course: within a corridor around the leg from the last ring to
          // the next one, in all three axes. Leaving it sideways or by altitude
          // lets the tailwind fade and the combo window run out.
          const n=rings[run.next],l=rings[run.last],dx=n.x-b.pos.x,dz=n.z-b.pos.z,d=Math.hypot(dx,dz);
          const ex=n.x-l.x,ey=n.y-l.y,ez=n.z-l.z,qx=b.pos.x-l.x,qy=b.pos.y+6-l.y,qz=b.pos.z-l.z;
          const u=Math.max(0,Math.min(1,(qx*ex+qy*ey+qz*ez)/(ex*ex+ey*ey+ez*ez)));
          const stray=Math.hypot(qx-ex*u,qy-ey*u,qz-ez*u);
          if(stray<cfg.corridor&&d>1){target=level(run.combo);run.dx=dx/d;run.dz=dz/d;}
        }
      }
      const rate=target>run.bonus?dt/.35:dt/cfg.release;
      run.bonus+=Math.max(-cfg.speeds[2]*rate,Math.min(cfg.speeds[2]*rate,target-run.bonus));
      if(run.bonus>0&&run.dx!==undefined){b.pos.x+=run.dx*run.bonus*dt;b.pos.z+=run.dz*run.bonus*dt;}
      // Swept test over the whole frame (own motion plus tailwind), so a fast
      // craft cannot tunnel through a ring. It only counts when the craft's
      // own motion points with the flow; the tailwind alone never scores.
      for(const r of rings){
        if(r.i===run.last)continue;
        const before=(run.px-r.x)*r.tx+(run.pz-r.z)*r.tz,after=(b.pos.x-r.x)*r.tx+(b.pos.z-r.z)*r.tz;
        if(!(before<0&&after>=0)||ox*r.tx+oz*r.tz<=0)continue;
        const f=before/(before-after);
        const hx=run.px+(b.pos.x-run.px)*f-r.x,hy=run.py+(b.pos.y-run.py)*f+6-r.y,hz=run.pz+(b.pos.z-run.pz)*f-r.z;
        if(Math.hypot(hx,hy,hz)>cfg.radius)continue;
        run.combo=(r.i===run.next&&run.left>0)?run.combo+1:1;
        run.last=r.i;run.next=(r.i+1)%rings.length;run.left=cfg.window;
        context?.ride?.(b,'lane',run.combo,run.combo%rings.length===0);
        break;
      }
      run.px=b.pos.x;run.py=b.pos.y;run.pz=b.pos.z;
    }
    const of=b=>b&&runs.get(b);
    return {move:()=>0,push,tick,rings,of,me:context?.me,rush:context?.rush,max:cfg.speeds[2]};
  }
  function laneView(T,cfg,ceiling,mobile,sim){
    const group=new T.Group();group.name='wind-lanes';
    const owned=[];const keep=o=>{owned.push(o);return o;};
    const hoop=keep(new T.TorusGeometry(cfg.radius,1.4,8,mobile?30:48));
    const brass=keep(new T.MeshLambertMaterial({color:0xf0b24a,emissive:0x7a4a10}));
    const glow=keep(new T.MeshLambertMaterial({color:0xfff0a8,emissive:0xffc040}));
    const rock=keep(new T.MeshLambertMaterial({color:0xc46a44,emissive:0x3a1408,flatShading:true}));
    const rock2=keep(new T.MeshLambertMaterial({color:0xa9543a,emissive:0x30100a,flatShading:true}));
    const rough=(g,k)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const h=Math.sin(i*12.9898+k)*43758.5453;const f=1+((h-Math.floor(h))-.5)*.16;p.setXYZ(i,p.getX(i)*f,p.getY(i),p.getZ(i)*f);}g.computeVertexNormals();return g;};
    const R=cfg.radius;
    const archGeo=keep(new T.TorusGeometry(R+9,7.5,mobile?5:7,mobile?10:16,Math.PI));
    const legGeo=keep(rough(new T.CylinderGeometry(8,11,1,mobile?6:8,3),1));
    const mesaGeo=keep(rough(new T.CylinderGeometry(10,15,1,mobile?6:8,4),7));
    const meshes=sim.rings.map(r=>{
      const yaw=Math.atan2(r.tx,r.tz);
      const m=new T.Mesh(hoop,brass);m.position.set(r.x,r.y,r.z);m.rotation.y=yaw;m.frustumCulled=false;group.add(m);
      const sx=-r.tz,sz=r.tx; // across the course
      const ground=-8;
      if(r.i%3===0){
        // Stone arch straddling the ring, standing on the desert floor.
        const arch=new T.Mesh(archGeo,r.i%6?rock2:rock);arch.position.set(r.x,r.y,r.z);arch.rotation.y=yaw;group.add(arch);
        for(const side of [-1,1]){
          const h=r.y-ground;
          const leg=new T.Mesh(legGeo,r.i%6?rock2:rock);leg.scale.set(1,h,1);
          leg.position.set(r.x+sx*side*(R+9),ground+h/2,r.z+sz*side*(R+9));group.add(leg);
        }
      }else if(r.i%3===1){
        // Canyon gate: two tall mesas flanking the line.
        for(const side of [-1,1]){
          const h=r.y-ground+R+18+side*6;
          const mesa=new T.Mesh(mesaGeo,side>0?rock:rock2);mesa.scale.set(1,h,1);
          mesa.position.set(r.x+sx*side*(R+17),ground+h/2,r.z+sz*side*(R+17));group.add(mesa);
        }
      }
      return m;
    });
    // Checkered start banner over ring 0.
    const cv=document.createElement('canvas');cv.width=128;cv.height=32;const cx=cv.getContext('2d');
    for(let y=0;y<2;y++)for(let x=0;x<8;x++){cx.fillStyle=(x+y)%2?'#ffffff':'#2a2430';cx.fillRect(x*16,y*16,16,16);}
    const flagTex=keep(new T.CanvasTexture(cv));
    const flag=new T.Mesh(keep(new T.PlaneGeometry(R*2.2,R*.55)),keep(new T.MeshBasicMaterial({map:flagTex,side:T.DoubleSide})));
    {const r=sim.rings[0];flag.position.set(r.x,r.y+R+14,r.z);flag.rotation.y=Math.atan2(r.tx,r.tz);group.add(flag);}
    // Flow streaks along the whole loop plus speed lines around the player.
    const n=mobile?60:120,len=14,m2=mobile?16:28;
    const pos=new Float32Array((n+m2)*6);
    const geo=keep(new T.BufferGeometry());geo.setAttribute('position',new T.BufferAttribute(pos,3));
    const mat=keep(new T.LineBasicMaterial({color:0xfff3d6,transparent:true,opacity:.75,depthWrite:false}));
    const lines=new T.LineSegments(geo,mat);lines.frustumCulled=false;group.add(lines);
    const N=sim.rings.length;
    let travel=0,pulse=0;
    return {group,
      tick(dt){
        sim.tick(dt);travel+=dt*.045;pulse+=dt;
        for(let i=0;i<n;i++){
          const u=((i*.61803)%1+travel)%1*N,k=Math.floor(u),f=u-k,a=sim.rings[k],b=sim.rings[(k+1)%N];
          const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,z=a.z+(b.z-a.z)*f;
          const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1,ang=i*2.39996,rr=R*.8*Math.sqrt((i*.38197)%1);
          const ox=-dz/d*Math.cos(ang)*rr,oz=dx/d*Math.cos(ang)*rr,oy=Math.sin(ang)*rr;
          pos.set([x+ox,y+oy,z+oz,x+ox+dx/d*len,y+oy+(b.y-a.y)/d*len,z+oz+dz/d*len],i*6);
        }
        const me=sim.me?.(),run=sim.of(me),k=run?run.bonus/sim.max:0;
        sim.rush?.(k);
        for(let i=0;i<m2;i++){
          const o=(n+i)*6;
          if(!me||k<.05){pos.fill(0,o,o+6);continue;}
          const ang=i*2.39996,rr=9+((i*.61803)%1)*16,back=((i*.38197+pulse*2.2)%1)*60-20,L=10+k*22;
          const sx=-run.dz,sz=run.dx;
          const x=me.pos.x+sx*Math.cos(ang)*rr-run.dx*back,y=me.pos.y+6+Math.sin(ang)*rr,z=me.pos.z+sz*Math.cos(ang)*rr-run.dz*back;
          pos.set([x,y,z,x-run.dx*L,y,z-run.dz*L],o);
        }
        geo.attributes.position.needsUpdate=true;
        const next=run&&run.left>0?run.next:-1;
        meshes.forEach((m,i)=>{const on=i===next;m.material=on?glow:brass;m.scale.setScalar(on?1+.06*Math.sin(pulse*9):1);});
      },
      dispose(){sim.rush?.(0);group.parent?.remove(group);for(const o of owned)o.dispose();}};
  }
  function eruptions(cfg,context,random=Math.random){
    const isles=context?.islands||[];
    const free=(x,z)=>isles.every(({c,r})=>Math.hypot(c.x-x,c.z-z)>r+cfg.radius+4);
    const spots=[];
    for(let i=0;i<cfg.spots;i++){
      let x=0,z=0;
      for(let k=0;k<60;k++){
        const a=i*2*Math.PI/cfg.spots+.3+k*.31,d=(i%2?cfg.ring*2.3:cfg.ring)+(k%5)*13-(k%3)*9;
        x=Math.sin(a)*d;z=Math.cos(a)*d;
        if(free(x,z))break;
      }
      spots.push({x,z,phase:'wait',left:0,power:0,blast:0});
    }
    const burned=new WeakMap();
    let next=4,told=false;
    function tick(dt){
      next-=dt;
      if(next<=0){
        next=cfg.every;
        const idle=spots.filter(s=>s.phase==='wait');
        for(let n=0;n<cfg.pair&&idle.length;n++){
          const s=idle.splice(Math.floor(random()*idle.length),1)[0];
          s.phase='warn';s.left=cfg.warning;
        }
        if(!told){told=true;context?.say?.('🌋 용암 분출: 바닥의 원이 노랗게 깜빡이면 그 위 낮은 곳을 피하세요','🌋 Lava bursts: when a floor ring flashes yellow, stay out of the low air above it');}
      }
      for(const s of spots){
        if(s.phase==='wait')continue;
        s.left-=dt;
        if(s.phase==='warn'&&s.left<=0){s.phase='blast';s.left=cfg.blast;s.blast++;}
        else if(s.phase==='blast'&&s.left<=0){s.phase='wait';s.left=0;}
        s.power=s.phase==='blast'?Math.max(0,Math.min(1,s.left/.3,(cfg.blast-s.left)/.25)):0;
      }
    }
    function push(b,dt,weather){
      if(b.boss||b.falling||b.removed)return;
      for(const s of spots){
        if(!s.power||b.pos.y>cfg.height*s.power||(b.pos.x-s.x)**2+(b.pos.z-s.z)**2>cfg.radius**2)continue;
        const mark=burned.get(b),first=!mark||mark.spot!==s||mark.blast!==s.blast;
        if(first)burned.set(b,{spot:s,blast:s.blast});
        context?.burn?.(b,cfg.dps*s.power*dt,first);
        return;
      }
    }
    return {move:()=>0,push,tick,spots};
  }
  function eruptionView(T,cfg,ceiling,mobile,sim){
    const group=new T.Group();group.name='lava-vents';
    const owned=[];const keep=o=>{owned.push(o);return o;};
    const disc=keep(new T.CircleGeometry(cfg.radius,mobile?24:40));
    const rim=keep(new T.TorusGeometry(cfg.radius,.9,6,mobile?28:48));
    const tube=keep(new T.CylinderGeometry(cfg.radius*.62,cfg.radius*.8,1,mobile?12:20,1,true));
    const ball=keep(new T.SphereGeometry(1,mobile?7:10,mobile?5:7));
    const blobs=mobile?7:11;
    const parts=sim.spots.map((s,si)=>{
      const pad=keep(new T.MeshBasicMaterial({color:0xffd23a,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide}));
      const ring=keep(new T.MeshBasicMaterial({color:0x3a1410,transparent:true,opacity:.85,depthWrite:false}));
      const fire=keep(new T.MeshBasicMaterial({color:0xffe45a,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
      const glob=keep(new T.MeshBasicMaterial({color:0xfff6b0,transparent:true,opacity:0,depthWrite:false}));
      const floor=new T.Mesh(disc,pad);floor.rotation.x=-Math.PI/2;floor.position.set(s.x,-7.6,s.z);
      const edge=new T.Mesh(rim,ring);edge.rotation.x=Math.PI/2;edge.position.set(s.x,-7.4,s.z);
      const col=new T.Mesh(tube,fire);col.position.set(s.x,0,s.z);
      const balls=Array.from({length:blobs},(_,k)=>{const m=new T.Mesh(ball,glob);m.userData={seed:(k*.61803+si*.37)%1,a:k*2.4+si};return m;});
      for(const o of [floor,edge,col,...balls]){o.frustumCulled=false;group.add(o);}
      return {s,pad,ring,fire,glob,col,balls};
    });
    let clock=0;
    return {group,
      tick(dt){
        sim.tick(dt);clock+=dt;
        for(const p of parts){
          const {s}=p,warn=s.phase==='warn',blast=s.phase==='blast';
          p.pad.opacity=blast?.55:warn?.35+.3*Math.sin(clock*18):.1;
          p.ring.color.setHex(warn||blast?0xffe26a:0x3a1410);
          const top=cfg.height*s.power;
          p.fire.opacity=blast?.7+.2*Math.sin(clock*30):0;
          p.col.visible=blast&&top>1;
          if(p.col.visible){p.col.scale.set(1,top+8,1);p.col.position.y=-8+(top+8)/2;}
          p.glob.opacity=blast?.95:warn?.8:0;
          const show=blast||warn;
          for(const m of p.balls){
            m.visible=show;
            if(!show)continue;
            const {seed,a}=m.userData,f=(seed+clock*(blast?1.1:.5))%1;
            const reach=blast?top+6:10,spread=cfg.radius*(blast?.55:.7)*(.3+.7*((seed*7.3)%1));
            m.position.set(s.x+Math.cos(a+f*2)*spread,-7+f*reach,s.z+Math.sin(a+f*2)*spread);
            m.scale.setScalar(blast?3.2+2.6*(1-f):1.1+.8*(1-f));
          }
        }
      },
      dispose(){group.parent?.remove(group);for(const o of owned)o.dispose();}};
  }
  function festival(cfg,context,random=Math.random){
    const isles=context?.islands||[];
    const free=(x,z)=>isles.every(({c,r})=>Math.hypot(c.x-x,c.z-z)>r+cfg.radius+6);
    const F={phase:'wait',left:cfg.first,rings:[],event:0};
    const got=new WeakMap();
    function place(){
      const base=random()*Math.PI*2,rings=[];
      for(let i=0;i<cfg.rings;i++){
        let x=0,z=0,a=0;
        for(let k=0;k<40;k++){
          a=base+i*2*Math.PI/cfg.rings+(random()-.5)*.6+k*.37;
          const d=cfg.near+random()*(cfg.far-cfg.near);
          x=Math.sin(a)*d;z=Math.cos(a)*d;
          if(free(x,z))break;
        }
        rings.push({x,y:cfg.low+random()*(cfg.high-cfg.low),z,face:a});
      }
      return rings;
    }
    function tick(dt){
      F.left-=dt;
      if(F.phase==='wait'&&F.left<=0){
        F.phase='announce';F.left=cfg.announce;F.rings=place();F.event++;
        context?.say?.('🎺 왕실 축제! 무지개 고리를 통과하면 필살기가 차요','🎺 Royal festival! Fly through a rainbow ring to charge your ultimate','bell');
      }else if(F.phase==='announce'&&F.left<=0){F.phase='open';F.left=cfg.open;}
      else if(F.phase==='open'&&F.left<=0){F.phase='wait';F.left=cfg.every-cfg.announce-cfg.open;}
    }
    // Each craft is rewarded once per ring and at most cfg.cap per festival. Rings never disappear for others.
    function push(b,dt,weather){
      if(F.phase!=='open'||b.boss||b.falling||b.removed)return;
      let mine=got.get(b);
      if(!mine||mine.event!==F.event){mine={event:F.event,rings:new Set(),total:0};got.set(b,mine);}
      if(mine.total>=cfg.cap)return;
      F.rings.forEach((r,i)=>{
        if(mine.rings.has(i)||mine.total>=cfg.cap)return;
        if((b.pos.x-r.x)**2+(b.pos.y-r.y)**2+(b.pos.z-r.z)**2>(cfg.radius*.9)**2)return;
        mine.rings.add(i);mine.total+=cfg.charge;
        context?.cheer?.(b,cfg.charge,mine.total>=cfg.cap);
      });
    }
    const taken=(b,i)=>{const m=b&&got.get(b);return !!m&&m.event===F.event&&(m.rings.has(i)||m.total>=cfg.cap);};
    return {move:()=>0,push,tick,state:F,taken,me:context?.me};
  }
  function festivalView(T,cfg,ceiling,mobile,sim){
    const group=new T.Group();group.name='royal-festival';
    const F=sim.state,R=cfg.radius;
    const seg=mobile?40:64,tor=new T.TorusGeometry(R,2.6,mobile?6:8,seg);
    // Rainbow by angle around the ring, baked once into vertex colours.
    const pa=tor.attributes.position,col=new Float32Array(pa.count*3),c=new T.Color();
    for(let i=0;i<pa.count;i++){c.setHSL((Math.atan2(pa.getY(i),pa.getX(i))/(Math.PI*2)+1)%1,.95,.62);col.set([c.r,c.g,c.b],i*3);}
    tor.setAttribute('color',new T.BufferAttribute(col,3));
    const beamG=new T.CylinderGeometry(1.8,1.8,1,8,1,true);
    const n=Math.min(40,cfg.rings*(mobile?10:13)),sp=new Float32Array(n*3),sc=new Float32Array(n*3);
    for(let i=0;i<n;i++){c.setHSL((i*.61803)%1,.9,.7);sc.set([c.r,c.g,c.b],i*3);}
    const sparkG=new T.BufferGeometry();sparkG.setAttribute('position',new T.BufferAttribute(sp,3));sparkG.setAttribute('color',new T.BufferAttribute(sc,3));
    const sparkM=new T.PointsMaterial({size:mobile?3.4:4,vertexColors:true,transparent:true,opacity:0,depthWrite:false});
    const sparks=new T.Points(sparkG,sparkM);sparks.frustumCulled=false;group.add(sparks);
    const parts=Array.from({length:cfg.rings},()=>{
      const rm=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false});
      const bm=new T.MeshBasicMaterial({color:0xfff2b0,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
      const ring=new T.Mesh(tor,rm),beam=new T.Mesh(beamG,bm);
      ring.frustumCulled=beam.frustumCulled=false;ring.visible=beam.visible=false;
      group.add(ring,beam);return {ring,beam,rm,bm};
    });
    let clock=0;
    return {group,
      tick(dt){
        sim.tick(dt);clock+=dt;
        const on=F.phase==='announce'||F.phase==='open',open=F.phase==='open',me=sim.me?.();
        // Fade in during the fanfare, fade out over the last second.
        const k=!on?0:open?Math.min(1,F.left/1):1-F.left/cfg.announce;
        sparkM.opacity=open?.9*k:0;sparks.visible=open;
        parts.forEach((p,i)=>{
          const r=F.rings[i];p.ring.visible=p.beam.visible=on&&!!r;
          if(!p.ring.visible)return;
          const done=open&&sim.taken(me,i);
          p.ring.position.set(r.x,r.y,r.z);p.ring.rotation.set(0,r.face,0);
          p.ring.scale.setScalar(open?1+.04*Math.sin(clock*4+i):.55+.45*k);
          p.rm.opacity=(open?(done?.22:.95):.5)*k;
          p.beam.position.set(r.x,r.y+R+90,r.z);p.beam.scale.set(1,180,1);
          p.bm.opacity=(done?.06:.5+.12*Math.sin(clock*5+i))*k;
          if(!open)return;
          const per=n/cfg.rings|0;
          for(let j=0;j<per;j++){
            const q=i*per+j,a=j/per*Math.PI*2+clock*.9,w=R+4+2.5*Math.sin(clock*3+j);
            const lx=Math.cos(a)*w,ly=Math.sin(a)*w;
            sp.set([r.x+lx*Math.cos(r.face),r.y+ly,r.z-lx*Math.sin(r.face)],q*3);
          }
        });
        if(open)sparkG.attributes.position.needsUpdate=true;
      },
      dispose(){group.parent?.remove(group);tor.dispose();beamG.dispose();sparkG.dispose();sparkM.dispose();for(const p of parts){p.rm.dispose();p.bm.dispose();}}};
  }
  const drivers={
    pollen:{physics:cfg=>({move:pollen(cfg)}),view:pollenView},
    meteor:{physics:meteors,view:starView},
    gust:{physics:gusts,view:gustView},
    festival:{physics:festival,view:festivalView},
    eruption:{physics:eruptions,view:eruptionView},
    lane:{physics:lanes,view:laneView},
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
  if(typeof module==='object'&&module.exports)module.exports={CFG,inside,pollen,meteors,gusts,steam,lanes,eruptions,festival};
  else root.MapEffects={start,stop,tick,apply,glide:id=>active&&active.id===id?active.glide:1};
})(globalThis);
