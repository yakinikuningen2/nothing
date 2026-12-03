(function(root){
  'use strict';
  const D=typeof module!=='undefined'&&module.exports?require('./discoveries.js'):root.NothingDiscoveries;
  const S=typeof module!=='undefined'&&module.exports?require('./shape-recognition.js'):root.NothingShapes;
  const X=typeof module!=='undefined'&&module.exports?require('./extended-input.js'):root.NothingExtended;
  const G=typeof module!=='undefined'&&module.exports?require('./glyph-recognition.js'):root.NothingGlyphs;
  const F=typeof module!=='undefined'&&module.exports?require('./figure-features.js'):root.NothingFigures;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function create({engine,width=1000,height=800,now=()=>performance.now()}){
    let w=width,h=height,g=null,enabled=true,clock=now(),lastActivity=clock,elapsed=0,lastSaved=clock,dirty=false,hiddenAt=null;
    let taps=[],lastTap=null,left=0,right=0,cw=[],ccw=[],previousStroke=null,previousDirection='',lastDirection=0;
    const pointers=new Set(),p=()=>engine.state.progress,has=id=>Object.hasOwn(engine.state.unlocked,id),goal=id=>{if(!has(id))engine.dispatch({type:id});};
    const figures=F.create({goal,recordShape});
    const extended=X.create({goal,has,progress:p,recordShape,onRecognized:(...args)=>figures.recognized(...args),saveDirty:()=>{dirty=true;}});
    const jitter=()=>Math.max(8,Math.min(18,Math.min(w,h)*.025));
    const tracker=D.createTracker({emit:goal,has:id=>id==='rapidClick'||id==='mouseWalk'||has(id),getWalk:()=>p().walkWidths,setWalk:value=>{p().walkWidths=value;dirty=true;}});
    function save(){if(dirty){engine.save();dirty=false;}lastSaved=now();}
    function clearCombos(){taps=[];lastTap=null;left=right=0;cw=[];ccw=[];previousStroke=null;tracker.reset();extended.reset();figures.reset();}
    function pause(at=now()){tick(at);enabled=false;g=null;pointers.clear();clearCombos();save();clock=at;lastActivity=at;}
    function resume(at=now()){enabled=true;clock=lastActivity=at;}
    function activity(at=now(),kind='other'){if(kind!=='click')tracker.activity(at,0,'other');figures.activity();lastActivity=at;}
    function norm(x,y){return {x:x/w,y:y/h};}
    function inWorld(q){return q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1;}
    function region(q){return Math.min(2,Math.floor(q.y*3))*3+Math.min(2,Math.floor(q.x*3));}
    function corner(q){return D.cornerAt(q.x,q.y,1,1);}
    function sequence(list,k,step){const order=[0,1,3,2],previous=list.at(-1);if(k<0){list.length=0;return;}if(previous!==undefined&&order.indexOf(k)!==(order.indexOf(previous)+step+4)%4)list.length=0;list.push(k);if(list.length>4)list.shift();}
    function tap(q,at,kind,duration,idle){
      p().tapCount++;p().regions|=1<<region(q);const k=corner(q);if(k>=0){p().cornersMask|=1<<k;goal(['cornerTL','cornerTR','cornerBL','cornerBR'][k]);}dirty=true;
      engine.dispatch({type:'contact'});for(const [count,id]of [[2,'tap2'],[10,'tap10'],[100,'tap100']])if(p().tapCount>=count)goal(id);
      if(duration<=100)goal('brief');
      if(lastTap&&at-lastTap.at<=380&&Math.hypot((q.x-lastTap.x)*w,(q.y-lastTap.y)*h)<=Math.min(w,h)*.05)goal('double');lastTap={...q,at};
      taps=taps.filter(t=>at-t<=10000);taps.push(at);if(taps.filter(t=>at-t<=1000).length>=5)goal('hasty');if(taps.length>=50)goal('rapidClick');if(taps.length>=3&&at-taps.at(-3)<=600)goal('triple');
      if(Math.abs(q.x-.5)<=.12&&Math.abs(q.y-.5)<=.12)goal('center');if(['title','period'].includes(kind)){goal('title');goal('center');}if(kind==='period')goal('period');if(kind==='dot')goal('dot');if(kind==='invisible')goal('invisibleButton');if(kind==='vanishing'&&dot().visible)goal('vanishingDot');
      if(Math.min(q.x,q.y,1-q.x,1-q.y)<=.05)goal('edge');if(p().cornersMask===15)goal('corners');if(p().regions===511)goal('regions');
      sequence(cw,k,1);sequence(ccw,k,-1);if(cw.length===4)goal('clockwise');if(ccw.length===4)goal('counterclockwise');
      if(q.x<.5){left++;right=0;}else{right++;left=0;}if(left>=20)goal('leftist');if(right>=20)goal('rightist');
      extended.tap(q,w,h,k,at);
      tracker.activity(at,idle,'click');tracker.click(q.x*w,q.y*h,w,h,at);
    }
    function down({id=1,x,y,kind='',pointerType='mouse',shiftKey=false},at=now()){
      if(!enabled||!inWorld(norm(x,y)))return;
      extended.begin(at);
      const idle=at-lastActivity;activity(at,'click');pointers.add(id);
      if(pointers.size>1){goal('two');engine.dispatch({type:'context'});g=null;clearCombos();return;}
      if(shiftKey)goal('two');const q=norm(x,y);g={id,start:at,lastAt:at,lastMotion:at,origin:{x,y},last:{x,y},q,kind,pointerType,idle,moved:false,length:0,points:[{x,y}],regions:1<<region(q),corners:0,edges:0,edgeLength:0,recent:[],brake:null,pendulum:null};
      tracker.beginTouch(x,y,at);
    }
    function updatePendulum(point){
      const q=norm(point.x,point.y),a=g.q;let state=g.pendulum;
      if(!state){const dx=q.x-a.x,dy=q.y-a.y;if(Math.max(Math.abs(dx),Math.abs(dy))<.2)return;state=g.pendulum={axis:Math.abs(dx)>Math.abs(dy)?'x':'y',start:Math.abs(dx)>Math.abs(dy)?a.x:a.y,extreme:Math.abs(dx)>Math.abs(dy)?q.x:q.y,other:Math.abs(dx)>Math.abs(dy)?a.y:a.x,dir:Math.sign(Math.abs(dx)>Math.abs(dy)?dx:dy),strokes:1,low:Math.min(Math.abs(dx)>Math.abs(dy)?a.x:a.y,Math.abs(dx)>Math.abs(dy)?q.x:q.y),high:Math.max(Math.abs(dx)>Math.abs(dy)?a.x:a.y,Math.abs(dx)>Math.abs(dy)?q.x:q.y)};return;}
      const value=q[state.axis],other=q[state.axis==='x'?'y':'x'];if(Math.abs(other-state.other)>.12){g.pendulum=null;return;}
      const delta=value-state.extreme;if(delta*state.dir>=0){state.extreme=value;state.low=Math.min(state.low,value);state.high=Math.max(state.high,value);}else if(Math.abs(delta)>=.2){const expected=state.dir>0?state.low:state.high;if(Math.abs(value-expected)>.12)return;state.dir=-state.dir;state.extreme=value;state.strokes++;if(state.strokes>=10)goal('pendulum');}
    }
    function move({id=1,x,y},at=now()){
      if(!enabled)return;activity(at);
      if(!g||g.id!==id||pointers.size!==1)return;const q=norm(x,y);if(!inWorld(q))return;
      const point={x,y},dt=at-g.lastAt,d=distance(point,g.last);if(dt<8&&d<jitter())return;
      if(dt<0||d>Math.hypot(w,h)*1.01){g.last=point;g.lastAt=at;g.recent=[];g.brake=null;return;}
      const wasMoved=g.moved;if(distance(point,g.origin)>jitter())g.moved=true;
      if(d<.5)return;g.length+=d;g.lastMotion=at;g.lastAt=at;g.last=point;
      if(distance(point,g.points.at(-1))>=Math.max(1,Math.min(w,h)*.003)){if(g.points.length>=3000)g.points=g.points.filter((_,i)=>i%2===0||i===g.points.length-1);g.points.push(point);}
      g.regions|=1<<region(q);const k=corner(q);if(k>=0)g.corners|=1<<k;
      const edge=q.x<=.1?1:q.x>=.9?2:q.y<=.1?4:q.y>=.9?8:0;if(q.x<=.1)g.edges|=1;if(q.x>=.9)g.edges|=2;if(q.y<=.1)g.edges|=4;if(q.y>=.9)g.edges|=8;if(edge)g.edgeLength+=d;
      if(g.moved){p().walkWidths=Math.min(100,p().walkWidths+(wasMoved?d:g.length)/w);dirty=true;if(p().walkWidths>=100)goal('mouseWalk');tracker.move(x,y,w,h,at);updatePendulum(point);}
      g.recent=g.recent.filter(v=>at-v.at<=250);g.recent.push({at,d});if(g.recent.reduce((n,v)=>n+v.d,0)>=Math.min(w,h)*.25)g.brake={at,point};else if(g.brake&&distance(g.brake.point,point)>jitter())g.brake=null;
    }
    function direction(value,at){if(previousDirection&&previousDirection!==value&&at-lastDirection<2000)goal('reverse');previousDirection=value;lastDirection=at;}
    function recordShape(id){if(!p().shapes.includes(id)){p().shapes.push(id);dirty=true;}goal(id==='x'?'crossMark':id);if(id==='x'){goal('multiply');goal('letterX');if([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].every(c=>has('letter'+c)))goal('alphabetMaster');}if(id==='circle'){goal('digit0');goal('letterO');}if(p().shapes.length>=5)goal('artist');if(p().shapes.length>=10)goal('artist10');}
    function finishStroke(stroke,at){
      const a=stroke.q,b=norm(stroke.last.x,stroke.last.y),dx=b.x-a.x,dy=b.y-a.y,elapsed=at-stroke.start;
      // Recognition consumes every intentional ink stroke, including short
      // crossbars. Movement achievements keep their separate travel minimum.
      const xs=stroke.points.map(v=>v.x),ys=stroke.points.map(v=>v.y),extent=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
      figures.stroke(stroke.points,w,h,{start:stroke.start,end:at,idle:stroke.idle});
      if(previousStroke&&at-previousStroke.at<=8000&&G.crossGlyph(previousStroke.points,stroke.points))recordShape('x');previousStroke={at,points:stroke.points};
      extended.stroke(stroke.points,w,h,at,{start:stroke.start});
      if(stroke.length<Math.min(w,h)*.12)return;goal('drag');
      if(dx>=.2&&Math.abs(dy)<=Math.abs(dx)*.55)goal('dragRight');if(dx<=-.2&&Math.abs(dy)<=Math.abs(dx)*.55)goal('dragLeft');if(dy<=-.2&&Math.abs(dx)<=Math.abs(dy)*.55){goal('dragUp');direction('up',at);}if(dy>=.2&&Math.abs(dx)<=Math.abs(dy)*.55){goal('dragDown');direction('down',at);}if(Math.abs(dx)>=.2&&Math.abs(dy)>=.2)goal('diagonal');
      if(a.x<=.1&&b.x>=.9){goal('cross');if(elapsed<=1000)goal('express');if(elapsed>=10000)goal('snail');}if(a.y<=.1&&b.y>=.9)goal('verticalCross');if(corner(a)===0&&corner(b)===3)goal('diagonalCross');
      if(stroke.length>=Math.min(w,h)*.6&&distance(stroke.origin,stroke.last)<=Math.min(w,h)*.08)goal('homecoming');
      if(stroke.regions===511)goal('oneStroke');if(stroke.edges===15&&stroke.corners===15&&stroke.edgeLength/stroke.length>=.85&&distance(stroke.origin,stroke.last)<=Math.min(w,h)*.08)goal('perimeter');
      let turns=0,dir=0,extreme=stroke.points[0].x;for(const point of stroke.points.slice(1)){const delta=point.x-extreme;if(!dir&&Math.abs(delta)>=w*.15){dir=Math.sign(delta);extreme=point.x;}else if(delta*dir>=0)extreme=point.x;else if(Math.abs(delta)>=w*.15){dir=-dir;extreme=point.x;turns++;}}if(turns>=3&&stroke.length>=Math.min(w,h)*.6)goal('zigzag');
    }
    function up({id=1,x,y},at=now()){
      const stroke=g;if(stroke?.id===id&&Number.isFinite(x)&&Number.isFinite(y)&&distance({x,y},stroke.last)>.5)move({id,x,y},at);
      tick(at);pointers.delete(id);if(!stroke||g!==stroke||stroke.id!==id){if(!pointers.size)g=null;return;}
      g=null;const duration=at-stroke.start,ink=stroke.moved||(stroke.length>=10&&stroke.points.some(point=>distance(point,stroke.origin)>=8));if(!ink){if(duration<1000)tap(norm(stroke.last.x,stroke.last.y),at,stroke.kind,duration,stroke.idle);if(duration>=2600&&duration<=3400)goal('timing');}else finishStroke(stroke,at);lastActivity=at;
    }
    function tick(at=now()){
      const delta=Math.max(0,at-clock);clock=at;if(!enabled)return;elapsed+=delta;p().activeMs=Math.min(Number.MAX_SAFE_INTEGER,p().activeMs+delta);dirty=dirty||delta>0;if(p().activeMs>=3600000)goal('playHour');tracker.tick(at);
      extended.tick(at,!!g||pointers.size>0);
      figures.tick(at,at-lastActivity,!!g||pointers.size>0);
      if(g&&!g.moved){const held=at-g.start;for(const [ms,id]of [[3000,'hold'],[10000,'hold10'],[30000,'hold30'],[60000,'hold60']])if(held>=ms)goal(id);if(held>=1800)engine.dispatch({type:'context'});if(held>=1400&&['title','period'].includes(g.kind))goal('selection');}
      if(g?.moved&&g.brake&&at-g.lastMotion>=2000&&distance(g.brake.point,g.last)<=jitter())goal('brake');
      if(!g&&!pointers.size){const idle=at-lastActivity;if(idle>=10000)goal('idle10');if(idle>=60000)goal('idle45');}if(at-lastSaved>=2000)save();
    }
    function dot(){return {...D.dotAt(elapsed,w,h),visible:enabled&&!has('vanishingDot')&&D.dotAt(elapsed,w,h).visible};}
    return {down,move,up,tick,activity,save,pause,resume,dot,direction:(d,at=now())=>direction(d,at),get elapsed(){return elapsed;},cancel(){g=null;pointers.clear();clearCombos();lastActivity=now();},resize(width,height){g=null;pointers.clear();clearCombos();w=width;h=height;clock=lastActivity=now();},hidden(wall=Date.now()){hiddenAt=wall;pause();},visible(wall=Date.now()){if(hiddenAt!==null){goal('return');if(wall-hiddenAt>=60000)goal('forgotten');hiddenAt=null;}resume();},reset(){g=null;pointers.clear();clearCombos();elapsed=0;dirty=false;hiddenAt=null;clock=lastActivity=lastSaved=now();enabled=true;}};
  }
  const api={create};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingPlay=api;
})(typeof globalThis!=='undefined'?globalThis:this);
