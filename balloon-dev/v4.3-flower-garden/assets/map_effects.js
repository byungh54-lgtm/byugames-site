/* Local environmental effects. Wind displaces a craft without feeding back into
   its engine velocity, burner heat, weather objectives, or network snapshots. */
(function (root) {
  'use strict';
  const CFG = {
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

  const drivers={pollen:{physics:pollen, view:pollenView}};
  let active=null;
  function stop(){
    if(active)active.view.dispose();
    active=null;
  }
  function start(world,id,online,ready,ceiling,mobile){
    stop();
    const cfg=CFG[id];
    if(!cfg || online || !ready)return;
    const driver=drivers[cfg.kind];
    const view=driver.view(root.THREE,cfg,ceiling,mobile);
    world.add(view.group);
    active={id,view,move:driver.physics(cfg)};
  }
  function tick(dt,id,online){
    if(!active)return;
    if(online || id!==active.id)return stop();
    active.view.tick(dt);
  }
  function apply(b,dt,id,online,weather){
    if(active && !online && active.id===id)b.pos.y+=active.move(b,dt,weather);
  }
  if(typeof module==='object'&&module.exports)module.exports={CFG,inside,pollen};
  else root.MapEffects={start,stop,tick,apply};
})(globalThis);
