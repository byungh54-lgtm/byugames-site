'use strict';
// Final picture pass shared by every map: speed blur, sun shafts, soft glow and a colour grade.
// It copies the finished frame (antialiasing kept) and draws it back once. Full on PC, light on phones, off when slow.
window.Cinema=(()=>{
  const T=THREE,OFF=/[?&]cine=0/.test(location.search),CALM=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // shadow tint, light tint, saturation, contrast, shafts, glow
  const LOOK={
    sky:[[.97,.96,1.06],[1.05,1.01,.95],1.08,1.05,.30,.22], storm:[[.93,.99,1.06],[1.05,1.01,.96],1.10,1.08,.85,.30],
    sunset:[[.96,.94,1.06],[1.07,1.00,.91],1.08,1.06,.65,.30], ice:[[.93,.98,1.07],[1.03,1.01,.98],1.10,1.06,.22,.18],
    volcano:[[.97,.93,1.04],[1.08,1.00,.90],1.08,1.07,.45,.36], night:[[.95,.94,1.08],[1.03,1.01,1.02],1.08,1.05,.35,.36],
    bloom:[[.98,.96,1.05],[1.04,1.01,.97],1.08,1.06,.12,.12], gear:[[.96,.97,1.04],[1.06,1.01,.93],1.07,1.06,.34,.22]};
  const SUN={sky:new T.Vector3(-.23,.33,.82).normalize()},DEF=new T.Vector3(-.17,.40,.82).normalize();
  let tex=null,mat={},quad,sc,cam,W=0,H=0,speed=0,on=!OFF,dead=false,n=0,ft=0,fn=0,slow=0;const v=new T.Vector3(),f=new T.Vector3();
  const frag=full=>`
  uniform sampler2D f;uniform vec2 sun,px;uniform vec3 lo,hi;uniform float sp,sat,con,ray,glow,asp,seed;varying vec2 u;
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
  void main(){vec2 d=u-vec2(.5,.54);float j=ign(gl_FragCoord.xy+seed*5.588);
   vec2 e0=d*vec2(min(1.,asp*.62),d.y<0.?.34:1.);float away=smoothstep(.17,.58,length(e0));
   vec3 c=texture2D(f,u).rgb;
   if(sp>.01&&away>.01){vec3 a=c;float k=sp*away*.13;for(int i=1;i<${full?10:6};i++)a+=texture2D(f,u-d*k*(float(i)-j)/${full?'10.':'6.'}).rgb;c=a/${full?'10.':'6.'};}
   ${full?`vec3 g=vec3(0.);vec2 o=px*14.;
   g+=texture2DLodEXT(f,u+o*vec2(1.,.4),4.).rgb+texture2DLodEXT(f,u+o*vec2(-.4,1.),4.).rgb+texture2DLodEXT(f,u-o*vec2(1.,.4),4.).rgb+texture2DLodEXT(f,u-o*vec2(-.4,1.),4.).rgb;
   g+=(texture2DLodEXT(f,u+o*vec2(2.6,-2.6),5.).rgb+texture2DLodEXT(f,u-o*vec2(2.6,-2.6),5.).rgb)*1.;g/=6.;
   c+=g*smoothstep(.70,1.,L(g))*glow*(1.-c);
   if(ray>.004){vec2 q=(sun-u)/16.,p=u+q*j;float s=0.,w=1.;for(int i=0;i<16;i++){vec2 e=step(vec2(0.),p)*step(p,vec2(1.));s+=smoothstep(.74,1.,L(texture2DLodEXT(f,p,3.).rgb))*w*e.x*e.y;w*=.93;p+=q;}
    float near=1.-smoothstep(.0,1.15,length((u-sun)*vec2(asp,1.)));c+=hi*hi*vec3(1.,.93,.78)*s/10.*ray*near*(1.-c*.65);}`:''}
   float l=L(c);c*=mix(lo,hi,smoothstep(.12,.82,l));c=mix(vec3(L(c)),c,sat);c=mix(c,c*c*(3.-2.*c),(con-1.)*2.2);
   c*=1.-.20*smoothstep(.45,1.05,length((u-.5)*vec2(1.25,1.)));
   gl_FragColor=vec4(c+(j-.5)/255.,1.);}`;
  function make(full){return new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,fog:false,uniforms:{f:{value:null},sun:{value:new T.Vector2()},px:{value:new T.Vector2()},lo:{value:new T.Vector3()},hi:{value:new T.Vector3()},sp:{value:0},sat:{value:1},con:{value:1},ray:{value:0},glow:{value:0},asp:{value:1},seed:{value:0}},
    vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:frag(full)});}
  function setup(R){sc=new T.Scene();cam=new T.Camera();quad=new T.Mesh(new T.PlaneGeometry(2,2),null);quad.frustumCulled=false;sc.add(quad);mat.full=make(true);mat.lite=make(false);}
  function size(R,w,h,full){if(tex&&W===w&&H===h)return;if(tex)tex.dispose();W=w;H=h;tex=new T.DataTexture(null,w,h,T.RGBFormat);tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;}
  function render(R,camera,dt){
    if(!on||dead||state==='menu'||!R.capabilities.isWebGL2||QL<1||!LOOK[curMap])return false;
    const full=QL>=2&&!IS_TOUCH,p=player;n++;
    // on phones this pass is the first thing to go when the picture gets slow
    if(IS_TOUCH&&state==='play'&&!paused&&matchTime>5){ft+=Math.min(.2,dt);fn++;if(ft>=2.5){slow=fn/ft<42?slow+1:0;ft=fn=0;if(slow>=2){dead=true;SEA.value=0;return false;}}}
    // blur follows speed through the air; a boost always reads as fast
    let want=0;if(p&&p.alive&&!CALM&&!(BX.on&&BX.intro>0)){const s=Math.hypot(p.vel.x,p.vel.z);want=Math.max(p.boostT>0?.75+.25*Math.min(1,s/60):0,Math.min(1,Math.max(0,(s-30)/32))*.55);}
    speed+=(want-speed)*Math.min(1,dt*(want>speed?7:3.2));
    const L=LOOK[curMap];
    try{
      if(!sc)setup(R);const g=R.getContext(),w=g.drawingBufferWidth,h=g.drawingBufferHeight;size(R,w,h);const m=full?mat.full:mat.lite,U=m.uniforms;quad.material=m;
      if(!R.properties.get(tex).__webglTexture)R.initTexture(tex);
      R.setRenderTarget(null);R.state.activeTexture(g.TEXTURE0);R.state.bindTexture(g.TEXTURE_2D,R.properties.get(tex).__webglTexture);
      g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h);if(full)g.generateMipmap(g.TEXTURE_2D);else{g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);}
      R.state.unbindTexture();
      U.f.value=tex;U.px.value.set(1/w,1/h);U.asp.value=w/h;U.sp.value=speed<.01?0:speed;U.seed.value=n%64;U.lo.value.fromArray(L[0]);U.hi.value.fromArray(L[1]);U.sat.value=L[2];U.con.value=L[3];U.glow.value=L[5];
      if(full){const s=SUN[curMap]||DEF;camera.getWorldDirection(f);const a=f.dot(s);v.copy(s).multiplyScalar(1000).add(camera.position).project(camera);U.sun.value.set(v.x*.5+.5,v.y*.5+.5);U.ray.value=L[4]*Math.min(1,Math.max(0,(a-.45)/.35));}
      const ac=R.autoClear;R.autoClear=false;R.render(sc,cam);R.autoClear=ac;
    }catch(e){dead=true;console.info('Cinema off:',e&&e.message);return false;}
    return true;}
  const SEA=window.CINE_SEA||{value:0};SEA.value=on?1:0;
  return {render,toggle:x=>{on=x===undefined?!on:!!x;SEA.value=on?1:0;return on;},info:()=>({on,dead,speed:+speed.toFixed(2),n,W,H})};
})();
