/* ================= 質感：材質、光影、背景 =================
   所有物件都用 mat()：喺 three.js 內置材質上面加料，唔使額外貼圖。
   - 水底：流動嘅水波光紋（caustics）、越深越貼近水色
   - sway：植物跟水流／風擺，越高擺得越多（用顯示卡計，唔使逐塊葉郁）
   - swim：魚、蠑螈等身體左右擺，尾擺得最多；swim＝Vector4(頭 x, 身長, 幅度, 相位)
   - grain：沙泥粒粒
   U＝全部材質共用嘅數值，每格喺 envFrame 更新。 */
const U={uT:{value:0},uWat:{value:-99},uCaus:{value:0},uWCol:{value:new THREE.Color(0x9fd6e0)},uLit:{value:1},uRip:{value:new THREE.Vector4(0,0,0,1)}};
const GL_SOFT=`{vec3 k=max(gl_FragColor.rgb-.7,0.);gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(.7))+.3*(1.-exp(-k/.42));}`; // 光位慢慢收，唔會一片死白
const GL_CAUS=`float caus(vec2 q,float t){vec2 p=mod(q*6.2832,6.2832)-250.;vec2 i=p;float c=1.;
 for(int n=0;n<3;n++){float a=t*(1.-3.5/float(n+1));i=p+vec2(cos(a-i.x)+sin(a+i.y),sin(a-i.y)+cos(a+i.x));c+=1./length(vec2(p.x*.005/sin(i.x+a),p.y*.005/cos(i.y+a)));}
 c=1.17-pow(c/3.,1.4);return min(pow(abs(c),8.),1.6);}`;
const GL_NOISE=`float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
function dress(m,o){
  o=o||{};const key='eco'+(o.sway?'s':'')+(o.swim?'w':'')+(o.grain?'g':'')+(o.glass?'f':'')+(o.ripple?'r':''),under=!o.glass&&!o.ripple;
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);if(o.sway)s.uniforms.uSw={value:o.sway};if(o.swim)s.uniforms.uSwim={value:o.swim};
    s.vertexShader=(`varying vec3 vW;uniform float uT;${o.sway?'uniform float uSw;':''}${o.swim?'uniform vec4 uSwim;':''}\n`+s.vertexShader)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      ${o.sway?`{float a=modelMatrix[3].x*4.+modelMatrix[3].z*6.+position.x*3.,k=position.y*position.y*uSw;transformed.x+=k*(sin(uT*.9+a-position.y*2.)+.35*sin(uT*2.1+a*2.));transformed.z+=k*.7*cos(uT*.7+a*1.3-position.y*1.5);}`:''}
      ${o.swim?`{float b=clamp((uSwim.x-position.x)/uSwim.y,0.,1.3);transformed.z+=sin(uSwim.w-b*3.6)*(.12+b*b)*uSwim.z;}`:''}`)
      .replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      #endif
      vW=(modelMatrix*q).xyz;}`);
    let f=`varying vec3 vW;uniform float uT,uWat,uCaus;uniform vec3 uWCol;uniform vec4 uRip;uniform float uLit;\n${under?GL_CAUS:''}${o.grain?GL_NOISE:''}\n`+s.fragmentShader;
    if(o.ripple)f=f.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec2 w=vW.xz;vec2 n=vec2(cos(w.x*7.+uT*1.3+sin(w.y*5.+uT))+.6*cos(w.x*13.-w.y*9.+uT*2.1),cos(w.y*8.-uT*1.1+sin(w.x*6.-uT*.8))+.6*cos(w.y*14.+w.x*7.-uT*1.9))*.05;
      vec2 d=w-uRip.xy;float r=length(d)/uRip.w;n+=normalize(d+1e-4)*sin(r*26.-uT*11.)*exp(-r*2.2)*.45*uRip.z;
      normal=normalize(normal+(viewMatrix*vec4(n.x,0.,n.y,0.)).xyz);}`);
    f=f.replace('#include <dithering_fragment>',`${o.grain?'gl_FragColor.rgb*=.74+.3*vn(vW*85.)+.22*vn(vW*13.);':''}
      ${under?`{float dp=uWat-vW.y;if(dp>0.){if(uCaus>0.)gl_FragColor.rgb*=1.+caus(vW.xz*.75+vW.y*.22,uT*.55)*uCaus*exp(-dp*.35);gl_FragColor.rgb=mix(gl_FragColor.rgb,uWCol*dot(gl_FragColor.rgb,vec3(.4,.62,.4)),1.-exp(-dp*.09));}${GL_SOFT}}`:
      `{float fr=pow(1.-min(1.,abs(dot(normalize(vViewPosition),normal))),${o.glass?'2.6':'3.'});gl_FragColor.a=min(1.,gl_FragColor.a+fr*${o.glass?'.42':'.4'});gl_FragColor.rgb+=fr*.18*uLit;${o.ripple?'gl_FragColor.rgb=mix(gl_FragColor.rgb,(uWCol*.55+.5)*uLit,.8);':''}}`}
      #include <dithering_fragment>`);
    s.fragmentShader=f;};
  return m;}
/* o 入面 sway／swim／grain 係上面講嘅效果；shine＝反光（魚、蝦、龜殼） */
function mat(c,o){const {sway,swim,grain,shine,...p}=o||{};
  return dress(shine?new THREE.MeshPhongMaterial(Object.assign({color:c,shininess:shine,specular:0x667077},p)):new THREE.MeshLambertMaterial(Object.assign({color:c},p)),{sway,swim,grain});}

/* ---- 將好多細件焗成一件（顏色寫入頂點）：靚啲又慳力，一棵草／一條魚只畫一次 ---- */
const _bm=new THREE.Matrix4(),_bq=new THREE.Quaternion(),_be=new THREE.Euler(),_bc=new THREE.Color(),_bv=new THREE.Vector3();
/* part＝{g:幾何, p:[x,y,z], r:[x,y,z], s:數或[x,y,z], c:顏色或者 (v)=>THREE.Color} */
function bake(parts,flat){const P=[],Nn=[],C=[];
  for(const a of parts){const g=(a.g.index?a.g.toNonIndexed():a.g.clone()),s=a.s==null?[1,1,1]:Array.isArray(a.s)?a.s:[a.s,a.s,a.s];
    _bm.compose(new THREE.Vector3(...(a.p||[0,0,0])),_bq.setFromEuler(_be.set(a.r?a.r[0]:0,a.r?a.r[1]:0,a.r?a.r[2]:0,a.r&&a.r[3]||'XYZ')),new THREE.Vector3(...s));g.applyMatrix4(_bm);
    const p=g.attributes.position.array,n=g.attributes.normal.array,fn=typeof a.c==='function'?a.c:null;if(!fn)_bc.set(a.c);
    for(let i=0;i<p.length;i+=3){P.push(p[i],p[i+1],p[i+2]);Nn.push(n[i],n[i+1],n[i+2]);const c=fn?fn(_bv.set(p[i],p[i+1],p[i+2])):_bc;C.push(c.r,c.g,c.b);}
    g.dispose();a.g.dispose();}
  const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(P,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));o.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  if(flat)o.computeVertexNormals();return o;}
const VC={vertexColors:true};
const baked=(parts,o,flat)=>new THREE.Mesh(bake(parts,flat),mat(0xffffff,Object.assign({},VC,o)));
const _s1=new THREE.Color(),_s2=new THREE.Color();
/* 由深到淺：a 喺 y=0，b 喺 y=h */
const shade=(a,b,h,j=0)=>{const A=new THREE.Color(a),B=new THREE.Color(b),q=1+rnd(-j,j);return v=>_s1.copy(A).lerp(B,clamp(v.y/h,0,1)).multiplyScalar(q);};
const tone=(c,k)=>new THREE.Color(c).multiplyScalar(k),lighter=(c,k)=>new THREE.Color(c).lerp(_s2.setHex(0xffffff),k);
const bump=(x,y,z)=>Math.sin(x*2.1+z*1.3)*.5+Math.sin(y*2.7+x*1.1)*.3+Math.sin(z*3.3-y*2.3)*.2;
/* 石：唔規則、有光暗面；moss＝頂部生青苔 */
function rockPart(s,p,c,o={}){const g=new THREE.IcosahedronGeometry(1,2),a=g.attributes.position,q=rnd(0,50);
  for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),k=1+.2*bump(x*1.4+q,y*1.4,z*1.4+q)+.09*bump(x*4+q,y*4+q,z*4);a.setXYZ(i,x*k,y*k,z*k);}
  const C=new THREE.Color(c),M=new THREE.Color(0x587f33),sy=o.sy||.8,r=o.r||[rnd(0,6),rnd(0,6),0];
  return{g,s:[s,s*sy,s],p,r,c:v=>{const y=(v.y-p[1])/s;_s1.copy(C).multiplyScalar(.78+.24*y+.16*bump(v.x*26/s*.1+q,v.y*30,v.z*28));return o.moss&&y+.3*bump(v.x*18,q,v.z*18)>.42?_s1.lerp(M,.85):_s1;}};}

/* ---- 魚 ---- */
function flatFin(pts,z=0){const s=new THREE.Shape();s.moveTo(pts[0][0],pts[0][1]);const n=pts.length;for(let i=1;i<n;i++){const a=pts[i],b=pts[(i+1)%n];s.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}const g=new THREE.ShapeGeometry(s,5);g.translate(0,0,z);return g;}
/* 沿 x 嘅身體：prof(t) t=0 鼻、1 尾柄 → 半徑 */
function bodyGeo(x0,x1,prof,sz,n=18){const pts=[];for(let i=0;i<=n;i++){const t=i/n;pts.push(new THREE.Vector2(Math.max(1e-4,prof(t)),x1+(x0-x1)*(1-t)));}return new THREE.LatheGeometry(pts.reverse(),16).rotateZ(-Math.PI/2).scale(1,1,sz);}
const PATTERN={
  clown:(v,r,o)=>{const x=v.x/r,b=[1.05,0,-1.25].map((c,i)=>Math.abs(x-c-(i===1?.18*Math.cos(v.y/r*3):0))-[.2,.24,.14][i]),m=Math.min(...b);return m<0?_s1.set(o.st||0xffffff):m<.09?_s1.setHex(0x1a1a1a):_s1;},
  minnow:(v,r)=>Math.abs(v.y/r-.12)<.09&&v.x<r?_s1.lerp(_s2.setHex(0xf4f8ff),.8):_s1,
  guppy:(v,r)=>bump(v.x/r*4,v.y/r*5,1)>.62&&v.x<0?_s1.multiplyScalar(.5):_s1,
  pleco:(v,r)=>bump(v.x/r*6,v.y/r*7,v.z/r*6)>.4?_s1.multiplyScalar(1.5):_s1};
function fishModel(body,fin,r,slim,bigFin,pat,o={}){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const B=new THREE.Color(body),F=new THREE.Color(fin),H=slim?.62:.8,belly=lighter(body,.6),back=tone(body,.62),pt=PATTERN[pat];
  const skin=v=>{const y=v.y/(r*H);_s1.copy(B).lerp(back,clamp(y*.9,0,1)).lerp(belly,clamp(-y*.85,0,.8));return pt?pt(v,r,o):_s1;};
  const swim=new THREE.Vector4(r*1.4,r*3.6,r*.5,rnd(0,6)),eye=[];
  const ez=r*(H*.865+.05)*.56*.86; // 眼要凸出身體少少，唔係就會俾塊面遮住
  for(const s of [1,-1]){eye.push({g:new THREE.SphereGeometry(r*.2,10,8),p:[r*1.25,r*.17,s*ez],s:[1,1,.6],c:0xf6f2e0},{g:new THREE.SphereGeometry(r*.125,8,6),p:[r*1.29,r*.17,s*(ez+r*.085)],s:[1,1,.5],c:0x0c0c0c});}
  const b=baked([{g:bodyGeo(r*1.95,-r*1.9,t=>r*(H*Math.pow(Math.sin(Math.PI*Math.pow(clamp(t,.001,.93),.62)),.8)*(1-.25*t)+.05),.56),c:skin},...eye],{shine:70,swim,transparent:true});
  const k=bigFin?1.9:1,tip=lighter(fin,.35),fc=v=>{const d=clamp((-v.x/r-1.6)/(1.6*k),0,1);_s1.copy(F).lerp(tip,d*.6).multiplyScalar(.82+.2*Math.sin(v.y/r*16+v.x/r*3));return pat==='clown'&&(d>.75||Math.abs(v.y/r)>.95)?_s1.setHex(0x222222):_s1;};
  const fins=[{g:flatFin([[-1.6*r,.1*r],[-2.2*r,.75*r*k],[-3.1*r*(bigFin?1.25:1),.95*r*k],[-2.75*r*(bigFin?1.25:1),0],[-3.1*r*(bigFin?1.25:1),-.95*r*k],[-2.2*r,-.75*r*k],[-1.6*r,-.1*r]]),c:fc},
    {g:flatFin([[.55*r,H*.8*r],[0,1.35*r*(bigFin?1.35:1)],[-1.1*r,1.3*r*(bigFin?1.35:1)],[-1.25*r,.35*r]]),c:fc},
    {g:flatFin([[-.1*r,-H*.75*r],[-.6*r,-1.15*r*(bigFin?1.7:1)],[-1.35*r,-1*r*(bigFin?1.6:1)],[-1.3*r,-.25*r]]),c:fc},
    {g:flatFin([[.5*r,-H*.7*r],[.35*r,-1.1*r*(bigFin?1.4:1)],[0,-1.05*r],[.1*r,-H*.7*r]]),c:fc}];
  const fo={shine:40,swim,transparent:true,opacity:.86,side:THREE.DoubleSide,depthWrite:false};inner.add(b,baked(fins,fo));
  const pec=[1,-1].map(s=>{const p=new THREE.Mesh(bake([{g:flatFin([[0,0],[-.35*r,.28*r],[-.75*r,.05*r],[-.55*r,-.22*r]]),c:tip}]),mat(0xffffff,{vertexColors:true,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));p.position.set(r*.7,-r*.12,s*r*.4);p.userData.s=s;inner.add(p);return p;});
  g.userData={inner,swim,pec,mouth:[r*2.02,0]};return g;
}
function shrimpModel(color,op){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);const parts=[],C=new THREE.Color(color),D=tone(color,.6),L2=lighter(color,.45),S0=(r,x,y,sx=1.25,c=C)=>parts.push({g:new THREE.SphereGeometry(r,10,8),p:[x,y,0],s:[sx,1,.8],c});
  const band=v=>_s1.copy(C).lerp(Math.sin(v.x*420)>.25?D:L2,.45);
  S0(.019,.026,.004,1.7,band);for(let i=0;i<6;i++)S0(.0175-.0017*i,-.004-i*.013,.007+.006*Math.sin(i*.75)-i*.0022,1,band);
  parts.push({g:new THREE.ConeGeometry(.004,.03,6).rotateZ(-Math.PI/2),p:[.066,.013,0],c:D});
  for(const a of [-.5,0,.5])parts.push({g:new THREE.ConeGeometry(.008,.03,6).rotateZ(Math.PI/2).scale(1,.25,1),p:[-.086,-.006,a*.02],r:[0,a,0],c:L2});
  for(const s of [1,-1]){parts.push({g:new THREE.SphereGeometry(.0042,8,6),p:[.052,.014,s*.011],c:0x111111});
    for(let i=0;i<5;i++)parts.push({g:new THREE.CylinderGeometry(.0009,.0006,.026,3),p:[.034-i*.012,-.02,s*.011],r:[s*.45,0,(i-2)*.22],c:L2});
    for(const [len,up] of [[.1,.5],[.055,.95]])parts.push({g:new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(.06,.012,s*.004),new THREE.Vector3(.06+len*.6,.012+len*up,s*.02),new THREE.Vector3(.06+len*.9,.004+len*.2,s*len*.6)),8,.0008,3,false),c:0xc8735f});}
  const swim=new THREE.Vector4(.05,.14,.006,rnd(0,6));inner.add(baked(parts,{transparent:true,opacity:op,shine:80,swim}));
  g.userData={inner,swim,mouth:[.068,-.02]};return g;
}
function snailModel(shell,stripe){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);const A=new THREE.Color(shell),B=new THREE.Color(stripe),parts=[];
  for(let i=0;i<26;i++){const t=i/25,a=t*8.6,R=.034*(1-t*.86),x=-.014+Math.cos(a)*R*.62,y=.042+Math.sin(a)*R*.62+t*.012,r=.027*(1-t*.72);
    for(const s of t<.05?[0]:[1,-1])parts.push({g:new THREE.SphereGeometry(r,9,7),p:[x,y,s*t*.013],s:[1,1,.95],c:v=>_s1.copy(A).lerp(B,Math.sin(v.y*330+v.x*90)>.35?.85:.1)});}
  const foot=v=>_s1.setHex(0x9a907f).multiplyScalar(.75+v.y*12);
  parts.push({g:new THREE.SphereGeometry(.03,12,8),p:[.006,.008,0],s:[1.9,.34,.75],c:foot},{g:new THREE.SphereGeometry(.014,8,6),p:[.053,.018,0],s:[1.2,1,.9],c:foot});
  for(const s of [1,-1])parts.push({g:new THREE.CylinderGeometry(.0008,.0022,.03,4),p:[.066,.034,s*.007],r:[0,0,-.6],c:0x8a8072},{g:new THREE.SphereGeometry(.0026,6,5),p:[.074,.046,s*.007],c:0x222222});
  inner.add(baked(parts,{shine:60}));g.userData={inner,mouth:[.074,.005]};return g;
}
/* 四隻腳嘅動物：腳分開，行路／游水時前後擺 */
function addLegs(inner,list,m){return list.map(([x,y,z,s,ry],i)=>{const l=new THREE.Group(),b=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),m);b.scale.set(...s);b.position.set(0,0,Math.sign(z)*s[2]*.8);l.add(b);l.position.set(x,y,z);l.rotation.y=ry||0;l.userData={ry:ry||0,ph:(i===0||i===3)?0:Math.PI};inner.add(l);return l;});}
function turtleModel(shellC,skinC,sz){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);inner.scale.setScalar(sz||1);
  const A=new THREE.Color(shellC),K=tone(shellC,.42),Y=new THREE.Color(0xd8b84a),SK=new THREE.Color(skinC);
  const scute=v=>{const u=v.x/.031,w=v.z/.03+(Math.floor(u+.5)&1)*.5,a=Math.abs(u-Math.round(u)),b=Math.abs(w-Math.round(w)),e=Math.max(a,b);return _s1.copy(A).lerp(e>.4?K:Y,e>.4?.9:.28*(1-e*2.2));};
  const skin=v=>_s1.copy(SK).lerp(Y,Math.sin(v.y*420+v.z*180)>.55?.7:0);
  inner.add(baked([{g:new THREE.SphereGeometry(.07,30,14,0,Math.PI*2,0,Math.PI/2),p:[0,.02,0],s:[1.32,.68,1.02],c:scute},{g:new THREE.CylinderGeometry(.088,.08,.014,26),p:[0,.016,0],s:[1.08,1,.82],c:tone(shellC,.7)},{g:new THREE.ConeGeometry(.009,.045,7).rotateZ(Math.PI/2),p:[-.112,.015,0],c:skin}],{shine:35}));
  // 頭頸分開一件：食嘢時識伸頭
  const head=new THREE.Group();inner.add(head);head.add(baked([{g:new THREE.SphereGeometry(.024,12,9),p:[.122,.032,0],s:[1.35,1,1],c:skin},{g:new THREE.CylinderGeometry(.013,.016,.06,8).rotateZ(Math.PI/2),p:[.085,.026,0],c:skin},
    ...[1,-1].map(s=>({g:new THREE.SphereGeometry(.0048,8,6),p:[.14,.04,s*.015],c:0x0c0c0c}))],{shine:35}));
  const legs=addLegs(inner,[[.062,.012,.05,[.017,.007,.026],-.5],[.062,.012,-.05,[.017,.007,.026],.5],[-.066,.012,.046,[.015,.007,.021],.5],[-.066,.012,-.046,[.015,.007,.021],-.5]],mat(skinC));
  g.userData={inner,legs,head,mouth:[.158*(sz||1),.02]};return g;
}
function lizardModel(bc,tc,spot,belly){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const A=new THREE.Color(bc),T=new THREE.Color(tc),Sp=spot!=null?new THREE.Color(spot):null,Be=belly!=null?new THREE.Color(belly):lighter(bc,.35);
  const skin=v=>{_s1.copy(A).lerp(T,clamp((-v.x-.04)/.1,0,1)).lerp(Be,clamp((.012-v.y)*90,0,.9));if(Sp&&v.y>.018&&bump(v.x*110,v.z*140,2)>.42)_s1.copy(Sp);return _s1;};
  const prof=t=>t<.2?.021*Math.sqrt(t/.2)+.002:t<.3?.021-.05*(t-.2):t<.62?.016+.011*Math.sin((t-.3)/.32*Math.PI):.017*Math.pow(1-(t-.62)/.38,.8)+.001;
  const swim=new THREE.Vector4(.05,.24,.03,rnd(0,6));
  inner.add(baked([{g:bodyGeo(.115,-.2,prof,1.15,30),p:[0,.02,0],s:[1,.78,1],c:skin},...[1,-1].flatMap(s=>[{g:new THREE.SphereGeometry(.0068,8,6),p:[.089,.031,s*.015],c:0xe8c84a},{g:new THREE.SphereGeometry(.0046,8,6),p:[.091,.032,s*.0195],c:0x0c0c0c}])],{shine:45,swim}));
  const legs=addLegs(inner,[[.045,.012,.016,[.007,.005,.02],-.4],[.045,.012,-.016,[.007,.005,.02],.4],[-.04,.012,.016,[.007,.005,.02],.5],[-.04,.012,-.016,[.007,.005,.02],-.5]],mat(bc));
  g.userData={inner,swim,legs,mouth:[.122,.012]};return g;
}
function jellyModel(color,r){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
  const bm=dress(new THREE.MeshPhongMaterial({color,emissive:tone(color,.25),transparent:true,opacity:.34,shininess:90,side:THREE.DoubleSide,depthWrite:false}),{glass:1});
  const bell=new THREE.Group();bell.add(new THREE.Mesh(new THREE.SphereGeometry(r,28,14,0,Math.PI*2,0,Math.PI*.56),bm),new THREE.Mesh(new THREE.SphereGeometry(r*.72,20,10,0,Math.PI*2,0,Math.PI/2),bm));bell.scale.y=.7;inner.add(bell);
  const pk=0xf2b8c8,gon=[0,1,2,3].map(i=>({g:new THREE.TorusGeometry(r*.17,r*.05,6,14),p:[Math.cos(i*1.571)*r*.27,r*.3,Math.sin(i*1.571)*r*.27],r:[Math.PI/2,0,0],c:pk}));inner.add(baked(gon,{transparent:true,opacity:.75}));
  const ten=[];for(let i=0;i<22;i++){const a=i/22*6.28,l=r*rnd(1.4,2.6);ten.push({g:new THREE.CylinderGeometry(.0013,.0005,l,3,8).translate(0,-l/2,0),p:[Math.cos(a)*r*.93,0,Math.sin(a)*r*.93],c:color});}
  for(let i=0;i<4;i++){const l=r*1.9;ten.push({g:new THREE.PlaneGeometry(r*.3,l,1,10).translate(0,-l/2,0),p:[Math.cos(i*1.571)*r*.18,r*.1,Math.sin(i*1.571)*r*.18],r:[0,i*1.571,0],c:pk});}
  inner.add(baked(ten,{transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false,sway:.13/r}));
  g.userData={inner,bell,mouth:[0,-r*.2]};return g;
}
function crabModel(color,shell){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);const D=tone(color,.6),Lc=lighter(color,.3),C=new THREE.Color(color);
  const parts=[{g:new THREE.SphereGeometry(.035,18,12),p:[0,.03,0],s:[1,.46,1.35],c:v=>_s1.copy(C).lerp(bump(v.x*90,v.y*60,v.z*90)>.35?D:Lc,.4)}];
  for(const s of [1,-1])parts.push({g:new THREE.CylinderGeometry(.0018,.0018,.016,5),p:[.03,.05,s*.013],c:D},{g:new THREE.SphereGeometry(.0048,8,6),p:[.03,.06,s*.013],c:0x111111});
  // 兩隻鉗分開，食嘢時輪流送入口
  const claws=[1,-1].map(s=>{const w=new THREE.Group(),b=baked([{g:new THREE.CylinderGeometry(.005,.006,.03,6),p:[.035,.026,s*.036],r:[0,s*-.6,1.3],c:color},{g:new THREE.SphereGeometry(.014,10,8),p:[.056,.027,s*.03],s:[1.5,.8,.9],c:color},{g:new THREE.ConeGeometry(.005,.022,6).rotateZ(-Math.PI/2),p:[.082,.032,s*.026],r:[0,s*.25,0],c:Lc},{g:new THREE.ConeGeometry(.004,.018,6).rotateZ(-Math.PI/2),p:[.08,.022,s*.034],c:Lc}],{shine:40});b.position.set(-.028,-.026,-s*.034);w.position.set(.028,.026,s*.034);w.userData.s=s;w.add(b);inner.add(w);return w;});
  if(shell){const A=new THREE.Color(0xe8dcc0),B=new THREE.Color(0xa87f55);for(let i=0;i<9;i++)parts.push({g:new THREE.SphereGeometry(.036*(1-i*.095),12,9),p:[-.028-i*.0105,.044+i*.003,0],c:v=>_s1.copy(A).lerp(B,Math.sin(v.y*260+v.x*160)>.2?.65:0)});}
  inner.add(baked(parts,{shine:40}));const lm=mat(color);
  const legs=[1,-1].flatMap(s=>[0,1,2].map(i=>{const l=new THREE.Group(),a=new THREE.Mesh(new THREE.CylinderGeometry(.0042,.003,.036,5),lm),b=new THREE.Mesh(new THREE.CylinderGeometry(.003,.001,.034,5),lm);a.position.set(0,.006,s*.015);a.rotation.x=s*1.15;b.position.set(0,-.008,s*.036);b.rotation.x=s*-.35;l.add(a,b);l.position.set(-.014+i*.013,.026,s*.036);l.userData={ry:0,ph:i*2.1+(s>0?0:1.5)};inner.add(l);return l;}));
  g.userData={inner,legs,claws,mouth:[.045,.024]};return g;
}

/* ---- 植物 ---- */
function plantStem(color,leafGeo,leafN,spacing,tilt,maxH){
  const h=clamp(rnd(.65,1)*maxH*.8,.2,3),parts=[],bb=Math.min(.2,J.minR*.15),pts=[],col=shade(tone(color,.5),lighter(color,.22),h,.1);let bx=rnd(-bb,bb),bz=rnd(-bb,bb);
  for(let i=0;i<=4;i++){const t=i/4;pts.push(new THREE.Vector3(bx*t*t,t*h,bz*t*t));}
  const curve=new THREE.CatmullRomCurve3(pts),wh=Math.max(1,Math.floor(h/spacing));parts.push({g:new THREE.TubeGeometry(curve,16,.008,5,false),c:col});
  const g=new THREE.Group(),d=new THREE.Object3D();
  for(let w=0;w<wh;w++){const t=(w+1)/(wh+1),p=curve.getPoint(t),s=1.2-.6*t;
    for(let j=0;j<leafN;j++){d.rotation.set(0,j/leafN*6.283+w*.7,0);d.rotateZ(-tilt-rnd(-.12,.12));parts.push({g:leafGeo.clone(),p:[p.x,p.y,p.z],r:[d.rotation.x,d.rotation.y,d.rotation.z],s:s*rnd(.85,1.15),c:col});}}
  leafGeo.dispose();g.add(baked(parts,{side:THREE.DoubleSide,sway:.07/h}));g.userData.top=h;return g;
}
/* 帶狀葉：fn(v,t) 將平面上嘅點彎成葉 */
function strap(w,h,fn,seg=10){const g=new THREE.PlaneGeometry(w,h,2,seg).translate(0,h/2,0),p=g.attributes.position,o=new THREE.Vector3();
  for(let i=0;i<p.count;i++){o.fromBufferAttribute(p,i);const t=o.y/h,e=o.x/w*2;o.z-=Math.abs(e)*w*.22;fn(o,t);p.setXYZ(i,o.x,o.y,o.z);}g.computeVertexNormals();return g;}
function blades(color,n,hMul,w,bendMax){
  const g=new THREE.Group(),parts=[];let top=0;
  for(let i=0;i<n;i++){const h=clamp(rnd(.55,.98)*hMul,.08,3),bend=rnd(bendMax*.3,bendMax)*(Math.random()<.5?-1:1),tw=rnd(-1.4,1.4);top=Math.max(top,h);
    parts.push({g:strap(w,h,(o,t)=>{o.x*=1-t*t*.75;const a=tw*t,x=o.x;o.x=x*Math.cos(a)+bend*t*t;o.z+=x*Math.sin(a);},12),p:[rnd(-.05,.05),0,rnd(-.05,.05)],r:[0,rnd(0,6.28),0],c:shade(tone(color,.5),lighter(color,.25),h,.14)});}
  g.add(baked(parts,{side:THREE.DoubleSide,sway:.1/top}));g.userData.top=top;return g;
}
function fronds(color,n,len,w,arch){
  const g=new THREE.Group(),parts=[];
  for(let i=0;i<n;i++){const Ln=len*rnd(.75,1.1);parts.push({g:strap(w,Ln,(o,t)=>{o.x*=.45+1.1*Math.sin(Math.PI*Math.pow(clamp(t,.02,.98),.7))*.6;o.z+=arch*t*t*Ln;o.y*=1-.35*t*t;}),r:[rnd(.15,.45),i/n*6.28+rnd(-.2,.2),0,'YXZ'],c:shade(tone(color,.5),lighter(color,.18),Ln,.12)});}
  g.add(baked(parts,{side:THREE.DoubleSide,sway:.06/len}));g.userData.top=len;return g;
}
/* 蕨：一條葉軸，兩邊一片片小葉 */
function fernModel(color,n,len){
  const g=new THREE.Group(),parts=[],K=14;
  for(let i=0;i<n;i++){const Ln=len*rnd(.75,1.1),ry=i/n*6.28+rnd(-.25,.25),lean=rnd(.35,.8),q=1+rnd(-.12,.12),cs=Math.cos(ry),sn=Math.sin(ry);
    const at=t=>{const d=lean*Ln*(t+.5*t*t)*.8,y=Ln*(t-.42*t*t);return[cs*d,y,-sn*d];},c0=tone(color,.55*q),c1=lighter(tone(color,q),.2),col=v=>_s1.copy(c0).lerp(c1,clamp(v.y/(Ln*.55),0,1));
    parts.push({g:new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0,.33,.66,1].map(t=>new THREE.Vector3(...at(t)))),10,.0028,4,false),c:tone(color,.5)});
    for(let j=1;j<=K;j++){const t=j/(K+1),p=at(t),l=Ln*.3*Math.pow(Math.sin(Math.PI*(.12+t*.86)),.8);for(const s of [1,-1])parts.push({g:new THREE.PlaneGeometry(l*.3,l,1,2).translate(0,l/2,0).rotateX(Math.PI/2).rotateY(s>0?.35:Math.PI-.35).rotateX(s*.22),p,r:[0,ry,0],c:col});}}
  g.add(baked(parts,{side:THREE.DoubleSide,sway:.05/len}));g.userData.top=len*.6;return g;
}
function clump(colors,n,rad,sz,h){
  const g=new THREE.Group(),parts=[];
  for(let i=0;i<n*1.6;i++){const a=rnd(0,6.28),r=Math.sqrt(Math.random())*rad,s=rnd(sz*.45,sz*.95),y=rnd(0,h)*(1-r/rad*.6);
    parts.push({g:new THREE.IcosahedronGeometry(s,1),p:[Math.cos(a)*r,y,Math.sin(a)*r],r:[a,i,0],s:[1,.75,1],c:shade(tone(colors[i%colors.length],.62),lighter(colors[i%colors.length],.22),h+sz*.6,.12)});}
  g.add(baked(parts,{sway:.15},true));g.userData.top=h;return g;
}
/* 珊瑚、海葵：觸手一齊擺 */
const tentacle=(len,r,c,tip,p,lean)=>({g:new THREE.CylinderGeometry(r*.55,r,len,6,5).translate(0,len/2,0),p,r:lean,c:shade(c,tip,len+p[1],.06)});

/* ---- 背景：矇矓花園＋枱面 ---- */
const SKY={uT:U.uT,uTop:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uLeaf:{value:new THREE.Color()},uNight:{value:0},uHaze:{value:0},uFlash:{value:0}};
const skyM=new THREE.Mesh(new THREE.SphereGeometry(60,32,20),new THREE.ShaderMaterial({uniforms:SKY,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,
  vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vD;uniform float uT,uNight,uHaze,uFlash;uniform vec3 uTop,uHor,uLeaf;
  float h2(vec2 p){p=fract(p*vec2(127.31,311.7));p+=dot(p,p+34.2);return fract(p.x*p.y);}
  float blob(vec2 q,float s){vec2 i=floor(q),f=fract(q)-.5;float a=h2(i),b=h2(i+7.3);float d=length(f-(vec2(a,b)-.5)*.36);return smoothstep(.3,.3-s,d*(1.+b*.9))*step(.35,h2(i+9.7))*(.3+.7*h2(i+3.1));}
  void main(){vec3 d=normalize(vD);float an=atan(d.z,d.x)/6.2832,h=d.y;vec3 c=mix(uHor,uTop,smoothstep(0.,.7,h));
   float e=h-.05-.05*sin(an*31.4)-.03*sin(an*75.4+1.);float g=1.-smoothstep(-.12,.14,e);
   vec3 leaf=uLeaf*(.75+.35*sin(an*50.2+h*5.)*sin(h*9.+an*25.1));c=mix(c,mix(leaf,uHor,.22),g);
   vec2 q=vec2(an*22.,h*7.);float b=blob(q,.24)*.5+blob(q*1.7+4.,.28)*.4;
   c+=b*mix(uLeaf*.42+vec3(.05,.05,.02),vec3(.42,.3,.12)*step(.35,h2(floor(q))),uNight)*(g*.8+.2)*(1.-uHaze);
   if(uNight>.4&&h>.12){vec2 s=vec2(an*180.,h*60.);float k=h2(floor(s));c+=step(.985,k)*smoothstep(.4,0.,length(fract(s)-.5))*(.5+.5*sin(uT*2.+k*400.))*uNight;}
   c=mix(c,uHor,uHaze*.75)+uFlash*.45;gl_FragColor=vec4(c,1.);}`}));
skyM.renderOrder=-20;skyM.frustumCulled=false;
const TB={uR:{value:1},uBox:{value:0},uWet:{value:0},uSnow:{value:0}};
const tableM=new THREE.Mesh(new THREE.CylinderGeometry(1,.97,.05,80).translate(0,-.029,0),new THREE.MeshLambertMaterial({color:0xb98f63}));
tableM.receiveShadow=true;tableM.material.customProgramCacheKey=()=>'ecotable';
tableM.material.onBeforeCompile=s=>{Object.assign(s.uniforms,TB,{uT:U.uT});
  s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying vec3 vW;uniform float uR,uBox,uWet,uSnow,uT;\n'+GL_NOISE+s.fragmentShader.replace('#include <dithering_fragment>',`
   {float pl=floor(vW.z/(uR*.42)),sl=fract(vW.z/(uR*.42));float gr=vn(vec3(vW.x*2.2+pl*9.,vW.z*34.,pl))*.6+vn(vec3(vW.x*9.,vW.z*90.,pl))*.4;
   vec3 c=gl_FragColor.rgb*(.74+.4*gr)*(.9+.2*h31(vec3(pl,1.,2.)))*(1.-.5*smoothstep(.02,.0,min(sl,1.-sl)));
   float d=(uBox>.5?length(max(abs(vW.xz)-uR*.86,0.))+uR*.86:length(vW.xz))/uR;c*=mix(.42,1.,smoothstep(.86,1.45,d));
   if(uWet>0.){vec2 q=vW.xz/uR*3.,i=floor(q),f=fract(q)-.5;float t=fract(uT*.9+h31(vec3(i,3.)));c*=1.-.25*uWet;c+=uWet*.22*smoothstep(.035,0.,abs(length(f)-t*.45))*(1.-t);}
   c=mix(c,vec3(.93,.96,1.)*dot(gl_FragColor.rgb,vec3(.6)),uSnow*smoothstep(.95,1.3,d+.3*vn(vW*3.)));gl_FragColor.rgb=c;}${GL_SOFT}
   #include <dithering_fragment>`);};
/* 水入面嘅光柱＋浮塵 */
const rayU={uT:U.uT,uA:{value:0},uC:{value:new THREE.Color(0xe9fbff)}};
const raysG=new THREE.Group();
for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).translate(0,-.5,0),new THREE.ShaderMaterial({uniforms:Object.assign({uI:{value:i}},rayU),transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  vertexShader:'varying vec2 vU;uniform float uT,uI;void main(){vU=uv;vec3 p=position;p.x+=(1.-uv.y)*(.35+.12*sin(uT*.3+uI));p.x*=1.+(1.-uv.y)*.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader:'varying vec2 vU;uniform float uT,uI,uA;uniform vec3 uC;void main(){float e=sin(vU.x*3.1416);float a=e*e*pow(vU.y,1.3)*(.55+.45*sin(uT*.55+uI*2.1))*uA;gl_FragColor=vec4(uC*a,1.);}'}));
  m.userData.a=i*2.4;m.userData.r=.15+.07*i;raysG.add(m);}
const MOTES=70,moteP=new THREE.BufferGeometry();moteP.setAttribute('position',new THREE.BufferAttribute(new Float32Array(MOTES*3),3));
const motes=new THREE.Points(moteP,new THREE.PointsMaterial({color:0xf3fbf4,size:.013,transparent:true,opacity:.5,depthWrite:false})),moteD=[];

/* ---- 畫質：自動（慢機降解像度，再慢就熄影子）／高／省電 ---- */
const Q={mode:['high','low'].includes(pref.get('ecojar.q'))?pref.get('ecojar.q'):'auto',lv:2,t:0,n:0};
function setQ(lv){Q.lv=lv;renderer.setPixelRatio(Math.min(devicePixelRatio,[1,1.35,2][lv]));sun.castShadow=lv>0;resize();}
function setQMode(m){Q.mode=m;pref.set('ecojar.q',m==='auto'?'':m);Q.t=Q.n=0;setQ(m==='low'?0:2);}
function qTick(raw){if(Q.mode!=='auto'||document.hidden||raw>.5)return;Q.t+=raw;Q.n++;if(Q.t<2.5)return;const avg=Q.t/Q.n;Q.t=Q.n=0;if(avg>.03&&Q.lv>0)setQ(Q.lv-1);}

/* 每次砌瓶之後：枱面、影子、浮塵跟返個瓶嘅大細 */
function envBuild(maxR){
  tableM.scale.set(maxR*2.5,J.k,maxR*2.5);TB.uR.value=maxR;TB.uBox.value=J.box?1:0;
  const s=sun.shadow.camera,e=Math.max(maxR*1.9,J.H*.95);s.left=s.bottom=-e;s.right=s.top=e;s.near=.1;s.far=J.H*8;s.updateProjectionMatrix();sun.position.set(.32,1,.42).multiplyScalar(J.H*2.6);
  sun.shadow.bias=-.0012;sun.shadow.normalBias=.012*J.k;
  moteD.length=0;for(let i=0;i<MOTES;i++){const [x,z]=randIn(J.sTop,.85);moteD.push({x,z,u:Math.random(),p:rnd(0,6)});}
}
function shadows(g,cast,recv){g.traverse(o=>{if(o.isMesh&&o.material&&!o.material.transparent){o.castShadow=cast;o.receiveShadow=recv;}});}
const _sk=new THREE.Color(),_lf={aqua:new THREE.Color(0x9cc4a6),rain:new THREE.Color(0x86b56c)},_nt=new THREE.Color(0x0b1a22),_nl=new THREE.Color(0x0d211c);
let shTick=0;
function envFrame(dt,lv,w){
  const wt=J.waterTop,wet=wt!=null&&wt>J.sTop+.02,day=lv*(.35+.65*w.light);
  U.uT.value=tAll%3600;U.uWat.value=wet?wt:-99;U.uLit.value=.12+.88*lv*(.5+.5*w.light);U.uCaus.value=wet&&Q.lv?day*.5:0;U.uWCol.value.copy(waterMat?waterMat.color:wClear);
  SKY.uHor.value.copy(_nt).lerp(dayCol,lv);SKY.uTop.value.copy(_nt).multiplyScalar(.55).lerp(_sk.setHex(0x9cc6dc).lerp(cGray,1-w.light),lv);
  SKY.uLeaf.value.copy(_nl).lerp(_sk.copy(_lf[S.mode==='aqua'?'aqua':'rain']).lerp(cGray,(1-w.light)*.55),lv);if(w.sand)for(const k of ['uHor','uTop','uLeaf'])SKY[k].value.lerp(sandC,.55*(.3+.7*lv));if(w.snow)SKY.uLeaf.value.lerp(cWhite,.5*lv);
  SKY.uNight.value=1-lv;SKY.uHaze.value=w.fog||w.sand?1:0;SKY.uFlash.value=flash;skyM.position.copy(camera.position);
  const go=(o,k,v)=>{o[k].value+=(v-o[k].value)*Math.min(1,dt*.8);};go(TB,'uWet',w.rain?1:0);go(TB,'uSnow',w.snow?1:0);
  tableM.visible=camera.position.y>.02;
  // 光柱
  const dep=wet?wt-J.sTop:0,ro=dep>.35*J.k&&day>.15;raysG.visible=ro;if(ro){rayU.uA.value=day*.17;const R=J.box?J.R:Math.min(rAt(wt),J.minR);
    raysG.children.forEach(m=>{const a=m.userData.a+Math.sin(tAll*.07+m.userData.a)*.3;m.position.set(Math.cos(a)*R*m.userData.r,wt-.005,Math.sin(a)*R*m.userData.r);m.scale.set(R*.3,dep*.96,1);m.rotation.y=cam.theta;});}
  motes.visible=wet&&dep>.2*J.k;if(motes.visible){const p=moteP.attributes.position.array;moteD.forEach((d,i)=>{d.u=(d.u+dt*.006*(1+(i%3)))%1;const y=J.sTop+.04+d.u*(dep-.06);d.x+=Math.sin(tAll*.4+d.p)*dt*.012;d.z+=Math.cos(tAll*.33+d.p)*dt*.012;const q=_bv.set(d.x,y,d.z);clampIn(q,.92);const ok=y>groundY(q.x,q.z);p[i*3]=q.x;p[i*3+1]=ok?y:-9;p[i*3+2]=q.z;});moteP.attributes.position.needsUpdate=true;motes.material.opacity=.15+.4*lv;}
  if(++shTick%2===0)renderer.shadowMap.needsUpdate=true; // 影子隔格先更新，慳力
}

/* ---- 目錄縮圖：用同一批 3D 模型影相，逐個影，影完記住 ---- */
const thumbs={},thumbQ=[];let thumbR=null;
function thumbModel(t){const C=CAT[t],k=C.kind;
  if(k==='sub'){const pts=[];for(let i=0;i<=16;i++){const r=i/16;pts.push(new THREE.Vector2(r*.5,.24*Math.pow(1-r*r,1.4)));}const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(),40),mat(C.color,{grain:1,side:THREE.DoubleSide})));const ps=[];for(let i=0;i<(t==='gravel'?46:14);i++){const a=rnd(0,6.28),r=Math.sqrt(Math.random())*.46,q=r/.5;ps.push(rockPart(t==='gravel'?rnd(.03,.055):rnd(.012,.024),[Math.cos(a)*r,.24*Math.pow(1-q*q,1.4),Math.sin(a)*r],tone(C.color,rnd(.7,1.2))));}g.add(baked(ps,{},true));return g;}
  if(k==='microbe'){const ps=[];for(let i=0;i<26;i++){const r=rnd(.03,.09);ps.push({g:t==='nitri'?new THREE.SphereGeometry(r,14,10):new THREE.SphereGeometry(r*.7,12,8).scale(1.9,1,1),p:[rnd(-.3,.3),rnd(-.2,.2),rnd(-.2,.2)],r:[rnd(0,3),rnd(0,3),rnd(0,3)],c:lighter(C.color,rnd(0,.35))});}const g=new THREE.Group();g.add(baked(ps,{shine:60}));return g;}
  const it={uid:-1,type:t,n:1,params:Object.assign({},C.params)},g=itemModel(it);if(it.agents)it.agents.forEach((a,i)=>{a.mesh.position.set((i%3-1)*.05,0,(Math.floor(i/3)-1)*.04);a.mesh.rotation.y=i;});return g;}
function makeThumb(t){
  if(!thumbR){const c=document.createElement('canvas');c.width=c.height=192;const r=new THREE.WebGLRenderer({canvas:c,alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(192,192,false);const s=new THREE.Scene(),h=new THREE.HemisphereLight(0xffffff,0x8a9a90,.75),d=new THREE.DirectionalLight(0xfff6e4,.75);d.position.set(1.5,3,2);s.add(h,d);thumbR={c,r,s,cam:new THREE.PerspectiveCamera(24,1,.01,60)};}
  const g=thumbModel(t),{r,s,c,cam:k}=thumbR,b=new THREE.Box3().setFromObject(g),o=b.getCenter(new THREE.Vector3()),z=b.getSize(new THREE.Vector3()),rad=Math.max(.02,z.x*.5,z.y*.52,z.z*.42);
  const wet=U.uWat.value;U.uWat.value=-99;s.add(g);const side=CAT[t].kind==='animal';k.position.set(side?.35:.55,side?.42:.5,1).normalize().multiplyScalar(rad*1.12/Math.tan(12*Math.PI/180)).add(o);k.lookAt(o);k.near=rad*.1;k.far=rad*30;k.updateProjectionMatrix();
  r.render(s,k);thumbs[t]=c.toDataURL('image/png');U.uWat.value=wet;disposeObj(g);}
function thumbTick(){for(let n=0;n<1&&thumbQ.length;n++){const t=thumbQ.shift();if(!thumbs[t])try{makeThumb(t);}catch(e){thumbs[t]='data:,';}document.querySelectorAll(`img[data-th="${t}"]`).forEach(i=>{i.src=thumbs[t];i.classList.add('on');});}}
const thumbImg=t=>{if(!thumbs[t]&&!thumbQ.includes(t))thumbQ.push(t);return`<img class="th${thumbs[t]?' on':''}" data-th="${t}" alt="" ${thumbs[t]?`src="${thumbs[t]}"`:''}>`;};
