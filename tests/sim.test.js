/* 自動測試：用 jsdom（假瀏覽器）+ 真 three.js 行成個網頁嘅程式，唔使開瀏覽器。
   用法：npm test      （會先 build，再行呢個檔）
   測試：
   1. 每個預設（失衡示範、由零開始除外）模擬 6 日同 30 日，冇動物死 —— CLAUDE.md 嘅規矩
   2. 一鍵平衡唔會令預設變差，亦唔會出錯
   3. 雜亂嘅缸：一鍵平衡之後，搬走保唔住嘅動物，兩個瓶都要撐到 6 日
   4. 肚餓嘅動物餵咗食會回復
   5. 玩法：時間旅行預覽、挑戰完成同失敗、成就、收藏、真實缸唔快轉
   6. 分享連結：壓縮再解壓，內容一樣
   7. 惡意分享連結、壞存檔、清空、挑戰／收藏捷徑、長期食物、撳掣時唔重畫 */
const {boot,makeSetup,runDays}=require('./harness.js');

const RUNS=+process.env.RUNS||5,RUNS30=+process.env.RUNS30||3;
let fails=0;const ok=(cond,msg)=>{console.log((cond?'  ✓ ':'  ✗ ')+msg);if(!cond)fails++;};

const T=boot(),S=T.S,CAT=T.CAT;
const animalDeaths=st=>st.deaths.filter(d=>CAT[d.type].kind==='animal');
const setup=makeSetup(T);
const run6=()=>runDays(T,6).dead;

console.log(`\n1. 預設撐到 6 日（每個行 ${RUNS} 次）`);
for(const mode of Object.keys(T.PRESETS))for(const key of Object.keys(T.PRESETS[mode])){
  if(key==='bad'||key==='zero')continue;
  setup(mode,key);let worst=[];
  for(let r=0;r<RUNS;r++){const d=run6();if(d.length>worst.length)worst=d;}
  ok(!worst.length,`${mode}.${key}`+(worst.length?` 死咗：${worst.map(d=>d.type+'('+d.why+')').join(', ')}`:''));
}

console.log(`\n1b. 預設撐到 30 日（每個行 ${RUNS30} 次）`);
for(const mode of Object.keys(T.PRESETS))for(const key of Object.keys(T.PRESETS[mode])){
  if(key==='bad'||key==='zero')continue;
  setup(mode,key);let worst=[],day=0;
  for(let r=0;r<RUNS30;r++){const st=T.trialState(null);let first=null;for(let h=0;h<30*24;h++){T.step(st);if(first==null&&st.deaths.some(d=>CAT[d.type].kind==='animal'))first=Math.floor(h/24)+1;}
    const d=animalDeaths(st);if(d.length>worst.length){worst=d;day=first;}}
  ok(!worst.length,`${mode}.${key}`+(worst.length?` 第 ${day} 日開始死：${[...new Set(worst.map(d=>d.type+'('+d.why+')'))].join(', ')}`:''));
}

{const bad=[];for(const [m,k,t] of [['aqua','shrimp','shrimp'],['aqua','medaka','medaka'],['aqua','stream','minnow']]){setup(m,k);const st=T.trialState(null);for(let h=0;h<150*24;h++)T.step(st);const n=st.items.filter(i=>i.alive&&i.type===t).length;if(n<2)bad.push(k+' 剩 '+n);if(!st.deaths.some(d=>d.why==='old'))bad.push(k+' 冇老死');}
  ok(!bad.length,'150 日：老一代離世，下一代接得上，唔會絕種'+(bad.length?' '+bad.join(', '):''));}

{const bad=[];for(let r=0;r<3;r++){setup('aqua','eco');const st=T.S,all=new Set(st.items);st.speed=24;for(let h=0;h<365*24;h++){T.step(st);st.items.forEach(i=>all.add(i));} // 行真瓶，天氣先會變（試算固定多雲，試唔到連日陰天）
    const n=st.items.filter(i=>i.alive&&i.type==='shrimp').length,w=[...new Set([...all].filter(i=>!i.alive&&i.why!=='old').map(i=>i.type+'('+i.why+')'))];if(n<2||w.length)bad.push('蝦剩 '+n+' '+w.join('、'));}
  ok(!bad.length,'密封生態瓶撐到一年：水草冇死，蝦一代接一代'+(bad.length?' '+bad.join('; '):''));}

console.log('\n2. 一鍵平衡唔會令預設變差');
for(const [mode,key] of [['aqua','eco'],['aqua','tank'],['aqua','bad'],['rain','palu'],['rain','forest']]){
  setup(mode,key);let err=null;try{T.autoBalance();}catch(e){err=e;}
  ok(!err&&S.report&&!S.report.afterDead.length||key==='bad'&&!err,`${mode}.${key}`+(err?` 出錯：${err.message}`:S.report.afterDead.length?` 仍然會死：${S.report.afterDead.join('、')}`:''));
}

console.log('\n2b. 新手任務');
ok(T.PLAY.task.i===0&&!!T.lockOf('feature','build')&&!!T.lockOf('feature','jar2'),'新玩家：自己砌缸同瓶 2 鎖住');
setup('aqua','eco');T.playTick();ok(T.PLAY.task.i===1&&!T.lockOf('feature','build'),'任務 1（砌第一個瓶）完成：自己砌缸解鎖');
T.playTick();for(let h=0;h<26;h++)T.step(S);T.playTick();ok(T.PLAY.task.i===2&&!T.lockOf('feature','jar2'),'任務 2（平安過 1 日）完成：瓶 2 解鎖');
T.taskFlag('feed');T.taskFlag('bal');T.taskFlag('fast');T.playTick();ok(T.PLAY.task.i===3&&!T.lockOf('feature','jar3'),'任務 3 完成：瓶 3 解鎖');
for(const k in T.PLAY.col)delete T.PLAY.col[k];for(const k in T.PLAY.ach)delete T.PLAY.ach[k]; // 還原收藏同成就，等後面「新玩家」測試準確

console.log('\n3. 雜亂嘅水陸缸：一鍵平衡 + 搬走保唔住嘅');
S.jars=[null,null,null];S.cur=0;
setup('rain','palu',[['daphnia',1],['crab',1],['minnow',1],['medaka',1],['newt',2],['snail',1],['gecko',1],['frog',2],['betta',1]]);
S.sealed=false;T.autoBalance();
const doomed=(S.report.doomed||[]).length;
if(doomed){T.moveDoomed();ok(S.jars.some((j,i)=>i!==S.cur&&j&&j.items.length),`搬咗 ${doomed} 隻去另一個瓶`);}
T.autoBalance();let d1=run6();ok(!d1.length,'原本個瓶撐到 6 日'+(d1.length?`：${d1.map(d=>d.type).join(', ')}`:''));
const other=S.jars.findIndex((j,i)=>i!==S.cur&&j&&j.items.length);
if(other>=0){T.switchJar(other);T.autoBalance();const d2=run6();ok(!d2.length,'分出嚟個瓶撐到 6 日'+(d2.length?`：${d2.map(d=>d.type).join(', ')}`:''));}

console.log('\n4. 肚餓嘅動物餵咗食會回復');
setup('aqua','betta');{const st=T.trialState(null),b=st.items.find(i=>i.type==='betta');b.satiety=0;st.feed=1.5;st.c.flake+=1;for(let h=0;h<48;h++)T.step(st);
  ok(b.satiety>.5,`鬥魚飽肚度由 0 回到 ${Math.round(b.satiety*100)}%`);}

console.log('\n5. 玩法：時間旅行、挑戰、成就、收藏');
setup('aqua','eco');
ok(!!T.lockOf('type','seahorse')&&!!T.presetLock('aqua','sea',T.PRESETS.aqua.sea)&&!T.presetLock('aqua','eco',T.PRESETS.aqua.eco),'新玩家：海馬同海馬缸鎖住，密封生態瓶開放');
ok(Object.entries(T.PRESETS.aqua).filter(([k,p])=>!T.presetLock('aqua',k,p)).length===4&&!!T.lockOf('feature','rain')&&!!T.lockOf('feature','palu'),'新玩家：只開 3 個預設（加由零開始），雨林同水陸鎖住');
{const n=S.items.length;T.addFromCatalog('seahorse');ok(S.items.length===n,'鎖住嘅生物加唔到');}
{S.real=true;const free=!T.lockOf('type','seahorse')&&!T.lockOf('feature','rain')&&!T.lockOf('feature','salt');const c0=Object.keys(T.PLAY.col).length;S.items.push(...[]);T.startChal('tiny');const noChal=!S.chal;S.real=false;ok(free&&noChal,'真實嘅瓶：所有生物同模式都用得，但唔可以做挑戰');}
{const R=T.travelPreview(30);ok(R.length===31&&R[30].day===S.day+30,`預覽 30 日（第 ${R[0].day} → ${R[30].day} 日），動物 ${Object.entries(R[30].counts).filter(([t])=>CAT[t].kind==='animal').reduce((a,[,n])=>a+n,0)} 隻`);
  ok(S.day===1&&S.hour===6,'預覽冇改到個瓶');}
T.startChal('sealed7');ok(S.chal&&S.chal.id==='sealed7','密封瓶可以開始「密封一星期」');
{const d0=S.day;T.fastForward(7);ok(S.day===d0,'新玩家未解鎖快轉');}
for(let h=0;h<7*24;h++){T.step(S);if(h%24===23)T.playTick();}T.playTick();
ok(!S.chal&&!!T.PLAY.ach.ch_sealed7,`快轉 7 日後完成挑戰（而家第 ${S.day} 日）`);
ok(!!T.PLAY.ach.ch1,'解鎖「挑戰者」成就');
ok(!T.lockOf('feature','rain')&&!!T.lockOf('feature','salt'),'完成 1 個挑戰：雨林解鎖，海水仲鎖住');
ok(T.$('#celDlg').open,'解鎖時彈出恭喜視窗');
ok(!!T.PLAY.col.shrimp&&!!T.PLAY.col.hornwort,`收藏咗 ${Object.keys(T.PLAY.col).length} 種生物`);
ok(!!T.PLAY.ach.week,'解鎖「平安一星期」');
{const d0=S.day;T.fastForward(2);ok(S.day===d0+2,'平安一星期之後可以快轉');}
ok(!T.lockOf('feature','palu'),'平安一星期：水陸解鎖');
T.setUnlockAll(true);ok(!T.lockOf('type','leopard')&&!T.lockOf('feature','salt'),'隱藏開關：全部解鎖');T.setUnlockAll(false);ok(!!T.lockOf('type','leopard'),'關返全部解鎖');
T.startChal('sealed7');S.sealed=false;T.playTick();ok(!S.chal,'途中打開瓶口，挑戰會失敗');
setup('rain','palu');S.chal=null;T.startChal('sealed7');ok(!S.chal,'唔啱條件（雨林）唔會開始');
S.real=true;const d0=S.day;T.fastForward(2);ok(S.day===d0,'真實嘅瓶唔可以快轉');S.real=false;
{let err=null;try{T.renderPlay();}catch(e){err=e;}ok(!err,'「玩法」分頁畫得出'+(err?`：${err.message}`:''));}

const zlib=require('zlib'),wait=ms=>new Promise(r=>setTimeout(r,ms));
const link=o=>'#s='+zlib.deflateRawSync(JSON.stringify(o)).toString('base64url');
const days=(T,n)=>{for(let h=0;h<n*24;h++){T.step(T.S);if(T.S.hour===0)T.playTick();}};
async function regressions(){
  console.log('\n7. 惡意分享連結');
  {const E='<img src=x class=pwn>',o=T.snapshot();
    const evil=Object.assign({},o,{V:E,light:E,feed:E,level:E,mist:E,wc:E,day:E,hour:E,hillH:E,name:E,shape:E,mat:'constructor',mode:'__proto__',water:E,wx:'toString',region:'custom',wxMode:E,
      customRegion:{name:E,t:E,sw:E,hum:E,light:E,rain:E,fog:E,snow:E},c:{T:E,O2:E,NH3:null},log:[{t:[E,E],c:E,d:E,h:E}],terra:{n:9e9,h:E,m:E},
      items:[...o.items.map(i=>Object.assign({},i,{name:E,n:E,health:E,satiety:E,age:E,rx:E,params:Object.fromEntries(Object.keys(i.params).map(k=>[k,E]))})),{type:'constructor',params:{}},{type:'shrimp'},null]});
    const U=boot(link(evil));await wait(300);const D=U.w.document,go=D.querySelector('#cpyGo');
    ok(!!go&&!D.querySelector('.pwn'),'匯入視窗冇俾人注入');
    if(go){go.onclick();U.S.sel=U.S.items.find(i=>i.type==='shrimp');for(const t of ['add','jar','env','ana','play'])U.showTab(t);U.renderBalance();for(let h=0;h<30;h++)U.step(U.S);U.renderBalance();U.renderOvR();}
    ok(!D.querySelector('.pwn')&&Number.isFinite(U.S.V)&&Object.values(U.S.c).every(Number.isFinite),'複製之後全部分頁都冇注入，數值正常');
    ok(U.S.items.length>0&&U.S.items.every(i=>i.type!=='constructor'),'唔存在嘅生物會剔走');}
  {let bad=[];for(const m in T.PRESETS)for(const k in T.PRESETS[m]){setup(m,k);const a=T.snapshot(),b=T.cleanSnap&&T.cleanSnap(JSON.parse(JSON.stringify(a)));if(JSON.stringify(a.items)!==JSON.stringify(b&&b.items)||['V','light','feed','level','region','water','mat','shape'].some(x=>a[x]!==b[x]))bad.push(m+'.'+k);}
    ok(!bad.length,'正常嘅瓶過濾之後完全一樣'+(bad.length?'：'+bad.join(', '):''));}

  console.log('\n8. 壞存檔');
  {setup('aqua','eco');const good=T.snapshot(),broken=Object.assign({},good,{terra:{n:24},items:[{type:'shrimp',params:null},null,...good.items]});
    let U,err=null;try{U=boot('',{[T.KEY]:JSON.stringify({cur:0,jars:[broken,good,null]})});}catch(e){err=e;}
    ok(!err&&U.S.items.length>=good.items.length&&U.S.jars[1]&&U.S.jars[1].items.length===good.items.length,'部分壞咗：照樣開到，好嘅資料同其他瓶都保留'+(err?'：'+err.message:''));
    for(const raw of ['{"cur":0,"jars":[{"mo','{"cur":0}','5']){err=null;try{U=boot('',{[T.KEY]:raw});}catch(e){err=e;}
      ok(!err&&U.w.localStorage.getItem(T.KEY+'.bad')===raw&&!!U.w.document.querySelector('#dlg').textContent.trim(),'讀唔到嘅存檔：開到新瓶、舊資料有備份、有講明'+(err?'：'+err.message:''));}}

  console.log('\n9. 清空、挑戰、成就、收藏');
  {const U=boot(),s=U.S;s.deathN=3;U.emptyJar();ok(s.deathN===0,'清空之後死亡紀錄歸零');}
  {const U=boot(),s=U.S;makeSetup(U)('aqua','eco');U.startChal('sealed7');s.items=s.items.filter(i=>CAT[i.type].kind!=='animal');U.playTick();ok(!s.chal&&!U.PLAY.ach.ch_sealed7,'途中移走動物，挑戰失敗');}
  {const U=boot(),s=U.S;makeSetup(U)('aqua','shrimp');s.V=8;s.items=s.items.filter(i=>i.type!=='shrimp');for(let i=0;i<4;i++)U.addItem('shrimp',null,true);U.startChal('shrimp15');const on=!!s.chal;for(let i=0;i<9;i++)U.addItem('shrimp',null,true);U.playTick();ok(on&&!U.PLAY.ach.ch_shrimp15&&!s.chal,'「蝦丁興旺」自己加蝦唔算');}
  {const U=boot(),s=U.S;makeSetup(U)('aqua','eco');s.items=[];days(U,8);U.addItem('snail',null,true);U.addItem('snail',null,true);days(U,1);ok(!U.PLAY.ach.week,'空瓶放 8 日先加動物，冇「平安一星期」');days(U,7);ok(!!U.PLAY.ach.week||s.deathN>0,'動物真係住滿 7 日先有');}
  {const U=boot(),s=U.S;makeSetup(U)('aqua','eco');days(U,3);for(const k in U.PLAY.col)delete U.PLAY.col[k];U.loadPreset('tank');U.playTick();ok(!Object.keys(U.PLAY.col).length,'載入預設唔會即刻收藏');days(U,1);ok(Object.keys(U.PLAY.col).length>0,'過咗一晚先收藏');}
  {setup('aqua','eco');days(T,3);const back=JSON.parse(JSON.stringify(T.snapshot())),U=boot(link(back));await wait(300);const g=U.w.document.querySelector('#cpyGo');g&&g.onclick();U.playTick();days(U,1);ok(!U.PLAY.ach.week,'朋友分享嘅舊瓶唔會即刻有「平安一星期」');}

  console.log('\n10. 長期食物：45 日冇動物餓死，左欄同一鍵平衡一致');
  for(const mode of Object.keys(T.PRESETS))for(const key of Object.keys(T.PRESETS[mode])){if(key==='bad'||key==='zero')continue;setup(mode,key);
    const red0=T.budgets().filter(b=>b.cls==='bad').length; // 一載入，未有藻類紀錄
    const st=T.trialState(null);let low=0,n=0;for(let h=0;h<45*24;h++){T.step(st);if(h>=30*24){for(const i of st.items)if(i.alive&&CAT[i.type].kind==='animal'){n++;if(i.satiety<=.05)low++;}}}
    const dead=animalDeaths(st).length;for(let h=0;h<48;h++)T.step(S);const red=T.budgets().filter(b=>b.cls==='bad').length;
    ok(!dead&&low/n<.1&&!red&&!red0,mode+'.'+key+' 死 '+dead+'、長期空肚 '+Math.round(low/n*100)+'%、紅色 '+red0+'／'+red);}
  // 反過來：真係唔夠食嘅設定一定要出警告（唔可以靠放寬警告過關）
  for(const [key,feed,more] of [['shrimp',0],['sea',2],['moon',1],['betta',.5],['jelly',1],['eco',0,7]]){setup('aqua',key);S.feed=feed;for(let i=0;i<(more||0);i++)T.addItem('shrimp',null,true);
    ok(T.budgets().some(b=>b.cls==='bad'),'aqua.'+key+' 餵 '+feed+' 份'+(more?'再加 '+more+' 隻蝦':'')+'：有紅色警告');}

  console.log('\n11. 手機版：面板、彈窗、造景唔會互相遮住');
  {const U=boot('',{},true),D=U.w.document,cls=D.body.classList,q=s=>D.querySelector(s);makeSetup(U)('aqua','eco');
    U.showTab('add');ok(cls.contains('sheet-open'),'揀分頁會拉起面板');
    q('#status').onclick();ok(!cls.contains('sheet-open')&&!q('#issuePop').hidden,'開問題視窗會收起面板');
    U.showTab('env');ok(cls.contains('sheet-open')&&q('#issuePop').hidden,'拉起面板會收起問題視窗');
    U.openBal();ok(!cls.contains('sheet-open')&&!q('#ovL').hidden,'開平衡分析會收起面板');
    U.showTab('jar');U.select(U.S.items.find(i=>i.type==='shrimp'),null,q('#edgeR'));ok(!cls.contains('sheet-open')&&!q('#pop').hidden,'開生物視窗會收起面板');
    U.showTab('add');ok(q('#pop').hidden,'拉起面板會收起生物視窗');
    U.enterBuild();ok(!cls.contains('sheet-open')&&cls.contains('building'),'造景時收起面板同其他掣');
    U.exitBuild();ok(!cls.contains('building'),'完成造景後掣返晒嚟');}

  console.log('\n12. 撳緊掣嗰刻唔重畫');
  {const U=boot(),D=U.w.document;makeSetup(U)('aqua','eco');U.renderOvR();const r=D.querySelector('#ovR [data-u]');
    ok(!!r,'右欄有清單');if(r){r.focus();const u=r.dataset.u;U.renderOvR();ok(D.activeElement.dataset&&D.activeElement.dataset.u===u,'重畫之後鍵盤焦點仲喺同一行');
      r.isConnected;const x=D.querySelector('#ovR [data-u]');x.dispatchEvent(new U.w.Event('pointerdown',{bubbles:true}));U.frame&&U.frame(5000);ok(!!U.frame&&x.isConnected,'撳住嗰陣行唔會換走');
      x.dispatchEvent(new U.w.Event('pointerup',{bubbles:true}));U.frame&&U.frame(10000);ok(!!U.frame&&!x.isConnected,'放手之後照常更新');}}
}

(async()=>{
  console.log('\n6. 分享連結');
  setup('aqua','shrimp');S.jarName='測試瓶';
  const packed=await T.packJar(),back=await T.unpackJar(packed);
  ok(/^[\w-]+$/.test(packed),`連結只用網址安全字元（長度 ${packed.length}）`);
  ok(back.name==='測試瓶'&&back.items.length===T.snapshot().items.length&&back.real===false,'解返出嚟同原本一樣，而且唔當真實缸');
  await regressions();
  console.log(fails?`\n✗ ${fails} 項失敗\n`:'\n✓ 全部通過\n');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
