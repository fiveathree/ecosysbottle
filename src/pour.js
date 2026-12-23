/* ================= 倒水、落沙、擺石、種草、放生物嘅動畫 =================
   純粹畫面：模擬狀態（S）喺撳掣嗰刻已經改好，動畫唔會影響水質同生死。
   做法：buildJar 照最後結果砌好晒，再用以下三樣嘢扮「未到位」：
   - WV：畫面上嘅水位。動緊嗰陣 J.waterTop＝見到嘅水位，J.waterGoal＝最後水位，所以生物、氣泡自然跟住水位郁
   - GV：畫面上嘅底材高度，groundY 會跟住佢
   - it.fx：由瓶口跌落嚟嘅物件（每件自己計）
   buildJar 冇 keepCam（換瓶、讀檔、換形狀）＝全部即刻到位。 */
const WV={x:.5,z:0,gx:.5,gz:0,ang:0,hit:-9,hitT:0,on:false,wait:0,speed:0,vmax:1,tilt:0,head:0,rig:null};
let GV=null; // {from,hill,t,dur,wait,col,src,mound}
const G_AIR=4;
const fxOn=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease=t=>t*t*(3-2*t);

/* ---- 粒粒：沙、泥、水花、塵，全部共用一個 InstancedMesh ---- */
const GRAINS=420,grains=[];
const grainM=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),new THREE.MeshLambertMaterial({color:0xffffff}),GRAINS);
grainM.frustumCulled=false;grainM.setColorAt(0,new THREE.Color(1,1,1));grainM.count=0;world.add(grainM);
const _gd=new THREE.Object3D(),_gc=new THREE.Color();
function grain(o){if(grains.length<GRAINS)grains.push(Object.assign({vx:0,vy:0,vz:0,s:.012*J.k,c:0xffffff},o));}
const mouthR=()=>J.box?J.R*.9:rAt(J.H)*.45;
/* 由瓶口落去 (x,z)：窄口瓶先喺瓶口中間跌，過咗瓶頸先散開 */
function mouthPoint(x,z){const m=mouthR(),d=J.box?Math.max(Math.abs(x),Math.abs(z)):Math.hypot(x,z),f=d>m?m/d:1;return[x*f,z*f];}
function pourGrain(x,z,c,s,y0){const [sx,sz]=mouthPoint(x,z);grain({path:1,sx,sz,tx:x,tz:z,y0:y0??J.H+rnd(.1,.35)*J.k,y:y0??J.H+rnd(.1,.35)*J.k,c,s,sink:rnd(.5,.9)*J.k});}
function splash(x,y,z,n,pow){for(let i=0;i<n;i++){const a=rnd(0,6.28),v=rnd(.15,.5)*pow*J.k;grain({x,y,z,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:rnd(.5,1.2)*pow*J.k,c:0xd4f0f7,s:rnd(.006,.013)*J.k});}
  for(let i=0;i<n;i++)bubbleAt(x+rnd(-.05,.05)*J.k,y-rnd(.04,.3)*J.k,z+rnd(-.05,.05)*J.k,rnd(.006,.016));}
function dust(x,y,z,c,n){for(let i=0;i<n;i++){const a=rnd(0,6.28),v=rnd(.15,.4)*J.k;grain({x,y:y+.01,z,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:rnd(.25,.6)*J.k,c,s:rnd(.006,.012)*J.k});}}
function stepGrains(dt){
  const wt=J.waterTop;let n=0;
  for(let i=grains.length-1;i>=0;i--){const g=grains[i];let dead=false;
    if(g.path){const wet=wt!=null&&g.y<wt;g.vy-=G_AIR*J.k*dt;if(wet)g.vy=Math.max(g.vy,-g.sink);g.y+=g.vy*dt;
      g.gy??=groundY(g.tx,g.tz);const u=clamp((g.y0-g.y)/Math.max(.01,g.y0-g.gy),0,1),e=u*u;g.x=g.sx+(g.tx-g.sx)*e;g.z=g.sz+(g.tz-g.sz)*e;dead=g.y<=g.gy;}
    else{g.vy-=G_AIR*J.k*dt;g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt;const lv=wt!=null&&inWater(g.x,g.z,0)?wt:groundY(g.x,g.z);dead=g.vy<0&&g.y<=lv||edgeFrac(g)>.98;}
    if(dead)grains.splice(i,1);}
  for(const g of grains){_gd.position.set(g.x,g.y,g.z);_gd.scale.setScalar(g.s);_gd.rotation.set(g.y*9,g.y*7,0);_gd.updateMatrix();grainM.setMatrixAt(n,_gd.matrix);grainM.setColorAt(n,_gc.setHex(g.c));n++;}
  grainM.count=n;if(n){grainM.instanceMatrix.needsUpdate=true;grainM.instanceColor.needsUpdate=true;}
}

/* ---- 水位 ---- */
/* 喺 buildJar 之前叫：由而家見到嘅水位慢慢去到新水位 */
function waterMove(wait){if(!fxOn())return;if(!WV.on)WV.vmax=1;WV.from=J.waterTop??J.sTop;WV.on=true;WV.wait=wait||0;}
function waterRig(){ // 水壺＋水柱＋漣漪；抽水就係一條膠喉
  const k=J.k,g=new THREE.Group(),up=(J.waterGoal??J.sTop)>J.waterTop;g.userData={up};
  if(up){
    const piv=new THREE.Group(),jug=new THREE.Group(),b=new THREE.Group();piv.add(jug);b.position.set(.15*k,-.32*k,0);jug.add(b);
    const V2=(x,y)=>new THREE.Vector2(x*k,y*k);
    b.add(new THREE.Mesh(new THREE.LatheGeometry([V2(0,0),V2(.12,0),V2(.14,.05),V2(.13,.2),V2(.11,.28),V2(.145,.33)],28),new THREE.MeshPhongMaterial({color:0xe4f4fa,transparent:true,opacity:.38,shininess:120,side:THREE.DoubleSide,depthWrite:false})));
    const w=new THREE.Mesh(new THREE.CylinderGeometry(.115*k,.115*k,.22*k,20),new THREE.MeshPhongMaterial({color:0x8fd0e2,transparent:true,opacity:.55,depthWrite:false}));w.position.y=.125*k;b.add(w);
    const h=new THREE.Mesh(new THREE.TorusGeometry(.075*k,.012*k,8,18,Math.PI),mat(0xc9dde4));h.rotation.z=-Math.PI/2;h.position.set(.135*k,.17*k,0);b.add(h);g.add(piv);
    const s=new THREE.Mesh(new THREE.CylinderGeometry(.03*k,.017*k,1,12,28,true).translate(0,-.5,0),new THREE.MeshBasicMaterial({color:0xd8f3fb,transparent:true,opacity:.6,depthWrite:false}));s.userData.base=s.geometry.attributes.position.array.slice();g.add(s);
    const rings=[0,1,2].map(()=>{const r=new THREE.Mesh(new THREE.RingGeometry(.9,1,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));r.rotation.x=-Math.PI/2;g.add(r);return r;});
    Object.assign(g.userData,{piv,jug,stream:s,rings});WV.x=WV.gx;WV.z=WV.gz;WV.ang=Math.atan2(-WV.z,WV.x);
  } else {
    const r=J.box?J.R:rAt(J.H),V=(x,y)=>new THREE.Vector3(x,y,0),c=new THREE.CatmullRomCurve3([V(r*.45,J.sTop+.04*k),V(r*.5,J.H*.6),V(r*.6,J.H+.12*k),V(r+.14*k,J.H+.14*k),V(r+.3*k,J.H*.6),V(r+.32*k,J.H*.15)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c,50,.02*k,8,false),new THREE.MeshPhongMaterial({color:0x7fb7a6,transparent:true,opacity:.75,shininess:80})));
  }
  world.add(g);return g;
}
/* 倒水位置：WV.gx/gz＝想去嘅位（−1 至 1，瓶口範圍），WV.x/z＝水壺而家嘅位 */
const jugR=()=>J.box?J.R*.88:rAt(J.H)*.8;
const jugOn=()=>!!(WV.rig&&WV.rig.userData.up&&WV.on);
function jugAim(x,z){const R=jugR();x/=R;z/=R;const d=J.box?Math.max(Math.abs(x),Math.abs(z)):Math.hypot(x,z);if(d>1){x/=d;z/=d;}WV.gx=x;WV.gz=z;}
function jugHit(e){if(!jugOn()||S.build)return false;const r=canvas.getBoundingClientRect(),v=WV.rig.userData.jug.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,-.02*J.k,0)).project(camera);return Math.hypot((v.x+1)/2*r.width+r.left-e.clientX,(1-v.y)/2*r.height+r.top-e.clientY)<62;}
function jugMove(e){setRay(e);dragPlane.constant=-(J.H+.2*J.k);if(ray.ray.intersectPlane(dragPlane,hitP))jugAim(hitP.x,hitP.z);}
/* 倒緊水嗰陣撳瓶內：水壺移去嗰度 */
function jugTap(e){if(!jugOn())return false;setRay(e);dragPlane.constant=-Math.max(J.waterTop,J.sTop);if(!ray.ray.intersectPlane(dragPlane,hitP)||edgeFrac(hitP)>1.7)return false;jugAim(hitP.x,hitP.z);return true;}
/* 水柱落到邊：地面、石頭頂，或者水面 */
function solidY(x,z){const top=J.H+.1*J.k;ray.set(new THREE.Vector3(x,top,z),new THREE.Vector3(0,-1,0));const h=ray.intersectObjects(S.items.filter(i=>i.alive&&i.g&&!i.fx&&CAT[i.type].kind==='decor').map(i=>i.g),true)[0];return Math.max(groundY(x,z),h?h.point.y:-9);}
/* 中途停：見到幾多水就係幾多水。c0＝開始抽水之前嘅水質 */
function stopWater(){
  if(!WV.on)return;const up=(J.waterGoal??J.sTop)>J.waterTop,h=J.waterTop-J.sTop,c=S.c,c1=Object.assign({},c),a=WV.c0||{c:{},w:0},keys=['O2','CO2','NH3','NO3','algae','flake','detritus'],full=wLOf(S);
  if(S.mode==='aqua'){S.fill=clamp(h/(J.full-J.sTop),0,1);S.filled=S.fill>.02;if(!S.filled)S.fill=1;}else S.level=h/(.025*J.k)<.3?0:+(h/(.025*J.k)).toFixed(1);
  WV.on=false;buildJar({keepChem:true,keepCam:true});
  const w=wLOf(S),t=full===a.w?1:clamp((w-a.w)/(full-a.w),0,1);keys.forEach(k=>c[k]=(a.c[k]||0)*(1-t)+(c1[k]||0)*t); // 水質：喺開始同最後之間按水量取中間
  if(w>0&&!(a.w>0||full>0)){keys.forEach(k=>c[k]=0);freshWater(c,w,true);}
  logEv(up?'停止注水':'停止抽水',up?'Stopped filling':'Stopped draining','muted');renderAll();save();
}
const keepWater=()=>{WV.c0={c:Object.assign({},S.c),w:wLOf(S)};};
function dropRig(){U.uRip.value.z=0;if(WV.rig){disposeObj(WV.rig);WV.rig=null;}WV.tilt=WV.head=0;}
function showWater(){const b=J.waterBody;if(!b)return;const wt=J.waterTop,on=wt!=null&&wt>J.sTop+1e-3;b.visible=J.waterSurf.visible=on;if(!on)return;
  J.clipTop.constant=wt;J.clipBot.constant=-(GV?groundTop():J.sTop)+1e-3;
  J.waterSurf.position.y=wt;const s=J.box?1:rAt(wt)/rAt(J.waterMesh);J.waterSurf.scale.set(s,s,1);}
function stepWaterLevel(dt){
  if(!WV.on&&!WV.rig)return;
  const goal=J.waterGoal??J.sTop,k=J.k;
  if(WV.on&&WV.wait>0){WV.wait-=dt;showWater();return;}
  if(!WV.rig&&WV.on)WV.rig=waterRig();
  const R=WV.rig,u=R.userData;
  if(WV.on&&u.up!==(goal>=J.waterTop)){dropRig();return;} // 倒緊水嗰陣改變主意抽水（或者反過來）：換工具
  WV.tilt=clamp(WV.tilt+(WV.on?1:-1)*dt*(WV.on?1.7:2.2),0,1);
  if(u.up){const ly=J.H+.2*k+(1-ease(WV.tilt))*.32*k;u.jug.position.y=ly;u.jug.rotation.z=ease(WV.tilt)*1.75;
    const mv=Math.min(1,dt*6),jr=jugR();WV.x+=(WV.gx-WV.x)*mv;WV.z+=(WV.gz-WV.z)*mv;const lx=WV.x*jr,lz=WV.z*jr;if(Math.hypot(WV.x,WV.z)>.12){let da=Math.atan2(-WV.z,WV.x)-WV.ang;da=Math.atan2(Math.sin(da),Math.cos(da));WV.ang+=da*Math.min(1,dt*4);}
    u.piv.position.set(lx,0,lz);u.piv.rotation.y=WV.ang;if((WV.hitT-=dt)<=0){WV.hitT=.12;WV.hit=solidY(lx,lz);}
    const hitY=()=>Math.max(J.waterTop,GV?groundY(lx,lz):WV.hit),pouring=WV.on&&WV.tilt>=1;
    if(pouring)WV.head=Math.min(WV.head+dt*(1.2+WV.head)*2.2*k,ly-hitY());
    const landed=pouring&&WV.head>=ly-hitY()-.02;
    u.stream.visible=pouring;if(pouring){const w=1+.12*Math.sin(tAll*23);u.stream.position.set(lx,ly,lz);u.stream.scale.set(w,WV.head,2-w);
      const a=u.stream.geometry.attributes.position,b=u.stream.userData.base;for(let i=0;i<b.length;i+=3){const y=b[i+1]*WV.head/k,q=1+.22*Math.sin(y*16+tAll*30)+.12*Math.sin(y*31+tAll*47);a.array[i]=b[i]*q+Math.sin(y*5+tAll*11)*.006*k;a.array[i+2]=b[i+2]*q;}a.needsUpdate=true; // 水柱一路向下流嘅波紋
      if(Math.random()<dt*22)grain({x:lx+rnd(-.03,.03)*k,y:ly-.05*k,z:lz+rnd(-.03,.03)*k,vy:-.4*k,vx:rnd(-.06,.06)*k,vz:rnd(-.06,.06)*k,c:0xe6f8fd,s:rnd(.006,.012)*k});}
    const wet=landed&&J.waterTop>=hitY()-.001&&J.waterTop>J.sTop+.01;U.uRip.value.set(lx,lz,wet?1:0,k);
    u.rings.forEach((r,i)=>{const p=(tAll*.9+i/3)%1,m=Math.min(.42*k,mouthR()*.9);r.visible=wet;r.position.set(lx,J.waterTop+.004,lz);r.scale.setScalar(.03*k+p*m*.8);r.material.opacity=.22*(1-p);});
    if(landed){if(Math.random()<dt*30)splash(lx,hitY(),lz,2,.55);moveLevel(goal,dt);}
  } else if(WV.tilt>=1)moveLevel(goal,dt);
  showWater();
  if(!WV.on&&WV.tilt<=0)dropRig();
}
/* 流量固定：瓶窄嘅位升得快，闊嘅位升得慢 */
function moveLevel(goal,dt){if(!WV.on)return;const d=goal-J.waterTop,q=J.box?1:clamp(Math.pow(J.R*.9/rAt(J.waterTop),2),.7,2.5),s=WV.speed*q*dt;
  if(Math.abs(d)<=s){J.waterTop=J.waterGoal;WV.on=false;}else J.waterTop+=Math.sign(d)*s;}

/* ---- 底材 ---- */
const groundTop=()=>{const f=ease(clamp(GV.t/GV.dur,0,1));return GV.from+(J.sTop-GV.from)*f;};
const groundHill=()=>GV.hill?ease(clamp(GV.t/GV.dur,0,1)):1;
/* from＝原本地面高度；hill＝土坡係咪今次先出現 */
function groundMove(type,from,hill,wait){if(!fxOn()||J.sTop-from<1e-4&&!hill)return;
  GV={from,hill:!!hill,t:0,dur:2.4,wait:wait||0,type,col:new THREE.Color(CAT[type].color).getHex(),acc:0,mound:null};applyGround();}
function applyGround(){
  const top=groundTop(),f=clamp((top-GV.from)/Math.max(1e-6,J.sTop-GV.from),.001,1),h=groundHill(),w=Math.min(1,.2+.8*ease(clamp(GV.t/GV.dur*1.7,0,1))); // 由中間一灘散開到成個瓶底
  for(const it of S.items){const g=it.g;if(!g)continue;const k=CAT[it.type].kind,b=J.subs[it.uid];
    if(b&&b[0]>=GV.from-1e-6){g.visible=f>.002;g.scale.set(w,f,w);g.position.y=GV.from*(1-f);}
    else if(!it.fx&&(k==='decor'||k==='plant'&&it.type!=='duckweed'))g.position.y=groundY(g.position.x,g.position.z);}
  if(J.terrMesh&&!S.terra){J.terrMesh.visible=!GV.hill||h>.002;J.terrMesh.scale.set(GV.hill?w:1,Math.max(.001,h),GV.hill?w:1);J.terrMesh.position.y=top-J.sTop*Math.max(.001,h);}
}
function stepGround(dt){
  if(!GV)return;if(GV.wait>0){GV.wait-=dt;return;}
  const lead=.95,k=J.k,big=GV.type==='gravel'?1.9:1;GV.pre=(GV.pre||0)+dt;
  if(GV.pre<GV.dur*.95){GV.acc+=dt*190;while(GV.acc>1){GV.acc--;const [x,z]=randIn(J.sTop,.85),c=_gc.setHex(GV.col).multiplyScalar(rnd(.85,1.12)).lerp(_s2.setHex(0xffffff),rnd(.05,.3)).getHex();pourGrain(x*rnd(.2,1),z*rnd(.2,1),c,rnd(.011,.019)*big*k);}}
  if(GV.pre<lead)return;
  GV.t+=dt;const p=clamp(GV.t/GV.dur,0,1);
  if(!GV.mound&&!GV.hill){const pts=[];for(let i=0;i<=14;i++){const r=i/14;pts.push(new THREE.Vector2(r,Math.pow(1-r*r,2)));}GV.mound=new THREE.Mesh(new THREE.LatheGeometry(pts,36),mat(GV.col,{side:THREE.DoubleSide}));world.add(GV.mound);} // 沙先堆起一堆，再散平
  if(GV.mound){const m=GV.mound,h=Math.sin(Math.PI*p);m.position.y=groundTop()-.004;const r=floorR()*(.22+.68*p);m.scale.set(r,Math.max(.001,.13*k*h),r);}
  if(p>=1)groundDone();else applyGround();
}
function groundDone(){if(!GV)return;const g=GV;g.t=g.dur;applyGround();if(g.mound)disposeObj(g.mound);GV=null;}

/* ---- 石頭、植物、動物由瓶口跌落嚟 ---- */
function fxDrop(it,wait){if(!fxOn()||!it.g||['sub','microbe'].includes(CAT[it.type].kind)||it.agents)return;it.fx={wait:wait||0,vy:0,y:null,g:null,grow:0,spin:rnd(-1,1)};it.g.visible=false;}
function fxMicrobe(t){if(!fxOn())return;const c=new THREE.Color(CAT[t].color).getHex();for(let i=0;i<46;i++){const [x,z]=randIn(J.sTop,.7);pourGrain(x,z,c,rnd(.004,.009)*J.k,J.H+rnd(.05,.9)*J.k);}}
/* 即刻到位（拖動、換大細、換瓶） */
function fxEnd(it){const f=it.fx,g=it.g;if(!f)return;it.fx=null;if(!g)return;g.visible=!(it.type==='duckweed'&&J.waterGoal==null);if(f.g===g){g.position.copy(f.p);g.quaternion.copy(f.q);g.scale.copy(f.s);if(it.m&&CAT[it.type].kind==='animal')it.m.p.copy(f.p);}}
/* 回傳 true＝今格由動畫控制，animate 唔好郁佢 */
function fxItem(it,dt){
  const f=it.fx,g=it.g,C=CAT[it.type],k=C.kind,kj=J.k,wt=J.waterTop;
  if(f.wait>0){f.wait-=dt;g.visible=false;return true;}
  if(k!=='decor'&&f.y==null&&C.hab==='water'&&WV.on&&J.waterGoal!=null&&wt<J.sTop+(J.waterGoal-J.sTop)*(k==='plant'?.2:.75)){f.wait=rnd(.1,1.3);g.visible=false;return true;} // 等水夠深先放，隨機錯開，唔好一齊跌
  if(f.g!==g){f.g=g;f.p=g.position.clone();f.q=g.quaternion.clone();f.s=g.scale.clone();}
  const p=f.p,yT=C.floating?(wt??groundY(p.x,p.z)):groundY(p.x,p.z)+(k==='animal'?.01:0);
  if(f.y==null){f.y0=f.y=J.H+.25*kj;[f.sx,f.sz]=mouthPoint(p.x,p.z);}
  g.visible=true;
  if(f.grow){f.grow+=dt/1.4;const t=Math.min(1,f.grow-1),e=1-Math.pow(1-t,3);g.scale.copy(f.s).multiplyScalar(.35+.65*e+.06*Math.sin(Math.PI*t));g.position.set(p.x,yT,p.z);if(t>=1){g.scale.copy(f.s);it.fx=null;}return true;}
  const wasDry=wt==null||f.y>=wt,sink=(k==='decor'?1.1:k==='plant'?.55:.7)*kj;
  f.vy-=G_AIR*kj*dt;if(!wasDry)f.vy+=(Math.max(f.vy,-sink)-f.vy)*Math.min(1,dt*9);f.y+=f.vy*dt;
  const u=clamp((f.y0-f.y)/Math.max(.01,f.y0-yT),0,1),e=f.hit?1:u*u,x=f.sx+(p.x-f.sx)*e,z=f.sz+(p.z-f.sz)*e;
  if(wasDry&&wt!=null&&f.y<wt&&inWater(x,z,0))splash(x,wt,z,k==='decor'?14:k==='animal'?8:4,k==='decor'?1:.6);
  // 識游嘅：入咗水就自己游走
  if(k==='animal'&&(SWIMMERS.includes(C.move)||C.move==='hop')&&wt!=null&&f.y<wt-.06*kj&&inWater(x,z,.04)){const m=it.m;m.p.set(x,f.y,z);m.prev.copy(m.p);m.tgt.copy(m.p);m.v.set(0,-.3*kj,0);m.tt=.5;g.position.copy(m.p);g.quaternion.copy(f.q);it.fx=null;return false;}
  if(f.y<=yT){f.y=yT;
    if(k==='decor'){if(!f.hit)dust(p.x,yT,p.z,groundColor(),10);if(!f.hit&&f.vy<-.5*kj){f.hit=1;f.vy*=-.2;}else{fxEnd(it);g.position.y=yT;return true;}}
    else if(k==='plant'){if(!C.floating)dust(p.x,yT,p.z,groundColor(),5);f.grow=1;}
    else{fxEnd(it);const m=it.m;m.p.set(p.x,yT,p.z);m.prev.copy(m.p);m.tgt.copy(m.p);g.position.copy(m.p);if(C.move==='eel')m.spd=.05;return true;}}
  g.position.set(x,f.y,z);if(k==='animal'){it.m.p.copy(g.position);it.m.prev.copy(it.m.p);}
  g.scale.copy(f.s).multiplyScalar(k==='plant'?.35:k==='decor'?.6+.4*u:1);g.quaternion.copy(f.q);if(k==='decor'&&!f.hit)g.rotateZ((1-u)*f.spin);
  return true;
}
function groundColor(){if(S.terra)return 0x9c8a6a;const t=S.items.filter(i=>J.subs[i.uid]).pop();return t?new THREE.Color(CAT[t.type].color).getHex():0xc9d6d8;}
/* 倒到幾多（0–100%），俾畫面上嘅「停止」列用 */
function pourState(){if(!WV.on||WV.wait>0)return null;const up=(J.waterGoal??J.sTop)>J.waterTop,full=S.mode==='aqua'?J.full:J.waterGoal??J.sTop+.01;return{up,pct:Math.round(clamp((J.waterTop-J.sTop)/Math.max(.01,full-J.sTop),0,1)*100),cm:Math.max(0,(J.waterTop-J.sTop)/(.025*J.k))};}

/* ---- 對外 ---- */
/* 載入預設：由空瓶開始，落沙 → 擺石 → 倒水 → 種草 → 放動物，成段大約 8 秒 */
function fxBuildUp(){
  if(!fxOn())return;const by=k=>S.items.filter(i=>i.alive&&CAT[i.type].kind===k);let w=0;
  const sub=by('sub').pop();if(sub){groundMove(sub.type,J.floor,J.terrain);w=1.9;}
  const seq=(list,total)=>{const s=Math.min(.35,total/Math.max(1,list.length));list.forEach(i=>{fxDrop(i,w);w+=s;});};
  seq(by('decor'),1.2);
  if(J.waterGoal!=null){WV.on=true;WV.wait=w;WV.vmax=1.7;WV.from=J.sTop;startLevel();w+=1.2;}
  seq(by('plant'),1.6);seq(by('animal'),2);
}
function startLevel(){const goal=J.waterGoal??J.sTop;WV.from=clamp(WV.from,J.sTop,J.H);if(Math.abs(goal-WV.from)<1e-4){WV.on=false;return;}
  WV.speed=Math.min(J.H*.8/7*WV.vmax*(goal<WV.from?1.8:1),Math.abs(goal-WV.from)/1.4);J.waterTop=WV.from;}
/* buildJar 開頭同尾：砌嗰陣用真正位置，砌完先扮返未到位 */
function fxBeforeBuild(keep){const g=GV;GV=null;if(!keep){WV.on=false;dropRig();grains.length=0;S.items.forEach(i=>{i.fx=null;});if(g&&g.mound)disposeObj(g.mound);return null;}if(WV.on&&J.waterTop!=null)WV.from=J.waterTop;return g;}
function fxAfterBuild(g){
  if(WV.on)startLevel();showWater();
  if(g){if(J.sTop>g.from+1e-4||g.hill){GV=g;applyGround();}else if(g.mound)disposeObj(g.mound);}
  S.items.forEach(i=>{if(i.fx&&i.g)i.g.visible=false;});
}
const fxBusy=()=>!!(WV.on||WV.rig||GV||grains.some(g=>g.path)||S.items.some(i=>i.fx));
let lidUp=0;
function fxFrame(dt){
  stepGround(dt);stepWaterLevel(dt);stepGrains(dt);
  lidUp=clamp(lidUp+(fxBusy()?1:-1)*dt*2.5,0,1); // 有蓋嘅瓶：放嘢嗰陣掀開個蓋
  const e=ease(lidUp);lid.position.set(-e*(J.box?J.R:rAt(J.H))*2.1,Math.sin(e*Math.PI/2)*.12*J.k,0);
}
