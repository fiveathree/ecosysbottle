/* ================= 3D ================= */
const stage=$('#stage'),canvas=$('#c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.localClippingEnabled=true; // 倒水動畫靠裁切平面控制水位
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(38,1,.05,200);
const hemi=new THREE.HemisphereLight(0xdff3ff,0x3b2f22,.6);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff4dc,.9);sun.position.set(2,6,3);scene.add(sun);
const fill=new THREE.DirectionalLight(0x8fb7ff,.25);fill.position.set(-3,2,-2);scene.add(fill);
const J={R:1,H:2.4,sTop:.02,waterTop:null,airTop:2,box:false,pts:[],open:1,minR:1,k:1,subs:{},terrain:false,hillH:0,terrMesh:null};
function rAt(y){if(J.box)return J.R;const t=clamp(y/J.H,0,1),Pt=J.pts;
  for(let i=1;i<Pt.length;i++){if(Pt[i].y>=t){const a=Pt[i-1],b=Pt[i],f=(t-a.y)/((b.y-a.y)||1);return(a.x+(b.x-a.x)*f)*J.R;}}return Pt[Pt.length-1].x*J.R;}
function randIn(y,f){if(J.box)return[rnd(-1,1)*J.R*f,rnd(-1,1)*J.R*f];const a=rnd(0,6.28),r=Math.sqrt(Math.random())*rAt(y)*f;return[Math.cos(a)*r,Math.sin(a)*r];}
function edgeFrac(p){return J.box?Math.max(Math.abs(p.x),Math.abs(p.z))/J.R:Math.hypot(p.x,p.z)/Math.max(.01,rAt(p.y));}
function clampIn(p,f){if(J.box){const m=J.R*f;p.x=clamp(p.x,-m,m);p.z=clamp(p.z,-m,m);return;}const m=rAt(p.y)*f,r=Math.hypot(p.x,p.z);if(r>m){p.x*=m/r;p.z*=m/r;}}
function clampInR(p,r){if(J.box){const m=Math.max(.02,J.R*.985-r);p.x=clamp(p.x,-m,m);p.z=clamp(p.z,-m,m);return;}const m=Math.max(.02,rAt(p.y)*.985-r),d=Math.hypot(p.x,p.z);if(d>m){p.x*=m/d;p.z*=m/d;}}
const _fb=new THREE.Box3();
/* 唔准穿玻璃：超出就推返入去，太大就縮細 */
function fitInJar(it){const g=it.g;if(!g)return;
  for(let pass=0;pass<4;pass++){
    g.updateMatrixWorld(true);_fb.setFromObject(g);if(_fb.isEmpty())return;
    const cx=(_fb.min.x+_fb.max.x)/2,cz=(_fb.min.z+_fb.max.z)/2,hx=(_fb.max.x-_fb.min.x)/2,hz=(_fb.max.z-_fb.min.z)/2,top=J.H*.96;
    if(_fb.max.y>top&&_fb.max.y>g.position.y+1e-4){const f=(top-g.position.y)/(_fb.max.y-g.position.y);if(f>0&&f<1){g.scale.multiplyScalar(f*.98);continue;}}
    let moved=false;
    if(J.box){const lim=J.R*.97;if(hx>lim||hz>lim){g.scale.multiplyScalar(Math.min(lim/hx,lim/hz)*.98);continue;}
      let dx=0,dz=0;if(cx+hx>lim)dx=lim-(cx+hx);if(cx-hx<-lim)dx=-lim-(cx-hx);if(cz+hz>lim)dz=lim-(cz+hz);if(cz-hz<-lim)dz=-lim-(cz-hz);
      if(dx||dz){g.position.x+=dx;g.position.z+=dz;moved=true;}}
    else{let rmin=Infinity;for(let k=0;k<=6;k++)rmin=Math.min(rmin,rAt(_fb.min.y+(_fb.max.y-_fb.min.y)*k/6));
      const lim=rmin*.97,rr=Math.hypot(hx,hz)*.78;
      if(rr>lim){g.scale.multiplyScalar(lim/rr*.98);continue;}
      const d=Math.hypot(cx,cz);if(d+rr>lim){const f=d>1e-4?Math.max(0,lim-rr)/d:0;g.position.x+=cx*f-cx;g.position.z+=cz*f-cz;moved=true;}}
    if(!moved)break;
    if(it.type!=='duckweed')g.position.y=groundY(g.position.x,g.position.z);
  }
}
function shapeSamples(sh){const pts=sh.prof.map(([r,y])=>new THREE.Vector2(r,y));return pts.length>2?new THREE.SplineCurve(pts).getPoints(60):pts;}
const floorR=()=>J.box?J.R:rAt(J.sTop);
const floorF=()=>floorR()*.72;
function floorMap(x,z){const f=floorF();return[x*f,z*f];}
function hillAt(x,z){if(S.terra)return terraH(x,z);if(!J.terrain)return 0;const Rf=floorR(),u=x/Rf,v=z/Rf;
  let b=clamp(-v*.8-u*.3+.25,0,1);b=b*b*(3-2*b);return Math.max(0,J.hillH*b+.008*J.k*(1+Math.sin(x*9)*Math.cos(z*7)));}
const groundY=(x,z)=>GV?groundTop()+groundHill()*hillAt(x,z):J.sTop+hillAt(x,z); // GV＝底材仲倒緊（pour.js）
const inWater=(x,z,m=.03)=>J.waterTop!=null&&groundY(x,z)<J.waterTop-m;
function waterPoint(m=.05){if(J.waterTop==null)return null;let best=null,bg=1e9;
  for(let i=0;i<30;i++){const [x,z]=randIn(J.sTop,.8);if(inWater(x,z,m))return[x,z];const g=groundY(x,z);if(g<bg){bg=g;best=[x,z];}}return best;}
function landPoint(){let best=null,bg=-1;
  for(let i=0;i<30;i++){const [x,z]=randIn(J.sTop,.8);if(!inWater(x,z,-.01))return[x,z];const g=groundY(x,z);if(g>bg){bg=g;best=[x,z];}}return best||[0,0];}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(skyM,tableM,raysG,motes);
const jarG=new THREE.Group();scene.add(jarG);
const world=new THREE.Group();scene.add(world);
let waterMat=null,surfMat=null,lid,lampMat,glassMat,pumpG,filterG;
function disposeObj(o){if(!o)return;o.parent&&o.parent.remove(o);o.traverse(c=>{c.geometry&&c.geometry.dispose();if(c.material)(Array.isArray(c.material)?c.material:[c.material]).forEach(m=>m.dispose());});}
function latheBand(y0,y1,scale,phi0,phiL){
  const out=[new THREE.Vector2(rAt(y0)*scale,y0)];J.pts.forEach(p=>{const y=p.y*J.H;if(y>y0&&y<y1)out.push(new THREE.Vector2(p.x*scale*J.R,y));});out.push(new THREE.Vector2(rAt(y1)*scale,y1));
  return new THREE.LatheGeometry(out,phiL?16:72,phi0||0,phiL||Math.PI*2);
}
function resetWaterIfNew(oldWL){
  const nw=S.wL,c=S.c;if(!c||c.O2==null||nw===oldWL)return;c.Nt=0;
  if(nw<=0){['O2','CO2','NH3','NO3','algae','flake','detritus'].forEach(k=>c[k]=0);return;}
  if(oldWL<=0){['O2','CO2','NH3','NO3','algae','flake','detritus'].forEach(k=>c[k]=0);freshWater(c,nw,true);return;}
  if(nw>oldWL)freshWater(c,nw-oldWL,false);else{const r=nw/oldWL;['O2','CO2','NH3','NO3','algae','flake','detritus'].forEach(k=>c[k]*=r);}
}

function buildJar(opt){
  opt=opt||{};const gv=fxBeforeBuild(opt.keepCam);
  while(jarG.children.length)disposeObj(jarG.children[0]);J.terrMesh=null;
  const sh=SHAPES[S.shape],M=MATS[S.mat],k=Math.cbrt(S.V/4);
  J.k=k;J.box=!!sh.box;J.R=sh.R*k;J.H=sh.H*k;J.pts=shapeSamples(sh);
  let y=.008*k;J.subs={};J.floor=y;
  if(!S.terra)for(const it of S.items)if(it.alive&&CAT[it.type].kind==='sub'){const d=it.params.depth*.025*k;J.subs[it.uid]=[y,y+d];y+=d;}
  J.sTop=Math.min(y,J.H*.35);
  J.terrain=!S.terra&&S.mode==='rain'&&S.items.some(i=>i.alive&&i.type==='soil');
  J.hillH=(S.hillH||0)*.025*k;
  J.airTop=J.H*.9;
  if(S.mode==='aqua'){J.full=J.H*sh.w;J.waterTop=S.filled?J.sTop+(J.full-J.sTop)*S.fill:null;}
  else J.waterTop=S.level>0?Math.min(J.sTop+S.level*.025*k,J.H*.7):null;
  J.waterGoal=J.waterTop; // 動畫緊嗰陣 waterTop＝見到嘅水位，砌完先改
  const {R,H}=J;
  const maxR=J.box?R:Math.max(...J.pts.map(p=>p.x))*R;
  J.open=J.box?1:Math.pow(rAt(H)/maxR,2);
  const topY=J.waterTop||J.H*.8;
  J.minR=J.box?R:Math.min(...[0,.2,.4,.6,.8,1].map(f=>rAt(J.sTop+f*(Math.min(topY,H*.85)-J.sTop))));
  // 水量
  const oldWL=S._lastWL??wLOf(S);
  if(S.mode==='aqua'){S.wL=wLOf(S);S.wFrac=1;}
  else if(J.waterTop==null){S.wL=0;S.wFrac=0;}
  else{let n=0,sd=0;for(let i=0;i<240;i++){const [x,z]=randIn(J.sTop,.98),d=J.waterTop-groundY(x,z);if(d>0){n++;sd+=d;}}S.wFrac=n/240;
    S.wL=+(S.V*clamp(sd/240/(J.H*.82),0,1)).toFixed(2);}
  if(!opt.keepChem)resetWaterIfNew(oldWL);
  S._lastWL=wLOf(S);
  // 玻璃
  glassMat=new THREE.MeshPhongMaterial({color:M.c,transparent:true,opacity:M.op,shininess:M.sh,specular:M.sh>20?0xffffff:0x222222,side:THREE.DoubleSide,depthWrite:false});
  glassMat.userData.base=M.op;dress(glassMat,{glass:1});
  const hlMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:M.sh>20?.09:.02,side:THREE.DoubleSide,depthWrite:false});
  const hidden=new THREE.MeshBasicMaterial({visible:false});
  if(J.box){
    const g=new THREE.BoxGeometry(2*R,H,2*R).translate(0,H/2,0);
    jarG.add(new THREE.Mesh(g,[glassMat,glassMat,hidden,glassMat,glassMat,glassMat]));
    jarG.add(new THREE.LineSegments(new THREE.EdgesGeometry(g),new THREE.LineBasicMaterial({color:0x2c3a3c,transparent:true,opacity:.55})));
    const hg=new THREE.PlaneGeometry(R*.16,H*.8);hg.attributes.position.setX(2,-R*.3);hg.attributes.position.setX(3,-R*.14); // 斜斜一道反光，向下淡出
    hg.setAttribute('color',new THREE.Float32BufferAttribute([1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,0],4));hlMat.vertexColors=true;const hl=new THREE.Mesh(hg,hlMat);hl.position.set(R*.62,H*.52,R+.004);jarG.add(hl);
  } else {
    jarG.add(new THREE.Mesh(latheBand(0,H,1),glassMat));
    jarG.add(new THREE.Mesh(latheBand(H*.06,H*.8,1.004,.42,.12),hlMat),new THREE.Mesh(latheBand(H*.1,H*.74,1.004,.6,.03),hlMat));
    const bot=new THREE.Mesh(new THREE.CircleGeometry(rAt(0),72),glassMat);bot.rotation.x=-Math.PI/2;bot.position.y=.002;jarG.add(bot);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(rAt(H),.025*k,8,72),glassMat.clone());rim.material.opacity=Math.min(.6,M.op*2.5);dress(rim.material,{glass:1});rim.rotation.x=Math.PI/2;rim.position.y=H;jarG.add(rim);
  }
  buildTerrain();
  // 水
  waterMat=surfMat=null;J.waterBody=J.waterSurf=null;
  const wt=Math.max(J.waterTop??0,WV.on?WV.from:0); // 抽緊水：網格要去到舊水位
  if(wt>J.sTop+1e-3){
    J.waterMesh=wt;J.clipTop=new THREE.Plane(new THREE.Vector3(0,-1,0),wt);J.clipBot=new THREE.Plane(new THREE.Vector3(0,1,0),-J.floor);const yb=Math.max(J.floor,0);
    waterMat=new THREE.MeshPhongMaterial({color:0x9fd6e0,clippingPlanes:[J.clipTop,J.clipBot],transparent:true,opacity:.18,shininess:60,depthWrite:false,side:THREE.DoubleSide});
    surfMat=dress(new THREE.MeshPhongMaterial({color:0xbfe6ee,transparent:true,opacity:.3,shininess:160,specular:0xffffff,side:THREE.DoubleSide,depthWrite:false}),{ripple:1});
    if(J.box){
      jarG.add(J.waterBody=new THREE.Mesh(new THREE.BoxGeometry(2*R*.985,wt-yb,2*R*.985).translate(0,(wt+yb)/2,0),[waterMat,waterMat,hidden,hidden,waterMat,waterMat]));
      const s=new THREE.Mesh(new THREE.PlaneGeometry(2*R*.985,2*R*.985),surfMat);s.rotation.x=-Math.PI/2;jarG.add(J.waterSurf=s);
    } else {
      jarG.add(J.waterBody=new THREE.Mesh(latheBand(yb,wt,.985),waterMat));
      const s=new THREE.Mesh(new THREE.CircleGeometry(rAt(wt)*.985,72),surfMat);s.rotation.x=-Math.PI/2;jarG.add(J.waterSurf=s);
    }
  }
  lid=new THREE.Group();
  if(J.box){const l=new THREE.Mesh(new THREE.BoxGeometry(2*R+.04,.03,2*R+.04),glassMat.clone());l.material.opacity=Math.min(.6,M.op*2);l.position.y=H+.02;lid.add(l);}
  else{const rt=rAt(H);const cork=new THREE.Mesh(new THREE.CylinderGeometry(rt*.97,rt*.9,Math.max(.12,rt*.25),40),mat(0xa77a4c));cork.position.y=H+.03;lid.add(cork);}
  jarG.add(lid);
  lampMat=new THREE.MeshBasicMaterial({color:0xfff3c4});
  const ly=H+.9*k;
  const lamp=new THREE.Mesh(new THREE.CylinderGeometry(maxR*.33,maxR*.33,.03,32),lampMat);lamp.position.y=ly;jarG.add(lamp);
  const shadeM=new THREE.Mesh(new THREE.CylinderGeometry(maxR*.1,maxR*.4,maxR*.24,40,1,true).translate(0,maxR*.1,0),new THREE.MeshPhongMaterial({color:0x2f4a47,shininess:60,side:THREE.DoubleSide}));shadeM.position.y=ly;jarG.add(shadeM);
  const cord=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,3,4),mat(0x333333));cord.position.y=ly+1.5;jarG.add(cord);
  // 氧氣泵（氣石）同過濾器：擺喺水最深嘅地方
  const deep=J.waterTop!=null?(waterPoint(.15)||[0,0]):[0,0];
  pumpG=new THREE.Group();
  const [px,pz]=J.box&&S.mode==='aqua'?[-R*.7,R*.55]:[deep[0]*.9,deep[1]*.9];
  const pg=groundY(px,pz);
  const stoneM=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.05,12),mat(0xd9d4cc));stoneM.position.set(px,pg+.025,pz);pumpG.add(stoneM);
  pumpG.userData.src=new THREE.Vector3(px,pg+.05,pz);jarG.add(pumpG);
  filterG=new THREE.Group();
  const [fx2,fz]=J.box&&S.mode==='aqua'?[R*.7,-R*.65]:[deep[0]*.5+.12,deep[1]*.5-.08];
  const fg=groundY(fx2,fz);
  const sponge=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.18,14),mat(0x1d1f22));sponge.position.set(fx2,fg+.09,fz);filterG.add(sponge);
  filterG.userData.src=new THREE.Vector3(fx2,fg+.2,fz);jarG.add(filterG);
  // 重建生物
  S.items.forEach(it=>{if(it.g)disposeObj(it.g);it.g=null;if(!it.alive){it.gone=true;return;}buildItem(it);});
  S.items=S.items.filter(i=>!i.gone);
  if(S.sel&&!S.items.includes(S.sel))S.sel=null;
  dirtyList=true;
  if(!opt.keepCam){cam.target.set(0,H*.45,0);fitCam(maxR);}
  buildMicrobeLayer();layoutWeather(maxR);envBuild(maxR);fxAfterBuild(gv);
}
/* 成個瓶（連瓶口上面少少，睇到倒水）啱啱好入鏡；手機直向畫面窄，要企遠啲 */
const inset={r:0,t:0,b:0}; // 浮喺畫面上嘅掣佔咗幾多，個瓶擺喺剩低嘅位正中
function fitCam(maxR){J.maxR=maxR;const w=canvas.clientWidth||1,h=canvas.clientHeight||1,fh=Math.max(.45,(h-inset.t-inset.b)/h),fw=Math.max(.25,(w-inset.r)/h);
  cam.dist=cam.fit=Math.min(J.H*6,Math.max(Math.max(J.H,maxR*2)*2.15/fh,maxR*(J.box?1.5:1.15)/(.344*fw)));}
function buildTerrain(){
  if(S.terra){buildTerraMesh();return;}
  if(J.terrMesh){disposeObj(J.terrMesh);J.terrMesh=null;}
  if(!J.terrain)return;
  const R=floorR()*.985,geo=new THREE.PlaneGeometry(2*R,2*R,52,52);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,col=new Float32Array(pos.count*3),c1=new THREE.Color(0x5b4030),c2=new THREE.Color(0x4f6b2e),c3=new THREE.Color(0x3e2b1f),tmp=new THREE.Color();
  for(let i=0;i<pos.count;i++){let x=pos.getX(i),z=pos.getZ(i);if(!J.box){const r=Math.hypot(x,z);if(r>R){x*=R/r;z*=R/r;}}
    const h=hillAt(x,z),under=J.waterTop!=null&&J.sTop+h<J.waterTop;
    pos.setXYZ(i,x,J.sTop+h+.002,z);
    tmp.copy(under?c3:c1).lerp(under?c1:c2,clamp((under?.3:.35)+.35*Math.sin(x*9+2*Math.sin(z*7))*Math.cos(z*11+2*Math.sin(x*5)),0,1));col.set([tmp.r,tmp.g,tmp.b],i*3);}
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
  J.terrMesh=new THREE.Mesh(geo,mat(0xffffff,{vertexColors:true,grain:1}));shadows(J.terrMesh,false,true);jarG.add(J.terrMesh);
}

/* ---- 模型 ---- */
function frogModel(bc=0x2a6fd6,sc=0x0d1530){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);const m=mat(bc),k=mat(sc);
  const body=new THREE.Mesh(new THREE.SphereGeometry(.03,12,10),m);body.scale.set(1.25,.85,1);body.position.y=.025;inner.add(body);
  for(let i=0;i<6;i++){const s=new THREE.Mesh(new THREE.SphereGeometry(.006,6,4),k);const a=rnd(0,6.28);s.position.set(Math.cos(a)*.022,.045,Math.sin(a)*.02);inner.add(s);}
  [[.02,.028],[.02,-.028],[-.025,.03],[-.025,-.03]].forEach(([x,z])=>{const l=new THREE.Mesh(new THREE.SphereGeometry(.012,8,6),m);l.position.set(x,.008,z);l.scale.set(1.5,.5,1);inner.add(l);});
  const eyes=[1,-1].map(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.008,6,6),k);e.position.set(.03,.045,s*.015);inner.add(e);return e;});
  g.userData={inner,eyes,mouth:[.036,.026]};return g;
}
function seahorseModel(bc=0xe0a43a,fc=0xf2c86a){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);const m=mat(bc);
  const pts=[[0,.1,0],[.012,.07,0],[.008,.035,0],[-.008,0,0],[-.004,-.035,0],[.014,-.055,0],[.022,-.045,0]].map(p=>new THREE.Vector3(p[0],p[1],p[2]));
  inner.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.012,8,false),m));
  const head=new THREE.Mesh(new THREE.SphereGeometry(.016,10,8),m);head.position.set(.004,.108,0);inner.add(head);
  const snout=new THREE.Mesh(new THREE.CylinderGeometry(.005,.006,.04,6),m);snout.rotation.z=Math.PI/2;snout.position.set(.03,.104,0);inner.add(snout);
  const fin=new THREE.Mesh(new THREE.CircleGeometry(.014,8),mat(fc,{side:THREE.DoubleSide,transparent:true,opacity:.8}));fin.position.set(-.018,.05,0);inner.add(fin);
  const em=mat(0x111111);[1,-1].forEach(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.004,6,6),em);e.position.set(.01,.112,s*.012);inner.add(e);});
  g.userData={inner,mouth:[.053,.104]};return g;
}
function eelModel(bc=0xe8e2d2,sc=0x1a1a1a){
  const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);const m=mat(bc),k=mat(sc);
  // 比以前高少少、粗少少，唔好溶入沙度睇唔到
  const pts=[[0,0,0],[.008,.075,0],[-.005,.15,0],[.01,.225,0],[.025,.262,0]].map(p=>new THREE.Vector3(p[0],p[1],p[2]));
  inner.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.011,7,false),m));
  for(let i=0;i<11;i++){const sp=new THREE.Mesh(new THREE.SphereGeometry(.005,5,4),k);const t=i/11;sp.position.set(Math.sin(t*6)*.006+.01*(i%2?1:-1),.025+t*.21,.006*(i%2?1:-1));inner.add(sp);}
  const head=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6),m);head.position.set(.028,.265,0);head.scale.set(1.5,1,1);inner.add(head);
  [1,-1].forEach(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.005,6,6),k);e.position.set(.037,.27,s*.009);inner.add(e);});
  const hole=new THREE.Mesh(new THREE.CircleGeometry(.024,12),mat(0x6e5f42));hole.rotation.x=-Math.PI/2;hole.position.y=.002;g.add(hole);
  g.userData={inner,mouth:[.05,.262]};return g;
}
function swarmPoints(n,color,size,rad){
  const pos=new Float32Array(n*3),off=[];for(let i=0;i<n;i++){const v=new THREE.Vector3(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(rad);off.push(v);pos[i*3]=v.x;pos[i*3+1]=v.y;pos[i*3+2]=v.z;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const p=new THREE.Points(geo,new THREE.PointsMaterial({color,size,transparent:true,opacity:.9,depthWrite:false}));p.userData.off=off;p.userData.rad=rad;return p;
}
function decorModel(type){
  const g=new THREE.Group();
  if(type==='stone')g.add(baked([[0,0,.085,0x7a756c],[.105,.03,.058,0x9a9082],[-.075,.05,.052,0x635e56],[.02,-.09,.046,0x8a7f70],[-.05,-.07,.026,0x9a9082]].map(([x,z,r,c])=>rockPart(r,[x,r*.42,z],c,{sy:.72})),{},true));
  else if(type==='rockmtn')g.add(baked([[0,0,0,.2],[.09,.15,.03,.145],[-.04,.29,-.02,.108],[.02,.41,.01,.07],[-.15,.03,.06,.11],[.16,.03,-.08,.095],[.05,.02,.15,.075],[-.09,.16,-.07,.09]].map(([x,y,z,r],i)=>rockPart(r,[x,y+r*.5,z],[0x8d877c,0x9b9486,0x746e65][i%3],{moss:1,sy:.95})),{},true));
  else if(type==='bridge'){const wood=mat(0x8a5a35,{grain:1}),red=mat(0xa83f2c,{shine:30});const R=.22,Nn=11;
    for(let i=0;i<Nn;i++){const a=Math.PI*(i+.5)/Nn,pl=new THREE.Mesh(new THREE.BoxGeometry(.045,.012,.16),wood);pl.position.set(-Math.cos(a)*R,Math.sin(a)*R*.55,0);pl.rotation.z=-Math.atan2(Math.cos(a)*.55,Math.sin(a));g.add(pl);}
    [-.085,.085].forEach(z=>{const pts=[];for(let i=0;i<=16;i++){const a=Math.PI*i/16;pts.push(new THREE.Vector3(-Math.cos(a)*R,Math.sin(a)*R*.55+.06,z));}
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.007,5,false),red));
      for(let i=1;i<16;i+=3){const a=Math.PI*i/16,p=new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,.06,4),red);p.position.set(-Math.cos(a)*R,Math.sin(a)*R*.55+.03,z);g.add(p);}});}
  else if(type==='driftwood'){const m=mat(0x6b4629,{grain:1}),m2=mat(0x7a5434,{grain:1});
    const main=new THREE.CatmullRomCurve3([new THREE.Vector3(-.25,.02,0),new THREE.Vector3(-.08,.07,.03),new THREE.Vector3(.08,.16,-.02),new THREE.Vector3(.2,.32,.03)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(main,20,.03,7,false),m));
    [[0,.11,0,.18,.3,.12],[.1,.2,0,0,.36,-.1],[-.15,.05,0,-.28,.15,.1]].forEach(([a,b,c,d,e,f],i)=>{const cv=new THREE.CatmullRomCurve3([new THREE.Vector3(a,b,c),new THREE.Vector3((a+d)/2,(b+e)/2+.03,(c+f)/2),new THREE.Vector3(d,e,f)]);g.add(new THREE.Mesh(new THREE.TubeGeometry(cv,10,.014-i*.002,5,false),m2));});}
  return g;
}
function subModel(it){
  const [y0,y1]=J.subs[it.uid]||[0,.001],g=new THREE.Group(),m=mat(CAT[it.type].color,{grain:1});
  if(J.box){const b=new THREE.Mesh(new THREE.BoxGeometry(2*J.R*.985,y1-y0,2*J.R*.985),m);b.position.y=(y0+y1)/2;g.add(b);}
  else{const pts=[new THREE.Vector2(0,y0),new THREE.Vector2(rAt(y0)*.985,y0)];J.pts.forEach(p=>{const y=p.y*J.H;if(y>y0&&y<y1)pts.push(new THREE.Vector2(p.x*J.R*.985,y));});
    pts.push(new THREE.Vector2(rAt(y1)*.985,y1),new THREE.Vector2(0,y1));g.add(new THREE.Mesh(new THREE.LatheGeometry(pts,56),m));}
  if(Math.abs(y1-J.sTop)<1e-6&&!(it.type==='soil'&&J.terrain)){
    const n=it.type==='gravel'?70:it.type==='soil'?18:14,ps=[];
    const ms=it.type==='soil'?[0x3e2b1f,0x6a4a2c]:it.type==='gravel'?[0x6b665e,0xa39b8e,0x56514a,0x8a7a66]:[0xb9a379,0x8f8578,0xe0d3b4];
    for(let i=0;i<n;i++){const [x,z]=randIn(y1,.88),s=(it.type==='gravel'?rnd(.02,.035):rnd(.012,.03))*J.k,c=ms[i%ms.length];ps.push(rockPart(s*rnd(.7,1.1),[x,y1+s*.15,z],c,{sy:.6}));}g.add(baked(ps,{},true));
  }
  return g;
}
let microbeLayer=null;
function buildMicrobeLayer(){
  if(microbeLayer)disposeObj(microbeLayer);
  const n=160,pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){const [x,z]=randIn(J.sTop,.92);pos[i*3]=x;pos[i*3+1]=groundY(x,z)+rnd(0,.05);pos[i*3+2]=z;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  microbeLayer=new THREE.Points(geo,new THREE.PointsMaterial({color:S.mode==='aqua'?0xf2e2a0:0xd9b98a,size:.022,transparent:true,opacity:0,depthWrite:false}));
  world.add(microbeLayer);
}
/* 只砌 3D 模型（唔放入瓶）；解鎖彈窗嘅預覽都用呢個 */
function itemModel(it){
  const t=it.type,C=CAT[t],k=C.kind;let g;
  const wG=J.waterGoal,wH=(wG!=null?wG:J.H*.8)-J.sTop;
  if(k==='sub')g=subModel(it);
  else if(k==='decor')g=decorModel(t);
  else if(t==='hornwort')g=plantStem(C.color,new THREE.ConeGeometry(.006,.12,3).translate(0,.06,0),7,.055,1.05,wH);
  else if(t==='elodea')g=plantStem(C.color,new THREE.PlaneGeometry(.018,.07).translate(0,.035,0),4,.045,.9,wH);
  else if(t==='vallis')g=blades(C.color,7,wH*.85,.03,.22);
  else if(t==='javafern'){g=fronds(C.color,6,.22,.06,.25);g.add(baked([rockPart(.075,[0,.03,0],0x7d786f,{sy:.65})],{},true));}
  else if(t==='moss'){g=clump(['#4a7d2d','#5b9036','#3a6b24'],44,.16,.042,.13);g.add(baked([rockPart(.14,[0,.03,0],0x7d786f,{sy:.55})],{},true));}
  else if(t==='marimo'){g=clump(['#4f8a3a','#3f7a30','#5f9a44'],1,.001,.01,.01);const ps=[];for(let i=0;i<150;i++){const y=1-2*(i+.5)/150,a=i*2.4,q=Math.sqrt(1-y*y);ps.push({g:new THREE.ConeGeometry(.009,.026,4),p:[Math.cos(a)*q*.062,.07+y*.062,Math.sin(a)*q*.062],r:[0,-a,Math.acos(y)*-1,'YXZ'],c:shade('#2f5a22','#79b356',.14,.15)});}ps.push({g:new THREE.IcosahedronGeometry(.062,2),p:[0,.07,0],c:shade('#2a5020','#4f8a3a',.14)});g.add(baked(ps));g.userData.top=.14;}
  else if(t==='lotus'){g=new THREE.Group();const top=wG!=null?wG-J.sTop:J.H*.4,sm=mat(0x5f7d2a),lm=mat(0x4f8f3a,{side:THREE.DoubleSide}),pk=mat(variantOf(it).c,{side:THREE.DoubleSide}),yl=mat(0xf2d35a);
    for(let i=0;i<5;i++){const a=rnd(0,6.28),r=rnd(.05,.22),up=i<2?rnd(.08,.2):0,h=top+up,x=Math.cos(a)*r,z=Math.sin(a)*r;
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(x*.4,h*.5,z*.4),new THREE.Vector3(x,h,z)]),10,.007,5,false),sm));
      const pad=new THREE.Mesh(new THREE.CircleGeometry(rnd(.1,.15),20,.15,Math.PI*2-.3),lm);pad.rotation.x=-Math.PI/2;pad.rotation.z=rnd(0,6.28);pad.position.set(x,h+.003,z);if(up){pad.rotation.x=-Math.PI/2+rnd(-.5,.5);pad.scale.setScalar(.9);}g.add(pad);}
    const fh=top+.22,fl=new THREE.Group();fl.position.set(.03,fh,0);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.02,fh*.5,0),new THREE.Vector3(.03,fh,0)]),10,.006,5,false),sm));
    for(let i=0;i<9;i++){const p=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),pk);p.scale.set(.45,1,.2);const a=i/9*6.28;p.position.set(Math.cos(a)*.025,.03,Math.sin(a)*.025);p.rotation.set(Math.sin(a)*.5,-a,Math.cos(a)*-.5);fl.add(p);}
    const pod=new THREE.Mesh(new THREE.CylinderGeometry(.015,.01,.02,10),yl);pod.position.y=.03;fl.add(pod);g.add(fl);g.userData.top=fh;}
  else if(t==='caulerpa')g=clump(['#4fa04a','#6abf5a','#3f8a3a'],34,.15,.03,.14);
  else if(t==='softcoral'){const v=variantOf(it);g=new THREE.Group();const bm=mat(v.c,{grain:1});
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.045,.06,.09,10),bm);trunk.position.y=.045;g.add(trunk);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.11,14,8,0,Math.PI*2,0,Math.PI/2),bm);cap.scale.y=.45;cap.position.y=.09;g.add(cap);
    const ts=[];for(let i=0;i<130;i++){const a=i*2.4,r=Math.sqrt(i/130)*.105,l=rnd(.028,.042);ts.push(tentacle(l,.0045,v.p,lighter(v.p,.5),[Math.cos(a)*r,.09+.05*Math.sqrt(Math.max(0,1-r*r/.0121)),Math.sin(a)*r],[Math.sin(a)*r*7,0,-Math.cos(a)*r*7]));}g.add(baked(ts,{sway:.45}));
    g.userData.top=.17;}
  else if(t==='mushroom'){const v=variantOf(it);g=new THREE.Group();const dm=mat(v.c),cm=mat(v.p);
    for(let i=0;i<5;i++){const a=i/5*6.28+rnd(-.3,.3),r=i?rnd(.04,.09):0,s=rnd(.032,.048),d=new THREE.Group();
      const disc=new THREE.Mesh(new THREE.CylinderGeometry(s,s*.8,.012,14),dm);d.add(disc);const dot=new THREE.Mesh(new THREE.CircleGeometry(s*.25,10),cm);dot.rotation.x=-Math.PI/2;dot.position.y=.0065;d.add(dot);
      d.position.set(Math.cos(a)*r,.015+rnd(0,.02),Math.sin(a)*r);d.rotation.set(rnd(-.4,.4),0,rnd(-.4,.4));g.add(d);}
    g.userData.top=.06;}
  else if(t==='anemone'){const v=variantOf(it);g=new THREE.Group();const cm=mat(v.c),ts=[];
    const col=new THREE.Mesh(new THREE.CylinderGeometry(.05,.06,.05,12),cm);col.position.y=.025;g.add(col);
    for(let i=0;i<72;i++){const a=i*2.4,q=Math.sqrt(i/72),r=.008+q*.045,len=rnd(.065,.1),b=.15+q*.95,p=[Math.cos(a)*r,.05,Math.sin(a)*r],rt=[Math.sin(a)*b,0,-Math.cos(a)*b],e=new THREE.Vector3(0,len,0).applyEuler(new THREE.Euler(...rt));ts.push(tentacle(len,.0065,v.c,lighter(v.c,.3),p,rt),{g:new THREE.SphereGeometry(.0068,8,6),p:[p[0]+e.x,p[1]+e.y,p[2]+e.z],c:v.p});}
    g.add(baked(ts,{sway:1.6}));
    g.userData.top=.14;}
  else if(t==='bubble'){const v=variantOf(it);g=new THREE.Group();const bm=new THREE.MeshPhongMaterial({color:v.c,shininess:120,specular:0xffffff,transparent:true,opacity:.92});
    for(let i=0;i<9;i++){const r=rnd(.012,.026),b=new THREE.Mesh(new THREE.SphereGeometry(r,12,10),bm);const a=rnd(0,6.28),d=rnd(0,.05);b.position.set(Math.cos(a)*d,r+rnd(0,.02),Math.sin(a)*d);g.add(b);}
    g.userData.top=.07;}
  else if(t==='seagrass')g=blades(C.color,12,Math.min(wH*.45,.35),.014,.3);
  else if(t==='redalgae'){const v=variantOf(it);g=clump(v.cs,40,.16,.028,.16);}
  else if(t==='duckweed'){g=new THREE.Group();const m=mat(C.color,{side:THREE.DoubleSide});
    for(let i=0;i<14;i++){const l=new THREE.Mesh(new THREE.CircleGeometry(rnd(.025,.04),10),m);l.rotation.x=-Math.PI/2;const a=rnd(0,6.28),r=rnd(0,.2);l.position.set(Math.cos(a)*r,.004,Math.sin(a)*r);g.add(l);}g.userData.top=0;}
  else if(t==='fern')g=fernModel(C.color,11,.42);
  else if(t==='cmoss')g=clump(['#5aa03a','#6db246','#4a8a2e'],80,.3,.038,.05);
  else if(t==='pothos'){g=new THREE.Group();const h=clamp(J.H*.55,.4,2),pts=[];for(let i=0;i<=6;i++){const tt=i/6;pts.push(new THREE.Vector3(Math.sin(tt*5)*.08,tt*h,Math.cos(tt*4)*.06));}
    const cv=new THREE.CatmullRomCurve3(pts);g.add(new THREE.Mesh(new THREE.TubeGeometry(cv,30,.008,5,false),mat(0x5f7d2a)));
    const lm=mat(C.color,{side:THREE.DoubleSide});for(let i=1;i<14;i++){const p=cv.getPoint(i/14),lf=new THREE.Mesh(new THREE.CircleGeometry(.045,10),lm);lf.scale.set(.75,1,1);lf.position.copy(p);lf.rotation.set(rnd(-.6,.6),i*1.9,rnd(-.4,.4));lf.translateX(.04);g.add(lf);}
    g.userData.top=h;}
  else if(t==='bromeliad'){g=fronds('#3f7d35',10,.2,.04,.6);g.add(fronds(variantOf(it).c,5,.09,.03,.4));}
  else if(t==='fittonia')g=clump(variantOf(it).cs,30,.13,.04,.1);
  else if(t==='guppy'){const v=variantOf(it);g=fishModel(v.b,v.f,.055,false,false,'guppy');}
  else if(t==='medaka'){const v=variantOf(it);g=fishModel(v.b,v.f,.045,true);}
  else if(t==='minnow'){const v=variantOf(it);g=fishModel(v.b,v.f,.05,true,false,'minnow');}
  else if(t==='betta'){const v=variantOf(it);g=fishModel(v.b,v.f,.055,false,true);}
  else if(t==='pleco'){const v=variantOf(it);g=fishModel(v.b,v.f,.06,false,false,'pleco');}
  else if(t==='clown'){const v=variantOf(it);g=fishModel(v.b,v.f,.045,false,false,'clown',v);}
  else if(t==='shrimp')g=shrimpModel(variantOf(it).c,.92);
  else if(t==='amano')g=shrimpModel(0xb9b2a0,.6);
  else if(t==='snail'||t==='nerite'){const v=variantOf(it);g=snailModel(v.c,v.s);}
  else if(t==='daphnia')g=swarmPoints(40,0xd9b46a,.022,.12);
  else if(t==='jelly')g=jellyModel(0xe9eef2,.035);
  else if(t==='moonjelly')g=jellyModel(variantOf(it).c,.06);
  else if(t==='seahorse'){const v=variantOf(it);g=seahorseModel(v.c,v.f);}
  else if(t==='gardeneel'){const v=variantOf(it);g=eelModel(v.c,v.s);}
  else if(t==='crab')g=crabModel(variantOf(it).c,false);
  else if(t==='hermit')g=crabModel(variantOf(it).c,true);
  else if(t==='slider')g=turtleModel(0x4f7a3a,0x7a9a3a,1.1);
  else if(t==='turtle')g=turtleModel(0x4b4a2c,0x5d6b4a,1);
  else if(t==='newt'){const v=variantOf(it);g=lizardModel(v.b,v.t,null,v.bl);}
  else if(t==='gecko'){const v=variantOf(it);g=lizardModel(v.b,v.t,null,null);}
  else if(t==='leopard'){const v=variantOf(it);g=lizardModel(v.b,v.t,v.sp,null);}
  else if(t==='frog'){const v=variantOf(it);g=frogModel(v.b,v.s);}
  else if(t==='isopod'){g=new THREE.Group();it.agents=[];const m=mat(variantOf(it).c);
    for(let i=0;i<8;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.013,8,6),m);b.scale.set(1.7,.55,1.1);g.add(b);it.agents.push({mesh:b,p:new THREE.Vector3(),hd:rnd(0,6.28)});}}
  else if(t==='springtail')g=swarmPoints(70,0xeeeeea,.014,.2);
  else {g=new THREE.Group();g.add(new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.02,24),new THREE.MeshBasicMaterial({visible:false})));}
  return g;
}
function buildItem(it){
  const k=CAT[it.type].kind,g=itemModel(it);
  if(k==='animal'){const b=new THREE.Box3().setFromObject(g);g.userData.br=b.isEmpty()?.05:Math.max(Math.abs(b.min.x),Math.abs(b.max.x),Math.abs(b.min.z),Math.abs(b.max.z))||.05;}
  if(g.userData.mouth){const b=g.userData.bite=new THREE.Group();b.add(g.userData.inner);const z=g.userData.nap=new THREE.Group();z.add(b);g.add(z);} // 進食、睡覺動作各自一層，唔會同游水、反肚撞埋
  g.userData.uid=it.uid;it.g=g;world.add(g);shadows(g,k!=='sub',true);
  it.m={p:new THREE.Vector3(),v:new THREE.Vector3(),tgt:new THREE.Vector3(),prev:new THREE.Vector3(),tt:0,spd:.05,hd:rnd(0,6.28),ph:rnd(0,6),hop:0,h0:new THREE.Vector3()};
  placeItem(it);
}
/* 花園鰻要鑽沙：揀空曠嘅沙地，避開石頭假山、離開玻璃邊，唔好同其他花園鰻擠埋一齊 */
function eelSpot(it){
  const hard=S.items.filter(i=>i.alive&&i.g&&CAT[i.type].kind==='decor').map(i=>new THREE.Box3().setFromObject(i.g).expandByScalar(.06));
  const mates=S.items.filter(i=>i!==it&&i.type==='gardeneel'&&i.m&&i.g).map(i=>i.m.p);let best=null,bs=-1;
  for(let n=0;n<40;n++){const [x,z]=randIn(J.sTop,.62),y=groundY(x,z)+.05;if(J.waterTop!=null&&!inWater(x,z,.15))continue;
    if(hard.some(b=>b.containsPoint(new THREE.Vector3(x,y,z))))continue;
    const d=mates.reduce((a,p)=>Math.min(a,Math.hypot(p.x-x,p.z-z)),9);if(d>.25)return[x,z];if(d>bs){bs=d;best=[x,z];}}
  return best||randIn(J.sTop,.5);}
function plantF(it){if(it.type==='duckweed')return J.box?J.R*.6:rAt(J.waterTop||J.sTop)*.55;if(J.box)return J.R*.78;if(['moss','cmoss','marimo'].includes(it.type))return rAt(J.sTop)*.75;return Math.min(J.minR,rAt(J.sTop))*.72;}
function placeItem(it){
  const C=CAT[it.type],k=C.kind,g=it.g;if(!g)return;if(it.fx)it.fx.g=null; // 跌緊：重新記低終點
  if(k==='sub'){g.position.set(0,0,0);return;}
  if(k==='decor'){const [x,z]=floorMap(it.params.x,it.params.z);g.position.set(x,groundY(x,z),z);const d2r=Math.PI/180;g.rotation.order='YXZ';g.rotation.set((it.params.rotX||0)*d2r,(it.params.rot||0)*d2r,(it.params.rotZ||0)*d2r);g.scale.setScalar(it.params.size*J.k);fitInJar(it);return;}
  if(k==='plant'){
    const f=plantF(it);let px=it.rx*f,pz=it.rz*f;
    if(S.mode==='rain'&&!it.userPlaced){
      const want=isWater(it),now=inWater(px,pz,.02);
      if(want!==now){const p=want?waterPoint(.05):landPoint();if(p){px=p[0];pz=p[1];it.rx=px/f;it.rz=pz/f;}}
    }
    if(it.type==='duckweed')g.position.set(px,J.waterTop!=null?J.waterTop:J.sTop,pz);
    else g.position.set(px,groundY(px,pz),pz);
    g.visible=!(it.type==='duckweed'&&J.waterTop==null);
    fitInJar(it);
    return;
  }
  if(k==='animal'){
    const m=it.m,mv=C.move,hab=C.hab;let x,z;
    if(hab==='water'){const p=waterPoint(.05)||randIn(J.sTop,.6);[x,z]=p;}
    else if(hab==='land'){[x,z]=landPoint();}
    else{const p=Math.random()<.5&&J.waterTop!=null?waterPoint(.05):landPoint();[x,z]=p||[0,0];}
    const gy=groundY(x,z),swim=['swim','swarm','jelly','seahorse','aqturtle'].includes(mv);
    if(mv==='eel'){[x,z]=eelSpot(it);const gy=groundY(x,z);m.p.set(x,gy,z);g.position.copy(m.p);g.rotation.y=rnd(0,6.28);m.prev.copy(m.p);m.tgt.copy(m.p);return;}
    let y=gy+.01;if(swim&&J.waterTop!=null)y=rnd(gy+.1,Math.max(gy+.1,J.waterTop-.08));
    m.p.set(x,y,z);m.prev.copy(m.p);m.tgt.copy(m.p);g.position.copy(m.p);
    if(it.agents)g.position.set(0,0,0); // 每隻自己有世界座標，成組唔可以再移位
    if(it.agents)it.agents.forEach(a=>{const [ax,az]=landPoint();a.p.set(x*.5+ax*.5,0,z*.5+az*.5);a.p.y=groundY(a.p.x,a.p.z)+.006;a.mesh.position.copy(a.p);});
    if(mv==='spring')g.position.set(x,gy+.01,z);
    return;
  }
  g.position.set(0,J.sTop,0);
}

/* ---- 特效 & 天氣 ---- */
const fxGeo=new THREE.SphereGeometry(1,6,5);
const bubMat=new THREE.MeshPhongMaterial({color:0xffffff,transparent:true,opacity:.55,shininess:200,depthWrite:false});
const poopMat=mat(0x5a4630),flakeMat=mat(0xe07a2e);
const bubbles=[],poops=[],flakes=[];
function spawn(list,matl,s,max){let o=list.find(b=>!b.visible);if(!o){if(list.length>=max)return null;o=new THREE.Mesh(fxGeo,matl);world.add(o);list.push(o);}o.visible=true;o.scale.setScalar(s);o.userData.age=0;return o;}
function feedFx(n){if(J.waterTop==null)return;const c=Math.min(30,Math.round(n*8));for(let i=0;i<c;i++){const f=spawn(flakes,flakeMat,.012,40);if(!f)break;const p=waterPoint(.02)||[0,0];f.position.set(p[0],J.waterTop-.01,p[1]);f.scale.set(.014,.004,.012);f.userData.vy=rnd(.02,.05);}}
function bubbleAt(x,y,z,s){if(J.waterTop==null||y>=J.waterTop)return;const b=spawn(bubbles,bubMat,s,140);if(b){b.position.set(x,y,z);b.userData.vy=rnd(.2,.32);}}
const ring=(()=>{const r=new THREE.Mesh(new THREE.TorusGeometry(1,.06,8,40),new THREE.MeshBasicMaterial({color:0x46b8ac,transparent:true,opacity:.9,depthTest:false}));r.rotation.x=Math.PI/2;r.renderOrder=10;r.visible=false;world.add(r);return r;})();
let flash=0,boltT=0;
const RAIN_N=600;
const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(RAIN_N*6),3));
const rainLines=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xaac4d6,transparent:true,opacity:.55}));scene.add(rainLines);
const rainDrops=[];
const boltGeo=new THREE.BufferGeometry();boltGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(30*3),3));
const bolt=new THREE.Line(boltGeo,new THREE.LineBasicMaterial({color:0xf4f6ff}));bolt.visible=false;scene.add(bolt);
const mistCloud=swarmPoints(140,0xffffff,.09,1);mistCloud.material.opacity=0;scene.add(mistCloud);
function layoutWeather(maxR){
  rainDrops.length=0;
  for(let i=0;i<RAIN_N;i++){const a=rnd(0,6.28),r=rnd(maxR*1.25,7);rainDrops.push({x:Math.cos(a)*r,z:Math.sin(a)*r,y:rnd(-1,9),v:rnd(7,10)});}
  const ma=mistCloud.geometry.attributes.position.array;
  mistCloud.userData.off.forEach((v,i)=>{const [x,z]=randIn(J.H*.5,.9);v.set(x,rnd(J.sTop+.05,J.H*.85),z);ma[i*3]=v.x;ma[i*3+1]=v.y;ma[i*3+2]=v.z;});
  mistCloud.geometry.attributes.position.needsUpdate=true;
}
function makeBolt(){
  const a=rnd(-1.2,1.2),R=rnd(9,13),arr=boltGeo.attributes.position.array;let x=Math.sin(a)*R,y=12,z=-Math.cos(a)*R;
  for(let i=0;i<30;i++){arr[i*3]=x;arr[i*3+1]=y;arr[i*3+2]=z;x+=rnd(-.5,.5);y-=.45;z+=rnd(-.3,.3);}
  boltGeo.attributes.position.needsUpdate=true;bolt.visible=true;
}

/* ---- 鏡頭 & 拖動 ---- */
const cam={theta:.6,phi:1.24,dist:6,target:new THREE.Vector3(0,1,0),idle:0};
/* 鏡頭跟生物：follow＝以佢為中心（照樣可以轉同縮放）；pov＝第一視角（拖動望四周） */
const camF={mode:null,it:null,yaw:0,pitch:0,dir:new THREE.Vector3(1,0,0),saved:null};
const camMin=()=>camF.mode==='follow'?J.H*.2:J.H*1.1;
function camFollow(it,mode){
  if(!it||!it.alive||!it.m){camStop();return;}
  if(!camF.mode)camF.saved={theta:cam.theta,phi:cam.phi,dist:cam.dist,target:cam.target.clone()};
  if(camF.it&&camF.it!==it&&camF.it.g)camF.it.g.visible=true;
  camF.mode=mode;camF.it=it;camF.yaw=0;camF.pitch=0;cam.idle=0;
  const ry=it.g?it.g.rotation.y:0;camF.dir.set(Math.cos(ry),0,-Math.sin(ry));
  if(mode==='follow'){cam.dist=J.H*.55;if(it.g)it.g.visible=true;camera.fov=38;camera.near=.05;stage.classList.remove('pov-water');}
  else{camera.fov=70;camera.near=.004;unlock('pov');}
  camera.updateProjectionMatrix();if(typeof renderCamBar==='function')renderCamBar();}
function camStop(){
  if(camF.it&&camF.it.g)camF.it.g.visible=true;const was=camF.mode;camF.mode=null;camF.it=null;
  camera.fov=38;camera.near=.05;camera.updateProjectionMatrix();stage.classList.remove('pov-water');
  if(was&&camF.saved){Object.assign(cam,{theta:camF.saved.theta,phi:camF.saved.phi,dist:camF.saved.dist});cam.target.copy(camF.saved.target);}camF.saved=null;
  if(typeof renderCamBar==='function')renderCamBar();}
function camTrack(dt){
  const it=camF.it;if(!it)return false;
  if(!it.alive||!it.m||!S.items.includes(it)){const n=label(it);camStop();toast(L(`${n} 已經不在了，鏡頭返回原位`,`${n} is gone; camera reset`));return false;}
  if(camF.mode==='follow'){cam.target.lerp(it.m.p,Math.min(1,dt*4));return false;}
  const v=it.m.v;if(v.lengthSq()>1e-6){const h=new THREE.Vector3(v.x,v.y*.5,v.z).normalize();camF.dir.lerp(h,Math.min(1,dt*2.5)).normalize();}
  if(!ptrs.size){camF.yaw*=1-Math.min(1,dt*.8);camF.pitch*=1-Math.min(1,dt*.8);}
  if(it.g)it.g.visible=false;
  const d=camF.dir.clone().applyAxisAngle(new THREE.Vector3(0,1,0),camF.yaw);d.y=clamp(d.y+camF.pitch,-.9,.9);d.normalize();
  const mvT=CAT[it.type].move,eye=mvT==='eel'?Math.max(.15,.27*((it.g&&it.g.userData.inner)?it.g.userData.inner.scale.y:1)):mvT==='seahorse'?.1:.018;
  camera.position.copy(it.m.p).add(new THREE.Vector3(0,eye,0));camera.lookAt(camera.position.clone().add(d));
  stage.classList.toggle('pov-water',J.waterTop!=null&&camera.position.y<J.waterTop&&inWater(camera.position.x,camera.position.z,0));return true;}
function updateCam(){const {theta,phi,dist,target}=cam;camera.position.set(target.x+dist*Math.sin(phi)*Math.sin(theta),target.y+dist*Math.cos(phi),target.z+dist*Math.sin(phi)*Math.cos(theta));camera.lookAt(target);}
const ray=new THREE.Raycaster();ray.params.Points.threshold=.04;
const dragPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0),hitP=new THREE.Vector3();let drag=null;
function setRay(e){const r=canvas.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},camera);}
const draggable=i=>{const k=CAT[i.type].kind;return k==='decor'||(k==='plant'&&!CAT[i.type].floating);};
function hitItem(e,f){setRay(e);const groups=S.items.filter(i=>i.alive&&i.g&&f(i)).map(i=>i.g);const hit=ray.intersectObjects(groups,true)[0];if(!hit)return null;
  let o=hit.object;while(o&&o.userData.uid===undefined)o=o.parent;return o?S.items.find(i=>i.uid===o.userData.uid):null;}
function setFloorPos(it,x,z){const k=CAT[it.type].kind;if(it.fx)fxEnd(it);
  if(k==='plant'){const f=plantF(it);it.rx=clamp(x/f,-1.3,1.3);it.rz=clamp(z/f,-1.3,1.3);it.userPlaced=true;}
  else{const f=floorF();it.params.x=+clamp(x/f,-1,1).toFixed(2);it.params.z=+clamp(z/f,-1,1).toFixed(2);}
  placeItem(it);}
const ptrs=new Map();let downXY=null,pinch0=0,mid0=null;
let painting=false,terraTouched=false;
function paintEv(e){setRay(e);let p=null;if(J.terrMesh){const h=ray.intersectObject(J.terrMesh)[0];if(h)p=h.point;}
  if(!p){dragPlane.constant=-J.floor;if(ray.ray.intersectPlane(dragPlane,hitP))p=hitP;}if(p){applyBrush(p.x,p.z);terraTouched=true;}}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});downXY={x:e.clientX,y:e.clientY,moved:false};cam.idle=0;
  if(S.build&&buildTool!=='view'&&ptrs.size===1&&e.button===0){painting=true;drag=null;paintEv(e);return;}
  if(S.build&&e.button!==0)drag=null;
  if(painting&&ptrs.size>1){painting=false;}
  if(ptrs.size===1&&jugHit(e)){drag={jug:true,moved:true};return;}
  if(ptrs.size===1){const it=hitItem(e,draggable);drag=it?{it,moved:false}:null;}else drag=null;
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);mid0={x:(a.x+b.x)/2,y:(a.y+b.y)/2};}});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
/* 觸控：平板直向嘅 canvas 係 touch-action:pan-y，單指上下掃會捲成版（手機版成頁唔使捲，所以係 none）；砌缸、兩隻手指、或者拖緊裝飾／植物先鎖住唔俾捲 */
canvas.addEventListener('touchstart',e=>{const t=e.touches[0];if(S.build||e.touches.length>1||(t&&(jugHit(t)||hitItem(t,draggable))))e.preventDefault();},{passive:false});
canvas.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;
  if(painting&&ptrs.size===1){paintEv(e);p.x=e.clientX;p.y=e.clientY;cam.idle=0;return;}
  if(drag&&drag.jug){jugMove(e);p.x=e.clientX;p.y=e.clientY;cam.idle=0;return;}
  if(drag&&ptrs.size===1){
    if(Math.hypot(e.clientX-downXY.x,e.clientY-downXY.y)>6){drag.moved=true;downXY.moved=true;}
    if(drag.moved){setRay(e);dragPlane.constant=-J.sTop;if(ray.ray.intersectPlane(dragPlane,hitP)){hitP.y=J.sTop;clampIn(hitP,.86);setFloorPos(drag.it,hitP.x,hitP.z);}}
    p.x=e.clientX;p.y=e.clientY;cam.idle=0;return;}
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(ptrs.size===1){if(camF.mode==='pov'){camF.yaw-=dx*.006;camF.pitch=clamp(camF.pitch+dy*.004,-.8,.8);}else{cam.theta-=dx*.008;cam.phi=clamp(cam.phi-dy*.006,.25,1.62);}}
  p.x=e.clientX;p.y=e.clientY;
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;if(pinch0)cam.dist=clamp(cam.dist*pinch0/d,camMin(),J.H*6);pinch0=d;
    if(mid0){cam.theta-=(mx-mid0.x)*.008;cam.phi=clamp(cam.phi-(my-mid0.y)*.006,.25,1.62);}mid0={x:mx,y:my};}
  if(downXY&&Math.hypot(e.clientX-downXY.x,e.clientY-downXY.y)>6)downXY.moved=true;cam.idle=0;});
const up=e=>{
  if(painting||(S.build&&terraTouched)){painting=false;terraTouched=false;ptrs.delete(e.pointerId);if(ptrs.size<2){pinch0=0;mid0=null;}if(!ptrs.size)downXY=null;buildJar({keepCam:true});renderCatalog();renderMeters();save();return;}
  if(drag&&drag.jug){drag=null;ptrs.delete(e.pointerId);downXY=null;return;}
  if(drag&&ptrs.size===1){const it=drag.it,moved=drag.moved;drag=null;ptrs.delete(e.pointerId);downXY=null;if(moved){if(S.sel===it)renderEditor();save();}select(it,e);return;}
  if(downXY&&!downXY.moved&&ptrs.size===1)pick(e);ptrs.delete(e.pointerId);if(ptrs.size<2){pinch0=0;mid0=null;}if(!ptrs.size)downXY=null;};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);downXY=null;drag=null;if(painting){painting=false;buildJar({keepCam:true});}mid0=null;pinch0=0;});
canvas.addEventListener('wheel',e=>{e.preventDefault();cam.dist=clamp(cam.dist*(1+e.deltaY*.001),camMin(),J.H*6);cam.idle=0;},{passive:false});
function pick(e){if(jugTap(e))return;const it=hitItem(e,i=>CAT[i.type].kind!=='microbe');if(it)select(it,e);else closePop();}


/* ---- 每格動畫 ---- */
const sandC=new THREE.Color(0xc9a46a),cDay=new THREE.Color(0xcfe3e3),cGray=new THREE.Color(0x8d9aa0),cNight=new THREE.Color(0x0a141b),cBg=new THREE.Color(),cWhite=new THREE.Color(0xf2f4ff),dayCol=new THREE.Color();
const wClear=new THREE.Color(0x9fd6e0),wSalt=new THREE.Color(0x7cc3dd),wGreen=new THREE.Color(0x6d9a35),wCol=new THREE.Color(),grayC=new THREE.Color(0x8a8a80),brownC=new THREE.Color(0x6b5a3a),whiteC=new THREE.Color(0xffffff);
let tAll=0;
function lightLevel(hf){const on=7,off=7+S.light;if(S.light>=24)return 1;if(S.light<=0)return 0;
  const ramp=x=>clamp(x/.6,0,1);let v=Math.min(ramp(hf-on+.3),ramp(off-hf+.3));if(off>24)v=Math.max(v,ramp(off-24-hf+.3));return clamp(v,0,1);}
function face(g,v,pitchMax){if(v.lengthSq()>1e-8){g.rotation.y=Math.atan2(-v.z,v.x);const hz=Math.hypot(v.x,v.z);g.rotation.z=clamp(Math.atan2(v.y,hz),-pitchMax,pitchMax);}}
function steer(m,spd,dt,rate){const d=m.tgt.clone().sub(m.p),l=d.length();if(l>1e-4)d.multiplyScalar(spd/l);m.v.lerp(d,Math.min(1,dt*rate));}
function hasLand(){if(J.waterTop==null)return false;for(let i=0;i<12;i++){const [x,z]=randIn(J.sTop,.8);if(!inWater(x,z,-.01))return true;}return false;}
/* 睫角守宮只可以貼地或者貼玻璃行：要過對面就先落地，唔好浮喺半空 */
const offFloor=p=>p.y>groundY(p.x,p.z)+.04;
function climbSteer(m,spd,dt,rate){
  const t=m.tgt,p=m.p,far=Math.hypot(t.x-p.x,t.z-p.z)>J.R*.35,w=t.clone();
  if(offFloor(p)){if(far||edgeFrac(t)<.85)w.set(p.x,groundY(p.x,p.z),p.z);}else if(edgeFrac(p)<.86||far)w.y=p.y;
  m.tgt=w;steer(m,spd,dt,rate);m.tgt=t;}
function climbHold(p){
  if(!offFloor(p)){if(edgeFrac(p)<.86)p.y=groundY(p.x,p.z)+.01;return;}
  const k=.93/Math.max(.01,edgeFrac(p));if(!J.box){p.x*=k;p.z*=k;}else if(Math.abs(p.x)>Math.abs(p.z))p.x*=k;else p.z*=k;}
/* 小丑魚：有海葵就喺佢附近游 */
function clownHome(m){const an=S.items.find(i=>i.alive&&i.type==='anemone'&&i.g);if(!an||J.waterTop==null)return false;const p=an.g.position,a=rnd(0,6.28),r=rnd(.04,.16);
  m.tgt.set(p.x+Math.cos(a)*r,clamp(p.y+rnd(.06,.22),p.y+.04,J.waterTop-.06),p.z+Math.sin(a)*r);return true;}
function swimTarget(m,lo,hi){const p=waterPoint(.06);if(!p){m.tgt.copy(m.p);return;}const gy=groundY(p[0],p[1]),a=gy+(lo??.08),b=Math.max(a,J.waterTop-(hi??.06));m.tgt.set(p[0],rnd(a,b),p[1]);}
const SWIMMERS=['swim','swarm','jelly','seahorse','aqturtle'],BOTTOM=['crawl','pleco','crab'];
/* 小魚嘅「主意」：有飼料就衝去食；同類會結伴。回傳速度倍數 */
function fishMind(it,m,dt){
  let best=null,bd=.9*J.k;for(const f of flakes)if(f.visible){const d=f.position.distanceTo(m.p);if(d<bd){bd=d;best=f;}}
  if(best){m.tgt.copy(best.position);m.tt=.6;m.go=.5;m.idle=0;if(bd<.05){best.visible=false;m.eat=1;m.eatT=2.5;}return 1.9;}m.eat=0;
  if(['minnow','medaka','guppy'].includes(it.type)&&!(m.idle>0)&&!m.zz&&!m.cw&&Math.random()<dt*(m.lv<.3?.05:.2)){const mates=S.items.filter(o=>o!==it&&o.alive&&o.type===it.type&&o.m&&!o.fx);if(mates.length){const q=mates[mates.length*Math.random()|0].m;m.tgt.copy(q.tgt).add(new THREE.Vector3(rnd(-.14,.14),rnd(-.08,.08),rnd(-.14,.14)));clampIn(m.tgt,.85);if(J.waterTop!=null)m.tgt.y=clamp(m.tgt.y,groundY(m.tgt.x,m.tgt.z)+.05,J.waterTop-.06);m.tt=rnd(2,4);m.mate=m.tt;}}
  return 1;}
/* 進食：文字同動畫睇同一個判斷 */
function eatingNow(it){const m=it.m,mv=CAT[it.type].move;if(m.eatT>0)return true;if(!m.ate||m.zz)return false;
  if(mv==='hop')return!(m.spd>.05&&m.p.distanceTo(m.tgt)>.04);
  return!!m.graze&&(mv==='swarm'||mv==='spring'||['crawl','pleco','crab','walk'].includes(mv)&&m.spd===0);}
/* 開餐：小魚自己追飼料（fishMind），其他動物原地食 */
function mealTime(t=6){for(const i of S.items){const C=CAT[i.type];if(i.alive&&i.m&&C.move!=='swim'&&(C.diet?.feed||C.diet?.flake))i.m.eatT=t;}}
const BITE={swim:.5,hop:.4,crawl:1.8,pleco:1,crab:1.3,jelly:2,seahorse:1.2,eel:1,frog:1.4,climb:.8,walk:.9,amph:.9,aqturtle:.9}; // 每啖幾多秒
const SNAP={frog:.09,eel:.05,seahorse:.04,climb:.035}; // 一下吸／脷彈出去幾遠；其餘嘅慢慢咬細嚿食物
function eatPose(it,u,dt){
  const b=u.bite,m=it.m;if(!b)return;const on=eatingNow(it);
  m.nib=(m.nib||0)+((on?1:0)-(m.nib||0))*Math.min(1,dt*7);
  if(!on&&m.nib<.01){if(m.nib)restPose(u);m.nib=0;m.bt=0;return;}
  const C=CAT[it.type],mv=C.move,T=BITE[mv]||1,n=m.nib;m.bt=(m.bt||0)+dt;
  const f=(m.bt%T)/T,w=f*Math.PI*2,s=f<.15?f/.15:f<.4?1-(f-.15)/.25:0,far=SNAP[mv],sn=Math.sin(w),R=b.rotation,P=b.position;
  if(mv==='swim'){R.z=n*(-.1+.12*sn);P.x=n*.016*s;b.scale.y=1+n*.08*s;}
  else if(mv==='hop'){R.z=-n*(.12+.16*s);P.x=n*.006*s;}
  else if(mv==='crawl'){R.y=n*.24*sn;b.scale.x=1+n*.07*Math.sin(w*2);}
  else if(mv==='pleco'){R.z=-n*.12;R.y=n*.18*sn;P.x=n*.008*Math.sin(w*2);}
  else if(mv==='crab'){for(const c of u.claws){const k=n*Math.max(0,sn*c.userData.s);c.rotation.y=c.userData.s*1.15*k;c.rotation.z=.35*k;}R.z=n*.05*Math.sin(w*2);}
  else if(mv==='jelly'){b.scale.set(1+n*.12*s,1-n*.2*s,1+n*.12*s);}
  else if(mv==='eel'){R.z=-n*(.03+.17*s);}
  else if(mv==='seahorse'){R.z=-n*(.06+.24*s);}
  else if(mv==='frog'){P.x=n*.006*s;b.scale.y=1-n*.14*(f>.4&&f<.6?Math.sin((f-.4)/.2*Math.PI):0);} // 收脷之後吞一啖
  else if(mv==='climb'){P.x=n*.005*s;} // 睫角守宮：伸脷舔
  else if(u.head){u.head.position.x=n*.024*s;u.head.rotation.z=n*(-.12-.12*s);}
  else{R.z=-n*(.03+.06*s);P.x=n*.024*s;} // 蠑螈、守宮：撲前一啖
  if(!u.food){const c=C.diet.feed?0x8a5a2b:m.eatT>0&&C.diet.flake?0xe07a2e:(C.diet.algae||0)>=1?0x5f9a3a:0x7a5a38;
    u.food=new THREE.Mesh(new THREE.SphereGeometry(.0085,7,6),mat(c));u.food.scale.set(1,.7,1);it.g.add(u.food);
    if(mv==='frog'||mv==='climb'){const g=new THREE.CylinderGeometry(.0028,.0028,1,6).rotateZ(Math.PI/2).translate(.5,0,0);u.tongue=new THREE.Mesh(g,mat(0xe8788a));u.tongue.position.set(u.mouth[0]-.006,u.mouth[1],0);b.add(u.tongue);}}
  const F=u.food,[mx,my]=u.mouth;F.visible=n>.3;let d=0,z=1;
  if(far){d=f<.15?far:far*s;z=f<.4?1:f<.6?0:(f-.6)/.4;if(f>=.4)d=far;} // 食咗就換一粒新嘅
  else if(mv==='jelly'){d=0;z=1-f*.6;}
  else z=1-.75*((m.bt%(T*4))/(T*4));
  F.position.set(mx+d,my-(mv==='jelly'?.09*(1-f):0),0);F.scale.set(z,z*.7,z);if(z<.05)F.visible=false;
  if(u.tongue){u.tongue.visible=s>.02;u.tongue.scale.x=Math.max(.001,(far+.006)*s*n);}
}
function restPose(u){for(const k of ['zs','hs'])if(u[k])u[k].visible=false;if(!u.bite)return;u.nap.rotation.set(0,0,0);u.nap.position.set(0,0,0);u.nap.scale.set(1,1,1);if(u.eyes)for(const e of u.eyes)e.scale.y=1;u.bite.rotation.set(0,0,0);u.bite.position.set(0,0,0);u.bite.scale.set(1,1,1);if(u.food)u.food.visible=false;if(u.tongue)u.tongue.visible=false;
  if(u.head){u.head.position.x=0;u.head.rotation.z=0;}if(u.claws)for(const c of u.claws)c.rotation.set(0,0,0);}
/* 睡覺：天黑就瞓；夜行動物日頭瞓一陣醒一陣。有嘢食、追趕、逃跑、缺氧會醒 */
const NOCT=['gecko','leopard','pleco','crab','hermit','isopod'],RESTERS=['jelly','swarm','spring'];
const NAPY={swim:.05,aqturtle:.03,seahorse:.08,jelly:.16,swarm:.12};
function sleepTick(it,dt,lv,gasp){
  const m=it.m,mv=CAT[it.type].move,noct=NOCT.includes(it.type);
  if((noct?lv<.7:lv>.3)||m.eatT>0||m.go>0||it.chaseT>0||it.fleeT>0||gasp||m.onLand||m.cw||m.labor>0||m.born!=null){m.zz=false;m.zw=rnd(.5,noct?6:2.5);return;} // 逐隻瞓着，唔好一齊熄機
  m.zw=(m.zw??rnd(.5,noct?6:2.5))-dt;if(m.zw>0)return;
  if(m.zz){if(noct){m.zz=false;m.zw=rnd(8,12);}return;}
  if(mv==='frog'&&m.hop>0)return; // 跳緊：等落定先
  m.zz=true;m.zw=noct?rnd(12,20):0;m.idle=0;m.mate=0;
  if(NAPY[mv]&&!(it.type==='clown'&&clownHome(m)))m.tgt.set(m.p.x,Math.min(groundY(m.p.x,m.p.z)+NAPY[mv],J.waterTop-.05),m.p.z);
}
/* 頭上飄起嘅細圖案：瞓覺嘅 Z、求偶嘅心 */
function puff(it,u,key,geo,hex,on){
  if(!on||camF.mode==='pov'&&camF.it===it){if(u[key])u[key].visible=false;return;}
  if(!u[key]){const G=u[key]=new THREE.Group(),mt=new THREE.MeshBasicMaterial({transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false});for(let i=0;i<3;i++)G.add(new THREE.Mesh(geo,mt));it.g.add(G);}
  const G=u[key],m=it.m;G.visible=true;G.children[0].material.color.setHex(hex);
  if(u.mouth)G.position.set(u.mouth[0]*.6,u.mouth[1]*(CAT[it.type].move==='eel'?m.spd:1)+.035,0);else if(it.agents)G.position.copy(m.p).setY(m.p.y+.03);
  G.quaternion.copy(it.g.quaternion).invert().multiply(camera.quaternion);
  G.children.forEach((c,i)=>{const f=(tAll*.25+i/3+(m.ph||0))%1;c.position.set(.012+f*.035,f*.085,0);c.rotation.z=.25*Math.sin(tAll+i*2);c.scale.setScalar((.012+.014*f)*Math.min(1,f*6,(1-f)*4));});
}
const HEART=(s=>{s.moveTo(0,-.5);s.bezierCurveTo(-.95,.1,-.45,.8,0,.3);s.bezierCurveTo(.45,.8,.95,.1,0,-.5);return new THREE.ShapeGeometry(s);})(new THREE.Shape());
/* 求偶：a 等，b 去搵 a（m.cs）；行到埋身跳 6 秒舞。結果（懷孕）喺 sim.js 已經定咗，呢度淨係動畫 */
function court(a,b){for(const [x,y,s] of [[a,b,false],[b,a,true]])if(x.m&&x.g&&!x.fx){x.m.cw=y;x.m.cs=s;x.m.ct=x.m.cd=0;x.m.zz=false;x.m.idle=0;}}
function courtEnd(m){m.cw=null;m.tt=0;}
function courtTick(it,dt){
  const m=it.m,q=m.cw;if(!q)return;m.ct+=dt;const mv=CAT[it.type].move;
  if(!q.alive||!q.g||!q.m||q.m.cw!==it||it.chaseT>0||it.fleeT>0||m.go>0||m.ct>40){courtEnd(m);return;}
  const o=q.m.p,d=Math.hypot(o.x-m.p.x,o.z-m.p.z);if(d<.17||['climb','eel','walk'].includes(mv))m.cd+=dt;if(m.cd>6||q.m.cd>6){courtEnd(m);courtEnd(q.m);return;}
  m.tt=Math.max(m.tt,.5);
  if(!m.cs)m.tgt.set(m.p.x+m.v.x,m.p.y,m.p.z+m.v.z);
  else if(d>.2)m.tgt.copy(o);
  else{const w=m.ct*2.2;m.tgt.set(o.x+Math.cos(w)*.11,o.y+.03*Math.sin(w*2),o.z+Math.sin(w)*.11);} // 圍住對方轉
  if(['crawl','pleco','crab','walk'].includes(mv)){m.hd=Math.atan2(o.z-m.p.z,o.x-m.p.x);m.spd=m.cs&&d>.12?.07:0;}
  if(mv==='hop')m.spd=m.cs?.2:.02;
}
/* 出世：由媽媽身邊逐隻出嚟；生蛋嘅先見到一粒蛋，再孵出嚟 */
const EGG=['medaka','minnow','frog'];
function bornAt(mom,b,k){
  const m=b.m,p=mom.m.p,w=mom.m.cw;if(w){if(w.m)courtEnd(w.m);courtEnd(mom.m);} // 時間行得快：未跳完舞就生，收返求偶
  m.p.set(p.x+rnd(-.05,.05),p.y,p.z+rnd(-.05,.05));clampIn(m.p,.85);if(CAT[b.type].move!=='swim'&&CAT[b.type].move!=='seahorse')m.p.y=groundY(m.p.x,m.p.z)+.01;
  m.prev.copy(m.p);m.tgt.copy(m.p);b.g.position.copy(m.p);m.tt=2;m.born=-.6*k;mom.m.labor=Math.max(mom.m.labor||0,1.5+.6*k);b.g.scale.setScalar(.001);
  if(EGG.includes(b.type)){const e=b.g.userData.egg=new THREE.Mesh(new THREE.SphereGeometry(.05,12,9),new THREE.MeshPhongMaterial({color:0xfff2d8,transparent:true,opacity:.6,shininess:90,depthWrite:false}));b.g.add(e);}
}
/* 回傳 true＝仲未出世，唔好郁 */
function bornTick(it,u,dt){
  const m=it.m;if(m.born==null)return false;m.born+=dt;const t=m.born,T=u.egg?2.5:0,k=clamp((t-T)/1.2,0,1);
  if(u.egg){const e=u.egg;e.visible=t<T+.3;e.scale.setScalar(clamp(t*3,.01,1)*(1+.06*Math.sin(t*14)*clamp(t-1,0,1))*(t>T?1+(t-T)*2:1));e.material.opacity=.6*(1-clamp((t-T)/.3,0,1));if(u.nap)u.nap.visible=t>T*.4;}
  it.g.scale.setScalar(t<0?.001:.45*(u.egg?Math.min(1,.5+.5*k):Math.max(.05,k)));
  if(u.egg&&u.nap)u.nap.scale.multiplyScalar(t<T?.55:.55+.45*k);
  if(k<1)return t<T;m.born=null;if(u.egg){disposeObj(u.egg);u.egg=null;}return false;
}
/* 病：褪色；老：灰。改材質顏色，好返就還原 */
const SICKC=new THREE.Color(0xa8b08c),OLDC=new THREE.Color(0x9a9a9a);
function wear(it,u){
  const m=it.m,s=it.ill?1:isOld(it)?2:0;if((m.wear||0)===s||!u.inner)return;m.wear=s;
  u.inner.traverse(o=>{for(const mt of o.material?[].concat(o.material):[])if(mt.color){const c=mt.userData.c0=mt.userData.c0||mt.color.clone();mt.color.copy(c);if(s)mt.color.lerp(s===1?SICKC:OLDC,.5);}});}
/* 病、懷孕、求偶、生產：加喺瞓姿上面，同用 nap 嗰層 */
function moodPose(it,u,dt){
  const m=it.m,mv=CAT[it.type].move,z=u.nap,to=(k,on)=>m[k]=(m[k]||0)+((on?1:0)-(m[k]||0))*Math.min(1,dt*3);
  if(m.labor>0)m.labor-=dt;const il=to('il',it.ill),pg=to('pg',it.preg),cn=to('cn',m.cw),near=m.cd>0?cn:0;wear(it,u);
  puff(it,u,'hs',HEART,0xff4d6d,m.cw&&m.cd>0||m.labor>0);
  if(!z)return;
  if(il>.01){z.rotation.x+=il*(['swim','hop','seahorse'].includes(mv)?.45+.12*Math.sin(tAll*1.3+m.ph):.12*Math.sin(tAll*2+m.ph));z.rotation.z-=il*.14;}
  if(pg>.01){z.scale.y*=1+.1*pg;z.scale.z*=1+.28*pg;} // 個肚脹咗
  if(it.type==='shrimp'){if(!u.eggs&&pg>.01){u.eggs=new THREE.Mesh(baked(Array.from({length:12},(_,i)=>({g:new THREE.SphereGeometry(.0065,7,5),p:[-.008-.011*(i%6),-.016,(i<6?1:-1)*.005],c:0xd9a441})),{shine:80}).geometry,mat(0xffffff,{vertexColors:true}));z.add(u.eggs);}if(u.eggs)u.eggs.visible=pg>.3;}
  if(near>.01){const w=m.ct*9;
    if(mv==='swim'||mv==='hop')z.rotation.x+=near*(m.cs?.35:.12)*Math.sin(w);
    else if(mv==='seahorse'){z.rotation.y+=near*.6*Math.sin(m.ct*2);z.rotation.z+=near*.12*Math.sin(m.ct*4);}
    else if(mv==='crawl')z.rotation.y+=near*.25*Math.sin(m.ct*3+(m.cs?0:Math.PI));
    else if(mv==='frog'){z.scale.y*=1+near*.14*Math.max(0,Math.sin(m.ct*7));z.scale.z*=1+near*.1*Math.max(0,Math.sin(m.ct*7));} // 鼓起身叫
    else z.rotation.z+=near*.1*Math.sin(w*.6);}
  if(m.labor>0)z.rotation.x+=.16*Math.sin(tAll*22);
}
function sleepPose(it,u,dt){
  const m=it.m,mv=CAT[it.type].move;if(u.nap){u.nap.rotation.set(0,0,0);u.nap.position.set(0,0,0);u.nap.scale.set(1,1,1);}m.sl=(m.sl||0)+((m.zz?1:0)-(m.sl||0))*Math.min(1,dt*2);
  if(m.sl<.01){if(!m.sl)return;m.sl=0;}
  const n=m.sl,z=u.nap,br=Math.sin(tAll*1.7+(m.ph||0));
  if(z){const R=z.rotation,P=z.position;z.scale.y=1+n*.035*br;
    if(mv==='swim'){R.x=n*(.2+.05*br);R.z=-n*.08;}
    else if(mv==='hop'){R.x=n*.3;P.y=-n*.006;}
    else if(mv==='crawl'){z.scale.set(1-n*.14,1-n*.14+n*.02*br,1-n*.14);} // 縮埋入殼
    else if(mv==='pleco'){R.x=n*.16;}
    else if(mv==='crab'){P.y=-n*.009;for(const c of u.claws)c.rotation.y=c.userData.s*.7*n;}
    else if(mv==='seahorse'){R.z=-n*(.3+.03*br);}
    else if(mv==='frog'){z.scale.y=1-n*(.2-.04*br);for(const e of u.eyes)e.scale.y=1-.85*n;}
    else if(mv==='walk'||mv==='climb'||!u.head&&mv==='amph'){z.scale.y=1-n*(.18-.04*br);if(mv!=='climb')R.z=-n*.05;}
    else if(u.head&&!eatingNow(it)){u.head.position.x=-.034*n;u.head.rotation.z=-.15*n;}} // 龜：縮頭
  if(RESTERS.includes(mv))return;
  puff(it,u,'zs',Z_GEO,m.lv>.5?0x2c4a6e:0xffffff,n>.6); // 日頭用深色，淺色沙上面先睇到
}
const Z_GEO=new THREE.ShapeGeometry(new THREE.Shape([[-.5,.5],[.5,.5],[.5,.3],[-.15,-.3],[.5,-.3],[.5,-.5],[-.5,-.5],[-.5,-.3],[.15,.3],[-.5,.3]].map(p=>new THREE.Vector2(p[0],p[1]))));
/* 動物而家做緊乜：由真實動作狀態判斷，唔係隨機寫字 */
function doingNow(it){
  const C=CAT[it.type],m=it.m,mv=C.move,wt=J.waterTop,wL=wLOf(S);
  if(it.fx)return L('剛放進瓶裡','Just arriving');
  if(C.hab==='water'&&wt==null)return L('沒有水，躺著等水','Stranded, waiting for water');
  if(it.chaseT>0)return L('追趕中','Chasing');if(it.fleeT>0)return L('逃跑中','Fleeing');
  if(m.born!=null)return EGG.includes(it.type)?L('孵化中','Hatching'):L('剛出生','Just born');
  if(m.labor>0)return EGG.includes(it.type)?L('產卵中','Laying eggs'):L('生 BB 中','Giving birth');
  if(m.cw)return m.cd>0?L('求偶中','Courting'):m.cs?L('游向心儀對象','Approaching a mate').replace('游',['swim','hop','seahorse','jelly','aqturtle'].includes(mv)?'游':'走'):L('等待伴侶靠近','Waiting for a mate');
  if(eatingNow(it))return mv==='hop'&&!(m.eatT>0)?L('撿東西吃','Picking at food'):mv==='spring'||mv==='swarm'?L('聚在一起吃東西','Gathering to eat'):L('進食中','Eating');if(m.go>0)return L('游向飼料','Heading for food');
  if(m.zz)return RESTERS.includes(mv)?L('休息中','Resting'):NOCT.includes(it.type)?L('睡覺中（夜行動物）','Sleeping (nocturnal)'):L('睡覺中','Sleeping');
  if(it.ill)return L('生病，沒有精神','Ill and listless');
  const still=m.v.length()<.012,near=m.p.distanceTo(m.tgt)<.07,rest=L('發呆中','Daydreaming'),swim=L('游水中','Swimming');
  switch(mv){
    case'eel':return m.hop?L('躲進沙裡','Hiding in the sand'):L('探出身子，隨水擺動','Swaying out of its burrow');
    case'swim':if(S.c.O2/Math.max(.01,wL)<it.params.o2Min+.6)return L('浮上水面透氣','Gasping at the surface');
      if(m.idle>0)return rest;if(it.type==='clown'&&m.home)return L('在海葵附近游','Swimming by its anemone');
      return m.mate>0?L('和同伴一起游','Swimming with friends'):swim;
    case'aqturtle':return!m.onLand?swim:near?L('在岸上曬背','Basking on land'):L('爬上岸','Climbing ashore');
    case'jelly':return L('漂浮中','Drifting');
    case'seahorse':return L('慢慢游動','Swimming slowly');
    case'swarm':return L('成群游動','Swimming in a swarm');
    case'hop':return m.spd>.05&&m.p.distanceTo(m.tgt)>.04?swim:rest;
    case'crawl':case'pleco':case'crab':case'walk':
      if(m.spd===0)return rest;
      return mv==='walk'?L('散步中','Strolling'):mv==='pleco'?L('貼著底部游','Cruising along the bottom'):L('爬行中','Crawling');
    case'colony':return m.ate?L('分頭找東西吃','Foraging'):L('四處爬行','Wandering about');
    case'spring':return L('跳來跳去','Hopping about');
    case'amph':if(inWater(m.p.x,m.p.z,.02))return near||still?L('泡水中','Soaking'):swim;
      return near||still?L('在岸上休息','Resting on land'):L('在岸上走動','Walking on land');
    case'climb':{const wall=m.p.y>groundY(m.p.x,m.p.z)+.08;if(m.spd<.03||near)return wall?L('貼在高處休息','Resting up high'):L('發呆中','Daydreaming');return wall?L('攀爬中','Climbing'):L('散步中','Strolling');}
    case'frog':return m.hop>0?L('跳躍中','Hopping'):rest;}
  return'';}
/* 每句最少停留 1.2 秒，免得啲字閃來閃去 */
function doingOf(it){const m=it.m;if(CAT[it.type].kind!=='animal'||!it.alive||!it.g||!m)return'';
  if(!m.say||m.say.l!==LANG||tAll-m.say.t>1.2){const s=doingNow(it);if(!m.say||m.say.s!==s)m.say={s,t:tAll,l:LANG};}return m.say.s;}
function animate(dt,hf){
  if(terraDirty){terraDirty=false;buildTerraMesh();}if(S.build)cam.idle=0;
  tAll+=dt;const lv=S.build?(S.buildDay?1:0):viewLight==='day'?1:viewLight==='night'?0:lightLevel(hf),w=S.build?WX.sunny:(WX[S.wx]||WX.cloudy),c=S.c,wL=wLOf(S);
  flash=Math.max(0,flash-dt*3);boltT=Math.max(0,boltT-dt);bolt.visible=boltT>0;
  if(w.bolt&&Math.random()<dt*.35){flash=1;boltT=.18;makeBolt();}
  dayCol.copy(cDay).lerp(cGray,(1-w.light)*.85);
  cBg.copy(cNight).lerp(dayCol,lv).lerp(cWhite,flash*.7);
  const wl=(.35+.65*w.light)*Math.min(1.1,regionOf(S).light);
  sun.intensity=(.1+.72*lv)*wl+flash*1.5;hemi.intensity=(.25+.33*lv)*(.6+.4*w.light)+flash;fill.intensity=.35-.17*lv;
  lampMat.color.setHex(lv>.5?0xfff1bf:0x2a2f33);
  if(w.fog||w.sand){if(!scene.fog)scene.fog=new THREE.Fog(cBg.getHex(),4,14);scene.fog.color.copy(cBg);if(w.sand)scene.fog.color.lerp(sandC,.6);scene.fog.near=J.H*(w.sand?.9:1.2);scene.fog.far=J.H*(w.sand?4.5:6);}else scene.fog=null;
    const pOn=!!(w.rain||w.snow||w.sand);rainLines.visible=pOn;
  if(pOn){const arr=rainGeo.attributes.position.array,n=Math.round(RAIN_N*(w.rain>1||w.sand?1:.6)),sp=w.snow?.12:w.sand?.25:1;
    rainLines.material.color.setHex(w.snow?0xffffff:w.sand?0xc9a46a:0xaac4d6);rainLines.material.opacity=w.snow?.9:.55;
    for(let i=0;i<RAIN_N;i++){const d=rainDrops[i];if(!d)continue;
      if(w.sand){d.x+=d.v*dt*.6;if(d.x>7)d.x=-7;d.y-=d.v*dt*.05;if(d.y<0)d.y+=9;}else{d.y-=d.v*dt*sp;if(d.y<0)d.y+=9;if(w.snow)d.x+=Math.sin(tAll+i)*dt*.1;}
      const on=i<n,dx=w.sand?.3:.03,dy=w.snow?.04:w.sand?.01:.35;
      arr[i*6]=d.x;arr[i*6+1]=on?d.y:-50;arr[i*6+2]=d.z;arr[i*6+3]=d.x+dx;arr[i*6+4]=on?d.y+dy:-50;arr[i*6+5]=d.z;}
    rainGeo.attributes.position.needsUpdate=true;}
  if(waterMat){const ag=clamp(c.algae/45,0,1);wCol.copy(S.mode==='aqua'&&S.water==='salt'?wSalt:wClear).lerp(wGreen,ag);waterMat.color.copy(wCol);waterMat.opacity=.16+.3*ag;surfMat.color.copy(wCol).lerp(whiteC,.3);}
  if(glassMat){const cond=S.mode==='rain'&&c.hum>85?(c.hum-85)/15*.35:0;glassMat.opacity=glassMat.userData.base+cond;}
  mistFx=Math.max(0,mistFx-dt*.5);mistCloud.visible=S.mode==='rain';mistCloud.material.opacity=S.mode==='rain'?clamp(mistFx*.4+(c.hum>92?(c.hum-92)/8*.25:0),0,.5):0;
  lid.visible=S.sealed;fxFrame(dt);
  pumpG.visible=wL>0&&S.pump;filterG.visible=wL>0&&S.filter;
  const vis=Math.min(1.6,1+S.speed/40);
  if(pumpG.visible&&Math.random()<dt*25){const s=pumpG.userData.src;bubbleAt(s.x+rnd(-.02,.02),s.y,s.z+rnd(-.02,.02),rnd(.008,.016));}
  if(filterG.visible&&Math.random()<dt*8){const s=filterG.userData.src;bubbleAt(s.x,s.y,s.z,rnd(.006,.011));}
  if(microbeLayer){const m=aliveIn(S,'microbe');microbeLayer.material.opacity=m.length?.25+.35*Math.max(...m.map(i=>i.health)):0;}
  const oc=wL>0?c.O2/wL:0,wt=J.waterTop;
  for(const it of S.items){
    const g=it.g;if(!g)continue;const C=CAT[it.type],k=C.kind,m=it.m;
    if(!it.alive){if(it.fx)fxEnd(it);
      if(!it.deadT)restPose(g.userData);it.deadT+=dt;const u=g.userData;
      if(u.inner)u.inner.rotation.x=Math.min(Math.PI,u.inner.rotation.x+dt*2);
      if(SWIMMERS.includes(C.move)&&wt!=null){m.p.y=Math.min(wt-.04,m.p.y+dt*.12);g.position.copy(m.p);}
      if(k==='plant')g.scale.y=Math.max(.2,1-it.deadT*.08);
      g.traverse(o=>{const mm=o.material;if(mm&&!Array.isArray(mm)){mm.transparent=true;if(mm.color)mm.color.lerp(k==='plant'?brownC:grayC,dt*.5);mm.opacity=clamp(1-(it.deadT-5)/4,0,1);}});
      if(it.deadT>9){disposeObj(g);it.g=null;it.gone=true;}
      continue;
    }
    if(it.fx&&fxItem(it,dt))continue;
    if(k==='plant'){
      if(it.type==='duckweed'){g.position.x+=Math.sin(tAll*.2+m.ph)*dt*.01;g.position.z+=Math.cos(tAll*.17+m.ph)*dt*.01;g.visible=wt!=null;if(wt!=null)g.position.y=wt;}
      if(isWater(it)&&!C.floating&&Math.random()<it.lastProd*lv*2.2*vis*dt)bubbleAt(g.position.x+rnd(-.08,.08),g.position.y+rnd(.1,1)*(g.userData.top||.2),g.position.z+rnd(-.08,.08),rnd(.008,.016));
      continue;
    }
    if(k!=='animal')continue;
    const mv=C.move,p=it.params,u=g.userData,hb=(.5+.5*it.health)*(it.ill?.5:isOld(it)?.7:1),hab=C.hab,BR=Math.min(.25,(u.br||.05)*(g.scale.x||1))+.006;
    if(it.age!=null)g.scale.setScalar(.45+.55*clamp(it.age/4,0,1));
    m.prev.copy(m.p);const v0=m.v.length();m.lv=lv;for(const k of ['eatT','go','mate','idle'])if(m[k]>0)m[k]-=dt;
    sleepTick(it,dt,lv,hab==='water'&&(wt==null||oc<p.o2Min+.6));courtTick(it,dt);eatPose(it,u,dt);sleepPose(it,u,dt);moodPose(it,u,dt);if(bornTick(it,u,dt))continue;
    if(u.swim)u.swim.w-=dt*((m.zz?.7:2.2)+v0*(mv==='swim'?52:90))*(mv==='hop'?1.5:1);
    if(u.pec)for(const f of u.pec)f.rotation.y=f.userData.s*(.55+.4*(m.zz?.35*Math.sin(tAll*2+m.ph):Math.sin(tAll*7+m.ph)));
    if(u.legs)for(const l of u.legs)l.rotation.y=l.userData.ry+Math.sin(tAll*(mv==='crab'?16:9)+l.userData.ph)*clamp(v0*14,0,.6);
    // 攻擊：追住目標；俾人攻擊：走快啲
    if(it.chaseT>0){it.chaseT-=dt;if(it.chase&&it.chase.alive&&it.chase.m){m.tgt.copy(it.chase.m.p);m.tt=Math.max(m.tt,.5);m.hd=Math.atan2(it.chase.m.p.z-m.p.z,it.chase.m.p.x-m.p.x);}else it.chaseT=0;}
    let boost=1;if(it.fleeT>0){it.fleeT-=dt;boost*=1.7;}if(it.chaseT>0)boost*=1.6;
    // 水中生物冇水：攤喺地上
    if(hab==='water'&&wt==null){m.p.y=groundY(m.p.x,m.p.z)+.02;g.position.copy(m.p);if(u.inner)u.inner.rotation.x=Math.PI/2;continue;}
    if(mv==='eel'){
      m.tt-=dt;if(m.eatT>0||m.zz)m.hop=0;if(m.tt<=0){m.hop=Math.random()<.25&&!(m.eatT>0)?1:0;m.tt=m.hop?rnd(1.5,3):rnd(4,10);}
      const tgtH=m.zz?.3:m.hop?.15:(it.stress?.6:1);m.spd=(m.spd??1);m.spd+=(tgtH-m.spd)*Math.min(1,dt*3);
      u.inner.scale.y=m.spd;u.inner.rotation.z=Math.sin(tAll*1.3+m.ph)*.18;u.inner.rotation.x=Math.cos(tAll*.9+m.ph)*.1;
      m.p.y=groundY(m.p.x,m.p.z);g.position.copy(m.p);continue;
    }
    if(mv==='swim'){
      m.tt-=dt;if(!m.zz&&!m.cw&&(m.tt<=0||m.p.distanceTo(m.tgt)<.08)){m.home=it.type==='clown'&&clownHome(m);if(!m.home)swimTarget(m);m.tt=rnd(2.5,6);if(Math.random()<(lv<.3?.6:.2))m.tt+=m.idle=rnd(2.5,5);} // 游一陣停一停，夜晚停得耐啲
      if(oc<p.o2Min+.6){m.tgt.y=wt-.07;m.idle=0;}const nap=m.zz&&m.p.distanceTo(m.tgt)<.03;if(boost>1)m.idle=0;
      const fk=fishMind(it,m,dt),bg=.72+.5*Math.max(0,Math.sin(tAll*1.1+m.ph*3)); // 一下快一下慢，似真魚咁滑行
      steer(m,(it.stress?.14:.24)*hb*bg*fk*(nap?.01:m.zz?.6:m.cw?(m.cs?1:.12):m.idle>0?.08:1),dt,fk>1?3.2:1.5);
    } else if(mv==='aqturtle'&&(m.onLand||(lv>.5&&Math.random()<dt*.08&&hasLand()))){
      // 有陸地時：日頭會爬上岸曬背，夜晚落返水
      if(!m.onLand){const q=landPoint();m.tgt.set(q[0],groundY(q[0],q[1])+.006,q[1]);m.onLand=true;m.tt=rnd(8,16);}
      m.tt-=dt;if(m.tt<=0||lv<.3){m.onLand=false;swimTarget(m);m.tt=rnd(4,8);}
      const sw=inWater(m.p.x,m.p.z,.02);steer(m,(m.eatT>0?.001:sw?.1:.05)*hb,dt,m.eatT>0?6:1.2);m.v.y=0;
      m.p.addScaledVector(m.v,dt*vis);clampInR(m.p,BR);m.p.y=sw?Math.min(m.p.y,wt-.015):groundY(m.p.x,m.p.z)+.006;
      g.position.copy(m.p);face(g,m.v,0);continue;
    } else if(mv==='aqturtle'){
      m.tt-=dt;if(!m.zz&&!m.cw&&(m.tt<=0||m.p.distanceTo(m.tgt)<.08)){swimTarget(m);if(Math.random()<.4)m.tgt.y=wt-.05;m.tt=rnd(4,8);}
      steer(m,(m.zz?Math.min(.1,m.p.distanceTo(m.tgt)*.6):m.eatT>0?.02:.1)*hb,dt,1);
    } else if(mv==='jelly'||mv==='seahorse'){
      m.tt-=dt;if(!m.zz&&!m.cw&&(m.tt<=0||m.p.distanceTo(m.tgt)<.05)){swimTarget(m,.15,.08);m.tt=rnd(5,10);}
      steer(m,m.zz?Math.min(.08,m.p.distanceTo(m.tgt)*.8):(m.cw?m.cs?.12:.01:mv==='jelly'?.03:.04)*hb,dt,.8);
      if(u.bell){m.bp=(m.bp??m.ph)+dt*(m.zz?1:2.6);const q=Math.sin(m.bp),s=1+(m.zz?.09:.17)*q;u.bell.scale.set(s,.7/s,s);if(!m.zz)m.v.y+=Math.max(0,-q)*dt*.05;u.inner.rotation.z=Math.sin(tAll*.5+m.ph)*.18;}
      if(mv==='seahorse'&&!m.zz)m.v.y+=Math.sin(tAll*1.5+m.ph)*.004;
    } else if(mv==='swarm'){
      m.tt-=dt;if(!m.zz&&m.tt<=0){swimTarget(m,.15,.12);m.tt=rnd(4,8);m.graze=Math.random()<.4;}
      steer(m,m.zz?.015:.05,dt,1);
      const arr=g.geometry.attributes.position.array,off=u.off,rad=u.rad*(m.zz?.6:eatingNow(it)?.55:1),jit=dt*(m.zz?.02:.08);
      off.forEach((o,i)=>{o.x+=rnd(-1,1)*jit;o.y+=rnd(-1,1)*jit;o.z+=rnd(-1,1)*jit;if(o.length()>rad)o.multiplyScalar(.95);arr[i*3]=o.x;arr[i*3+1]=o.y;arr[i*3+2]=o.z;});
      g.geometry.attributes.position.needsUpdate=true;
    } else if(mv==='hop'){
      m.tt-=dt;if(m.zz){m.tgt.set(m.p.x,groundY(m.p.x,m.p.z)+.02,m.p.z);m.spd=.1;}else if(m.tt<=0){const q=waterPoint(.04);if(q){const gy=groundY(q[0],q[1]);m.tgt.set(q[0],Math.min(gy+rnd(.02,.35),wt-.05),q[1]);}m.tt=rnd(1.5,5);m.spd=rnd(.18,.32);}
      m.spd=Math.max(.015,m.spd*(1-dt*1.4));
      const d=m.tgt.clone().sub(m.p),l=d.length();if(l>.02)d.multiplyScalar(m.spd/l);else d.set(0,-.02,0);m.v.lerp(d,Math.min(1,dt*3));
    } else if(BOTTOM.includes(mv)||mv==='walk'){
      m.tt-=dt;if(m.tt<=0){m.tt=rnd(1.5,5);m.graze=Math.random()<.65;m.spd=Math.random()<.4?0:(mv==='crawl'?.02:mv==='crab'?.03:.04);}
      m.hd+=rnd(-1,1)*dt*.8;if(edgeFrac(m.p)>.8)m.hd=Math.atan2(-m.p.z,-m.p.x)+rnd(-.3,.3);
      if(m.eatT>0||m.zz)m.spd=0;const s=(m.spd??.02)*hb;m.v.set(Math.cos(m.hd)*s,0,Math.sin(m.hd)*s);
    } else if(mv==='spring'){
      m.tt-=dt;if(m.tt<=0){m.tt=rnd(4,8);m.graze=Math.random()<.5;}
      const arr=g.geometry.attributes.position.array,off=u.off,lim=m.zz||eatingNow(it)?.13:.25;
      off.forEach((o,i)=>{if(!m.zz&&Math.random()<dt*.6){o.x+=rnd(-.08,.08);o.z+=rnd(-.08,.08);}if(Math.hypot(o.x,o.z)>lim){o.x*=.9;o.z*=.9;}arr[i*3]=o.x;arr[i*3+1]=m.zz?0:Math.abs(Math.sin(tAll*3+i))*.006;arr[i*3+2]=o.z;});
      g.geometry.attributes.position.needsUpdate=true;continue;
    } else if(mv==='colony'){
      it.agents.forEach((a,i)=>{
        if(m.zz){const q=it.agents[0].p,dx=q.x-a.p.x,dz=q.z-a.p.z;a.eat=0;a.mesh.rotation.z=0;if(!i||Math.hypot(dx,dz)<.03+i*.008)return; // 瞓覺：聚埋一堆，唔郁
          a.hd=Math.atan2(dz,dx);if(inWater(a.p.x+Math.cos(a.hd)*.01,a.p.z+Math.sin(a.hd)*.01,0))return;} // 有得食就輪流停低，擰頭擰髻咁啃
        if(a.eat>0){a.eat-=dt;a.mesh.rotation.set(0,-a.hd+.3*Math.sin(tAll*9+a.hd),.12*Math.sin(tAll*13));if(a.eat<=0)a.mesh.rotation.z=0;return;}
        if((m.ate||m.eatT>0)&&Math.random()<dt*.25)a.eat=rnd(1.5,3.5);a.hd+=rnd(-1,1)*dt*1.5;if(edgeFrac(a.p)>.85)a.hd=Math.atan2(-a.p.z,-a.p.x)+rnd(-.3,.3);
        const s=.03*hb,nx=a.p.x+Math.cos(a.hd)*s*dt*vis,nz=a.p.z+Math.sin(a.hd)*s*dt*vis;
        if(inWater(nx,nz,0))a.hd+=Math.PI;else{a.p.x=nx;a.p.z=nz;}
        a.p.y=groundY(a.p.x,a.p.z)+.006;clampInR(a.p,.025);a.mesh.position.copy(a.p);a.mesh.rotation.y=-a.hd;});
      m.p.copy(it.agents[0].p);continue;
    } else if(mv==='amph'){
      m.tt-=dt;
      if(!m.zz&&!m.cw&&(m.tt<=0||m.p.distanceTo(m.tgt)<.05)){
        // 自己決定：開燈想上岸休息；夜晚、太熱、太乾或者肚餓就落水
        const c=S.c,hot=c.T>p.tMax-1,dry=c.hum<p.humMin+5,hungry=it.satiety<.5;
        const wantWater=wt!=null&&(lv<.4||hot||dry||hungry||Math.random()<.25);
        if(wantWater){const q=waterPoint(.04);if(q)m.tgt.set(q[0],wt-.015,q[1]);m.mood='water';}
        else{const q=landPoint();m.tgt.set(q[0],groundY(q[0],q[1])+.006,q[1]);m.mood='land';}
        m.tt=rnd(8,18);}
      const sw=inWater(m.p.x,m.p.z,.02);steer(m,(m.eatT>0||m.zz?.001:sw?.07:.045)*hb,dt,m.eatT>0?6:1.2);m.v.y=0;
    } else if(mv==='climb'){
      m.tt-=dt*(m.p.distanceTo(m.tgt)<.05?1:.25); // 到咗先計停留時間，未到埗唔好成日轉主意
      if(!m.zz&&m.tt<=0){if(Math.random()<.5){const q=landPoint();m.tgt.set(q[0],groundY(q[0],q[1])+.01,q[1]);}
        else{const lo=Math.max(J.sTop+.15,(wt||0)+.05),y=rnd(lo,J.H*.75);if(J.box){const s=Math.random()<.5?1:-1,o=rnd(-.8,.8)*J.R;Math.random()<.5?m.tgt.set(s*J.R*.93,y,o):m.tgt.set(o,y,s*J.R*.93);}
          else{const a=rnd(0,6.28),r=rAt(y)*.93;m.tgt.set(Math.cos(a)*r,y,Math.sin(a)*r);}}
        m.tt=rnd(5,12);m.spd=rnd(.08,.14);}
      const near=m.p.distanceTo(m.tgt)<.05,stop=m.eatT>0||m.zz||near;m.spd=Math.max(near?.01:.07,m.spd*(1-dt*.4));
      climbSteer(m,stop?.001:m.spd*hb,dt,stop?6:2);
    } else if(mv==='frog'){
      if(m.hop>0){m.hop=Math.max(0,m.hop-dt*2.2);const f=1-m.hop;m.p.lerpVectors(m.h0,m.tgt,f);m.p.y=groundY(m.p.x,m.p.z)+.004+Math.sin(Math.PI*f)*.09;
        g.position.copy(m.p);const d=m.tgt.clone().sub(m.h0);g.rotation.y=Math.atan2(-d.z,d.x);continue;}
      if(m.eatT>0||m.zz)continue;
      if(m.cw){m.tt=1;m.cq=(m.cq??.3)-dt;const o=m.cw.m.p,dx=o.x-m.p.x,dz=o.z-m.p.z,d=Math.hypot(dx,dz);
        if(m.cs&&m.cq<=0&&d>.14){m.cq=.5;const r=Math.min(.2,d-.1)/d;m.h0.copy(m.p);m.tgt.set(m.p.x+dx*r,0,m.p.z+dz*r);if(inWater(m.tgt.x,m.tgt.z,0))m.ct=99;else m.hop=1;}
        else if(d<=.14)g.rotation.y=Math.atan2(-dz,dx);continue;} // 跳過去，面向對方
      m.tt-=dt;if(m.tt<=0){m.h0.copy(m.p);const a=rnd(0,6.28),r=rnd(.08,.25);m.tgt.set(m.p.x+Math.cos(a)*r,0,m.p.z+Math.sin(a)*r);clampIn(m.tgt,.8);
        if(!inWater(m.tgt.x,m.tgt.z,0))m.hop=1;m.tt=rnd(1.5,5);}
      continue;
    }
    m.p.addScaledVector(m.v,dt*vis*boost);
    // 按棲息地限制位置
    if(SWIMMERS.includes(mv)||mv==='hop'){
      clampInR(m.p,BR);const gy=groundY(m.p.x,m.p.z);m.p.y=clamp(m.p.y,gy+.02,wt-.03);
      if(!inWater(m.p.x,m.p.z,.01)){m.p.copy(m.prev);m.tt=0;m.v.multiplyScalar(-.3);}
    } else if(BOTTOM.includes(mv)){
      clampInR(m.p,BR);if(!inWater(m.p.x,m.p.z,.01)){m.p.copy(m.prev);m.hd+=Math.PI;}m.p.y=groundY(m.p.x,m.p.z)+.005;
    } else if(mv==='walk'){
      clampInR(m.p,BR);if(inWater(m.p.x,m.p.z,0)){m.p.copy(m.prev);m.hd+=Math.PI;}m.p.y=groundY(m.p.x,m.p.z)+.005;
    } else if(mv==='amph'){
      clampInR(m.p,BR);m.p.y=inWater(m.p.x,m.p.z,.02)?wt-.015+Math.sin(tAll*2+m.ph)*.003:groundY(m.p.x,m.p.z)+.006;
    } else if(mv==='climb'){
      clampInR(m.p,.03);m.p.y=clamp(m.p.y,groundY(m.p.x,m.p.z)+.01,J.H*.85);
      climbHold(m.p);if(inWater(m.p.x,m.p.z,0)&&m.p.y<wt+.01){m.p.copy(m.prev);m.tt=0;}
    }
    g.position.copy(m.p);
    if(mv==='swarm')continue;
    if(m.zz&&Math.hypot(m.v.x,m.v.z)<.02){if(mv!=='climb')g.rotation.z*=1-Math.min(1,dt*2);continue;} // 瞓緊：身體放平，唔好跟住微細飄移轉頭
    if(m.v.lengthSq()<=1e-8)continue; // 企定：保持方向（以前蟹停低會每格轉 90 度）
    face(g,m.v,mv==='climb'?1.4:['swim','aqturtle','hop'].includes(mv)?.5:0);
    if(mv==='crab')g.rotation.y+=Math.PI/2;
  }
  if(S.items.some(i=>i.gone)){S.items=S.items.filter(i=>!i.gone);dirtyList=true;}
  for(const it of wasteFx.splice(0)){if(!it.alive||!it.g||it.fx)continue;if(poops.filter(p=>p.visible).length>60)break;const pp=spawn(poops,poopMat,.007,70);if(pp){pp.position.copy(it.m.p);pp.scale.set(.006,.006,.014);}}
  bubbles.forEach(b=>{if(!b.visible)return;b.position.y+=b.userData.vy*dt;b.position.x+=Math.sin(tAll*5+b.id)*dt*.01;if(wt==null||b.position.y>wt)b.visible=false;});
  poops.forEach(p=>{if(!p.visible)return;p.userData.age+=dt;const gy=groundY(p.position.x,p.position.z);if(p.position.y>gy+.01)p.position.y-=dt*.08;if(p.userData.age>25)p.visible=false;});
  const want=wt!=null?Math.ceil(c.flake*8):0;let shown=0;
  flakes.forEach(f=>{if(!f.visible)return;shown++;if(shown>want){f.visible=false;return;}if(f.position.y>groundY(f.position.x,f.position.z)+.01){f.position.y-=f.userData.vy*dt;f.rotation.z+=dt;f.position.x+=Math.sin(tAll+f.id)*dt*.02;}});
  if(S.sel&&S.sel.alive&&S.sel.g&&!camF.mode){const it=S.sel,k=CAT[it.type].kind;ring.visible=true;
    if(k==='animal'){ring.position.copy(it.m.p);ring.scale.setScalar(['amph','aqturtle'].includes(CAT[it.type].move)?.14:.1);}
    else if(k==='microbe'||k==='sub'){ring.position.set(0,J.sTop+.02,0);ring.scale.setScalar(floorR()*.7);}
    else{ring.position.set(it.g.position.x,it.g.position.y+.02,it.g.position.z);ring.scale.setScalar(k==='decor'?.25*it.params.size*J.k:it.type==='duckweed'?.26:.16);}
    ring.material.opacity=.55+.35*Math.sin(tAll*4);} else ring.visible=false;
  if(!ptrs.size&&!S.build){cam.idle+=dt;if(cam.idle>4&&!matchMedia('(prefers-reduced-motion: reduce)').matches)cam.theta+=dt*.06;}
  if(!camTrack(dt))updateCam();
  envFrame(dt,lv,w);
}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);
  if(w&&h)camera.setViewOffset(w,h,inset.r/2,(inset.b-inset.t)/2,w,h);camera.updateProjectionMatrix();
  if(J.maxR&&!camF.mode){const z=clamp(cam.dist/(cam.fit||cam.dist),.4,2.5);fitCam(J.maxR);cam.dist*=z;}} // 畫面大細變咗：重新入鏡，保留用戶放大咗幾多
new ResizeObserver(resize).observe(canvas);
