(function(root){
  'use strict';
  const S=typeof module!=='undefined'&&module.exports?require('./shape-recognition.js'):root.NothingShapes;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  // Equal arc-length sampling avoids a slow corner or a fast edge biasing shape tests.
  function resample(points,step=6){
    if(!points.length)return [];
    const out=[points[0]];let carry=0,previous=points[0];
    for(let i=1;i<points.length;i++){
      const end=points[i];let length=distance(previous,end);
      while(carry+length>=step){const t=(step-carry)/length;previous={x:previous.x+(end.x-previous.x)*t,y:previous.y+(end.y-previous.y)*t};out.push(previous);length=distance(previous,end);carry=0;}
      carry+=length;previous=end;
    }
    if(distance(out.at(-1),points.at(-1))>1)out.push(points.at(-1));return out;
  }
  function segmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
  function simplify(points,tolerance){
    if(points.length<3)return points;
    let far=0,index=0;for(let i=1;i<points.length-1;i++){const d=segmentDistance(points[i],points[0],points.at(-1));if(d>far){far=d;index=i;}}
    return far>tolerance?[...simplify(points.slice(0,index+1),tolerance).slice(0,-1),...simplify(points.slice(index),tolerance)]:[points[0],points.at(-1)];
  }
  function shapes(raw){return S.recognize(raw);}
  function cornerAt(x,y,w,h){return (x<=w*.1||x>=w*.9)&&(y<=h*.1||y>=h*.9)?(x<w/2?0:1)+(y<h/2?0:2):-1;}
  // Deterministic schedule; positions depend only on the appearance number.
  function dotAt(activeMs,w,h){const slot=Math.floor(activeMs/18000),phase=activeMs%18000;return {visible:phase>=12000&&phase<15500,slot,x:w*(.18+((slot*73+29)%100)/100*.64),y:h*(.22+((slot*47+61)%100)/100*.48)};}
  function createTracker({emit,has=()=>false,getWalk=()=>0,setWalk=()=>{}}){
    let anchor=null,repeated=0,order=0,clicks=[],rush=null,lastMove=null,recent=[],vacation=null,wide=null,small=null;
    const goal=(id)=>{if(!has(id))emit(id);};
    function reset(){anchor=null;repeated=order=0;clicks=[];rush=null;lastMove=null;recent=[];vacation=null;wide=small=null;}
    function activity(now,idle,kind){if(kind==='click'&&idle>=10000&&!has('suddenRush'))rush={at:now,count:0};else if(kind!=='click')rush=null;}
    function click(x,y,w,h,now){
      if(!has('rageClick')){if(!anchor||distance(anchor,{x,y})>15){anchor={x,y};repeated=0;}if(++repeated>=20)goal('rageClick');}
      if(!has('cornerOrder')){const corner=cornerAt(x,y,w,h);if(corner===order){if(++order===4){goal('cornerOrder');order=0;}}else order=corner===0?1:0;}
      if(!has('rapidClick')){clicks=clicks.filter(t=>now-t<=1000);clicks.push(now);if(clicks.length>=8)goal('rapidClick');}
      if(rush){if(now-rush.at>2000)rush=null;else if(++rush.count>=3){goal('suddenRush');rush=null;}}
    }
    // Detect substantial alternating traversals, or tight reversals, independently.
    function oscillate(state,x,y,now,min,max,range,time){
      if(!state||now-state.at>time||Math.abs(y-state.y)>range)return {start:x,extreme:x,y,at:now,dir:0,turns:0};
      if(Math.abs(x-state.start)>range)return {start:x,extreme:x,y,at:now,dir:0,turns:0};
      const dx=x-state.extreme;
      if(!state.dir){if(Math.abs(dx)>=min){state.dir=Math.sign(dx);state.extreme=x;state.turns=1;state.at=now;}}
      else if(dx*state.dir>=0)state.extreme=x;
      else if(Math.abs(dx)>=min){if(Math.abs(dx)>max)return null;state.dir=-state.dir;state.extreme=x;state.turns++;state.at=now;}
      return state;
    }
    function move(x,y,w,h,now){
      if(!Number.isFinite(x)||!Number.isFinite(y)||!(w>0&&h>0)||x<0||y<0||x>w||y>h){lastMove=null;recent=[];vacation=null;wide=small=null;return;}
      const p={x,y,at:now};if(!lastMove){lastMove=p;return;}const dt=now-lastMove.at;if(dt<16)return;
      const previous=lastMove,d=distance(p,previous);lastMove=p;
      if(dt>1000||d>Math.hypot(w,h)*.8||d>Math.max(90,dt*4)){recent=[];vacation=null;wide=small=null;return;}
      if(d<1)return;
      if(!has('mouseWalk')){const total=Math.min(100,getWalk()+d/w);setWalk(total);if(total>=100)goal('mouseWalk');}
      if(!has('mouseVacation')){recent=recent.filter(s=>now-s.at<=3000);recent.push({at:now,d:d/w});if(recent.reduce((n,s)=>n+s.d,0)>=2)vacation=now;else if(vacation!==null)vacation=now;}
      const baseline=()=>({start:previous.x,extreme:previous.x,y:previous.y,at:previous.at,dir:0,turns:0});
      if(!has('sideSteps')){wide=oscillate(wide||baseline(),x,y,now,Math.max(60,w*.18),w,w,700);if(wide?.turns>=20)goal('sideSteps');}
      if(!has('shakyHand')){small=oscillate(small||baseline(),x,y,now,4,28,Math.min(65,w*.16),250);if(small?.turns>=60)goal('shakyHand');}
    }
    function tick(now){if(vacation!==null&&now-vacation>=10000){goal('mouseVacation');vacation=null;}}
    return {activity,click,move,tick,reset,beginTouch(x,y,now){lastMove={x,y,at:now};wide=small=null;}};
  }
  const api={shapes,cornerAt,dotAt,createTracker};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingDiscoveries=api;
})(typeof globalThis!=='undefined'?globalThis:this);
