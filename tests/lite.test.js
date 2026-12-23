/* 簡潔版（預設）同倒水／落沙動畫嘅測試。由 npm test 一齊行；單獨行：node tests/lite.test.js */
const {boot,makeSetup}=require('./harness.js');
let fails=0;const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)fails++;};
const lite=(phone=false)=>boot('',{'ecojar.tour':'1'},phone,true);
const run=(T,sec,each)=>{for(let t=0;t<sec;t+=.05){T.animate(.05,12);each&&each(t);}};

console.log('\n13. 簡潔版');
{const T=lite(),S=T.S,D=T.w.document;
  const locked=Object.keys(T.CAT).filter(t=>T.lockOf('type',t));
  ok(!locked.length&&!['rain','palu','salt','build','jar2','jar3','ff'].some(f=>T.lockOf('feature',f)),'冇任何生物同功能鎖住');
  ok(Object.keys(T.PRESETS).every(m=>Object.entries(T.PRESETS[m]).every(([k,p])=>!T.presetLock(m,k,p))),'全部預設組合開放');
  ok(!/鎖/.test(D.querySelector('#jarSeg').textContent)&&!D.querySelector('#catList').innerHTML.includes('🔒'),'瓶名同卡片冇「鎖」字');
  ok(D.querySelector('#taskChip').hidden&&D.querySelector('#ovL').hidden&&D.querySelectorAll('#dock button').length===3,'任務同平衡欄收起，底部得 3 個掣');
  makeSetup(T)('aqua','eco');T.playTick();for(let h=0;h<200;h++)T.step(S);T.playTick();ok(!Object.keys(T.PLAY.ach).length&&!D.querySelector('#celDlg').open,'唔會彈成就同解鎖');
  T.autoBalance();ok(!!S.report&&D.querySelector('#ovL').hidden,'一鍵平衡照用，唔會彈分析欄');
  S.real=true;S.feed=0;S.light=2;T.autoBalance();ok(D.querySelector('#dlg').open&&/建議/.test(D.querySelector('#dlg').textContent),'真實嘅瓶用視窗列建議');}

console.log('\n14. 動畫');
const small=T=>T.J.H*.02;
{const T=lite(),{S,J}=T;run(T,.2);
  T.addItem('sand',null,true);const y0=T.groundY(0,0);let last=y0,mono=true,mid=0;ok(y0<J.sTop-.01,'鋪沙：一開始地面仲係舊高度');
  run(T,4,t=>{const y=T.groundY(0,0);if(y<last-1e-9)mono=false;if(y>y0+.01&&y<J.sTop-.01)mid++;last=y;});
  ok(mono&&mid>10&&Math.abs(T.groundY(0,0)-J.sTop)<1e-6&&!T.getGV(),'沙慢慢加厚，最後啱啱好');
  T.addItem('stone',{x:.5,z:.3},true);const st=S.items.find(i=>i.type==='stone');let top=0;run(T,4,()=>{top=Math.max(top,st.g.position.y);});
  ok(top>J.H*.6&&!st.fx&&Math.abs(st.g.position.y-J.sTop)<small(T)&&st.g.position.x>.1,'石頭由瓶口跌落指定位置');
  T.fillWater(true);const goal=J.waterGoal;ok(S.c.O2>0&&J.waterTop<goal*.3,'注水：水質即刻計好，但見到嘅水位由底開始');
  const lv=[];run(T,14,()=>lv.push(J.waterTop));const step=Math.max(...lv.map((v,i)=>i?v-lv[i-1]:0));
  ok(lv.filter(v=>v>J.sTop+.02&&v<goal-.02).length>40&&step<goal*.05&&J.waterTop===goal&&!T.WV.rig,'水位慢慢升（最大一格升 '+(step/goal*100).toFixed(1)+'%），升到最後水位，水壺收走');
  T.addItem('hornwort',null,true);T.addItem('guppy',null,true);const fish=S.items.find(i=>i.type==='guppy'),pl=S.items.find(i=>i.type==='hornwort');run(T,.3);
  ok(fish.m.p.y>goal*.8,'魚由瓶口落水');run(T,5);ok(!fish.fx&&fish.m.p.y<goal&&!pl.fx&&Math.abs(pl.g.position.y-J.sTop)<small(T),'魚自己游走，水草種喺沙面');
  T.fillWater(false);const d=[];run(T,8,()=>d.push(J.waterTop));ok(d.filter(v=>v!=null&&v<goal-.02&&v>J.sTop+.02).length>20&&J.waterTop===null,'抽水：慢慢降到冇水');ok(!T.fxBusy(),'動畫全部完結');}
{const T=lite(),{S,J}=T;let err=null;try{ // 亂撳：倒緊水又落沙、抽水、換瓶、清空
  T.fillWater(true);run(T,2);T.addItem('gravel',null,true);const a=J.waterTop;run(T,.1);T.addItem('sand',null,true);ok(J.waterTop<J.waterGoal&&J.waterTop>=a-.01,'倒緊水時落沙：水位唔會彈返轉頭');
  run(T,1);T.fillWater(false);run(T,1);T.fillWater(true);for(let i=0;i<6;i++)T.addItem('shrimp',null,true);run(T,1);T.emptyJar();run(T,8);}catch(e){err=e;}
  ok(!err&&J.waterTop===null&&!S.items.length&&!T.fxBusy(),'亂撳一輪再清空：冇出錯，瓶係空嘅'+(err?'：'+err.stack:''));}
{const T=lite(),{S,J}=T;let bad=[];for(const m of Object.keys(T.PRESETS))for(const k of Object.keys(T.PRESETS[m])){S.mode=m;T.loadPreset(k);const wL=S.wL;try{run(T,13);}catch(e){bad.push(m+'.'+k+' '+e.message);continue;}
    if(T.fxBusy()||J.waterTop!==J.waterGoal||S.wL!==wL||S.items.some(i=>i.g&&(!i.g.visible&&!(i.type==='duckweed')||!Number.isFinite(i.g.position.y))))bad.push(m+'.'+k);}
  ok(!bad.length,'每個預設逐步砌好，13 秒內全部到位'+(bad.length?'：'+bad.join(', '):''));
  T.loadPreset(Object.keys(T.PRESETS[S.mode])[0]);run(T,1);T.switchJar(1);ok(!T.fxBusy()&&J.waterTop===J.waterGoal,'轉瓶：動畫即刻停，唔會帶去另一個瓶');}
/* 中途停、調位、復原 */
{const T=lite(),{S,J,WV}=T,D=T.w.document;S.mode='aqua';T.addItem('sand',null,true);run(T,4);T.fillWater(true);const full=S.wL,o2=S.c.O2/full;run(T,.3);T.jugAim(-J.R,J.R*.2);run(T,3);
  ok(Math.abs(WV.x+1)<.1&&Math.hypot(WV.gx,WV.gz)<=1.42,'水壺行去指定位置，唔會出瓶口');T.pourUi();ok(!D.querySelector('#pourBar').hidden&&D.querySelector('#cardStop'),'倒水中：畫面同卡片都有「停止」');
  const top=J.waterTop;D.querySelector('#pourStop').onclick();ok(!WV.on&&S.filled&&S.fill>.05&&S.fill<.95&&Math.abs(J.waterTop-top)<small(T),'停止：水留喺嗰個高度（'+Math.round(S.fill*100)+'%）');
  ok(Math.abs(S.wL-full*S.fill)<1e-6&&Math.abs(S.c.O2/S.wL-o2)<1e-6&&D.querySelector('#pourBar').hidden,'水量同水質按比例計');
  const f=S.fill,snap=T.snapshot();T.restoreSnap(T.cleanSnap(JSON.parse(JSON.stringify(snap))));ok(Math.abs(S.fill-f)<1e-6&&Math.abs(J.waterTop-top)<small(T),'儲存再打開：仲係半瓶水');
  const o=S.c.O2;S.c.NO3=9;D.querySelector('#topBtn').onclick();ok(S.fill===1&&Math.abs(S.c.NO3-9-.5*(S.wL-full*f))<1e-6&&S.c.O2>=o,'繼續注水：原本嘅水質冇清走，只係加新水');run(T,.6);T.stopPour();ok(S.fill<.6&&S.c.NO3>=9&&S.c.NO3<9+.5*full,'補水中途再停：原本嘅水質都仲喺度');T.fillWater(true);run(T,14);ok(J.waterTop===J.waterGoal&&Math.abs(S.wL-full)<1e-6,'補滿');
  T.addItem('guppy',null,true);run(T,4);const c=JSON.stringify(S.c),w=S.wL;S.c.NO3=20;T.fillWater(false);run(T,2);T.stopPour();ok(S.filled&&S.fill>.05&&S.fill<.98&&S.items.some(i=>i.type==='guppy'&&i.alive)&&Math.abs(S.c.NO3/S.wL-20/w)<1e-6,'抽水中途停：魚冇事，水質濃度不變');
  const n=S.items.length,fl=S.fill;T.emptyJar();D.querySelector('#toast button').onclick();ok(S.items.length===n&&Math.abs(S.fill-fl)<1e-6,'一鍵清空之後可以「復原」');}
{const T=lite(),{S,J}=T;S.mode='rain';T.loadPreset(Object.entries(T.PRESETS.rain).find(([,p])=>p.level>0)[0]);run(T,13);const l0=S.level;T.setLevel(l0+4);run(T,2.2);T.stopPour();ok(S.level>=l0&&S.level<l0+4&&Math.abs(J.waterTop-J.waterGoal)<1e-9,'水陸缸加水中途停：水位 '+l0+' → '+S.level+' cm');}
{const T=lite(),D=T.w.document;ok(D.querySelectorAll('#catList .tile .pic img').length>20&&D.querySelectorAll('[data-open]').length===D.querySelectorAll('[data-add]').length,'目錄用圖片：按圖看狀態，按 + 加入');const q=D.querySelector('#qBtn');const a=q.textContent;q.onclick();ok(q.textContent!==a&&T.w.localStorage.getItem('ecojar.q'),'畫質可以揀');}
{const T=lite(),{S}=T,D=T.w.document,q=s=>D.querySelector(s),d=q('#dlg'); // 開新瓶先設定環境
  ok(T.needSetup(),'新瓶要先設定環境');T.openSetup();ok(d.open&&q('#dlg [data-region]')&&q('#dlg [data-wx]')&&q('#dlg [data-sm]'),'設定視窗有類型、地區、天氣');
  q('#dlg [data-sm="palu"]').onclick();ok(S.mode==='rain'&&S.level>0,'揀到水陸');q('#dlg [data-sm="aqua"]').onclick();ok(S.mode==='aqua'&&!S.filled&&T.J.waterTop===null,'轉返水族：空瓶唔會自己有水');
  q('#dlg [data-region="tokyo"]').onclick();q('#dlg [data-wx="rain"]').onclick();q('#setupGo').onclick();d.dispatchEvent(new T.w.Event('close'));
  ok(S.region==='tokyo'&&S.wx==='rain'&&S.wxMode==='rain'&&S.envSet&&!T.needSetup(),'揀完有效，之後唔會再問');ok(T.cleanSnap(JSON.parse(JSON.stringify(T.snapshot()))).envSet===true,'記得已經設定過');
  q('#envBtn').onclick();ok(!q('#pane-env').hidden&&q('#pane-env [data-region="hk"]'),'之後按「環境和天氣」可以再改');q('#pane-env [data-region="hk"]').onclick();ok(S.region==='hk','改到地區');q('#envBtn').onclick();ok(!q('#pane-add').hidden,'再按一次返去目錄');
  T.loadPreset('eco');ok(!T.needSetup(),'用預設組合唔使再設定');}
{const T=lite(),{S}=T,D=T.w.document,q=s=>D.querySelector(s); // 加入同瓶內合一
  ok(!q('[data-tab="jar"]')&&!q('#pane-jar'),'冇獨立「瓶內」分頁');T.addItem('sand',null,true);q('[data-open="sand"]').onclick();ok(S.items.length===1&&q('#pane-add').classList.contains('det')&&/cm 厚/.test(q('#jarlist').textContent)&&q('#p-depth'),'按細沙圖：見到瓶內細沙嘅狀態同設定，唔會多加一份');
  q('#detBack').onclick();ok(!q('#pane-add').classList.contains('det')&&/cm 厚/.test(q('[data-card="sand"] .need').textContent),'返回目錄，圖卡都有狀態');
  q('[data-open="guppy"]').onclick();q('#detAdd').onclick();q('#detAdd').onclick();ok(D.querySelectorAll('#jarlist [data-uid]').length===2,'詳情入面可以加，逐隻列出');D.querySelector('#jarlist [data-uid]').onclick();ok(q('#editor #p-name'),'按一隻打開設定');q('#detRm').onclick();ok(D.querySelectorAll('#jarlist [data-uid]').length===1,'可以減');q('#detBack').onclick();
  q('[data-tag="in"]').onclick();ok(D.querySelectorAll('#catList [data-card]').length===2&&/瓶內 2/.test(q('[data-tag="in"]').textContent),'「瓶內」標籤只列瓶內嘅嘢');}
{const T=lite(),D=T.w.document,P=T.w.HTMLElement.prototype; // jsdom 冇排版，畀佢一個假闊度
  Object.defineProperty(P,'clientWidth',{get:()=>300,configurable:true});P.getBoundingClientRect=function(){return this.matches('[data-tag]')?{left:100,right:150,top:0,bottom:20,width:50,height:20}:{left:0,right:300,top:0,bottom:20,width:300,height:20};};
  D.querySelector('#tagRow').scrollLeft=120;[...D.querySelectorAll('[data-tag]')].pop().click();const a=D.querySelector('#tagRow');T.showTab('env');T.showTab('add');ok(a.scrollLeft===120&&a.querySelector('[aria-pressed="true"]')===a.lastElementChild,'揀標籤：標籤列留喺原位，唔會跳返開頭');}
{const T=lite(),{S}=T,D=T.w.document,bad=[],seen={}; // 動物做緊乜
  for(const m of Object.keys(T.PRESETS))for(const k of Object.keys(T.PRESETS[m])){S.mode=m;T.loadPreset(k);run(T,14);for(let i=0;i<30;i++){run(T,1);for(const it of S.items){const d=T.doingOf(it),an=T.CAT[it.type].kind==='animal'&&it.alive;if(!!d!==an)bad.push(it.type+':'+d);if(d)(seen[it.type]=seen[it.type]||new Set()).add(d);}}}
  ok(!bad.length,'每種動物隨時都講到做緊乜，植物同石頭唔會有'+(bad.length?'：'+[...new Set(bad)].join(', '):''));
  if(process.env.SHOW)for(const k in seen)console.log('   ',k,[...seen[k]].join('、'));
  ok([...seen.guppy||[]].length>1&&[...seen.snail||[]].length>1,'做嘅嘢會變');
  S.mode='aqua';T.loadPreset('eco');run(T,14);const f=S.items.find(i=>i.alive&&T.CAT[i.type].kind==='animal');T.select(f,{clientX:0,clientY:0});ok(D.querySelector('#pop .doing').textContent===T.doingOf(f),'撳動物：彈窗寫住做緊乜');
  const ate=new Set();for(let i=0;i<3;i++)T.addItem('guppy',null,true);run(T,10);D.querySelector('#feedBtn').onclick();run(T,20,()=>S.items.forEach(i=>ate.add(T.doingOf(i))));ok(ate.has('進食中')&&ate.has('游向飼料'),'撳「立即餵食」：魚游過去，寫「進食中」');}
{const T=lite(),{S}=T,D=T.w.document,bad=[]; // 每種動物都有進食動作
  const pose=i=>{const o=[];i.g.traverse(c=>{if(c===i.g||i.agents)return;o.push(c.visible?1:0,c.position.x,c.rotation.z,c.rotation.y,c.scale.x,c.scale.y);});if(i.agents)i.agents.forEach(a=>o.push(a.mesh.rotation.z));return o.map(v=>+v.toFixed(4)).join();};
  for(const id of Object.keys(T.CAT)){const C=T.CAT[id];if(C.kind!=='animal')continue;const M=lite(),s=M.S;s.mode=C.m==='rain'?'rain':'aqua';s.water=C.w==='salt'?'salt':'fresh';if(s.mode==='aqua'){s.filled=true;M.buildJar();M.resetChem(s);}
    M.addItem(id,null,true);run(M,8);const it=s.items.find(i=>i.type===id);if(!it||!it.g){bad.push(id+'：放唔到');continue;}
    it.m.eatT=5;it.m.ate=true;const seen=new Set();run(M,4,()=>seen.add(pose(it)));const swarm=['swarm','spring'].includes(C.move);
    if(!swarm&&seen.size<10)bad.push(id+'：冇郁');if(!swarm&&!it.agents&&!it.g.userData.food)bad.push(id+'：冇食物');if(!/吃|食/.test(M.doingOf(it)))bad.push(id+'：'+M.doingOf(it));
    it.m.ate=false;it.m.eatT=0;run(M,3);const u=it.g.userData;if(u.bite&&(u.food.visible||Math.abs(u.bite.rotation.z)+Math.abs(u.bite.position.x)>1e-6||u.tongue&&u.tongue.visible))bad.push(id+'：食完冇返原位');}
  ok(!bad.length,'每種動物都有進食動作，食完返回原位'+(bad.length?' '+bad.join(', '):''));}
{const bad=[]; // 每種動物都識瞓覺：天黑（夜行動物係日頭）停低，餵食或者天光會醒，姿勢返回原位
  const C0=lite().CAT;for(const id of Object.keys(C0)){const C=C0[id];if(C.kind!=='animal')continue;const M=lite(),s=M.S,noct=M.NOCT.includes(id),go=(sec,h,each)=>{for(let t=0;t<sec;t+=.05){M.animate(.05,h);each&&each();}};
    s.mode=C.m==='rain'?'rain':'aqua';s.water=C.w==='salt'?'salt':'fresh';if(s.mode==='aqua'){s.filled=true;M.buildJar();M.resetChem(s);}
    M.addItem(id,null,true);go(5,noct?1:12);const it=s.items.find(i=>i.type===id),m=it.m,u=it.g.userData,zh=noct?12:1;
    if(m.zz)bad.push(id+'：醒住嘅時間瞓咗');let n=0;while(!m.zz&&n++<60)go(.5,zh);if(!m.zz){bad.push(id+'：唔瞓');continue;}
    go(noct?7:22,zh);if(!m.zz){bad.push(id+'：瞓唔穩');continue;}if(!/睡覺中|休息中/.test(M.doingOf(it)))bad.push(id+'：'+M.doingOf(it));
    if(u.nap&&C.move!=='eel'&&C.move!=='jelly'&&!(u.head)&&Math.abs(u.nap.rotation.x)+Math.abs(u.nap.rotation.z)+Math.abs(u.nap.position.y)+Math.abs(1-u.nap.scale.y)<.005)bad.push(id+'：冇瞓姿');
    if(it.agents&&it.agents.some(a=>{const w=a.mesh.getWorldPosition(m.p.clone());return Math.abs(w.y-M.groundY(w.x,w.z))>.03;}))bad.push(id+'：浮空');
    if(!['jelly','swarm','spring'].includes(C.move)&&!(u.zs&&u.zs.visible))bad.push(id+'：冇 Z');
    const p0=m.p.clone(),r0=it.g.rotation.y;go(2,zh);if(m.zz&&(m.p.distanceTo(p0)>.04||Math.abs(it.g.rotation.y-r0)>.3))bad.push(id+'：瞓緊仲郁 '+m.p.distanceTo(p0).toFixed(3));
    m.eatT=1;go(.1,zh);if(m.zz)bad.push(id+'：餵食唔醒');m.eatT=0;go(6,noct?1:12);
    if(m.zz||u.zs&&u.zs.visible||u.nap&&Math.abs(u.nap.rotation.x)+Math.abs(u.nap.rotation.z)+Math.abs(u.nap.position.y)>1e-6||u.eyes&&u.eyes[0].scale.y<.99)bad.push(id+'：醒咗冇返原位');}
  const M=lite(),s=M.S;s.mode='rain';M.addItem('gecko',null,true);const it=s.items.find(i=>i.type==='gecko');let air=0,top=0;for(let t=0;t<240;t+=.05){M.animate(.05,1);if(it.fx)continue;const p=it.m.p,y=p.y-M.groundY(p.x,p.z);top=Math.max(top,y);if(y>.05&&M.edgeFrac(p)<.8)air++;}if(air||top<.1)bad.push('睫角守宮浮空 '+air+'、最高 '+top.toFixed(2));
  ok(!bad.length,'每種動物都有睡覺動作，餵食或轉日夜會醒，姿勢返回原位'+(bad.length?' '+bad.join(', '):''));}
{const bad=[]; // 求偶、懷孕、生 BB
  for(const id of ['guppy','medaka','minnow','shrimp','snail','seahorse','frog']){const M=lite(),s=M.S,go=(sec,each)=>{for(let t=0;t<sec;t+=.05){M.animate(.05,12);each&&each();}};
    s.mode=id==='frog'?'rain':'aqua';s.water=id==='seahorse'?'salt':'fresh';s.V=20;if(s.mode==='aqua'){s.filled=true;s.V=20;}M.buildJar();M.resetChem(s);
    M.addItem(id,null,true);M.addItem(id,null,true);go(9);const [x,y]=s.items.filter(i=>i.type===id),cs=id==='seahorse'?'♂':'♀',mom=M.sexOf(x)===cs?x:y,dad=mom===x?y:x;if(M.sexOf(x)===M.sexOf(y))bad.push(id+'：同一性別');
    M.court(mom,dad);const said=new Set();let heart=0,dance=0;go(41,()=>{said.add(M.doingOf(mom));if(mom.g.userData.hs&&mom.g.userData.hs.visible)heart++;if(mom.m.cd>0||dad.m.cd>0)dance++;});
    if(!said.has('求偶中')||!heart||!dance)bad.push(id+'：冇求偶 '+[...said].join('、'));if(mom.m.cw||dad.m.cw)bad.push(id+'：求偶唔會完');
    mom.preg=24;go(2);if(!(mom.g.userData.nap.scale.z>1.2))bad.push(id+'：個肚冇脹');mom.preg=0;const n0=s.items.length;M.birth(s,mom);const kids=s.items.slice(n0);
    if(!kids.length||kids.some(k=>k.life!==0||k.fx||Math.hypot(k.m.p.x-mom.m.p.x,k.m.p.z-mom.m.p.z)>.2))bad.push(id+'：BB 唔喺媽媽身邊');
    go(.4);if(!/生 BB 中|產卵中/.test(M.doingOf(mom))||!/剛出生|孵化中/.test(M.doingOf(kids[0])))bad.push(id+'：'+M.doingOf(mom)+'／'+M.doingOf(kids[0]));
    go(8);if(kids.some(k=>k.m.born!=null||k.g.userData.egg||Math.abs(k.g.scale.x-.45)>.05||!k.g.userData.nap.visible))bad.push(id+'：BB 未正常出世');}
  ok(!bad.length,'求偶、懷孕、生 BB：由求偶到 BB 出世都有動畫'+(bad.length?' '+bad.join(', '):''));}
{const T=lite(),{S}=T,D=T.w.document;S.mode='aqua';T.loadPreset('eco');S.V=20;T.buildJar();T.addItem('guppy',null,true);run(T,14);const it=S.items.find(i=>i.type==='guppy'),Y=T.LIFE.guppy; // 生老病死
  const col=()=>{let c;it.g.userData.inner.traverse(o=>{if(!c&&o.material&&o.material.color)c=o.material.color.getHex();});return c;},c0=col();
  T.select(it,{clientX:0,clientY:0});ok(/歲數/.test(D.querySelector('#pop').textContent)&&/日 · 青年/.test(D.querySelector('#pop').textContent),'彈窗寫住歲數同階段');
  it.ill=1;T.updatePop();run(T,2);const sick=col(),b=D.querySelector('#popCure');ok(b&&sick!==c0&&T.doingOf(it)!=='','生病：褪色，彈窗有「治療」');b.onclick();run(T,1);ok(!it.ill&&!D.querySelector('#popCure')&&col()===c0,'治療之後還原');
  it.life=Y*.8;run(T,1);ok(/老年/.test(T.ageText(it))&&col()!==c0,'老年會變灰');
  let ds=[];for(let k=0;k<60;k++){const st=T.trialState(null);st.items=st.items.filter(i=>i.type==='guppy');const g=st.items[0];g.life=Y*.7;g.health=1;let h=0;while(g.alive&&h++<24*Y){g.satiety=1;g.stress='';T.lifeStep(st);if(g.alive)g.health=Math.min(1,g.health+.004);}ds.push(g.life/Y);if(g.why!=='old')ds.push(-1);}
  ok(Math.min(...ds)>=.85&&Math.max(...ds)<1.4,'年老自然離世：壽命 '+Math.min(...ds).toFixed(2)+'–'+Math.max(...ds).toFixed(2)+' 倍');
  S.real=true;const st=T.trialState(null);st.items.forEach(i=>i.life=9999);for(let h=0;h<500;h++)T.lifeStep(st);ok(!st.deaths.length,'真實嘅瓶唔會老死');}
{const T=lite(),{S}=T,D=T.w.document;S.filled=true;T.buildJar();T.resetChem(S);T.addItem('guppy',null,true);run(T,8);const it=S.items.find(i=>i.type==='guppy');T.select(it,{clientX:0,clientY:0});
  const dot=()=>D.querySelector('#pop .ed-head .dot').style.background,seen=new Set();let same=true;for(let i=0;i<T.VARIANTS.guppy.length;i++){D.querySelectorAll('#pop [data-var]')[i].onclick();seen.add(dot());same=same&&T.dotBg(it).includes(T.VARIANTS.guppy[i].f.toString(16).padStart(6,'0'));}
  const flat=Object.entries(T.VARIANTS).filter(([k,V])=>new Set(V.map((v,i)=>T.dotBg({type:k,params:{v:i}}))).size<V.length).map(x=>x[0]);
  ok(same&&seen.size===T.VARIANTS.guppy.length&&!flat.length,'名字前面嘅色點跟住每隻自己嘅顏色，換色即刻變'+(flat.length?' '+flat:''));
  const c=lite();c.S.filled=true;c.buildJar();c.resetChem(c.S);c.addItem('crab',null,true);run(c,8);const k=c.S.items.find(i=>i.type==='crab');k.m.eatT=5;run(c,.5);const y=k.g.rotation.y;run(c,1);ok(Math.abs(k.g.rotation.y-y)<.01,'蟹停低唔會原地轉');}
{const T=lite(),S=T.S,b=()=>T.w.document.querySelector('#waterBtn').onclick();S.mode='aqua';T.loadPreset('eco');b();const kept=S.filled;b();ok(kept&&!S.filled,'有動物時抽水要撳兩下');}
{const T=lite();T.w.matchMedia=q=>({matches:/reduced-motion/.test(q),addEventListener(){}});T.fillWater(true);T.addItem('stone',null,true);ok(T.J.waterTop===T.J.waterGoal&&!T.fxBusy(),'系統設定咗減少動態：即刻到位');}
{const T=lite();let calls=0;T.w.Storage.prototype.setItem=()=>{calls++;throw new Error('full');};T.addItem('sand',null,false);
  setTimeout(()=>{ok(calls>0&&/無法儲存/.test(T.w.document.querySelector('#toast').textContent),'儲存失敗會講聲');console.log(fails?`\n✗ ${fails} 項失敗\n`:'\n✓ 全部通過\n');process.exit(fails?1:0);},700);}
