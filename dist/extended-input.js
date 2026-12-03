(function(root){
  'use strict';
  const G=typeof module!=='undefined'&&module.exports?require('./glyph-recognition.js'):root.NothingGlyphs;
  const S=typeof module!=='undefined'&&module.exports?require('./shape-recognition.js'):root.NothingShapes;
  const W=typeof module!=='undefined'&&module.exports?require('./achievement-wave2.js'):root.NothingWave2;
  const Third=typeof module!=='undefined'&&module.exports?require('./achievement-wave3.js'):root.NothingWave3;
  const shapeIds=new Set([...W.shapeIds,...Third.shapeIds]);
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function straight(points,w,h){const a=points[0],b=points.at(-1),chord=d(a,b),min=Math.min(w,h);return chord>=min*.2&&G.length(points)/chord<=1.08&&points.every(p=>G.segment(p,a,b)<=min*.04);}
  function simplify(points,tolerance){if(points.length<3)return points;let far=0,index=0;for(let i=1;i<points.length-1;i++){const value=G.segment(points[i],points[0],points.at(-1));if(value>far){far=value;index=i;}}return far>tolerance?[...simplify(points.slice(0,index+1),tolerance).slice(0,-1),...simplify(points.slice(index),tolerance)]:[points[0],points.at(-1)];}
  function create({goal,has,progress,recordShape,saveDirty,onRecognized=()=>{}}){
    let focus=null,focusCount=0,compass=0,nOrder=0,previous=null,batch=[],ended=0;
    function reset(){focus=null;focusCount=compass=nOrder=0;previous=null;batch=[];ended=0;}
    function tap(q,w,h,k,at){
      const copy=[{x:q.x*w,y:q.y*h},{x:q.x*w,y:q.y*h}];copy.worldW=w;copy.worldH=h;copy.startedAt=copy.endedAt=at;append(copy,w,h,at);
      if(!has('focus30')){if(!focus||Math.hypot((q.x-focus.x)*w,(q.y-focus.y)*h)>Math.min(w,h)*.04){focus=q;focusCount=0;}if(++focusCount>=30)goal('focus30');}
      if(progress().tapCount>=101)goal('prime101');if(progress().tapCount>=111)goal('repdigit111');
      const edge=q.y<=.1&&Math.abs(q.x-.5)<=.12?0:q.x>=.9&&Math.abs(q.y-.5)<=.12?1:q.y>=.9&&Math.abs(q.x-.5)<=.12?2:q.x<=.1&&Math.abs(q.y-.5)<=.12?3:-1;
      if(edge>=0){goal(['north','east','south','west'][edge]);progress().cardinals|=1<<edge;saveDirty();if(progress().cardinals===15)goal('cardinals');}
      if(edge===compass){if(++compass===4){goal('compass');compass=0;}}else compass=edge===0?1:0;
      const order=[2,0,3,1];if(k===order[nOrder]){if(++nOrder===4){goal('cornerN');nOrder=0;}}else nOrder=k===2?1:0;
    }
    function classify(a,b){const angle=Math.atan2(b.y-a.y,b.x-a.x);return (Math.round(angle/(Math.PI/4))+8)%8;}
    function flush(){
      if(!batch.length)return;const strokes=batch;batch=[];
      const recognized=G.recognize(strokes,{minimum:30});
      if(recognized.includes('crossMark')){recordShape('x');goal('letterX');}
      for(const id of recognized.filter(id=>id!=='crossMark')){if(shapeIds.has(id))recordShape(id);else goal(id);}
      if(G.doubleCircle(strokes)){recordShape('doubleCircle');recognized.push('doubleCircle');}
      onRecognized(strokes,recognized,strokes[0].worldW,strokes[0].worldH,Math.min(...strokes.map(s=>s.startedAt??ended)),Math.max(...strokes.map(s=>s.endedAt??ended)));
      if(Array.from({length:10},(_,n)=>has('digit'+n)).every(Boolean))goal('mathematician');
      if([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].every(c=>has('letter'+c)))goal('alphabetMaster');
    }
    function begin(at){if(batch.length&&at-ended>=3000)flush();}
    function tick(at,pressed){if(!pressed&&batch.length&&at-ended>=3000)flush();}
    function stroke(points,w,h,at,{start=at}={}){
      const min=Math.min(w,h),a={x:points[0].x/w,y:points[0].y/h},b={x:points.at(-1).x/w,y:points.at(-1).y/h};
      if(a.x>=.9&&b.x<=.1)goal('reverseCross');if(a.y>=.9&&b.y<=.1)goal('reverseVertical');if(a.x>=.9&&a.y<=.1&&b.x<=.1&&b.y>=.9)goal('otherDiagonal');
      if(d(a,b)>=.2){progress().directions|=1<<classify(a,b);saveDirty();if(progress().directions===255)goal('eightDirections');}
      let corners=0,hSide=null,vSide=null,hTrips=0,vTrips=0;
      for(const p of points){const q={x:p.x/w,y:p.y/h},corner=(q.x<=.1||q.x>=.9)&&(q.y<=.1||q.y>=.9)?(q.x<.5?0:1)+(q.y<.5?0:2):-1;if(corner>=0)corners|=1<<corner;
        const hs=q.x<=.1?0:q.x>=.9?1:null,vs=q.y<=.1?0:q.y>=.9?1:null;if(hs!==null){if(hSide!==null&&hSide!==hs)hTrips++;hSide=hs;}if(vs!==null){if(vSide!==null&&vSide!==vs)vTrips++;vSide=vs;}}
      if(corners===15)goal('cornerTour');if(hTrips>=6)goal('horizontalTrips');if(vTrips>=6)goal('verticalTrips');
      if(straight(points,w,h)&&((a.x<=.1&&b.x>=.9)||(a.x>=.9&&b.x<=.1)||(a.y<=.1&&b.y>=.9)||(a.y>=.9&&b.y<=.1)))goal('shortest');
      const normalized=points.map(p=>({x:p.x/w,y:p.y/h})),vertices=simplify(normalized,.035),legs=[];let directions=0;
      for(let i=1;i<vertices.length;i++){const u=vertices[i-1],v=vertices[i];if(d(u,v)<.15)continue;const direction=classify(u,v);legs.push({x:v.x-u.x,y:v.y-u.y});if(direction%2===0)directions|=1<<(direction/2);}
      if(directions===15)goal('lostDirections');for(let i=1;i<legs.length;i++){const u=legs[i-1],v=legs[i],angle=Math.acos(Math.max(-1,Math.min(1,(u.x*v.x+u.y*v.y)/(Math.hypot(u.x,u.y)*Math.hypot(v.x,v.y)))))*180/Math.PI;if(angle>=160)goal('uTurn');else if(angle>=70&&angle<=110)goal('rightAngle');else if(angle>110&&angle<160)goal('acuteAngle');}
      for(const id of G.polygon(points))recordShape(id);
      const diagonal=(a.x<=.1&&a.y<=.1&&b.x>=.9&&b.y>=.9)||(b.x<=.1&&b.y<=.1&&a.x>=.9&&a.y>=.9)?1:(a.x>=.9&&a.y<=.1&&b.x<=.1&&b.y>=.9)||(b.x>=.9&&b.y<=.1&&a.x<=.1&&a.y>=.9)?2:0;
      if(previous&&at-previous.at<=8000){
        if(diagonal&&previous.diagonal&&diagonal!==previous.diagonal)goal('crossroads');
        if(straight(points,w,h)&&straight(previous.points,w,h)){const c=previous.points[0],e=previous.points.at(-1),u={x:points.at(-1).x-points[0].x,y:points.at(-1).y-points[0].y},v={x:e.x-c.x,y:e.y-c.y},lu=Math.hypot(u.x,u.y),lv=Math.hypot(v.x,v.y),angle=Math.acos(Math.min(1,Math.abs((u.x*v.x+u.y*v.y)/(lu*lv))))*180/Math.PI,spacing=Math.abs(u.x*(c.y-points[0].y)-u.y*(c.x-points[0].x))/lu,proj=p=>((p.x-points[0].x)*u.x+(p.y-points[0].y)*u.y)/lu,overlap=Math.min(lu,Math.max(proj(c),proj(e)))-Math.max(0,Math.min(proj(c),proj(e)));if(angle<=12&&spacing>=min*.08&&spacing<=min*.45&&overlap>=Math.min(lu,lv)*.5)goal('parallel');}
        const p=previous.points,b1=G.bounds([p]),b2=G.bounds([points]),ratio=b1.size/b2.size;
        if(G.length(p)>=min*.25&&G.length(points)>=min*.25&&ratio>=.8&&ratio<=1.25&&Math.hypot(b1.cx-b2.cx,b1.cy-b2.cy)<=min*.06){const x=S.resample(p),y=S.resample(points),error=(reverse)=>x.reduce((n,q,i)=>n+d(q,y[reverse?63-i:i]),0)/64;if(Math.min(error(false),error(true))<=min*.045)goal('doppelganger');}
      }
      previous={points,at,diagonal};
      const copy=points.map(p=>({...p}));copy.worldW=w;copy.worldH=h;copy.startedAt=start;copy.endedAt=at;append(copy,w,h,at);
    }
    function append(copy,w,h,at){if(batch.length){const box=G.bounds(batch),next=G.bounds([copy]),gap=Math.hypot(Math.max(0,box.x-next.x-next.w,next.x-box.x-box.w),Math.max(0,box.y-next.y-next.h,next.y-box.y-box.h));if(batch.length>=8||gap>Math.max(box.size,next.size,30)*1.25)flush();}batch.push(copy);ended=at;}
    return {tap,stroke,tick,begin,reset,flush};
  }
  const api={create,straight,simplify};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingExtended=api;
})(typeof globalThis!=='undefined'?globalThis:this);
