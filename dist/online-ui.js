(function(root){
  'use strict';
  function install({engine,storage}){
    const $=s=>document.querySelector(s),dialog=$('#online-panel'),content=$('#online-content');let view='stats',generation=0;
    const client=root.NothingOnline.create({storage,fetch:root.fetch.bind(root),achievements:root.NothingCore.achievements,getLocal:()=>engine.state,lock:fn=>navigator.locks?navigator.locks.request('nothing-online-auth',fn):fn(),onChange:s=>{$('#sync-status').textContent=s.status+(s.pending?' · '+s.pending+'件待ち':'');}});
    function el(tag,text,className){const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;return node;}
    function button(text,fn){const node=el('button',text,'button');node.onclick=fn;return node;}
    async function load(){
      const current=++generation;content.replaceChildren();
      if(!client.snapshot().started){content.append(el('p','暗闇に触れると、匿名でオンライン記録を開始します。','setting-note'));return;}
      content.append(el('p','読み込み中…','setting-note'));
      try{
        await client.flush();let data;if(view==='stats')data=await client.stats();else if(view==='me')data=await client.player();else data=await client.rankings(view==='count'?'count':'points');
        if(current!==generation||!dialog.open)return;content.replaceChildren();
        if(view==='stats'){
          content.append(el('p','集計対象 '+data.players+'人。少人数の解除率は参考値です。','setting-note'));
          const list=el('div','','online-stats');
          for(const a of root.NothingCore.achievements){const stat=data.achievements.find(s=>s.achievement_id===a.id);if(!stat)continue;const visible=root.NothingConfig?.developmentMode||!a.hidden||Object.hasOwn(engine.state.unlocked,a.id),row=el('div','','online-stat');row.append(el('span',visible?a.name:'???'));const value=el('span',Number(stat.rate).toFixed(1)+'%');row.append(value,el('small',stat.unlocked+' / '+stat.players+'人'));if(stat.players>=20&&stat.rate<=5)row.append(el('small',stat.rate<=1?'超レア':'レア','online-rare'));list.append(row);}content.append(list);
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
      }catch{if(current===generation){content.replaceChildren();content.append(el('p','オンラインに接続できません。ローカルのゲームはそのまま遊べます。','setting-note'),button('再試行',()=>{void client.flush(true).then(load);}));}}
    }
    $('#online-open').onclick=()=>{dialog.showModal();void load();};$('#close-online').onclick=()=>{generation++;dialog.close();};
    document.querySelectorAll('[data-online-view]').forEach(node=>node.onclick=()=>{view=node.dataset.onlineView;void load();});
    $('#online-retry').onclick=()=>{void client.flush(true).then(load);};
    // Register before gameplay bubbles; automatic revisit/idle events alone do not start a player.
    document.addEventListener('pointerdown',e=>{const target=e.target;if($('#world').contains(target)&&!target.closest('nav,header'))void client.start();},{capture:true,passive:true});
    document.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,dialog')&&!$('#panel').open&&!$('#detail').open&&!dialog.open&&e.key!=='Tab')void client.start();},{capture:true,passive:true});
    root.addEventListener('online',()=>{void client.flush(true);});setInterval(()=>{if(!document.hidden)void client.flush();},30000);
    $('#sync-status').textContent=client.snapshot().status;if(client.snapshot().started)void client.flush();
    return client;
  }
  root.NothingOnlineUI={install};
})(typeof globalThis!=='undefined'?globalThis:this);
