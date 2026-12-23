/* ================= 開始 ================= */
resize(); // 先知道畫面闊窄，鏡頭先擺得啱
if(!load()){
  // 新玩家：由一個未注水嘅空瓶開始，自己一步步砌
  const p=PRESETS.aqua.zero;Object.assign(S,{mode:'aqua',V:p.V,shape:p.shape,sealed:p.sealed,light:p.light,feed:p.feed,filled:false});
  buildJar({keepChem:true});resetChem(S);
}
renderAll();resize();fitOverlays();
if(saveBroken)openDlg(`<h4>${L('上次的存檔讀不到','Your last save could not be read')}</h4><p>${L('存檔資料已損壞，所以先開了一個新瓶。舊資料已在這個瀏覽器保留了備份，其他設定不受影響。','The saved data is damaged, so a new jar was opened. The old data is kept as a backup in this browser; other settings are not affected.')}</p><div class="acts"><button class="btn primary" data-close>${L('知道了','OK')}</button></div>`);
{const shared=location.hash.startsWith('#s=');checkShareLink();const tour1=()=>{if(pref.get('ecojar.tour')!=='1')setTimeout(startTour,300);};
  if(!shared&&!saveBroken)setTimeout(()=>needSetup()?openSetup(tour1):tour1(),400);} // 新瓶先設定環境；第一次嚟再行新手教學
let last=performance.now(),acc=0,lastUI=0,lastBal=0,lastSave=0,lastOv=0;
const editing=()=>{const a=document.activeElement;return a&&a.closest&&a.closest('#editor,#catBar,#pane-env,#pane-ana')&&['INPUT','SELECT'].includes(a.tagName);};
/* 撳緊掣嗰刻唔好重畫清單：mousedown 同 mouseup 之間換走粒掣，瀏覽器就唔會送出 click */
let pressing=false;
document.addEventListener('pointerdown',e=>{pressing=!!e.target.closest('button');},true);
for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,()=>{pressing=false;},true);
addEventListener('blur',()=>{pressing=false;});
function frame(t){
  const raw=(t-last)/1000,dt=Math.min(.1,Math.max(0,raw));last=t;qTick(raw);thumbTick(); // 倒緊水嗰陣時間暫停，生物唔會因為未夠水而死
  if(S.running&&!WV.on){acc+=dt*S.speed;let n=0;while(acc>=1&&n<60){step(S);acc-=1;n++;}}
  animate(dt,S.hour+(S.running?acc:0));
  renderer.render(scene,camera);
  if(!pressing&&t-lastUI>250){lastUI=t;renderMeters();fitOverlays();pourUi();
    if(dirtyList&&!editing()){renderJarList();updateCatCounts();if(S.sel&&!S.items.includes(S.sel)){S.sel=null;}renderOvR();}else updateJarLive();
    if(popIt)updatePop();
    if(ovOpen.L&&t-lastBal>2500&&!document.activeElement?.closest?.('#pane-bal')&&!($('#repBox')&&$('#repBox').matches(':hover'))){lastBal=t;renderBalance();}}
  if(!pressing&&t-lastOv>1000){lastOv=t;playTick();renderOvL();if(!dirtyList)renderOvR();if(issueOpen)renderIssuePop();}
  if(t-lastSave>15000){lastSave=t;save();}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
