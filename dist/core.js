(function (root) {
  'use strict';
  const D=typeof module!=='undefined'&&module.exports?require('./discoveries.js'):root.NothingDiscoveries;
  const Pack=typeof module!=='undefined'&&module.exports?require('./achievement-pack.js'):root.NothingAchievementPack;
  const Wave=typeof module!=='undefined'&&module.exports?require('./achievement-wave2.js'):root.NothingWave2;
  const Third=typeof module!=='undefined'&&module.exports?require('./achievement-wave3.js'):root.NothingWave3;
  // Definition + rule live together. New achievements do not require changing the engine.
  const rows = [
    ['first','最初の接触','クリックする。','input','contact',1,false],
    ['double','念のため、もう一度','ダブルクリックする。','input','double',1,false],
    ['other','裏側からノック','右クリックする。','input','context',2,true],
    ['hold','そこにいて','長押しする。','input','hold',1,false],
    ['drag','何かを引きずった','ドラッグする。','input','drag',1,false],
    ['cross','端から端へ','端から端へなぞる。','input','cross',2,true],
    ['corners','部屋の四隅','画面の隅をめぐる。','discovery','corners',2,true],
    ['center','だいたい、真ん中','タイトル付近に触れる。','discovery','center',1,false],
    ['circle','ないものを囲む','円を描く。','puzzle','circle',3,true],
    ['zigzag','迷いの筆跡','ジグザグに描く。','puzzle','zigzag',2,true],
    ['reverse','行ったり来たり','上下にスクロールする。','input','reverse',2,true],
    ['title','名前を呼ぶ','タイトルに触れる。','meta','title',1,false],
    ['period','終わりに触れる','句点に触れる。','discovery','period',2,true],
    ['selection','言葉をつかむ','タイトルをつかむ。','discovery','selection',2,true],
    ['dot','小さな存在','小さな点を見つける。','discovery','dot',3,true],
    ['edge','境界線の住人','画面の端に触れる。','discovery','edge',2,true],
    ['two','ひとりで、ふたり','二本指で触れるか、Shiftを押しながらクリックする。','input','two',2,true],
    ['idle10','沈黙のはじまり','少しの間、何もしない。','time','idle10',1,false],
    ['idle45','何もしない才能','じっと待ち続ける。','time','idle45',3,true],
    ['timing','ちょうどいい沈黙','頃合いを見て長押しを離す。','time','timing',3,true],
    ['return','見ていない間に','別のタブから戻る。','meta','return',2,true],
    ['revisit','また、何もない','ゲームを開き直す。','meta','revisit',2,false],
    ['cancel','やっぱり、残す','やり直しを思いとどまる。','meta','cancel',2,true],
    ['settings','暗闇の調整係','設定を開く。','ui','settings',1,false],
    ['motion','静けさを選ぶ','動きの設定を切り替える。','ui','motion',1,false],
    ['list','何がないのか調べる','実績一覧を開く。','ui','list',1,false],
    ['bottom','いちばん下の余白','一覧の余白を調べる。','discovery','bottom',2,true],
    ['locked','まだ名前のないもの','未解除の実績を調べる。','ui','locked',1,false],
    ['rare','珍しいもの好き','稀有な実績を探す。','ui','rare',1,false],
    ['toast','知らせに返事','通知に触れる。','ui','toast',2,true],
    ['toastDrag','知らせを持ち去る','通知か実績カードをドラッグする。','ui','toastDrag',3,true],
    ['catch','逃げる知らせ','逃げる通知を捕まえる。','ui','catch',3,true],
    ['replay','もう一度、驚く','通知をもう一度見る。','meta','replay',1,false],
    ['result','何もなかった証拠','結果を見る。','ui','result',1,false],
    ['copy','言葉だけ持ち帰る','結果の言葉を持ち帰る。','meta','copy',1,false],
    ['fullscreen','暗闇に入る','全画面に切り替える。','meta','fullscreen',2,false],
    ['rageClick','虚無への八つ当たり','同じ場所を繰り返しクリックする。','input','rageClick',2,true],
    ['cornerOrder','そこじゃない','左上、右上、左下、右下の順に触れる。','puzzle','cornerOrder',2,true],
    ['rapidClick','連打の達人','素早く連打する。','input','rapidClick',2,true],
    ['suddenRush','急にどうした','何もしない時間のあと、急に連打する。','time','suddenRush',3,true],
    ['mouseWalk','マウスの散歩','カーソルで長い道のりを歩く。','input','mouseWalk',3,true],
    ['triangle','絵心ゼロ','三角形を描く。','puzzle','triangle',3,true],
    ['sideSteps','反復横跳び','左右へ大きく素早く往復する。','input','sideSteps',3,true],
    ['vanishingDot','逃げるな','現れては消える点を捕まえる。','discovery','vanishingDot',3,true],
    ['invisibleButton','存在しないボタン','かすかな印の内側に触れる。','discovery','invisibleButton',3,true],
    ['shakyHand','震える手','狭い範囲で小刻みに左右へ往復する。','input','shakyHand',3,true],
    ['mouseVacation','マウスにも休暇を','よく動かしたカーソルを休ませる。','time','mouseVacation',3,true],
    ['complete','何も、ありました。','すべての実績を見つける。','meta','complete',4,true]
  ];
  const methods = {
  "first": "暗闇の何もない場所をクリック、またはタップする。",
  "double": "暗闇を素早くダブルクリックする。スマホでは続けてダブルタップする。",
  "other": "暗闇を右クリックする。タッチでは長押しする。",
  "hold": "暗闇の同じ場所を押し続ける。スマホでは長押しする。",
  "drag": "暗闇を押したままマウスや指を動かす。",
  "cross": "暗闇の左端から右端まで、マウスや指を離さずになぞる。",
  "corners": "暗闇の各隅をそれぞれクリックする。",
  "center": "画面中央の「何もありません。」をクリックする。タイトル周りの暗闇でも達成できる。",
  "circle": "暗闇をマウスや指でなぞって大きめの円を描き、描き始めた場所付近まで戻る。",
  "zigzag": "暗闇を押したまま、マウスや指で左右へ何度か折り返す線を描く。",
  "reverse": "暗闇の上でマウスホイールを上下に続けて回す。タッチでは上下になぞる。",
  "title": "画面中央の「何もありません。」をクリックする。",
  "period": "ゲームタイトルの末尾にある「。」をクリックする。",
  "selection": "タイトルの文字を選択するか、タイトルを長押しする。別の場所をクリック、またはタップすると文字選択を解除できる。",
  "dot": "画面の左下寄りにある、小さな灰色の点をクリックする。",
  "edge": "暗闇のきわをクリックする。",
  "two": "スマホでは二本の指で同時に暗闇に触れる。PCではShiftキーを押したまま暗闇をクリックする。",
  "idle10": "メニューを閉じてゲームを表示したまま、マウスやキーに触れず少し待つ。",
  "idle45": "ゲームを表示したまま、マウスやキーに触れずしばらく待ち続ける。",
  "timing": "暗闇を長押しし、表示される輪が閉じるころに離す。",
  "return": "別のブラウザタブをしばらく表示してから、ゲームのタブに戻る。",
  "revisit": "プレイしたあと、ページを再読み込みするかゲームを開き直す。",
  "cancel": "設定の「最初からやり直す」を押し、確認画面で「続ける」を選ぶ。",
  "settings": "下部の設定アイコンをクリックする。",
  "motion": "設定を開き、「動きを減らす」を切り替える。",
  "list": "下部の実績アイコンをクリックする。",
  "bottom": "実績一覧を下までスクロールし、末尾の「＿」をクリックする。",
  "locked": "実績一覧で、まだ解除していない実績カードをクリックする。",
  "rare": "実績一覧の表示フィルターを「稀有」にする。",
  "toast": "表示されている実績解除通知をクリックする。",
  "toastDrag": "実績通知をドラッグする。消えた場合は一覧の「通知を再表示」で出し直すか、解除済みの実績カードをドラッグする。",
  "catch": "実績一覧の「通知を再表示」を押し、逃げる通知をクリックする。動き軽減中はそのままクリックできる。",
  "replay": "設定の「通知をもう一度見る」か、実績一覧の「通知を再表示」を押す。",
  "result": "下部の結果アイコンをクリックする。",
  "copy": "結果の「テキストをコピー」を押す。手動コピー画面が出た場合はコピーして完了ボタンを押す。",
  "fullscreen": "プレイ画面の右上にある全画面アイコンをクリックする。",
  "rageClick": "暗闇の同じ場所を繰り返しクリック、またはタップする。離れた場所に触れるとやり直し。",
  "cornerOrder": "暗闇の左上→右上→左下→右下の順にクリック、またはタップする。順番を間違えたら左上から。",
  "rapidClick": "暗闇を素早く連打する。タップでも達成できる。",
  "suddenRush": "何も操作せずに少し待ち、その直後に暗闇を素早く続けてクリック、またはタップする。",
  "mouseWalk": "暗闇の中でマウスをたくさん動かす。タッチでは指でなぞる。移動の進捗は再訪後も残る。",
  "triangle": "暗闇をドラッグ、または指でなぞり、大きめの三角形を閉じるように描く。",
  "sideSteps": "暗闇の中でマウスを左右へ大きく素早く何度も往復させる。指でなぞっても達成できる。",
  "vanishingDot": "暗闇で待つと周期的に現れる点を、消える前にクリック、またはタップする。",
  "invisibleButton": "暗闇の右下寄りにある、かすかな角の印に挟まれた透明な領域をクリック、またはタップする。",
  "shakyHand": "暗闇の狭い範囲で、マウスや指を小刻みに素早く左右へ何度も往復させる。",
  "mouseVacation": "暗闇でマウスや指を大きく素早く動かし、その直後は動かさず少し待つ。",
  "complete": "この実績以外の実績をすべて解除する。"
};
  for(const [no,id,name,condition]of Pack.specs){const existing=rows.find(row=>row[0]===id);if(existing){existing[1]=name;existing[2]=condition;}else rows.push([id,name,condition,no<16?'input':no<26?'time':no<46?'discovery':no<66?'input':no<81?'puzzle':'time',id,no<10?1:3,true]);methods[id]=condition+' マウスとタッチのどちらでも達成できる。';}
  methods.timing='暗闇を長押しし、少し待ってから離す。目印は表示されない。';
  methods.selection='タイトルを長押しする。ゲーム画面の文字選択は行わない。';
  for(const spec of Wave.specs){const existing=rows.find(row=>row[0]===spec.id);if(existing){existing[1]=spec.name;existing[2]=spec.condition;}else rows.push([spec.id,spec.name,spec.condition,spec.category,spec.id,3,true]);methods[spec.id]=spec.condition+' マウスでも指でも描画・操作できる。';}
  const waveById=new Map(Wave.specs.map(spec=>[spec.id,spec]));
  const thirdById=new Map(Third.specs.map(spec=>[spec.id,spec]));
  for(const spec of Third.specs){const existing=rows.find(row=>row[0]===spec.id);if(existing){existing[1]=spec.name;existing[2]=spec.condition;}else rows.push([spec.id,spec.name,spec.condition,spec.category,spec.id,2,true]);methods[spec.id]=spec.hint;}
  const specsById=new Map(Pack.specs.map(spec=>[spec[1],spec]));
  const rarities = ['','普通','奇妙','稀有','唯一'];
  const categoryNames=Object.freeze({input:'操作',time:'時間',discovery:'発見',puzzle:'図形・謎解き',ui:'画面操作',meta:'メタ',number:'数字',alphabet:'アルファベット',symbol:'記号'});
  const achievements = rows.map(([id,name,description,category,event,rarity,hidden]) => Object.freeze({id,name,description,condition:description,method:methods[id],hint:thirdById.get(id)?.hint||description,wave:thirdById.has(id)?3:waveById.has(id)?2:specsById.has(id)?1:0,proposalNo:thirdById.get(id)?.no||waveById.get(id)?.no||specsById.get(id)?.[0]||null,rule:thirdById.get(id)?.hint||waveById.get(id)?.rule||specsById.get(id)?.[4]||methods[id],category,categoryName:categoryNames[category]||'その他',event,rarity,rarityName:rarities[rarity],hidden,test:e=>e.type===event && id!=='complete'}));
  const byId = new Map(achievements.map(a=>[a.id,a]));
  const byEvent=new Map();for(const a of achievements){if(!byEvent.has(a.event))byEvent.set(a.event,[]);byEvent.get(a.event).push(a);}
  const retiredIds=Object.freeze(['key','escape','sequence','selectAll','undo','resize']);
  const STORAGE_KEY = 'nothing-is-here.v1';
  const defaults = () => ({version:1,unlocked:{},retiredUnlocked:{},settings:{reduceMotion:false},preferences:{sound:false,favorites:[],order:'default'},visits:0,progress:{walkWidths:0,tapCount:0,activeMs:0,reloadCount:0,regions:0,cornersMask:0,cardinals:0,directions:0,shapes:[],lastVisitDay:''}});
  function sanitize(raw) {
    const out = defaults();
    if(!raw || typeof raw!=='object') return out;
    if(raw.unlocked && typeof raw.unlocked==='object') for(const [id,date] of Object.entries(raw.unlocked)) if(byId.has(id) && typeof date==='number' && Number.isFinite(date) && date>0) out.unlocked[id]=date;
    for(const source of [raw.retiredUnlocked,raw.unlocked])if(source&&typeof source==='object')for(const [id,date]of Object.entries(source))if(retiredIds.includes(id)&&typeof date==='number'&&Number.isFinite(date)&&date>0)out.retiredUnlocked[id]=date;
    const s=raw.settings||{};
    out.settings={reduceMotion:s.reduceMotion===true};
    const pref=raw.preferences||{};out.preferences={sound:pref.sound===true,favorites:Array.isArray(pref.favorites)?[...new Set(pref.favorites.filter(id=>byId.has(id)))]:[],order:['default','name','unlocked','favorites'].includes(pref.order)?pref.order:'default'};
    out.visits=Number.isSafeInteger(raw.visits)&&raw.visits>=0?raw.visits:0;
    const walk=raw.progress?.walkWidths;out.progress.walkWidths=typeof walk==='number'&&Number.isFinite(walk)?Math.min(100,Math.max(0,walk)):0;
    const progress=raw.progress||{};
    for(const key of ['tapCount','reloadCount'])out.progress[key]=Number.isSafeInteger(progress[key])&&progress[key]>=0?progress[key]:0;
    out.progress.activeMs=typeof progress.activeMs==='number'&&Number.isFinite(progress.activeMs)&&progress.activeMs>=0?Math.min(Number.MAX_SAFE_INTEGER,Math.floor(progress.activeMs)):0;
    for(const [key,max]of [['regions',511],['cornersMask',15],['cardinals',15],['directions',255]])out.progress[key]=Number.isInteger(progress[key])&&progress[key]>=0&&progress[key]<=max?progress[key]:0;
    const shapeIds=[...Wave.shapeIds,...Third.shapeIds];out.progress.shapes=Array.isArray(progress.shapes)?[...new Set(progress.shapes.filter(id=>shapeIds.includes(id)))]:[];
    for(const shape of shapeIds){const id=shape==='x'?'crossMark':shape;if(out.unlocked[id]&&!out.progress.shapes.includes(shape))out.progress.shapes.push(shape);}
    for(const [id,count]of [['first',1],['double',2],['rageClick',20],['tap2',2],['tap10',10],['tap100',100]])if(out.unlocked[id])out.progress.tapCount=Math.max(out.progress.tapCount,count);
    if(typeof progress.lastVisitDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(progress.lastVisitDay)){const [y,m,d]=progress.lastVisitDay.split('-').map(Number),date=new Date(Date.UTC(y,m-1,d));if(date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d)out.progress.lastVisitDay=progress.lastVisitDay;}
    if(out.unlocked.corners)out.progress.cornersMask=15;
    for(const [id,bit]of [['north',1],['east',2],['south',4],['west',8]])if(out.unlocked[id])out.progress.cardinals|=bit;
    if(out.unlocked.cardinals)out.progress.cardinals=15;if(out.unlocked.eightDirections)out.progress.directions=255;
    return out;
  }
  function summary(state) {
    const items=achievements.filter(a=>Object.hasOwn(state.unlocked,a.id));
    const count=items.length;
    return {count,total:achievements.length,percent:Math.round(count/achievements.length*100),remaining:achievements.length-count,title:count===achievements.length?'何もない世界の証人':count>=36?'暗闇の理解者':count>=21?'不在の探究者':count>=11?'違和感の収集家':count>0?'暗闇の訪問者':'まだ、誰でもない',rarest:items.slice().sort((a,b)=>b.rarity-a.rarity)[0]||null};
  }
  function createEngine({storage,now=Date.now,onUnlock=()=>{},onSaveError=()=>{}}={}) {
    let state=defaults(),saveFailed=false;
    try {state=sanitize(JSON.parse(storage?.getItem(STORAGE_KEY)||'null'));} catch {}
    function save(){try{if(!storage)throw Error('No storage');storage.setItem(STORAGE_KEY,JSON.stringify(state));saveFailed=false;}catch{saveFailed=true;onSaveError();}}
    function unlock(a){if(Object.hasOwn(state.unlocked,a.id))return false;state.unlocked[a.id]=Math.max(1,now());save();onUnlock(a,summary(state));return true;}
    function complete(){if(achievements.filter(a=>a.id!=='complete').every(a=>Object.hasOwn(state.unlocked,a.id)))unlock(byId.get('complete'));}
    return {get state(){return state;},get saveFailed(){return saveFailed;},summary:()=>summary(state),dispatch(e){const found=[];for(const a of byEvent.get(e.type)||[])if(!Object.hasOwn(state.unlocked,a.id)&&a.test(e)&&unlock(a))found.push(a.id);complete();return found;},visit({reload=false,at=now()}={}){const date=new Date(at),day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');const previous=state.progress.lastVisitDay;const dayNumber=value=>{const [y,m,d]=value.split('-').map(Number);return Date.UTC(y,m-1,d)/86400000;};state.visits++;state.progress.lastVisitDay=day;if(reload)state.progress.reloadCount++;save();if(previous&&dayNumber(day)-dayNumber(previous)===1)this.dispatch({type:'nextDay'});if(reload)this.dispatch({type:'revisit'});if(state.progress.reloadCount>=5)this.dispatch({type:'reload5'});complete();},settings(patch){state.settings=sanitize({...state,settings:{...state.settings,...patch}}).settings;save();},preference(patch){state.preferences=sanitize({...state,preferences:{...state.preferences,...patch}}).preferences;save();},reset(){state=defaults();save();},save};
  }
  function analyzeGesture(points,w,h) {
    if(points.length<2)return [];
    const a=points[0],b=points.at(-1),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const bw=Math.max(...xs)-Math.min(...xs),bh=Math.max(...ys)-Math.min(...ys);
    let distance=0,turns=0,last=0,angle=0;
    const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i];distance+=Math.hypot(q.x-p.x,q.y-p.y);
      const dx=q.x-p.x;if(Math.abs(dx)>8){const d=Math.sign(dx);if(last&&last!==d)turns++;last=d;}
      let delta=Math.atan2(q.y-cy,q.x-cx)-Math.atan2(p.y-cy,p.x-cx);if(delta>Math.PI)delta-=Math.PI*2;if(delta< -Math.PI)delta+=Math.PI*2;angle+=delta;
    }
    const result=[];
    if(distance>=120)result.push('drag');
    if(a.x<w*.12&&b.x>w*.88)result.push('cross');
    if(D.shapes(points).includes('circle'))result.push('circle');
    if(turns>=3&&bw>90&&distance>250)result.push('zigzag');
    if(Math.abs(b.y-a.y)>70&&bh>bw)result.push(b.y>a.y?'swipeDown':'swipeUp');
    return result;
  }
  const api={achievements,byId,retiredIds,STORAGE_KEY,sanitize,summary,createEngine,analyzeGesture};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
