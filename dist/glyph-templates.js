(function(root){
  'use strict';
  // Original geometric templates. Coordinates only; nothing is rendered.
  const line=(...xy)=>xy.map(([x,y])=>({x,y}));
  const arc=(cx,cy,rx,ry,start,end,n=25)=>Array.from({length:n},(_,i)=>({x:cx+rx*Math.cos(start+(end-start)*i/(n-1)),y:cy+ry*Math.sin(start+(end-start)*i/(n-1))}));
  const loop=(cx=.5,cy=.5,rx=.34,ry=.5)=>arc(cx,cy,rx,ry,-Math.PI/2,Math.PI*1.5,49);
  const templates=[];
  function add(ids,...strokes){templates.push({ids:ids.split(','),strokes});}
  add('digit0,letterO',loop());
  add('digit1,letterI',line([.5,0],[.5,1]));
  add('digit1',line([.25,.2],[.5,0],[.5,1]));
  add('digit2', [...arc(.5,.25,.4,.25,Math.PI,Math.PI*2,20),...line([.9,.3],[.1,1],[.95,1])]);
  add('digit3',[...arc(.35,.25,.5,.25,-Math.PI/2,Math.PI/2,20),...arc(.35,.75,.5,.25,-Math.PI/2,Math.PI/2,20)]);
  add('digit4',line([.72,0],[.1,.65],[.95,.65]),line([.72,0],[.72,1]));
  add('digit5',line([.9,0],[.15,0],[.15,.48]),[...line([.15,.48],[.4,.4]),...arc(.45,.7,.42,.3,-Math.PI/2,Math.PI/2,24)]);
  add('digit6',[...arc(.5,.5,.36,.5,-Math.PI/2,-Math.PI,16),...arc(.5,.7,.36,.3,Math.PI,-Math.PI,36)]);
  add('digit7',line([.05,0],[.95,0],[.3,1]));
  add('digit8',[...loop(.5,.25,.3,.25),...loop(.5,.75,.38,.25)]);
  add('digit8',loop(.5,.25,.3,.25),loop(.5,.75,.38,.25));
  add('digit9',[...arc(.5,.3,.36,.3,0,-Math.PI*2,40),...line([.86,.3],[.78,.72],[.45,1])]);
  add('letterA',line([0,1],[.5,0],[1,1]),line([.23,.58],[.77,.58]));
  add('letterB',line([0,1],[0,0]),[...arc(0,.25,.8,.25,-Math.PI/2,Math.PI/2),...arc(0,.75,.9,.25,-Math.PI/2,Math.PI/2)]);
  add('letterC',arc(.55,.5,.5,.5,-Math.PI*.25,-Math.PI*1.75,41));
  add('letterD',line([0,1],[0,0]),arc(0,.5,.9,.5,-Math.PI/2,Math.PI/2,41));
  add('letterE',line([.9,0],[0,0],[0,1],[.9,1]),line([0,.5],[.7,.5]));
  add('letterF',line([0,1],[0,0],[.9,0]),line([0,.5],[.7,.5]));
  add('letterG',[...arc(.55,.5,.5,.5,-Math.PI*.25,-Math.PI*1.75,41),...line([.904,.854],[1,.65],[1,.55],[.55,.55])]);
  add('letterH',line([0,0],[0,1]),line([1,0],[1,1]),line([0,.5],[1,.5]));
  add('letterI',line([0,0],[1,0]),line([.5,0],[.5,1]),line([0,1],[1,1]));
  add('letterJ',[...line([.85,0],[.85,.7]),...arc(.45,.7,.4,.3,0,Math.PI,25)]);
  add('letterK',line([0,0],[0,1]),line([.9,0],[0,.5],[1,1]));
  add('letterL',line([0,0],[0,1],[.9,1]));
  add('letterM',line([0,1],[0,0],[.5,.55],[1,0],[1,1]));
  add('letterN',line([0,1],[0,0],[1,1],[1,0]));
  add('letterP',line([0,1],[0,0]),arc(0,.25,.9,.25,-Math.PI/2,Math.PI/2,29));
  add('letterQ',loop(),line([.55,.7],[1.02,1.1]));
  add('letterR',line([0,1],[0,0]),arc(0,.25,.9,.25,-Math.PI/2,Math.PI/2,29),line([0,.5],[.95,1]));
  add('letterS',[...arc(.5,.25,.4,.25,-Math.PI*.2,-Math.PI*1.5,25),...arc(.5,.75,.4,.25,-Math.PI/2,Math.PI*.8,25)]);
  add('letterT',line([0,0],[1,0]),line([.5,0],[.5,1]));
  add('letterU',[...line([0,0],[0,.65]),...arc(.5,.65,.5,.35,Math.PI,0,25),...line([1,.65],[1,0])]);
  add('letterV',line([0,0],[.5,1],[1,0]));
  add('letterW',line([0,0],[.23,1],[.5,.4],[.77,1],[1,0]));
  add('letterX,crossMark',line([0,0],[1,1]),line([1,0],[0,1]));
  add('letterY',line([0,0],[.5,.5],[1,0]),line([.5,.5],[.5,1]));
  add('letterZ',line([0,0],[1,0],[0,1],[1,1]));
  add('plus',line([0,.5],[1,.5]),line([.5,0],[.5,1]));
  add('minus',line([0,.5],[1,.5]));
  add('equals',line([0,.25],[1,.25]),line([0,.75],[1,.75]));
  add('notEqual',line([0,.25],[1,.25]),line([0,.75],[1,.75]),line([.8,0],[.2,1]));
  // Rounded M/W are common on glass. Add geometry variants, not looser scores.
  for(const id of ['letterM','letterW']){const source=templates.find(t=>t.ids.includes(id)).strokes[0],soft=[source[0]];for(let i=1;i<source.length-1;i++){const a=source[i-1],b=source[i],c=source[i+1],start={x:b.x+(a.x-b.x)*.2,y:b.y+(a.y-b.y)*.2},end={x:b.x+(c.x-b.x)*.2,y:b.y+(c.y-b.y)*.2};for(let j=0;j<=4;j++){const t=j/4;soft.push({x:(1-t)**2*start.x+2*t*(1-t)*b.x+t*t*end.x,y:(1-t)**2*start.y+2*t*(1-t)*b.y+t*t*end.y});}}soft.push(source.at(-1));add(id,soft);}
  const api={templates,line,arc,loop};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingGlyphTemplates=api;
})(typeof globalThis!=='undefined'?globalThis:this);
