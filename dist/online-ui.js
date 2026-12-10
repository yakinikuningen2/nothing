(function(root){
  'use strict';
  function install({engine,storage}){
    const $=s=>document.querySelector(s),dialog=$('#online-panel'),content=$('#online-content');let view='stats',generation=0;
    const titles={stats:'実績比較',points:'ポイント順位',count:'実績数順位',me:'プロフィール'};
    const client=root.NothingOnline.create({storage,fetch:root.fetch.bind(root),achievements:root.NothingCore.achievements,getLocal:()=>engine.state,lock:fn=>navigator.locks?navigator.locks.request('nothing-online-auth',fn):fn(),onChange:s=>{$('#sync-status').textContent=s.status+(s.pending?' · '+s.pending+'件待ち':'');}});
    function el(tag,text,className){const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;return node;}
    function button(text,fn){const node=el('button',text,'button');node.onclick=fn;return node;}
    function clear(){content.replaceChildren();content.append(el('h3',titles[view]));}
    function select(){document.querySelectorAll('[data-online-view]').forEach(node=>node.setAttribute('aria-pressed',String(node.dataset.onlineView===view)));}
    async function load(){
      const current=++generation;clear();select();
      if(!client.snapshot().started){content.append(el('p','暗闇に触れると、匿名でオンライン記録を開始します。','setting-note'));return;}
      content.append(el('p','読み込み中…','setting-note'));
      try{
        await client.flush();let data;if(view==='stats')data=await client.stats();else if(view==='me')data=await client.player();else data=await client.rankings(view==='count'?'count':'points');
        if(current!==generation||!dialog.open)return;clear();
        if(view==='stats'){
          content.append(el('p','集計対象 '+data.players+'人。少人数の解除率は参考値です。','setting-note'));
          content.append(el('p','自分の解除状況と、全プレイヤーの解除率を比較できます。自分の欄はこのブラウザの進捗です。','setting-note'));
          const list=el('div','','online-stats');
          const stats=new Map(data.achievements.map(stat=>[stat.achievement_id,stat]));
          for(const a of root.NothingCore.achievements){const stat=stats.get(a.id);if(!stat)continue;const unlocked=Object.hasOwn(engine.state.unlocked,a.id),row=el('div','','online-stat');row.dataset.achievement=a.id;row.append(el('span',a.name));const value=el('span',Number(stat.rate).toFixed(1)+'%');row.append(value,el('small',stat.unlocked+' / '+stat.players+'人'),el('small','自分：'+(unlocked?'解除済み':'未解除'),unlocked?'online-own online-me':'online-own'));if(stat.players>=20&&stat.rate<=5)row.append(el('small',stat.rate<=1?'超レア':'レア','online-rare'));list.append(row);}content.append(list);
        }else if(view==='me'){
          if(!data.player){content.append(el('p','記録はまだありません。'));return;}
          content.append(el('p','オンライン記録：'+data.unlocks.length+'個（移行した過去の実績を含む）'));
          const form=document.createElement('form'),label=el('label','表示名（任意）'),input=document.createElement('input');input.id='online-name';input.maxLength=20;input.value=data.player.display_name;label.htmlFor=input.id;input.autocomplete='off';form.append(label,input);const submit=el('button','名前を保存','button');submit.type='submit';form.append(submit);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await client.rename(input.value);await load();}catch{content.append(el('p','名前は空白や制御文字を除いた20文字以内にしてください。接続状態も確認してください。'));submit.disabled=false;}};content.append(form);
          if(data.ranking)content.append(el('p','ベータ順位 '+data.ranking.rank+'位 · '+data.ranking.points+'ポイント · '+data.ranking.count+'個'));
          content.append(el('p','過去データは未検証として保存され、標準ではランキングに含みません。ローカルのやり直しではオンライン履歴を削除しません。','setting-note'));
        }else{
          content.append(el('p','ベータ版：クライアントの自己申告を含みます。過去の移行実績は標準で対象外です。','setting-note'));
          content.append(el('p','同点時はもう一方の記録で比較し、両方同じなら同順位（1・1・3位）。','setting-note'));
          if(data.me)content.append(el('p','あなた：'+data.me.rank+'位 · '+data.me.points+'ポイント · '+data.me.count+'個','online-me'));
          const wrap=el('div','','online-table-wrap'),table=document.createElement('table'),head=document.createElement('tr');for(const text of ['順位','表示名','ポイント','実績数'])head.append(el('th',text));const thead=document.createElement('thead');thead.append(head);table.append(thead);const body=document.createElement('tbody');for(const entry of data.entries){const row=document.createElement('tr');if(entry.is_me)row.className='online-me';for(const text of [entry.rank,entry.display_name,entry.points,entry.count])row.append(el('td',String(text)));body.append(row);}table.append(body);wrap.append(table);content.append(wrap);
        }
      }catch{if(current===generation&&dialog.open){clear();content.append(el('p','オンラインに接続できません。ローカルのゲームはそのまま遊べます。','setting-note'),button('再試行',()=>{void client.flush(true).then(load);}));}}
    }
    function open(next='stats'){view=Object.hasOwn(titles,next)?next:'stats';for(const selector of ['#detail','#panel']){const modal=$(selector);if(modal?.open)modal.close();}if(!dialog.open)dialog.showModal();void load();}
    $('#online-open').onclick=()=>open();$('#close-online').onclick=()=>{generation++;dialog.close();$('#online-open').focus();};
    document.querySelectorAll('[data-online-view]').forEach(node=>node.onclick=()=>{view=node.dataset.onlineView;void load();});
    $('#online-retry').onclick=()=>{void client.flush(true).then(load);};
    // Register before gameplay bubbles; automatic revisit/idle events alone do not start a player.
    document.addEventListener('pointerdown',e=>{const target=e.target;if($('#world').contains(target)&&!target.closest('nav,header'))void client.start();},{capture:true,passive:true});
    document.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,dialog')&&!$('#panel').open&&!$('#detail').open&&!dialog.open&&e.key!=='Tab')void client.start();},{capture:true,passive:true});
    root.addEventListener('online',()=>{void client.flush(true);});setInterval(()=>{if(!document.hidden)void client.flush();},30000);
    $('#sync-status').textContent=client.snapshot().status;if(client.snapshot().started)void client.flush();
    return {...client,open};
  }
  root.NothingOnlineUI={install};
})(typeof globalThis!=='undefined'?globalThis:this);
