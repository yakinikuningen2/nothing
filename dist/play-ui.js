(function(root){
  'use strict';
  function install({engine}){
    const $=s=>document.querySelector(s),world=$('#world'),point=$('#vanishing-dot');
    const rect=()=>world.getBoundingClientRect(),blocked=()=>document.hidden||$('#panel').open||$('#detail').open||$('#online-panel')?.open;
    const first=rect(),play=root.NothingPlay.create({engine,width:first.width,height:first.height});let paused=false,compatibilityClick=null,inkBox=null,inkAt=0;const captured=new Set();
    function ink(e,start=false){const t=performance.now(),x=e.clientX,y=e.clientY;if(start&&(!inkBox||t-inkAt>8000||Math.hypot(Math.max(0,inkBox.left-x,x-inkBox.right),Math.max(0,inkBox.top-y,y-inkBox.bottom))>Math.max(40,inkBox.right-inkBox.left,inkBox.bottom-inkBox.top)*1.25))inkBox=null;if(!inkBox)inkBox={left:x,top:y,right:x,bottom:y};else{inkBox.left=Math.min(inkBox.left,x);inkBox.right=Math.max(inkBox.right,x);inkBox.top=Math.min(inkBox.top,y);inkBox.bottom=Math.max(inkBox.bottom,y);}inkAt=t;}
    Object.defineProperty(play,'inkRect',{get:()=>inkBox});
    // WebKit may retarget a compatibility click near a button after a world tap.
    // Pointer-up already handled the game action. A fresh UI pointer-down clears
    // this guard, and keyboard/assistive clicks (detail=0) remain available.
    document.addEventListener('pointerdown',()=>{compatibilityClick=null;},true);
    document.addEventListener('click',e=>{if(e.detail!==0&&compatibilityClick!==null&&performance.now()-compatibilityClick<800){compatibilityClick=null;e.preventDefault();e.stopPropagation();}},true);
    function kind(target){if(target.id==='period')return 'period';const button=target.closest('button');const id=button?.id||target.id;return ({'game-title':'title','hidden-dot':'dot','vanishing-dot':'vanishing','invisible-button':'invisible'})[id]||'';}
    function allowed(target){if(blocked())return false;if(target.closest('nav,header,dialog,input,select,textarea,a'))return false;const button=target.closest('button');return !button||!!kind(target);}
    function position(e){const r=rect();return {id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};}
    world.addEventListener('pointerdown',e=>{if(!allowed(e.target)||e.button!==0)return;e.preventDefault();ink(e,true);world.focus({preventScroll:true});play.down({...position(e),kind:kind(e.target),pointerType:e.pointerType,shiftKey:e.shiftKey});captured.add(e.pointerId);world.setPointerCapture(e.pointerId);});
    world.addEventListener('pointermove',e=>{if(!blocked()&&allowed(e.target)){if(captured.has(e.pointerId))ink(e);play.move(position(e));}});
    world.addEventListener('pointerup',e=>{if(!blocked())play.up(position(e));else play.cancel();if(captured.delete(e.pointerId))compatibilityClick=performance.now();});
    world.addEventListener('pointercancel',()=>{play.cancel();captured.clear();compatibilityClick=null;});world.addEventListener('lostpointercapture',e=>{if(e.buttons){play.cancel();captured.clear();compatibilityClick=null;}});
    world.addEventListener('contextmenu',e=>{e.preventDefault();if(allowed(e.target))engine.dispatch({type:'context'});});
    world.addEventListener('dragstart',e=>e.preventDefault());world.addEventListener('selectstart',e=>e.preventDefault());
    world.addEventListener('wheel',e=>{if(allowed(e.target)&&e.deltaY){play.direction(e.deltaY>0?'down':'up');play.activity();}},{passive:true});
    // Synthetic click/compatibility mouse events never increase gameplay counters.
    world.addEventListener('click',e=>{if(e.detail!==0||!allowed(e.target))return;const type=({title:'title',period:'period',dot:'dot',invisible:'invisibleButton',vanishing:'vanishingDot'})[kind(e.target)];if(type&&!(type==='vanishingDot'&&!play.dot().visible))engine.dispatch({type});});
    for(const event of ['pointerdown','pointermove','keydown','wheel','input'])document.addEventListener(event,e=>{if(!['pointerdown','pointermove'].includes(event)||!world.contains(e.target)||blocked())play.activity();},{passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){play.hidden();point.classList.add('hidden');}else{play.visible();paused=false;}});
    root.addEventListener('pagehide',()=>{play.pause();point.classList.add('hidden');});root.addEventListener('pageshow',()=>{if(!blocked())play.resume();});root.addEventListener('blur',()=>play.cancel());
    root.addEventListener('resize',()=>{const r=rect();inkBox=null;play.resize(r.width,r.height);});
    for(const selector of ['#panel','#detail','#online-panel'])$(selector)?.addEventListener('close',()=>{if(!blocked()){play.resume();paused=false;}});
    setInterval(()=>{if(blocked()){if(!paused){play.pause();paused=true;}point.classList.add('hidden');return;}if(paused){play.resume();paused=false;}play.tick();const dot=play.dot();point.classList.toggle('hidden',!dot.visible);if(dot.visible){point.style.left=dot.x+'px';point.style.top=dot.y+'px';}},80);
    return play;
  }
  root.NothingPlayUI={install};
})(typeof globalThis!=='undefined'?globalThis:this);
