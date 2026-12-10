(() => {
  'use strict';
  const C=window.NothingCore,$=s=>document.querySelector(s);
  const world=$('#world'),panel=$('#panel'),detail=$('#detail');
  const developmentMode=window.NothingConfig?.developmentMode===true;
  let lastActivity=performance.now(),hiddenAt=null,activePanel='',currentDetail=null,statusTimer;
  const activeToasts=[];
  const pendingToasts=new Map();let toastPump,clearingToasts=false,audio=null,lastTone=-Infinity,archiveQuery='',readEnd=false;
  let currentFilter='all',runVersion=0;
  let storage;try{storage=window.localStorage;}catch{}
  let online=null,gameplay=null;
  const engine=C.createEngine({storage,onUnlock:a=>{online?.enqueue(a.id,engine.state.unlocked[a.id]);queueToast(a);playTone();updateWorld();},onSaveError:()=>message('この環境では記録を保存できません。ページを閉じると進捗が失われます。',10000)});
  function playTone(){if(!engine.state.preferences.sound||performance.now()-lastTone<140)return;try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;audio??=new Context();audio.resume()?.catch(()=>{});const oscillator=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;oscillator.type='sine';oscillator.frequency.setValueAtTime(220,t);gain.gain.setValueAtTime(.018,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.09);oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(t);oscillator.stop(t+.1);lastTone=performance.now();}catch{}}
  function emit(type){return engine.dispatch({type});}
  function message(text,ms=4000){$('#status').textContent=text;clearTimeout(statusTimer);statusTimer=setTimeout(()=>$('#status').textContent='',ms);}
  const isReduced=()=>engine.state.settings.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  let immersiveFallback=false,fullscreenBusy=false;
  const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
  function syncFullscreen(){
    const native=!!fullscreenElement(),active=native||immersiveFallback;
    const label=fullscreenBusy?'切り替え中…':native?'全画面を解除':immersiveFallback?'没入表示を解除':'全画面にする';
    document.body.classList.toggle('immersive',active);
    for(const button of document.querySelectorAll('[data-fullscreen]')){
      button.disabled=fullscreenBusy;button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',label);button.setAttribute('title',label);
      if(button.dataset.fullscreen!=='icon')button.textContent=label;
    }
  }
  async function toggleFullscreen(){
    if(fullscreenBusy)return;
    const version=runVersion;
    fullscreenBusy=true;syncFullscreen();
    const wasNative=!!fullscreenElement();
    try{
      if(wasNative){
        const exit=document.exitFullscreen||document.webkitExitFullscreen;
        if(!exit)throw Error('exit unsupported');
        await exit.call(document);immersiveFallback=false;
      }else if(immersiveFallback){
        immersiveFallback=false;
      }else{
        if(panel.open)panel.close();
        const root=document.documentElement;
        const request=typeof root.requestFullscreen==='function'?(document.fullscreenEnabled===false?null:root.requestFullscreen):(document.webkitFullscreenEnabled===false?null:root.webkitRequestFullscreen);
        if(request){await request.call(root);}else{immersiveFallback=true;}
        if(version===runVersion)emit('fullscreen');
        if(immersiveFallback)message('没入表示に切り替えました。',7000);
      }
    }catch{
      if(wasNative){message('全画面を解除できませんでした。ブラウザの解除操作をお使いください。');}
      else{immersiveFallback=true;if(version===runVersion)emit('fullscreen');message('全画面に切り替えられないため、没入表示で続けます。',6000);}
    }finally{
      fullscreenBusy=false;syncFullscreen();updateViewport();$('#fullscreen-toggle').focus();
    }
  }
  function fullscreenChanged(){immersiveFallback=false;syncFullscreen();updateViewport();}
  document.addEventListener('fullscreenchange',fullscreenChanged);
  document.addEventListener('webkitfullscreenchange',fullscreenChanged);
  $('#fullscreen-toggle').onclick=toggleFullscreen;
  syncFullscreen();
  function updateWorld(){
    const s=engine.summary(),st=engine.state.settings;
    document.body.classList.toggle('reduced',st.reduceMotion);
    // Refresh live totals after actions such as copying/saving, without stealing focus.
    if(activePanel==='results'){
      const card=$('.result-card');
      if(card){card.querySelector('.result-score').innerHTML=`${String(s.count).padStart(2,'0')} <small>/ ${s.total}</small>`;card.querySelector('.result-rank').textContent=s.title;const values=card.querySelectorAll('dd');[`${s.percent}%`,String(s.remaining)].forEach((v,i)=>values[i].textContent=v);card.querySelector('.result-rare span').textContent=s.rarest?s.rarest.name+' · '+s.rarest.rarityName:'まだ、何も。';}
    }
    if(activePanel==='achievements'){
      const number=$('.archive-number'),bar=$('.progress-track span');if(number)number.innerHTML=`${s.count} <small>/ ${s.total}</small>`;if(bar)bar.style.width=s.percent+'%';
    }
  }
  function pumpToasts(){if(clearingToasts||activeToasts.length||!pendingToasts.size)return;const [id,item]=pendingToasts.entries().next().value;pendingToasts.delete(id);queueToast(item.a,item.replay);}
  function clearToasts(discard=false){clearingToasts=true;clearTimeout(toastPump);for(const toast of [...activeToasts])toast.remove(!discard);if(discard)pendingToasts.clear();clearingToasts=false;}
  function fitToasts(){
    const viewHeight=window.visualViewport?.height||innerHeight;const limit=innerHeight<500?2:3,available=Math.max(80,Math.min(viewHeight-(innerHeight<500?100:160),innerWidth<600?viewHeight*.5-180:Infinity));
    const newest=activeToasts.at(-1);
    function height(){const list=activeToasts.filter(t=>t.el.style.position!=='fixed');return list.reduce((n,t)=>n+t.el.getBoundingClientRect().height,0)+Math.max(0,list.length-1)*10;}
    while(activeToasts.length>limit||height()>available){const oldest=activeToasts.find(t=>t!==newest&&!t.isHeld());if(!oldest)break;oldest.remove(true);}
    const ink=gameplay?.inkRect,region=$('#toast-region');if(ink){const box=region.getBoundingClientRect(),rw=box.width,rh=height(),margin=20,positions=[{left:innerWidth-rw-margin,top:viewHeight-rh-(innerWidth<600?145:118)},{left:margin,top:margin},{left:innerWidth-rw-margin,top:margin},{left:margin,top:viewHeight-rh-(innerWidth<600?145:118)}],overlap=p=>Math.max(0,Math.min(p.left+rw,ink.right+12)-Math.max(p.left,ink.left-12))*Math.max(0,Math.min(p.top+rh,ink.bottom+12)-Math.max(p.top,ink.top-12));positions.sort((a,b)=>overlap(a)-overlap(b));region.style.left=Math.max(10,positions[0].left)+'px';region.style.top=Math.max(10,positions[0].top)+'px';region.style.right='auto';region.style.bottom='auto';}
  }
  function queueToast(a,replay=false){
    pendingToasts.delete(a.id);
    const el=document.createElement('button');
    const flee=replay||a.id==='dot'||a.id==='circle';
    el.className='toast'+(flee?' flee':'');el.setAttribute('aria-label',`実績解除！ ${a.name}。条件：${a.condition} 押したり動かしたりできます`);
    el.innerHTML=`<span class="toast-kicker">${replay?'通知の残響':'実績解除！'}</span><strong>${a.name}</strong><span class="toast-condition">条件：${a.condition}</span><span class="toast-bottom"><span>${a.rarityName}${flee?' · つかまえて':''}</span></span><span class="toast-time"></span>`;
    el.dataset.achievement=a.id;
    let x=0,y=0,down=null,moved=false,escaped=false,timer,closed=false;
    const record={el,remove,a,replay,isHeld:()=>!!down};
    function remove(park=false){if(closed)return;closed=true;clearTimeout(timer);if(park)pendingToasts.set(a.id,{a,replay});el.remove();const index=activeToasts.indexOf(record);if(index!==-1)activeToasts.splice(index,1);if(!park&&!clearingToasts&&!activeToasts.length){clearTimeout(toastPump);toastPump=setTimeout(pumpToasts,40);}}
    function schedule(){clearTimeout(timer);el.classList.remove('held');timer=setTimeout(remove,flee?20000:12000);}
    // Keep DOM and visual order identical: the newest discovery is always at the top.
    $('#toast-region').prepend(el);activeToasts.push(record);schedule();
    fitToasts();
    el.addEventListener('pointerenter',e=>{if(flee&&!escaped&&!isReduced()&&e.pointerType==='mouse'&&!down){escaped=true;y=-Math.min(55,Math.max(0,el.getBoundingClientRect().top-12));el.style.transform=`translate(${x}px,${y}px)`;}});
    el.addEventListener('pointerdown',e=>{if(e.button!==0||down)return;clearTimeout(timer);const r=el.getBoundingClientRect();x=0;y=0;down={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,width:r.width,height:r.height};moved=false;el.style.position='fixed';el.style.left=r.left+'px';el.style.top=r.top+'px';el.style.width=r.width+'px';el.style.transform='none';el.style.zIndex='2';el.style.animation='none';el.classList.add('held');el.setPointerCapture(e.pointerId);});
    el.addEventListener('pointermove',e=>{if(!down||down.id!==e.pointerId)return;const d=Math.hypot(e.clientX-down.x,e.clientY-down.y);if(d>10)moved=true;const viewport=window.visualViewport;const top=viewport?.offsetTop||0,height=viewport?.height||innerHeight;x=Math.min(innerWidth-down.left-down.width-10,Math.max(10-down.left,e.clientX-down.x));y=Math.min(top+height-down.top-down.height-10,Math.max(top+10-down.top,e.clientY-down.y));el.style.transform=`translate(${x}px,${y}px)`;if(d>=60)emit('toastDrag');});
    el.addEventListener('pointerup',e=>{if(!down||down.id!==e.pointerId)return;const wasMoved=moved;down=null;if(!wasMoved){emit('toast');if(flee)emit('catch');remove();}else schedule();});
    el.addEventListener('pointercancel',e=>{if(!down||down.id!==e.pointerId)return;down=null;schedule();});
    el.addEventListener('click',e=>{if(e.detail===0){emit('toast');if(flee)emit('catch');remove();}});
  }
  function openPanel(which){
    if(panel.open&&activePanel===which)return;
    activePanel=which;$('#panel-title').textContent={achievements:'実績',settings:'設定',results:'結果'}[which];
    if(which==='achievements')renderArchive();if(which==='settings')renderSettings();if(which==='results')renderResults();
    if(!panel.open)panel.showModal();panel.scrollTop=0;
    const event={achievements:'list',settings:'settings',results:'result'}[which];if(event)emit(event);
    // Opening a panel itself can unlock an achievement; refresh totals without resetting focus later.
    if(which==='achievements')renderArchive();if(which==='results')renderResults();
  }
  document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.open)));
  $('#close-panel').onclick=()=>panel.close();
  panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();}});
  panel.addEventListener('close',()=>{const was=activePanel;activePanel='';lastActivity=performance.now();if(was==='achievements')emit('closeArchive');});
  panel.addEventListener('scroll',()=>{if(activePanel!=='achievements')return;const distance=panel.scrollHeight-panel.clientHeight;if(distance>10&&panel.scrollTop>=distance-12){readEnd=true;emit('readBottom');}else if(readEnd&&panel.scrollTop<12){emit('readAgain');readEnd=false;}});
  $('#online-panel')?.addEventListener('close',()=>{lastActivity=performance.now();});
  $('#close-detail').onclick=()=>detail.close();
  $('#show-hint').onclick=()=>{if(currentDetail){$('#detail-hint').textContent=currentDetail.hint||currentDetail.condition;emit('viewHint');}};
  $('#favorite-achievement').onclick=()=>{if(!currentDetail)return;const favorites=new Set(engine.state.preferences.favorites);if(favorites.has(currentDetail.id))favorites.delete(currentDetail.id);else{favorites.add(currentDetail.id);emit('favorite');}engine.preference({favorites:[...favorites]});updateFavorite();};
  function updateFavorite(){const button=$('#favorite-achievement'),on=currentDetail&&engine.state.preferences.favorites.includes(currentDetail.id);button.classList.toggle('hidden',!currentDetail);button.setAttribute('aria-pressed',String(!!on));button.textContent=on?'お気に入りを解除':'お気に入りに登録';}
function renderArchive(){
  const s=engine.summary();$('#panel-content').innerHTML=`<div class="archive-top"><span class="archive-number">${s.count} <small>/ ${s.total}</small></span></div><div class="progress-track"><span style="width:${s.percent}%"></span></div>${developmentMode?'<p class="setting-note dev-note">開発用：達成方法をすべて表示</p>':''}<div class="archive-tools"><button id="archive-replay" class="button">通知を再表示</button></div><div class="filters"><select id="rarity-filter" aria-label="実績の表示"><option value="all">すべて</option><option value="unlocked">解除済み</option><option value="locked">未解除</option><option value="rare">稀有</option></select></div><div id="achievement-list"></div><div class="archive-bottom"><button id="bottom-mark" aria-label="余白の印">＿</button></div>`;
  readEnd=false;
  const tools=$('.filters');const search=document.createElement('input');search.id='archive-search';search.type='search';search.setAttribute('aria-label','実績を検索');search.placeholder='実績を検索';search.value=archiveQuery;tools.append(search);
  const order=document.createElement('select');order.id='archive-order';order.setAttribute('aria-label','実績の並び順');order.innerHTML='<option value="default">標準の順</option><option value="name">名前順</option><option value="unlocked">解除済みを先に</option><option value="favorites">お気に入りを先に</option>';order.value=engine.state.preferences.order;tools.append(order);
  search.oninput=e=>{archiveQuery=e.target.value.normalize('NFKC').trim().toLocaleLowerCase();if(archiveQuery)emit('searchArchive');drawCards();};order.onchange=e=>{engine.preference({order:e.target.value});emit('sortArchive');drawCards();};
  $('#archive-replay').onclick=replayNotification;$('#rarity-filter').value=currentFilter;
  const onlineButton=document.createElement('button');onlineButton.id='archive-online';onlineButton.className='button';onlineButton.textContent='オンライン記録';onlineButton.onclick=()=>online?.open('stats');$('.archive-tools').append(onlineButton);
  $('#rarity-filter').onchange=e=>{currentFilter=e.target.value;if(currentFilter==='rare')emit('rare');drawCards();};
  $('#bottom-mark').onclick=()=>{emit('bottom');drawCards();};drawCards();
}
function drawCards(){
  const favorite=new Set(engine.state.preferences.favorites),order=engine.state.preferences.order;
  const items=C.achievements.filter(a=>{const u=Object.hasOwn(engine.state.unlocked,a.id);return(currentFilter!=='unlocked'||u)&&(currentFilter!=='locked'||!u)&&(currentFilter!=='rare'||a.rarity===3)&&(!archiveQuery||(a.name+' '+a.categoryName).normalize('NFKC').toLocaleLowerCase().includes(archiveQuery));});
  if(order==='name')items.sort((a,b)=>a.name.localeCompare(b.name,'ja'));if(order==='unlocked')items.sort((a,b)=>Number(Object.hasOwn(engine.state.unlocked,b.id))-Number(Object.hasOwn(engine.state.unlocked,a.id)));if(order==='favorites')items.sort((a,b)=>Number(favorite.has(b.id))-Number(favorite.has(a.id)));
  const list=$('#achievement-list');if(!list)return;list.className=items.length?'achievement-grid':'';list.replaceChildren();
  if(!items.length){const p=document.createElement('p');p.className='empty-state';p.textContent='何も見つかりません。';list.append(p);if(archiveQuery)emit('noMatches');}
  for(const a of items){
    const u=Object.hasOwn(engine.state.unlocked,a.id),b=document.createElement('button');
    b.className='achievement-card'+(u?'':' locked');b.dataset.achievement=a.id;
    b.innerHTML=`<span class="seal">${favorite.has(a.id)?'☆':u?'◇':'·'}</span><span><strong>${a.name}</strong><span class="achievement-category">${a.categoryName}</span><small>${a.rarityName}${u?'':' · 未解除'}</small>${developmentMode?`<span class="achievement-condition">達成方法：${a.method}</span>`:u?`<span class="achievement-condition">条件：${a.condition}</span>`:''}</span>`;
    const drag=u?enableCardDrag(b):{didDrag:false};b.onclick=e=>{if(drag.didDrag&&e.detail!==0){drag.didDrag=false;return;}showAchievement(a);};list.append(b);
  }
}
function enableCardDrag(button){
  const state={didDrag:false};let start=null;
  button.classList.add('draggable-card');
  function finish(){start=null;button.style.transform='';button.classList.remove('dragging-card');}
  button.addEventListener('pointerdown',e=>{if(e.button!==0)return;state.didDrag=false;start={id:e.pointerId,x:e.clientX,y:e.clientY,version:runVersion};button.setPointerCapture(e.pointerId);});
  button.addEventListener('pointermove',e=>{if(!start||start.id!==e.pointerId)return;if(start.version!==runVersion){finish();return;}const dx=e.clientX-start.x,dy=e.clientY-start.y,d=Math.hypot(dx,dy);if(d>10){button.classList.add('dragging-card');button.style.transform=`translate(${Math.max(-100,Math.min(100,dx))}px,${Math.max(-60,Math.min(60,dy))}px)`;}if(d>=60&&!state.didDrag){state.didDrag=true;emit('toastDrag');}});
  button.addEventListener('pointerup',e=>{if(start?.id===e.pointerId)finish();});button.addEventListener('pointercancel',finish);return state;
}
function showAchievement(a){const u=Object.hasOwn(engine.state.unlocked,a.id);currentDetail=a;$('#detail-kicker').textContent=a.categoryName+' · '+(u?a.rarityName:'未解除');$('#detail-title').textContent=a.name;$('#detail-body').textContent=developmentMode?a.method:u||!a.hidden?a.condition:'暗闇のどこかに、きっかけがある。';$('#detail-hint').textContent='';$('#show-hint').classList.remove('hidden');updateFavorite();detail.showModal();emit(u?'knownDetail':'locked');}
  function replayNotification(){emit('replay');panel.close();clearToasts();queueToast(C.byId.get('catch'),true);}
function renderSettings(){
  const st=engine.state.settings;
  $('#panel-content').innerHTML=`<section class="setting-section"><label class="setting-row"><span>動きを減らす</span><input id="reduce" type="checkbox" ${st.reduceMotion?'checked':''}></label></section><section class="setting-section"><button id="replay-toast" class="button">通知をもう一度見る</button></section><section><div class="button-row"><button id="reset-data" class="button danger">最初からやり直す</button></div></section>`;
  $('#reduce').onchange=e=>{engine.settings({reduceMotion:e.target.checked});emit('motion');updateWorld();};
  $('#replay-toast').onclick=replayNotification;
  const section=document.createElement('section');section.className='setting-section';section.innerHTML='<label class="setting-row"><span>\u97f3</span><input id="sound-enabled" type="checkbox"></label>';$('#panel-content').append(section);$('#sound-enabled').checked=engine.state.preferences.sound;$('#sound-enabled').onchange=e=>{engine.preference({sound:e.target.checked});if(e.target.checked)playTone();emit(e.target.checked?'soundOn':'soundOff');};
  $('#reset-data').onclick=confirmReset;
}
  function confirmReset(){
    currentDetail=null;updateFavorite();let restarted=false;
    $('#detail-kicker').textContent='';$('#detail-title').textContent='最初からやり直しますか？';
    $('#detail-body').textContent='このブラウザの実績・設定を消し、0個から始めます。';$('#detail-hint').textContent='';
    $('#show-hint').classList.remove('hidden');$('#show-hint').textContent='消してやり直す';
    const oldHandler=$('#show-hint').onclick;
    $('#show-hint').onclick=()=>{
      restarted=true;runVersion++;
      currentFilter='all';
      engine.reset();online?.reset();gameplay.reset();engine.visit();clearToasts(true);archiveQuery='';
      detail.close();panel.close();updateWorld();lastActivity=performance.now();world.focus();message('実績0個から、始めました。');
    };
    $('#close-detail').textContent='続ける';$('#close-detail').onclick=()=>detail.close();
    detail.addEventListener('close',()=>{
      if(!restarted)emit('cancel');$('#show-hint').textContent='ヒントを見る';$('#show-hint').onclick=oldHandler;
      $('#close-detail').textContent='閉じる';$('#close-detail').onclick=()=>detail.close();
    },{once:true});detail.showModal();
  }
  function shareText(includeCopy=false){let state=engine.state;if(includeCopy&&!Object.hasOwn(state.unlocked,'copy')){state={...state,unlocked:{...state.unlocked,copy:1}};if(C.achievements.filter(a=>a.id!=='complete').every(a=>Object.hasOwn(state.unlocked,a.id)))state.unlocked.complete=1;}const s=C.summary(state);return`『何もありません。』\n${s.count}/${s.total} 実績発見\n称号：${s.title}\n最もレアな実績：${s.rarest?s.rarest.name:'まだ、何も。'}\n#何もありません`+(location.protocol.startsWith('http')?'\n'+location.href.split('?')[0].split('#')[0]:'');}
  function renderResults(){const s=engine.summary();$('#panel-content').innerHTML=`<div class="result-card"><div class="result-score">${String(s.count).padStart(2,'0')} <small>/ ${s.total}</small></div><div class="result-rank">${s.title}</div><dl class="result-stats"><div><dt>解除率</dt><dd>${s.percent}%</dd></div><div><dt>まだ見ぬ実績</dt><dd>${s.remaining}</dd></div></dl><p class="result-rare">最もレアな発見<br><span>${s.rarest?s.rarest.name+' · '+s.rarest.rarityName:'まだ、何も。'}</span></p></div><div class="button-row"><button id="share-x" class="button">Xで共有</button><button id="copy-result" class="button">テキストをコピー</button></div><p class="share-note">Xの投稿画面が開きます。投稿はご自身で確定してください。</p><div id="copy-fallback"></div>`;
    $('#copy-result').onclick=copyResult;$('#share-x').onclick=()=>{emit('shareResult');window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(shareText()),'_blank','noopener,noreferrer');};
    const links=document.createElement('div');links.className='button-row online-links';
    for(const [label,view]of [['ランキング','count'],['実績比較','stats'],['プロフィール','me']]){const link=document.createElement('button');link.className='button';link.textContent=label;link.onclick=()=>online?.open(view);links.append(link);}$('#panel-content').append(links);
  }
  async function copyResult(){const version=runVersion;try{if(!navigator.clipboard?.writeText)throw Error('manual');await navigator.clipboard.writeText(shareText(true));if(version!==runVersion)return;emit('copy');message('投稿用テキストをコピーしました。');}catch{if(version!==runVersion)return;const host=$('#copy-fallback');host.innerHTML='<textarea id="manual-text" class="manual-copy" aria-label="コピーする結果テキスト" readonly></textarea><div class="button-row"><button id="copied-manually" class="button">コピーしました</button></div><p class="share-note">テキストを選択してコピーし、完了を押してください。</p>';$('#manual-text').value=shareText(true);$('#manual-text').focus();$('#manual-text').select();$('#manual-text').oncopy=()=>{emit('copy');message('投稿用テキストをコピーしました。');};$('#copied-manually').onclick=()=>{emit('copy');message('記録を持ち帰りました。');};}}
  $('#game-title').onclick=e=>{emit('title');if(e.detail===0)emit('center');if(e.target.id==='period')emit('period');};
  $('#hidden-dot').onclick=()=>emit('dot');
  $('#invisible-button').onclick=()=>{if(!panel.open&&!detail.open)emit('invisibleButton');};
  $('#vanishing-dot').onclick=()=>{if(gameplay?.dot().visible)emit('vanishingDot');};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.open&&!detail.open&&!$('#online-panel')?.open&&immersiveFallback){immersiveFallback=false;syncFullscreen();updateViewport();}});
  function updateViewport(){const v=window.visualViewport;document.documentElement.style.setProperty('--view-height',(v?.height||innerHeight)+'px');document.documentElement.style.setProperty('--view-top',(v?.offsetTop||0)+'px');document.body.classList.toggle('keyboard-open',!!v&&innerHeight-v.height>120);fitToasts();}
  updateViewport();window.visualViewport?.addEventListener('resize',updateViewport);window.visualViewport?.addEventListener('scroll',updateViewport);
  window.addEventListener('resize',updateViewport);
  gameplay=window.NothingPlayUI.install({engine});
  online=window.NothingOnlineUI?.install({engine,storage})||null;
  engine.visit({reload:performance.getEntriesByType?.('navigation')?.[0]?.type==='reload'||performance.navigation?.type===1});updateWorld();
})();
