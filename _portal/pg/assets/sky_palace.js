// Royal Balloon Palace: procedural hero island for the PC sky map.
window.SkyPalace=(()=>{
if(typeof THREE==='undefined')return null;
// Phones and tablets get the same palace with fewer polygons, baked sky and cheaper lighting.
const PC=matchMedia('(hover:hover) and (pointer:fine)').matches,FORCE=/[?&]palace=1/.test(location.search),LT=/[?&]palace=lite/.test(location.search)||(!PC&&!FORCE);
const T=THREE,V=(x,y,z)=>new T.Vector3(x,y,z),TAU=Math.PI*2;
let s0=7;const R=()=>{s0=(s0*16807)%2147483647;return s0/2147483647;},rr=(a,b)=>a+(b-a)*R();
const h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);};
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (h2(i,j)*(1-u)+h2(i+1,j)*u)*(1-v)+(h2(i,j+1)*(1-u)+h2(i+1,j+1)*u)*v;};
const fbm=(x,y,o=4)=>{let a=.5,s=0;for(let i=0;i<o;i++){s+=a*vn(x,y);x=x*2.03+17;y=y*2.03+9;a*=.5;}return s;};
// ---- merged buckets
const B={};
const C=c=>new T.Color(c).convertSRGBToLinear();
function put(b,g,m,c,o={}){
  g=g.index?g.toNonIndexed():g;if(m)g.applyMatrix4(m);
  if(!o.smooth)g.computeVertexNormals();
  const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,k=C(c),q=B[b]||(B[b]={p:[],n:[],u:[],c:[]}),j=o.j===undefined?.06:o.j,t=1+rr(-j,j);
  g.computeBoundingBox();const y0=g.boundingBox.min.y,h=Math.max(.01,g.boundingBox.max.y-y0);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
    q.p.push(x,y,z);q.n.push(nx,ny,nz);
    if(o.uv==='own'&&u)q.u.push(u.getX(i)*(o.su||1),u.getY(i)*(o.sv||1));
    else{ // triplanar-like world UV
      const a=Math.abs(nx),b2=Math.abs(ny),d=Math.abs(nz);
      if(b2>.75)q.u.push(x/8,z/8);else{const an=Math.atan2(z-(o.cz||0),x-(o.cx||0));o.r?q.u.push(an*o.r/8,y/8):q.u.push((a>d?z:x)/8,y/8);}
    }
    const ao=o.ao===undefined?.62+.38*Math.min(1,(y-y0)/Math.min(h,o.aoH||9)):o.ao; // contact darkening
    q.c.push(k.r*t*ao,k.g*t*ao*(.985+.015*ao),k.b*t*(ao*.93+.07));
  }
}
const M=(x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(sx,sy,sz));
const box=(b,x,y,z,w,h,d,ry,c,o)=>put(b,new T.BoxGeometry(w,h,d),M(x,y+h/2,z,ry),c,o);
const cyl=(b,x,y,z,r1,r0,h,c,n=24,o={})=>put(b,new T.CylinderGeometry(r1,r0,h,LT?(n>30?28:n>12?10:n>6?6:4):n,1,!!o.open),M(x,y+h/2,z,o.ry||0),c,Object.assign({r:(r0+r1)/2,cx:x,cz:z},o));
const STONE='#dcbd98',STONE2='#c49d78',TRIM='#efd9b8',ROOF='#b8322f',ROOF2='#962640',GOLD='#ffc65a',WOOD='#8a5a3a';
// ---- textures
function tex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;}
const brick=(bump)=>tex(512,512,(g,w,h)=>{g.fillStyle=bump?'#555':'#94806f';g.fillRect(0,0,w,h);const rows=8,rh=h/rows;for(let r=0;r<rows;r++){let x=(r%2)*-38;while(x<w){const bw=60+h2(r,Math.round(x))*34,v=h2(r*7+1,Math.round(x)+3);const L=bump?170+v*80:196+v*59;g.fillStyle=bump?`rgb(${L},${L},${L})`:`rgb(${L},${L-3-v*6},${L-8-v*10})`;g.beginPath();const y=r*rh+2,ww=bw-4,hh=rh-4,q=7;g.moveTo(x+q,y);g.arcTo(x+ww,y,x+ww,y+hh,q);g.arcTo(x+ww,y+hh,x,y+hh,q);g.arcTo(x,y+hh,x,y,q);g.arcTo(x,y,x+ww,y,q);g.fill();x+=bw;}}});
const tiles=(bump)=>tex(256,256,(g,w,h)=>{g.fillStyle=bump?'#333':'#a89a98';g.fillRect(0,0,w,h);const n=8,s=w/n;for(let r=n;r>=-1;r--)for(let i=-1;i<=n;i++){const v=h2(((i%n)+n)%n,((r%n)+n)%n),L=bump?130+v*110:165+v*90,x=i*s+(r%2?s/2:0),y=r*s;const gr=g.createLinearGradient(0,y,0,y+s*1.3);gr.addColorStop(0,`rgb(${L*.5|0},${L*.47|0},${L*.5|0})`);gr.addColorStop(1,`rgb(${L|0},${L|0},${L|0})`);g.fillStyle=gr;g.beginPath();g.moveTo(x+1,y);g.lineTo(x+s-1,y);g.lineTo(x+s-1,y+s*.7);g.arc(x+s/2,y+s*.7,s/2-1,0,Math.PI);g.fill();}});
// ---- parts
function windowA(x,y,z,ry,w,h,lit=true){ // arched, recessed frame + pane
  const sh=new T.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(w/2,h-w/2);sh.absarc(0,h-w/2,w/2,0,Math.PI);
  const f=new T.Shape(),e=w*.2;f.moveTo(-w/2-e,-e);f.lineTo(w/2+e,-e);f.lineTo(w/2+e,h-w/2);f.absarc(0,h-w/2,w/2+e,0,Math.PI);f.holes.push(sh);
  if(LT)put('trim',new T.ShapeGeometry(f,3),M(x+Math.sin(ry)*.3,y,z+Math.cos(ry)*.3,ry),TRIM,{ao:.95});else put('trim',new T.ExtrudeGeometry(f,{depth:.5,bevelEnabled:false,curveSegments:7}),M(x,y,z,ry),TRIM,{ao:.95});
  put(lit?'glow':'dark',new T.ShapeGeometry(sh,LT?3:7),M(x+Math.sin(ry)*.12,y,z+Math.cos(ry)*.12,ry),lit?(R()<.5?'#ffc04e':'#ff9f38'):'#4a4a6e',{ao:1,j:.12});
  if(!LT)box('trim',x+Math.sin(ry)*.25,y,z+Math.cos(ry)*.25,w*.09,h*.97,.18,ry,'#c9a988',{ao:1});
}
function crenel(cx,y,cz,r,c,w=1.7,h=1.8,skip){const n=Math.max(8,Math.floor(TAU*r/(w*2)));for(let i=0;i<n;i++){const a=i/n*TAU;if(skip&&skip(a))continue;box('stone',cx+Math.sin(a)*r,y,cz+Math.cos(a)*r,w,h,1.1,a,c,{ao:.98});}}
function band(cx,y,cz,r,h,c=TRIM,n=40){cyl('trim',cx,y,cz,r,r*.985,h,c,n,{ao:.96});}
function cone(cx,y,cz,r,h,c=ROOF){ // flared roof with finial
  const pts=[];for(let i=0;i<=9;i++){const t=i/9;pts.push(new T.Vector2(Math.max(.02,r*Math.pow(1-t,1.35)*(1)+r*.13*Math.exp(-t*9)),t*h));}
  put('roof',new T.LatheGeometry(LT?pts.filter((_,i)=>i%2===0||i===9):pts,LT?12:22),M(cx,y,cz),c,{uv:'own',su:Math.max(3,Math.round(r*1.3)),sv:h/7,smooth:true,ao:1});
  put('dark',new T.CircleGeometry(r*1.12,22),M(cx,y,cz,0,1,1,1,Math.PI/2),'#6b4038',{ao:1});
  cyl('gold',cx,y+h-.4,cz,.16,.3,2.4,GOLD,8,{ao:1});put('gold',new T.SphereGeometry(.62,10,8),M(cx,y+h+.7,cz),GOLD,{smooth:true,ao:1});
}
function flag(x,y,z,s,c,ry){cyl('wood',x,y,z,.12,.16,s*1.9,'#d9b98a',6,{ao:1});const g=new T.PlaneGeometry(s*1.8,s*.8,10,1);const p=g.attributes.position;for(let i=0;i<p.count;i++){const u=(p.getX(i)+s*.9)/(s*1.8);p.setZ(i,Math.sin(u*6)*.32*s*u);p.setY(i,p.getY(i)*(1-u*.45));p.setX(i,p.getX(i)+s*.9);}g.computeVertexNormals();put('cloth',g,M(x,y+s*1.45,z,ry),c,{ao:1});}
function tower(x,z,y,r,h,rh,o={}){
  cyl('stone',x,y,z,r*.93,r*1.08,h,o.c||STONE,22,{aoH:12});
  cyl('stone',x,y,z,r*1.12,r*1.26,2.4,STONE2,22);
  for(let k=1;k<=(o.b||2);k++)band(x,y+h*k/((o.b||2)+1),z,r*1.03,.55,TRIM,22);
  const n=Math.max(4,Math.round(r*1.6));for(let k=0;k<Math.floor(h/9);k++)for(let i=0;i<n;i++)if(R()<.62){const a=i/n*TAU+k*.5+(o.a||0),yy=y+4+k*9;if(yy>y+h-4)continue;windowA(x+Math.sin(a)*r*1.005,yy,z+Math.cos(a)*r*1.005,a,r*.26+.25,r*.55+1.1,R()<.75);}
  // corbelled head
  cyl('stone',x,y+h-.6,z,r*1.24,r*.95,1.6,STONE2,22,{ao:.8});cyl('stone',x,y+h+1,z,r*1.24,r*1.24,3,o.c||STONE,22,{ao:.95});band(x,y+h+3.6,z,r*1.32,.6,TRIM,22);
  for(let i=0;i<8;i+=LT?2:1){const a=i/8*TAU;windowA(x+Math.sin(a)*r*1.25,y+h+1.25,z+Math.cos(a)*r*1.25,a,r*.24,1.9,true);}
  cone(x,y+h+4.1,z,r*1.42,rh,o.roof||ROOF);
  if(o.flag)flag(x,y+h+4.1+rh+1,z,o.flag,o.fc||'#ffd766',.6+R()*.5);
}
function house(x,z,y,ry,s){
  const w=s*rr(1,1.25),d=s*rr(1.1,1.4),h=s*rr(.85,1.3),wc=['#fff0d8','#f7dfc0','#ffe6c9','#f1e3dc'][R()*4|0],rc=[ROOF,'#c9553f','#e0704a',ROOF2,'#3d6f9e'][R()*5|0];
  box('plaster',x,y,z,w,h,d,ry,wc,{aoH:3});box('stone',x,y,z,w*1.06,h*.22,d*1.05,ry,STONE2);
  const sh=new T.Shape();sh.moveTo(-w*.64,0);sh.lineTo(w*.64,0);sh.lineTo(0,w*.72);sh.closePath();
  const rg=new T.ExtrudeGeometry(sh,{depth:d*1.16,bevelEnabled:false});rg.translate(0,0,-d*.58);put('roofw',rg,M(x,y+h*.98,z,ry),rc,{ao:1});
  const f=(lx,ly,lz)=>{const c=Math.cos(ry),q=Math.sin(ry);return [x+lx*c+lz*q,y+ly,z-lx*q+lz*c];};
  for(const sg of [1,-1])for(const lx of [-.27,.27]){const p=f(lx*w,h*.38,sg*d*.505);windowA(p[0],p[1],p[2],ry+(sg<0?Math.PI:0),s*.2,s*.36,R()<.85);}
  const p=f(0,h*1.12,d*.585);windowA(p[0],p[1],p[2],ry,s*.17,s*.3,true);
  const q=f(w*.3,h*1.05,-d*.2);box('stone',q[0],q[1],q[2],s*.2,s*.75,s*.2,ry,'#caa58a',{ao:1});
}
// ---- balloon (original striped royal craft) used for the dome and moored craft
function gores(cx,cy,cz,r,c1,c2,n=16,squash=1.08){
  for(let i=0;i<n;i++){const g=new T.SphereGeometry(r,LT?2:5,LT?13:26,i/n*TAU,TAU/n,0,Math.PI*.93),p=g.attributes.position;
    for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),a=Math.atan2(z,x),lo=Math.max(0,-y/r),f=Math.cos((((a+TAU*2)/(TAU/n))%1-.5)*Math.PI),b=1+.055*f;const t=1-lo*lo*.22;p.setXYZ(k,x*b*t,y*squash,z*b*t);}
    g.computeVertexNormals();put('silk',g,M(cx,cy,cz),i%2?c1:c2,{smooth:true,ao:1,j:.02});}
}
function craft(x,y,z,s,c1,c2){gores(x,y,z,s,c1,c2,12,1.12);band(x,y-s*.12,z,s*1.085,s*.16,GOLD,36);
  for(let i=0;i<6;i++){const a=i/6*TAU;const g=new T.CylinderGeometry(.06,.06,s*.95,4);put('wood',g,M(x+Math.sin(a)*s*.33,y-s*1.45,z+Math.cos(a)*s*.33),'#7a5236',{ao:1});}
  cyl('wood',x,y-s*2.15,z,s*.36,s*.27,s*.42,'#b9794a',14,{ao:.95});cyl('gold',x,y-s*1.77,z,s*.39,s*.39,s*.07,GOLD,14,{ao:1});put('glow',new T.SphereGeometry(s*.1,8,6),M(x,y-s*1.2,z),'#ffd37a',{ao:1});}
// ---- island
const edge=a=>104+9*Math.sin(a*2+.6)+6*Math.sin(a*3+2)+4*Math.sin(a*7)+3*Math.sin(a*13+1);
const pathD=(x,z)=>{let d=Math.abs(x+6*Math.sin(z*.05))-4.2;if(z<40)d=99;const r=Math.hypot(x,z);return Math.min(d,Math.abs(r-64+3*Math.sin(Math.atan2(x,z)*4))-1.7);};
const ground=(x,z)=>{const r=Math.hypot(x,z),e=edge(Math.atan2(x,z)),t=r/e;let y=0;if(r>58){const k=Math.min(1,(r-58)/16);y+=k*(fbm(x*.035+3,z*.035,4)-.42)*17;}y-=Math.pow(Math.max(0,t-.8)/.2,2)*6;return y;};
function island(){
  const nr=LT?26:44,na=LT?120:240,p=[],c=[],u=[],idx=[],g1=C('#5f8c36'),g2=C('#8aa342'),g3=C('#3f6d33'),pa=C('#c79f6e'),rk=C('#a98a78'),q=new T.Color();
  for(let i=0;i<=nr;i++)for(let j=0;j<=na;j++){const a=j/na*TAU,t=i/nr,r=edge(a)*t,x=Math.sin(a)*r,z=Math.cos(a)*r;p.push(x,ground(x,z),z);u.push(x/9,z/9);
    const m=fbm(x*.06,z*.06+5,3);q.copy(g1).lerp(g2,Math.min(1,Math.max(0,(m-.4)*3.2))).lerp(g3,Math.max(0,.42-m)*2.4);const d=pathD(x,z);if(d<1.4)q.lerp(pa,Math.min(1,(1.4-d)/1.6));if(r<57)q.lerp(pa,.8);if(t>.9)q.lerp(g3,(t-.9)/.14);c.push(q.r,q.g,q.b);}
  for(let i=0;i<nr;i++)for(let j=0;j<na;j++){const a=i*(na+1)+j,b=a+na+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);g.computeVertexNormals();
  // underside: terraced hanging rock
  const P=[],K=[],I=[],ny=LT?28:60,c1=C('#a97a5e'),c2=C('#744d55'),c3=C('#493858'),gr=C('#55782f');
  for(let i=0;i<=ny;i++)for(let j=0;j<=na;j++){const a=j/na*TAU,t=i/ny,sp=.5+.5*Math.sin(a*5+1.3+Math.sin(a*2))+.35*Math.sin(a*11);
    const depth=48+62*Math.pow(Math.max(0,sp),1.6)*.75;let prof=Math.pow(1-t,.62)*(1-.18*Math.sin(t*Math.PI));
    const led=Math.floor(t*9+fbm(a*3,1)*2)/9;prof*=1-.05*((t*9+fbm(a*3,1)*2)%1);
    const cr=1-.16*Math.pow(Math.abs(Math.sin(a*17+fbm(a*8,t*4)*5)),6)*(1-t*.5)+.26*(fbm(a*9+Math.cos(a)*4,t*9,5)-.5)-.10*Math.pow(1-Math.abs(2*fbm(a*21,t*5+3,3)-1),5);
    const bl=Math.min(1,t/.07),r=edge(a)*Math.max(.02,prof*bl+(1-bl)*(1-.5*t))*(1+(cr-1)*bl),x=Math.sin(a)*r,z=Math.cos(a)*r,y0=ground(Math.sin(a)*edge(a),Math.cos(a)*edge(a));
    P.push(x,y0-t*depth*(.75+.25*t),z);const n=fbm(a*12,t*16+led*5,3);q.copy(c1).lerp(c2,Math.min(1,t*1.5+(n-.5)*.7)).lerp(c3,Math.max(0,t-.45)*1.3);{const e=.035+.085*fbm(a*23,2,3);if(t<e)q.lerp(gr,.9*(1-t/e*.5));}q.multiplyScalar(.72+.5*n);K.push(q.r,q.g,q.b);}
  for(let i=0;i<ny;i++)for(let j=0;j<na;j++){const a=i*(na+1)+j,b=a+na+1;I.push(a,b,a+1,b,b+1,a+1);}
  let w=new T.BufferGeometry();w.setAttribute('position',new T.Float32BufferAttribute(P,3));w.setAttribute('color',new T.Float32BufferAttribute(K,3));w.setIndex(I);w=w.toNonIndexed();w.computeVertexNormals();
  return [g,w];
}
const mats={};
const lam=p=>new T.MeshLambertMaterial({vertexColors:true,map:p.map||null,side:p.side===undefined?T.FrontSide:p.side,emissive:p.emissive||0,emissiveIntensity:p.emissiveIntensity||1});
function build(o={}){
  s0=7;for(const k in B)delete B[k];
  // outer curtain wall with twelve towers
  const RW=50,gate=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.17;
  for(let i=0;i<96;i++){const a=(i+.5)/96*TAU;if(gate(a))continue;box('stone',Math.sin(a)*RW,-2,Math.cos(a)*RW,3.5,15,3,a,STONE,{aoH:11,j:.03});box('trim',Math.sin(a)*RW,12.3,Math.cos(a)*RW,3.5,.6,3.7,a,TRIM,{ao:.95});}
  crenel(0,13,0,RW+1.3,STONE,1.6,1.7,gate);
  for(let i=0;i<10;i++){const a=(i+.5)/10*TAU;tower(Math.sin(a)*RW,Math.cos(a)*RW,-2,3.9,20+(i%2)*5,11,{b:2,flag:i%2?2.4:0,fc:i%4?'#ffd766':'#5aa0e8',roof:i%2?ROOF:ROOF2});}
  // gatehouse
  for(const sx of [-1,1])tower(sx*10.5,RW+1,-2,4.8,27,14,{b:3,flag:3,fc:'#ffd766'});
  box('stone',0,11,RW+.6,17,12,5,0,STONE,{ao:.95});box('trim',0,22.6,RW+.6,18,.8,6,0,TRIM,{ao:1});for(let i=-3;i<=3;i++)box('stone',i*2.4,23.4,RW+3,1.4,1.7,1,0,STONE,{ao:1});
  {const s=new T.Shape();s.moveTo(-6.4,0);s.lineTo(-6.4,14);s.lineTo(6.4,14);s.lineTo(6.4,0);s.lineTo(4.4,0);s.lineTo(4.4,7);s.absarc(0,7,4.4,0,Math.PI);s.lineTo(-4.4,0);put('stone',new T.ExtrudeGeometry(s,{depth:5.4,bevelEnabled:false,curveSegments:16}),M(0,-1,RW-2),STONE2);
   for(const i of [-1,0,1])windowA(i*4.4,14.2,RW+3.12,0,1.9,4.2,true);}
  // village between walls
  for(let k=0;k<2;k++){const r=k?37.5:43.6,n=k?20:26;for(let i=0;i<n;i++){const a=(i+.5*k+.3)/n*TAU;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.27)continue;house(Math.sin(a)*(r+rr(-.8,.8)),Math.cos(a)*(r+rr(-.8,.8)),-.2+k*2.2,a+(k?0:Math.PI)+rr(-.2,.2),rr(3.5,4.7));}}
  cyl('stone',0,-1,0,40,41,3,STONE2,60);
  // palace tiers: polygonal drums with pilasters, arcades and balustrades
  const tier=(y,r,h,n,o={})=>{
    cyl('stone',0,y,0,r,r*1.02,h,STONE,n*2,{aoH:14,j:.01});cyl('stone',0,y,0,r*1.05,r*1.08,3,STONE2,n*2);
    for(let i=0;i<n;i++){const a=i/n*TAU,x=Math.sin(a),z=Math.cos(a);box('trim',x*(r+.4),y,z*(r+.4),2.1,h,1.8,a,TRIM,{aoH:9});box('gold',x*(r+.7),y+h-3.1,z*(r+.7),2.5,.7,2,a,GOLD,{ao:1});
      const b=(i+.5)/n*TAU,w=TAU*r/n*.36;if(o.skip&&o.skip(b))continue;for(let k=0;k<o.rows;k++)windowA(Math.sin(b)*(r*1.0+.12),y+4+k*(h-5)/o.rows,Math.cos(b)*(r*1.0+.12),b,w,(h-7)/o.rows*.82,R()<.88);}
    band(0,y+h-1.4,0,r+1.6,1.2,TRIM,n*2);band(0,y+h-.2,0,r+2.4,.9,STONE2,n*2);
    const nb=LT?0:n*5;for(let i=0;i<nb;i++){const a=i/nb*TAU;cyl('trim',Math.sin(a)*(r+1.9),y+h+.7,Math.cos(a)*(r+1.9),.24,.3,1.5,TRIM,6,{ao:1});}
    put('trim',new T.TorusGeometry(r+1.9,.34,6,n*4),M(0,y+h+2.3,0,0,1,1,1,Math.PI/2),TRIM,{ao:1});
  };
  tier(0,30,27,18,{rows:2,skip:b=>Math.abs(Math.atan2(Math.sin(b),Math.cos(b)))<.2});
  tier(27,21.5,23,14,{rows:2});
  tier(50,14,17,10,{rows:1});
  // terrace gardens
  for(const [y,r0,r1,n] of [[27.6,23.8,29.6,46],[50.6,16,21,24]])for(let i=0;i<n;i++){const a=i/n*TAU+rr(-.04,.04),r=rr(r0,r1);put('leafs',new T.IcosahedronGeometry(rr(.8,1.6),1),M(Math.sin(a)*r,y+.9,Math.cos(a)*r),['#6fa544','#8fbd52','#e98aa8','#5b933f'][R()*4|0],{ao:.95,smooth:true});}
  // corner towers on each tier
  for(let i=0;i<6;i++){const a=(i+.5)/6*TAU;tower(Math.sin(a)*30.5,Math.cos(a)*30.5,0,4.3,36+(i%3)*5,17,{b:4,flag:i%2?0:3,fc:'#5aa0e8',roof:i%2?ROOF2:ROOF});}
  for(let i=0;i<5;i++){const a=i/5*TAU+.32;tower(Math.sin(a)*21.5,Math.cos(a)*21.5,27,3.1,31+(i%2)*7,15,{b:4,flag:i%2?2.6:0});}
  for(let i=0;i<4;i++){const a=(i+.5)/4*TAU;tower(Math.sin(a)*13.8,Math.cos(a)*13.8,50,2,24,12,{b:3,roof:'#e7a640'});}
  // grand stair and portal
  for(let i=0;i<26;i++)box('trim',0,-1,47-i*.68,13-i*.12,1+i*.36,.72,0,i%2?TRIM:'#f0dcc0',{ao:.97,j:.02});
  for(const sx of [-1,1])for(let i=0;i<5;i++){box('stone',sx*(7.4-i*.32),-1,45.6-i*3.4,1.5,3.2+i*1.85,1.5,0,STONE);put('glow',new T.SphereGeometry(.55,8,6),M(sx*(7.4-i*.32),2.9+i*1.85,45.6-i*3.4),'#ffdc8a',{ao:1});}
  {const s=new T.Shape();s.moveTo(-7,0);s.lineTo(7,0);s.lineTo(7,12);s.lineTo(0,18.5);s.lineTo(-7,12);const d=new T.Path();d.moveTo(-3.6,0);d.lineTo(3.6,0);d.lineTo(3.6,6);d.absarc(0,6,3.6,0,Math.PI);s.holes.push(d);put('stone',new T.ExtrudeGeometry(s,{depth:5,bevelEnabled:false,curveSegments:16}),M(0,8,26.6),STONE);
   const dd=new T.Shape();dd.moveTo(-3.6,0);dd.lineTo(3.6,0);dd.lineTo(3.6,6);dd.absarc(0,6,3.6,0,Math.PI);put('glow',new T.ShapeGeometry(dd,16),M(0,8,30.6),'#ffbf66',{ao:.9});
   put('roof',new T.BoxGeometry(10.4,.9,6.4),M(-3.6,23.9,29.4,0,1,1,1,0,.747),ROOF,{ao:1});put('roof',new T.BoxGeometry(10.4,.9,6.4),M(3.6,23.9,29.4,0,1,1,1,0,-.747),ROOF,{ao:1});put('gold',new T.TorusGeometry(1.5,.28,8,20),M(0,20,31.8),GOLD,{ao:1});}
  // long banners
  for(const a of [-.33,.33,-.98,.98])for(const [r,y,h] of [[31.3,9,13]]){const g=new T.PlaneGeometry(3.4,h,1,8);put('cloth',g,M(Math.sin(a)*(r+.9),y+h/2,Math.cos(a)*(r+.9),a),Math.abs(a)<.5?'#c9304a':'#3e79c4',{ao:1});put('gold',new T.CircleGeometry(.95,16),M(Math.sin(a)*(r+1),y+h*.62,Math.cos(a)*(r+1),a),GOLD,{ao:1});}
  // crown: the kingdom's first balloon, resting on an open rotunda
  cyl('trim',0,67,0,12,12.6,1.6,TRIM,36,{ao:.95});
  for(let i=0;i<12;i++){const a=i/12*TAU;cyl('trim',Math.sin(a)*9.6,68.4,Math.cos(a)*9.6,.62,.75,10,TRIM,10,{ao:.95});}
  put('glow',new T.SphereGeometry(2.6,16,12),M(0,72.5,0),'#ffc766',{ao:1});cyl('gold',0,68.4,0,1.2,2.6,2.4,GOLD,14,{ao:.9});
  cyl('trim',0,78.2,0,11.4,11,1.6,TRIM,36,{ao:.95});cyl('gold',0,79.7,0,10.6,11.2,.9,GOLD,36,{ao:1});
  gores(0,96,0,17.5,'#e2433f','#fff1d6',20,1.06);
  for(const [y,r,h] of [[93.2,17.9,3.2]]){cyl('gold',0,y,0,r*1.03,r*1.03,h,GOLD,60,{ao:1});for(let i=0;i<20;i++){const a=i/20*TAU;put('silk',new T.SphereGeometry(.95,10,8),M(Math.sin(a)*r*1.045,y+h/2,Math.cos(a)*r*1.045),i%2?'#3e79c4':'#c9304a',{smooth:true,ao:1});}}
  {const y=113.6;cyl('gold',0,y,0,4.6,3.9,2.2,GOLD,24,{ao:1});for(let i=0;i<8;i++){const a=i/8*TAU;put('gold',new T.ConeGeometry(1.25,5,4),M(Math.sin(a)*4.4,y+4.2,Math.cos(a)*4.4,a,1,1,.5),GOLD,{ao:1});put('silk',new T.SphereGeometry(.55,8,6),M(Math.sin(a)*4.4,y+7,Math.cos(a)*4.4),'#fff0c8',{ao:1});}put('silk',new T.SphereGeometry(3.4,16,10,0,TAU,0,1.6),M(0,y+1.8,0),'#c9304a',{smooth:true,ao:1});put('gold',new T.OctahedronGeometry(1.5),M(0,y+7.2,0),'#fff2b8',{ao:1});}
  // flying buttress ribbons between the tier towers and the crown
  for(let i=0;i<4;i++){const a=(i+.5)/4*TAU,cv=new T.QuadraticBezierCurve3(V(Math.sin(a)*13.8,77,Math.cos(a)*13.8),V(Math.sin(a)*21,88,Math.cos(a)*21),V(Math.sin(a)*18.2,95,Math.cos(a)*18.2));put('gold',new T.TubeGeometry(cv,14,.36,6),null,GOLD,{ao:1});}
  // air docks with moored craft
  const dock=[[1.05,38,14,['#4a90d9','#fff1d6']],[-1.2,36,12,['#f2a33a','#fff1d6']],[2.6,34,11,['#7a62c8','#ffe2f0']],[-2.45,36,12,['#48b08c','#fff6d8']]];
  for(const [a,y,L,cs] of dock){const s=Math.sin(a),c=Math.cos(a);for(let i=0;i<L;i++)box('wood',s*(35+i*2),y-12,c*(35+i*2),5,.5,1.8,a,i%2?'#b07a4c':'#9a683f',{ao:1});for(let i=0;i<L;i+=3)for(const sx of [-1,1]){const x=s*(35+i*2)+c*sx*2.4,z=c*(35+i*2)-s*sx*2.4;cyl('wood',x,y-12,z,.2,.2,2.4,'#6f4a30',6,{ao:1});cyl('wood',x,y-26,z,.3,.45,14,'#6f4a30',6,{ao:.8});if(i%2===0)put('glow',new T.SphereGeometry(.38,6,5),M(x,y-9.4,z),'#ffd98a',{ao:1});}
    const e=35+L*2+4;craft(s*e,y+4,c*e,7.6,cs[0],cs[1]);}
  // moat pools and waterfalls
  // outside hamlets
  for(let i=0;i<34;i++){const a=rr(0,TAU),r=rr(68,90);const x=Math.sin(a)*r,z=Math.cos(a)*r;if(pathD(x,z)<4||r>edge(a)-9)continue;house(x,z,ground(x,z)-.6,a+rr(-.5,.5),rr(3,4.2));}
  for(let i=0;i<22;i++){const z=56+i*2.1;for(const sx of [-1,1]){if(i%3)continue;const x=-6*Math.sin(z*.05)+sx*5.6;cyl('wood',x,ground(x,z),z,.14,.2,3.4,'#5f4634',6,{ao:1});put('glow',new T.SphereGeometry(.45,8,6),M(x,ground(x,z)+3.7,z),'#ffd98a',{ao:1});}}
  // ---- materials
  const bt=brick(false),bb=brick(true),tt=tiles(false),tb=tiles(true),Sm=p=>LT?lam(p):new T.MeshStandardMaterial(Object.assign({vertexColors:true,roughness:.86,metalness:0},p));
  Object.assign(mats,{stone:Sm({map:bt,bumpMap:bb,bumpScale:.35}),plaster:Sm({}),trim:Sm({roughness:.75}),roof:Sm({map:tt,bumpMap:tb,bumpScale:.45,roughness:.62}),roofw:Sm({map:tt,bumpMap:tb,bumpScale:.14,roughness:.75}),gold:Sm({metalness:.55,roughness:.32,emissive:0x5a3200,emissiveIntensity:.35}),glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),dark:Sm({roughness:.5,side:T.DoubleSide}),wood:Sm({}),cloth:Sm({side:T.DoubleSide,roughness:.95}),silk:Sm({roughness:.55}),leafs:Sm({roughness:1})});
  const root=new T.Group();let tris=0;
  for(const k in B){const q=B[k],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(q.u,2));g.setAttribute('color',new T.Float32BufferAttribute(q.c,3));const m=new T.Mesh(g,mats[k]);m.name=k;m.castShadow=k!=='glow';m.receiveShadow=k!=='glow';root.add(m);tris+=q.p.length/9;}
  const [gt,gr]=island();
  const gm=new T.Mesh(gt,Sm({roughness:1}));gm.receiveShadow=true;root.add(gm);const rm=new T.Mesh(gr,Sm({roughness:1,side:T.DoubleSide}));rm.receiveShadow=true;rm.castShadow=true;root.add(rm);tris+=gt.index.count/3+gr.attributes.position.count/3;
  // forest: instanced puffs, broad + conifer
  const blob=(sd)=>{const q=B.tmp={p:[],n:[],u:[],c:[]};const old=s0;s0=sd;
    put('tmp',new T.CylinderGeometry(.12,.2,1.3,5),M(0,.5,0),'#8a5c40',{ao:.6});const tn=q.p.length;
    for(let i=0;i<8;i++){if(LT&&(i===2||i===4||i===6))continue;const a=i*2.4,k=i/8,r=rr(.5,.72)*(1-.22*k),R1=(i<5?.74:.36),g=new T.IcosahedronGeometry(r,0);
      put('tmp',g,M(Math.sin(a)*R1,1.35+k*1.2+rr(-.12,.12),Math.cos(a)*R1,a,1,.88,1,a*.7),'#ffffff',{ao:1,j:.14});}
    s0=old;const n=q.p.length/3;for(let i=tn/3;i<n;i++){const y=q.p[i*3+1],l=Math.hypot(q.p[i*3],y-1.7,q.p[i*3+2]),s=(.34+.78*Math.min(1,Math.max(0,(y-.8)/1.9)))*(.7+.3*Math.min(1,l/1.1));for(let k=0;k<3;k++)q.c[i*3+k]*=s;q.n[i*3]=q.n[i*3]*.62+q.p[i*3]/l*.38;q.n[i*3+1]=q.n[i*3+1]*.62+(y-1.7)/l*.38;q.n[i*3+2]=q.n[i*3+2]*.62+q.p[i*3+2]/l*.38;}
    delete B.tmp;return q;};
  const con=()=>{B.tmp={p:[],n:[],u:[],c:[]};for(let i=0;i<4;i++)put('tmp',new T.ConeGeometry(1.15-i*.24,1.5,8,1,true),M(0,1+i*.85,0,i),'#ffffff',{ao:.55+.15*i,j:0});const q=B.tmp;delete B.tmp;return q;};
  const inst=(q,list,cols)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));g.setAttribute('color',new T.Float32BufferAttribute(q.c,3));const m=new T.InstancedMesh(g,mats.leafs,list.length);list.forEach((l,i)=>{m.setMatrixAt(i,M(l[0],l[1],l[2],l[3],l[4],l[4]*l[5],l[4]));m.setColorAt(i,C(cols[l[6]%cols.length]).multiplyScalar(.85+.3*h2(l[0],l[2])));});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;root.add(m);tris+=q.p.length/9*list.length;};
  const A=[[],[],[]];let tries=0;while(A[0].length+A[1].length+A[2].length<(LT?620:1900)&&tries++<20000){const a=rr(0,TAU),r=Math.sqrt(rr(54*54,108*108)),x=Math.sin(a)*r,z=Math.cos(a)*r;if(r>edge(a)*.965||pathD(x,z)<2.2)continue;const dens=fbm(x*.045+9,z*.045,3);if(dens<.36&&R()<.8)continue;const k=dens>.58&&R()<.6?2:R()*2|0;A[k].push([x,ground(x,z)-.5,z,rr(0,6),rr(1.15,2.15)*(k===2?1.15:1)*(LT?1.35:1),rr(.9,1.25),R()*9|0]);}
  const gc=['#55802f','#688f36','#466f31','#7f9638','#5c8636','#a8702f','#456f36','#bf6a80','#638c38'];inst(blob(11),A[0],gc);inst(blob(29),A[1],gc);inst(con(),A[2],['#2c5a38','#38683c','#29523a']);
  {B.tmp={p:[],n:[],u:[],c:[]};for(let i=0;i<5;i++){const a=i*1.26;put('tmp',new T.ConeGeometry(.13,1,3,1,true),M(Math.sin(a)*.22,.45,Math.cos(a)*.22,a,1,1,1,.35),'#ffffff',{ao:1,j:.1});}const q=B.tmp;delete B.tmp;const L=[];let k=0;while(L.length<(LT?0:1500)&&k++<40000){const a=rr(0,TAU),r=Math.sqrt(rr(53*53,112*112)),x=Math.sin(a)*r,z=Math.cos(a)*r;if(r>edge(a)*.99||pathD(x,z)<.7)continue;L.push([x,ground(x,z)-.05,z,rr(0,6),rr(.7,1.5),1,R()<.12?3+(R()*3|0):R()*3|0]);}if(L.length)inst(q,L,['#6b963a','#89a844','#55802f','#f2b8c8','#ffe08a','#fff3e0']);
   const E=[];for(let i=0;i<(LT?110:260);i++){const a=rr(0,TAU),r=edge(a)*rr(.955,.995),x=Math.sin(a)*r,z=Math.cos(a)*r;if(pathD(x,z)<1.5||Math.abs(((a-.62+9.42)%TAU)-3.1416)<.07||Math.abs(((a+.72+9.42)%TAU)-3.1416)<.06||Math.abs(((a-2.1+9.42)%TAU)-3.1416)<.06)continue;E.push([x,ground(x,z)-1.5,z,rr(0,6),rr(.75,1.15),rr(.55,.8),R()*9|0]);}inst(blob(43),E,gc);}
  // waterfalls
  const wt=tex(64,256,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<90;i++){const x=h2(i,1)*w,l=60+h2(i,2)*190,y=h2(i,3)*h;g.fillStyle=`rgba(255,255,255,${.12+h2(i,4)*.35})`;for(const d of [0,-h])g.fillRect(x,y+d,1+h2(i,5)*3,l);}g.fillStyle='rgba(190,225,255,.42)';g.fillRect(0,0,w,h);});
  const wm=new T.MeshBasicMaterial({map:wt,transparent:true,depthWrite:false,side:T.DoubleSide,color:0xffeef0});
  for(const [a,w] of [[.62,8],[-.72,6.5],[2.1,8]]){const e=edge(a),g=new T.PlaneGeometry(w,96,6,28),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=.5-p.getY(i)/96,x=p.getX(i);p.setXYZ(i,x*(1+.5*t),-t*96,2.4+7*Math.sqrt(t)-Math.abs(x)*.08+Math.sin(t*17+x)*.25);}const m=new T.Mesh(g,wm);const y=ground(Math.sin(a)*(e-1),Math.cos(a)*(e-1));m.position.set(Math.sin(a)*(e-1.5),y+1,Math.cos(a)*(e-1.5));m.rotation.y=a;m.renderOrder=3;root.add(m);
    const st=new T.PlaneGeometry(w,34,3,20);const q=st.attributes.position;for(let i=0;i<q.count;i++){const u=q.getX(i),t=(q.getY(i)+17)/34,r=e+1-t*34,an=a+Math.sin(t*5)*.05,x=Math.sin(an)*r+Math.cos(a)*u*(1-t*.5),z=Math.cos(an)*r-Math.sin(a)*u*(1-t*.5);q.setXYZ(i,x,ground(x,z)+.55,z);}st.computeVertexNormals();const sm=new T.Mesh(st,LT?new T.MeshLambertMaterial({color:C('#6fc3e6'),side:T.DoubleSide}):new T.MeshStandardMaterial({color:C('#6fc3e6'),roughness:.12,metalness:.1,side:T.DoubleSide}));sm.receiveShadow=true;root.add(sm);}
  root.userData.tris=Math.round(tris);return root;
}
// ---- cloud sea + sky
const MU='uniform float mk;uniform vec3 mc;';
const MIST={k:{value:0},c:{value:new T.Vector3(.62,.56,.66)}};
const NOISE=`float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec2 h22(vec2 p){float q=h(p);return vec2(q,h(p+q*7.1+3.7));}
float puff(vec2 p){vec2 i=floor(p),f=fract(p);float s=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(i+g);vec2 d=g+.15+.7*o-f;float r=.62+.42*h(i+g+9.3);float k=max(0.,1.-dot(d,d)/(r*r));s=max(s,sqrt(k)*(.62+.38*r))+.10*k;}return s;}
float cloudH(vec2 p,float fine){float a=fb(p*.0026);float big=smoothstep(.30,.72,a);vec2 q=p+22.*vec2(n(p*.02),n(p*.02+7.))-11.;
 float y=(a-.5)*62.+puff(q*.0085)*20.+puff(q*.021+4.)*9.;y+=puff(q*.052+11.)*4.;if(fine>0.)y+=(puff(p*.125+fb(p*.05)*2.)*1.6+(fb(p*.03)-.5)*9.)*fine;return y-34.;}`;
function skyDome(sun){return new T.Mesh(new T.SphereGeometry(2400,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{s:{value:sun.clone().normalize()},t:{value:0},mk:MIST.k,mc:MIST.c},vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:NOISE+`varying vec3 d;uniform vec3 s;uniform float t;uniform float mk;uniform vec3 mc;void main(){vec3 v=normalize(d);float y=max(v.y,0.);float sd=max(dot(v,s),0.);
 vec3 c=mix(vec3(1.,.70,.56),vec3(.93,.55,.68),smoothstep(0.,.14,y));c=mix(c,vec3(.50,.45,.80),smoothstep(.08,.42,y));c=mix(c,vec3(.20,.30,.66),smoothstep(.35,.95,y));
 c+=vec3(1.,.62,.28)*pow(sd,7.)*.42+vec3(1.,.85,.55)*pow(sd,90.)*.9;
 vec2 q=v.xz/(y+.16);float w=fb(q*vec2(1.1,2.2)+vec2(t*.004,0.)+fb(q*1.7)*.8);float cl=smoothstep(.50,.80,w)*smoothstep(.02,.2,y);vec3 cc=mix(vec3(.80,.52,.72),vec3(1.,.84,.70),smoothstep(.5,.85,w)*.5+.5*pow(sd,2.));c=mix(c,cc,cl*.75);c=mix(c,vec3(.95,.58,.56),smoothstep(.0,-.05,v.y));
 gl_FragColor=vec4(mix(c,mc,mk),1.);}`}));}
// Phones: the sky is painted once into a texture instead of being computed for every pixel.
function bakeSky(renderer,dome){
  const rt=new T.WebGLRenderTarget(2048,1024,{magFilter:T.LinearFilter,minFilter:T.LinearFilter,depthBuffer:false}),old=dome.material;rt.texture.wrapS=T.RepeatWrapping;
  const m=new T.ShaderMaterial({uniforms:{s:old.uniforms.s,t:{value:0},mk:{value:0},mc:MIST.c},depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:old.fragmentShader.replace('varying vec3 d;','varying vec2 q;').replace('vec3 v=normalize(d);','float az=q.x*6.2831853,el=(q.y-.5)*3.1415927;vec3 v=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el));')});
  const sc=new T.Scene(),k=new T.Mesh(new T.PlaneGeometry(2,2),m);k.frustumCulled=false;sc.add(k);bakeTo(renderer,rt,sc);k.geometry.dispose();m.dispose();
  dome.material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{m:{value:rt.texture},t:{value:0},mk:MIST.k,mc:MIST.c},vertexShader:old.vertexShader,fragmentShader:'uniform sampler2D m;uniform float mk;uniform vec3 mc;varying vec3 d;void main(){vec3 v=normalize(d);gl_FragColor=vec4(mix(texture2D(m,vec2(atan(v.x,v.z)/6.2831853,asin(clamp(v.y,-1.,1.))/3.1415927+.5)).rgb,mc,mk),1.);}'});old.dispose();
}
function bakeTo(renderer,rt,sc){const old=renderer.getRenderTarget(),en=renderer.outputEncoding,tm=renderer.toneMapping,ac=renderer.autoClear;renderer.outputEncoding=T.LinearEncoding;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=true;renderer.setRenderTarget(rt);renderer.render(sc,new T.Camera());renderer.setRenderTarget(old);renderer.outputEncoding=en;renderer.toneMapping=tm;renderer.autoClear=ac;}
// The relief is baked once; a mirrored texture drifts for free afterwards.
const SPAN=2600;
function bakeSea(renderer,sun){
  const rt=new T.WebGLRenderTarget(LT?1024:2048,LT?1024:2048,{wrapS:T.MirroredRepeatWrapping,wrapT:T.MirroredRepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,depthBuffer:false});rt.texture.anisotropy=8;
  const m=new T.ShaderMaterial({uniforms:{s:{value:sun}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:NOISE+`varying vec2 u;uniform vec3 s;float H(vec2 p){return cloudH(p,1.);}void main(){vec2 p=(u-.5)*${SPAN}.;float e=1.7,h0=H(p);vec3 N=normalize(vec3(h0-H(p+vec2(e,0.)),e*1.35,h0-H(p+vec2(0.,e))));float o=clamp((H(p+s.xz*26.)-h0-10.)/34.,0.,1.);gl_FragColor=vec4(N.x*.5+.5,N.z*.5+.5,clamp((h0+90.)/160.,0.,1.),1.-o);}`});
  const q=new T.Mesh(new T.PlaneGeometry(2,2),m),sc=new T.Scene();q.frustumCulled=false;sc.add(q);const old=renderer.getRenderTarget(),en=renderer.outputEncoding,tm=renderer.toneMapping,ac=renderer.autoClear;renderer.outputEncoding=T.LinearEncoding;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=true;renderer.setRenderTarget(rt);renderer.render(sc,new T.Camera());renderer.setRenderTarget(old);renderer.outputEncoding=en;renderer.toneMapping=tm;renderer.autoClear=ac;q.geometry.dispose();m.dispose();return rt;
}
function cloudSea(renderer,sun,level){sun=sun.clone().normalize();const rt=bakeSea(renderer,sun),g=new T.PlaneGeometry(4600,4600,LT?96:200,LT?96:200);g.rotateX(-Math.PI/2);{const p=g.attributes.position,f=v=>Math.sign(v)*Math.pow(Math.abs(v)/2300,1.7)*2300;for(let i=0;i<p.count;i++){p.setX(i,f(p.getX(i)));p.setZ(i,f(p.getZ(i)));}}
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{s:{value:sun},t:{value:0},b:{value:rt.texture},mk:MIST.k,mc:MIST.c},vertexShader:`uniform sampler2D b;uniform float t;varying vec3 w;varying vec2 u;void main(){vec4 q=modelMatrix*vec4(position,1.);u=(q.xz+vec2(t*2.2,t*.9))/${SPAN}.+.5;q.y+=texture2D(b,u).b*160.-90.;w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
 fragmentShader:`uniform sampler2D b;uniform vec3 s;varying vec3 w;varying vec2 u;${MU}void main(){vec4 q=texture2D(b,u);vec2 mr=1.-2.*mod(floor(u),2.);vec2 n=(q.rg*2.-1.)*mr;float nd=1.-smoothstep(80.,620.,length(w.xz-cameraPosition.xz));vec2 u2=u*4.3+.37,m2=1.-2.*mod(floor(u2),2.);n+=(texture2D(b,u2).rg*2.-1.)*m2*.5*nd;n*=min(1.,.96/max(.001,length(n)));vec3 N=vec3(n.x,sqrt(max(0.,1.-dot(n,n))),n.y);float h0=q.b*160.-90.,dist=length(w.xz-cameraPosition.xz),occ=1.-q.a;
 vec3 v=normalize(cameraPosition-w),sh2=normalize(vec3(s.x,0.,s.z));float dl=dot(N,s)*.5+.5,hg=smoothstep(-52.,24.,h0),lit=smoothstep(.30,.95,dl)*(1.-.55*occ);
 vec3 hi=mix(vec3(.98,.60,.55),vec3(1.,.83,.70),hg),c=mix(mix(vec3(.37,.25,.55),vec3(.72,.43,.66),hg*.85),hi,lit*(.35+.65*hg));
 float back=pow(max(dot(-v,s),0.),3.);c+=vec3(1.,.55,.28)*back*.35*hg;c+=vec3(1.,.72,.62)*pow(1.-max(dot(N,v),0.),2.5)*.16*hg;
 vec3 hz=mix(vec3(.93,.55,.60),vec3(1.,.70,.50),pow(max(dot(normalize(vec3(-v.x,0.,-v.z)),sh2),0.),3.));c=mix(c,hz,smoothstep(380.,2050.,dist)*.98);gl_FragColor=vec4(mix(c,mc,min(1.,mk*(.75+dist*.0012))),1.);}`}));m.position.y=level;m.frustumCulled=false;m.userData.rt=rt;return m;}
// soft lit puffs floating on the sea: normals and density are baked into an atlas
let puffT=null;
function puffTex(){
  if(puffT)return puffT;const N=160,A=2,S=N*A,d=new Uint8Array(S*S*4);
  for(let q=0;q<4;q++){const sp=[];s0=101+q*37;for(let i=0;i<34;i++){const a=rr(0,TAU),l=Math.sqrt(R())*.62;const x=Math.cos(a)*l,y=Math.sin(a)*l*.55-.1;sp.push([x,y,rr(.16,.36)*(1.15-l*.8),rr(-.2,.25)]);}
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/N*2-1,v=j/N*2-1,w=.075*(fbm(u*5+q*9,v*5,4)-.5)*4,U=u+w,W=v+.075*(fbm(u*5+40,v*5+q*5,4)-.5)*4;let z=-1,nx=0,ny=0,al=0;
      for(const [x,y,r2,o] of sp){const dx=(U-x)/r2,dy=(W-y)/r2,k=dx*dx+dy*dy;if(k<1.7)al+=Math.pow(Math.max(0,1-k/1.7),1.6)*.95;if(k<1){const zz=o+Math.sqrt(1-k)*r2;const we=Math.exp((zz-z)*9);if(z<-.9){z=zz;nx=dx;ny=dy;}else{const t=we/(1+we);z=Math.max(z,zz);nx=nx*(1-t)+dx*t;ny=ny*(1-t)+dy*t;}}}
      const f=fbm(u*9+q*3,v*9,4),ed=Math.max(0,1-Math.pow(Math.max(Math.abs(u),Math.abs(v)),6));al=Math.min(1,al*(.55+.9*f))*ed;const k=((j+(q>>1)*N)*S+i+(q&1)*N)*4;d[k]=127+nx*120;d[k+1]=127+ny*120;d[k+2]=f*255;d[k+3]=al*255;}}
  const tx=new T.DataTexture(d,S,S,T.RGBAFormat);tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;tx.generateMipmaps=true;tx.needsUpdate=true;return puffT=tx;
}
function seaPuffs(count){s0=55;const L=[];for(let i=0;i<count;i++){const a=rr(0,TAU),l=95+Math.pow(R(),1.35)*1750,x=Math.cos(a)*l,z=Math.sin(a)*l,m=fbm(x*.0035+4,z*.0035,3);if(m<.40&&R()<.65){i-=.35;continue;}const z0=rr(70,170)*(1+l*.0006);L.push([x,rr(-20,4)+(m-.45)*85-6,z,z0,R()*4|0,rr(-.35,.35)]);}return L;}
// L: [x,y,z,size,shape,tilt]; dark 0 = sunset cloud, 1 = storm cloud
function puffs(sun,level,L,dark=0){
  const tx=puffTex(),g=new T.InstancedBufferGeometry(),pl=new T.PlaneGeometry(2,2);g.index=pl.index;g.setAttribute('position',pl.attributes.position);g.setAttribute('uv',pl.attributes.uv);
  const c=new T.InstancedBufferAttribute(new Float32Array(L.length*4),4),e=new T.InstancedBufferAttribute(new Float32Array(L.length*2),2);g.setAttribute('ic',c);g.setAttribute('ie',e);g.instanceCount=L.length;
  const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{dk:{value:dark},m:{value:tx},s:{value:sun.clone().normalize()},mk:MIST.k,mc:MIST.c},vertexShader:`attribute vec4 ic;attribute vec2 ie;varying vec2 u;varying vec3 w,rt,up,fw;varying float y;void main(){vec3 c=(modelMatrix*vec4(ic.xyz,1.)).xyz;fw=normalize(cameraPosition-c);rt=normalize(cross(vec3(0,1,0),fw));up=cross(fw,rt);float a=ie.y,co=cos(a),si=sin(a);vec2 p=vec2(position.x*co-position.y*si,position.x*si+position.y*co);w=c+(rt*p.x+up*p.y*.62)*ic.w;y=(w.y-c.y)/ic.w+ic.y*.006;u=(uv+vec2(mod(ie.x,2.),floor(ie.x/2.)))*.5;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
   fragmentShader:`uniform float mk,dk;uniform vec3 mc;uniform sampler2D m;uniform vec3 s;varying vec2 u;varying vec3 w,rt,up,fw;varying float y;void main(){vec4 q=texture2D(m,u);float a=smoothstep(.04,.72,q.a);if(a<.012)discard;vec2 n=(q.rg-.498)*2.1;vec3 N=normalize(rt*n.x+up*n.y+fw*sqrt(max(.04,1.-dot(n,n)))*.75+vec3(0,.28,0));
    float dl=dot(N,s)*.5+.5,hg=clamp(y*.9+.5,0.,1.);float dist=length(w-cameraPosition);vec3 v=normalize(w-cameraPosition);
    vec3 c=mix(mix(vec3(.45,.30,.61),vec3(.78,.49,.70),hg),mix(vec3(1.,.63,.56),vec3(1.,.87,.74),hg),smoothstep(.36,.88,dl)*(.3+.7*hg));
    float b=pow(max(dot(v,s),0.),3.);c+=vec3(1.,.55,.28)*b*(.22+.5*(1.-q.a));c*=.93+.14*q.b;c=mix(c,mix(vec3(.25,.19,.40),vec3(.70,.51,.76),clamp(smoothstep(.30,.95,dl)*.62+hg*.42,0.,1.))*(.86+.28*q.b),dk);
    vec3 hz=mix(vec3(.93,.55,.60),vec3(1.,.70,.50),pow(max(dot(normalize(vec3(v.x,0.,v.z)),normalize(vec3(s.x,0.,s.z))),0.),3.));c=mix(c,hz,smoothstep(380.,1900.,dist)*.92);c=mix(c,mc,min(1.,mk*(.75+dist*.0012)));
    a*=.94*smoothstep(12.,90.,dist);gl_FragColor=vec4(c,a);}`}));
  m.position.y=level;m.frustumCulled=false;m.renderOrder=2;
  m.userData.sort=p=>{for(const l of L)l[6]=(l[0]-p.x)**2+(l[1]+level-p.y)**2+(l[2]-p.z)**2;L.sort((a,b)=>b[6]-a[6]);L.forEach((l,i)=>{c.setXYZW(i,l[0],l[1],l[2],l[3]);e.setXY(i,l[4],l[5]);});c.needsUpdate=e.needsUpdate=true;};
  return m;
}
// ---- small arena islands in the same style (unit radius 10, deck at y=0)
function meshes(root,shadow){for(const k in B){const q=B[k],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(q.u,2));g.setAttribute('color',new T.Float32BufferAttribute(q.c,3));root.add(new T.Mesh(g,mats[k]));delete B[k];}return root;}
function leafBall(r){const g=new T.IcosahedronGeometry(r,LT?0:1),p=g.attributes.position,k=rr(0,99);for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),d=1+.30*(h2(Math.round(X/r*9)+k,Math.round(Y/r*9)*1.7+Math.round(Z/r*9))-.5);p.setXYZ(i,X*d,Y*d,Z*d);}return g;}
function mini(v){
  s0=301+v*53;for(const k in B)delete B[k];const root=new T.Group(),e=a=>10*(1+.07*Math.sin(a*3+v)+.05*Math.sin(a*5+v*2)),na=LT?30:64;
  const P=[],K=[],I=[],q=new T.Color(),g1=C('#5f8c36'),g2=C('#8aa342'),rk=C('#a97a5e'),rd=C('#4f3b58');const ring=(r,y,c)=>{for(let j=0;j<=na;j++){const a=j/na*TAU,R0=e(a)*r*(1+(y<-.6?.62*(fbm(a*5+v*7,y*.55,4)-.5)-.10*Math.pow(1-Math.abs(2*fbm(a*9+v,y*.3+4,3)-1),6):0));P.push(Math.sin(a)*R0,y+(y<-.6?1.3*(fbm(a*5+v,y+3)-.5):0),Math.cos(a)*R0);q.copy(c).multiplyScalar(.8+.4*fbm(a*9,y*2+v));K.push(q.r,q.g,q.b);}};
  const RS=[[0,.5,g2],[.45,.35,g2],[.8,.1,g1],[1,-.45,g1],[1.0,-1.0,g1],[.97,-1.7,rk],[.95,-2.6,rk],[.86,-3.4,rk],[.84,-4.4,rk],[.71,-5.2,q.clone().copy(rk).lerp(rd,.3)],[.67,-6.3,q.clone().copy(rk).lerp(rd,.45)],[.51,-7.2,q.clone().copy(rk).lerp(rd,.6)],[.45,-8.4,rd],[.28,-9.4,rd],[.2,-10.8,rd],[.02,-12.2,rd]];for(const [a,b,c] of RS)ring(a,b,c.clone());
  for(let i=0;i<RS.length-1;i++)for(let j=0;j<na;j++){const a=i*(na+1)+j,b=a+na+1;I.push(a,b,a+1,b,b+1,a+1);}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setIndex(I);g=g.toNonIndexed();g.computeVertexNormals();
  const TREES=(n,r0)=>{const L=[];for(let i=0;i<n;i++){const a=rr(0,TAU),r=rr(r0,8.9);L.push([Math.sin(a)*r,.1,Math.cos(a)*r]);}return L;};
  const S=.34,w=(f)=>{const mark={};for(const k in B)mark[k]=B[k].p.length;f();for(const k in B){const p=B[k].p;for(let i=mark[k]||0;i<p.length;i++)p[i]*=S;const u=B[k].u;for(let i=0;i<0;i++)u[i]=0;}};
  if(v===0){w(()=>{tower(0,0,0,4.2,20,13,{b:2,flag:3,fc:'#ffd766'});house(9,5,.6,.8,4.4);house(-9,3,.6,-1,4.6);});}
  else if(v===1){w(()=>{house(-6,-3,.8,.5,5.4);house(6,-5,.8,-.4,5);house(2,8,.6,.1,4.6);house(-9,9,.4,1.2,4);});}
  else if(v===2){w(()=>{for(const sx of [-1,1]){tower(sx*7,0,0,2.7,15,9,{b:1,flag:sx>0?2.4:0});}const t=new T.TorusGeometry(7,1.1,8,26,Math.PI);put('stone',t,M(0,12,0),STONE2);});}
  else {w(()=>{cyl('trim',0,.6,0,7,7.6,1.4,TRIM,24);for(let i=0;i<8;i++){const a=i/8*TAU;cyl('trim',Math.sin(a)*5.8,2,Math.cos(a)*5.8,.45,.55,8,TRIM,8);}cone(0,10,0,7.4,7,ROOF);put('glow',new T.SphereGeometry(1.5,12,8),M(0,5,0),'#ffc766',{ao:1});});}
  // trees merged per variant
  for(const [x,y,z] of TREES(v===1?14:19,v===1?5.6:4.6)){const s=rr(.75,1.15),c=['#55802f','#688f36','#7f9638','#a8702f','#bf6a80','#466f31'][R()*6|0];cyl('leafs',x,y,z,.12*s,.18*s,1.1*s,'#7a5038',5,{ao:.6});for(let i=0;i<5;i++){const a=i*2.4,b=i<4;put('leafs',leafBall(rr(.62,.8)*s),M(x+(b?Math.sin(a)*.62*s:0),y+(b?1.35:2.05)*s,z+(b?Math.cos(a)*.62*s:0),a,1,.9,1,a),c,{ao:b?.72:1.05,j:.12});}}
  meshes(root);const m=new T.Mesh(g,mats.rock);root.add(m);return root;
}
// ---- game integration: the palace world is drawn first in its own scene (own light, tone and
// shadow), then the unchanged battle scene is drawn over the same depth buffer.
const SUN=V(-.23,.33,.82).normalize(),POS=V(-372,52,-372),SCALE=1.9;
let world=null,state0=null,failed=false,dot=null,low=false,why='';
// A laptop with a touch screen is still a PC: decide by its main pointer, not by touch support.
const OFF=/[?&]palace=0/.test(location.search);
const FP={on:0,t:0,f:0,bad:0,fps:0};
// The first seconds include shader compilation, so they never count against the machine.
const mine='sky';let seen=0;function watch(){if(curMap!==mine)return void(FP.on=FP.t=FP.f=0);const now=performance.now(),dt=Math.min(1,(now-seen)/1000);seen=now;if(state!=='play'||document.hidden){FP.on=FP.t=FP.f=0;return;}FP.on+=dt;if(FP.on<8)return;FP.t+=dt;FP.f++;if(FP.t<4)return;FP.fps=FP.f/FP.t;FP.t=FP.f=0;FP.bad=FP.fps<(LT?26:24)?FP.bad+1:0;if(FP.bad>=2&&!FORCE){low=true;try{feed(uiLanguage==='en'?'Switched to light graphics for smoother play':'부드러운 플레이를 위해 가벼운 그래픽으로 바꿨어요');}catch(e){}}}
let badge=null;function status(on){if(!/\/balloon-dev\//.test(location.pathname))return;if(curMap!==mine){if(badge)badge.style.display='none';return;}if(badge)badge.style.display='';if(!badge){badge=document.createElement('div');badge.id='palaceStatus';badge.style.cssText='position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:70;pointer-events:none;padding:3px 10px;border-radius:9px;background:rgba(20,16,50,.72);color:#fff;font:12px sans-serif;white-space:nowrap';document.body.append(badge);}
  const t=on?'왕궁 그래픽 켜짐'+(LT?' (휴대폰용)':'')+(FP.fps?' · '+Math.round(FP.fps)+'fps':''):'왕궁 그래픽 꺼짐 · '+why;if(badge.textContent!==t)badge.textContent=t;}
const want=()=>{why=failed?'이 기기에서 실행 실패':low?'속도가 느려 기본 그래픽으로 전환':OFF?'주소에서 끔':curMap!=='sky'?'하늘섬 왕국이 아님':'';return !why;};
function prepare(){
  if(world||failed)return world;
  try{const t0=performance.now(),sc=new T.Scene();sc.fog=new T.Fog(C('#e8a0a4'),420,2400);
    const H=new T.HemisphereLight(C('#c9b8ff'),C('#c98a94'),.62),L=new T.DirectionalLight(C('#ffd09a'),3);sc.add(H,L,L.target);L.target.position.copy(POS);L.position.copy(POS).addScaledVector(SUN,520);L.castShadow=true;L.shadow.mapSize.set(LT?2048:4096,LT?2048:4096);Object.assign(L.shadow.camera,{left:-255,right:255,top:255,bottom:-225,near:60,far:1050});L.shadow.bias=-.0006;L.shadow.normalBias=.6;
    const pal=build();pal.scale.setScalar(SCALE);pal.position.copy(POS);pal.rotation.y=Math.PI/4;sc.add(pal);
    mats.rock=LT?lam({}):new T.MeshStandardMaterial({vertexColors:true,roughness:1});const minis=new T.Group();sc.add(minis);const kinds=[0,1,2,3].map(mini);
    const dome=skyDome(SUN),sea=cloudSea(renderer,SUN,-46),pf=puffs(SUN,-40,seaPuffs(LT?300:900));if(LT)bakeSky(renderer,dome);sc.add(dome,sea,pf);sc.updateMatrixWorld(true);
    world={sc,L,H,pal,minis,kinds,dome,sea,pf,banks:[],n:0,t:0,ms:performance.now()-t0};
  }catch(e){failed=true;window.__palaceError=String(e&&e.message||e);console.warn('Palace graphics unavailable',e);}
  return world;
}
function placeMinis(){
  const w=world;while(w.minis.children.length)w.minis.remove(w.minis.children[0]);w.fronts=[];
  const add=(x,y,z,r,i)=>{const m=w.kinds[i%4].clone();m.position.set(x,y,z);m.scale.setScalar(r/10);m.rotation.y=i*1.9;w.minis.add(m);};
  islands.forEach((is,i)=>{if(is.c&&is.kind!=='pillar')add(is.c.x,is.top-.02*is.r,is.c.z,is.r/.93,i);});
  // two larger scenic islands well outside the arena, away from the palace
  add(470,70,-210,46,1);add(-180,95,560,52,2);add(420,40,420,40,0);
}
function setOn(on){
  if(on===!!state0)return;if(!on&&world)[0,1].forEach(i=>bank(i,null));
  if(on){
    placeMinis();const hidden=[];for(const o of WORLD.children){if(!o.visible||o===SCENERY.sparks||o.name==='royal-festival'||o.userData.keep)continue;hidden.push(o);}
    state0={hidden,bg:scene.background,sun:sun.color.clone(),si:sun.intensity,hs:hemi.color.clone(),hg:hemi.groundColor.clone(),hi:hemi.intensity,dir:SUN_DIR.clone(),fog:FOG_CLEAR.clone(),n:FOG_N,f:FOG_F};
    sun.color.set(0xffdcb4);sun.intensity=.86;hemi.color.set(0xeeddff);hemi.groundColor.set(0xd59ab0);hemi.intensity=.74;SUN_DIR.copy(SUN);FOG_CLEAR.set(0xf0b0b4);FOG_N=380;FOG_F=1900;scene.background=null;
    const p=SCENERY.sparks;if(p){dot=dot||tex(64,64,(g,w)=>{const q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.3,'rgba(255,240,200,.7)');q.addColorStop(1,'rgba(255,220,160,0)');g.clearRect(0,0,w,w);g.fillStyle=q;g.fillRect(0,0,w,w);});p.material.map=dot;p.material.size=2.2;p.material.needsUpdate=true;state0.sp=p.material;}
  }else{const s=state0;if(s.sp){s.sp.map=null;s.sp.size=1.3;s.sp.needsUpdate=true;}scene.background=s.bg;for(const o of s.hidden)o.visible=true;sun.color.copy(s.sun);sun.intensity=s.si;hemi.color.copy(s.hs);hemi.groundColor.copy(s.hg);hemi.intensity=s.hi;SUN_DIR.copy(s.dir);FOG_CLEAR.copy(s.fog);FOG_N=s.n;FOG_F=s.f;scene.fog.color.copy(s.fog);state0=null;return;}
}
function hideWorld(){for(const o of WORLD.children)if(o!==SCENERY.sparks&&o.name!=='royal-festival'&&o.visible&&!o.userData.keep){if(!state0.hidden.includes(o))state0.hidden.push(o);o.visible=false;}}
const E=[[118,-90,6],[62,0,14],[36,14,70],[26,70,92],[24,92,128]]; // cylinder steps (radius, low, high) in palace units
function collide(b){const dx=b.pos.x-POS.x,dz=b.pos.z-POS.z,d=Math.hypot(dx,dz),y=(b.pos.y-POS.y)/SCALE;if(d>118*SCALE+20)return;for(const [r,l,h] of E){const m=r*SCALE+7;if(d<m&&y>l&&y<h){const nx=dx/(d||1),nz=dz/(d||1);b.pos.x=POS.x+nx*m;b.pos.z=POS.z+nz*m;const v=b.vel.x*nx+b.vel.z*nz;if(v<0){b.vel.x-=nx*v*1.3;b.vel.z-=nz*v*1.3;}return;}}}
function render(R0,cam,dt){
  watch();const ok=state!=='menu'&&want()&&prepare();if(!ok&&!why&&failed)why='이 기기에서 실행 실패';if(state!=='menu')status(!!ok);else{if(badge)badge.textContent='왕궁 테스트판 · '+'하늘섬 왕국에서 전투를 시작하세요';}
  if(!ok){if(state0)setOn(false);return false;}
  setOn(true);
  // The regular map look can finish loading after the palace is already up: keep it for later, never on top.
  if(scene.background){state0.bg=scene.background;state0.fog.copy(FOG_CLEAR);scene.background=null;FOG_CLEAR.set(0xf0b0b4);scene.fog.color.copy(FOG_CLEAR);}
  hideWorld();pick.forEach((f,i)=>bank(i,f()));zoneMesh.material.opacity*=.45;const w=world;w.t+=dt;w.sea.material.uniforms.t.value=w.dome.material.uniforms.t.value=w.t;w.dome.position.copy(cam.position);
  if(w.n++%12===0)w.pf.userData.sort(cam.position);
  const k=Math.min(1,(WX.storm||0)*.62+(WX.fog||0)*.85);MIST.k.value=k*.72;MIST.c.value.set(.62-.24*(WX.storm||0),.56-.2*(WX.storm||0),.66-.16*(WX.storm||0));w.sc.fog.near=420-300*k;w.sc.fog.far=2400-1750*k;w.L.intensity=3-1.7*k;
  if(state==='play'&&!online())for(const b of balloons)if(!b.removed)collide(b); // online the big island is scenery only: the server and phones on old graphics know nothing of it
  const en=R0.outputEncoding,tm=R0.toneMapping,ex=R0.toneMappingExposure,ac=R0.autoClear;
  R0.outputEncoding=T.sRGBEncoding;R0.toneMapping=T.ACESFilmicToneMapping;R0.toneMappingExposure=1;R0.autoClear=true;R0.render(w.sc,cam);if(w.n>2)w.L.shadow.autoUpdate=false;
  R0.outputEncoding=en;R0.toneMapping=tm;R0.toneMappingExposure=ex;R0.autoClear=false;R0.render(scene,cam);R0.autoClear=ac;return true;
}
// Storm clouds of the battle scene (boss ring, lightning cell) as soft puffs instead of smooth balls.
const pick=[()=>typeof BX!=='undefined'&&BX.on&&BX.g||null,()=>lzGroup.visible?lzGroup:null],TOWARD=Math.atan2(POS.z,POS.x);
function bank(i,g){
  const k=world.banks[i];if(k&&k.g===g){if(k.m){k.m.position.set(g.position.x,0,g.position.z);if(world.n%12===1)k.m.userData.sort(camera.position.clone().sub(k.m.position));}return;}
  if(k){world.sc.remove(k.m);k.m.geometry.dispose();k.m.material.dispose();for(const o of k.balls)o.visible=true;world.banks[i]=null;}
  if(!g)return;const balls=g.children.filter(o=>o.isMesh&&(o.geometry===SPH||g.userData.cozy)),cz=!!g.userData.cozy;s0=71+i*9;const L=[];
  for(const [n,o] of balls.entries()){o.visible=false;if(cz&&n%7)continue;const p=o.position,z=o.scale.x*(cz?2.4:1)*(i?1.25:1.5),off=i?9:Math.abs(Math.atan2(Math.sin(Math.atan2(p.z,p.x)-TOWARD),Math.cos(Math.atan2(p.z,p.x)-TOWARD))),up=off<.62?95*(1-off/.62)+25:0;
    for(let j=0;j<(LT?2:3);j++)L.push([p.x+rr(-.5,.5)*z,p.y+up+rr(-.18,.22)*z,p.z+rr(-.5,.5)*z,z*rr(.7,1.15),R()*4|0,rr(-.3,.3)]);}
  const m=puffs(SUN,0,L,i?.9:.72);m.renderOrder=3;world.sc.add(m);world.banks[i]={g,m,balls};m.userData.sort(camera.position);
}
function reset(){setOn(false);}
// Keep the opening line of sight to the palace clear (offline only: online layouts must stay identical for every player).
function online(){try{return NET.on;}catch(_){return false;}} // the first world is built before NET exists
function blocks(id,x,z,r){if(id!=='sky'||online()||failed||low||OFF)return false;const q=Math.SQRT1_2,along=190-(x+z)*q,off=Math.abs(x-z)*q;return along>-20&&off-r<16+along*.17;}
// Build during the hangar so the first battle does not hitch.
setTimeout(function warm(){if(typeof settings==='undefined'||typeof state==='undefined'){setTimeout(warm,400);return;}/* the game starts after the portal SDK answers */if(OFF||world||failed)return;if(state!=='menu'||!modelsReady()||MODEL_DONE<MODEL_TOTAL||NET.on)return setTimeout(warm,1500);prepare();},4000);
return {render,reset,prepare,blocks,info:()=>({on:!!state0,lite:LT,failed,ms:world&&Math.round(world.ms),tris:world&&world.pal.userData.tris})};
})();
