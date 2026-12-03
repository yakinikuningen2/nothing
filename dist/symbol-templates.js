(function(root){
  'use strict';
  const T=typeof module!=='undefined'&&module.exports?require('./glyph-templates.js'):root.NothingGlyphTemplates;
  const {line,arc,loop}=T,templates=[],add=(ids,...strokes)=>templates.push({ids:ids.split(','),strokes}),dot=(x,y)=>[{x,y},{x,y}];
  add('divide',line([0,.5],[1,.5]),dot(.5,.05),dot(.5,.95));
  add('greater',line([0,0],[1,.5],[0,1]));add('less',line([1,0],[0,.5],[1,1]));
  add('approximately',line([0,.3],[1,.3]),line([0,.7],[1,.7]),dot(.15,0),dot(.85,1));
  add('percentSign',loop(.2,.2,.16,.16),line([.85,0],[.15,1]),loop(.8,.8,.16,.16));
  add('percentSign',dot(.15,.15),line([.85,0],[.15,1]),dot(.85,.85));
  add('rootSign',line([0,.55],[.15,.45],[.35,1],[.55,0],[1,0]));
  add('integral',arc(.65,.2,.3,.2,-Math.PI*.2,-Math.PI,16).concat(line([.35,.2],[.65,.8]),arc(.35,.8,.3,.2,0,Math.PI*.8,16)));
  add('summation',line([1,0],[0,0],[.5,.5],[0,1],[1,1]));
  {const source=line([1,0],[0,0],[.5,.5],[0,1],[1,1]),soft=[source[0]];for(let i=1;i<source.length-1;i++){const a=source[i-1],b=source[i],c=source[i+1];for(let j=0;j<=4;j++){const t=j/4;soft.push({x:(1-t)**2*(b.x+(a.x-b.x)*.2)+2*t*(1-t)*b.x+t*t*(b.x+(c.x-b.x)*.2),y:(1-t)**2*(b.y+(a.y-b.y)*.2)+2*t*(1-t)*b.y+t*t*(b.y+(c.y-b.y)*.2)});}}soft.push(source.at(-1));add('summation',soft);}
  add('intersection',line([0,1],[0,.5]).concat(arc(.5,.5,.5,.5,Math.PI,Math.PI*2),line([1,.5],[1,1])));
  add('letterU,union',arc(.5,0,.5,1,Math.PI,0));
  add('intersection',arc(.5,1,.5,1,Math.PI,Math.PI*2));
  add('emptySet',loop(),line([.05,1],[.95,0]));
  add('leftParen',arc(1,.5,1,.5,Math.PI*.7,Math.PI*1.3));add('rightParen',arc(0,.5,1,.5,-Math.PI*.3,Math.PI*.3));
  add('leftParen',arc(1,.5,1,.5,Math.PI/2,Math.PI*1.5));add('rightParen',arc(0,.5,1,.5,-Math.PI/2,Math.PI/2));
  add('hashtag',line([.35,0],[.2,1]),line([.8,0],[.65,1]),line([0,.35],[1,.35]),line([0,.7],[1,.7]));
  add('atSign',loop(.5,.5,.5,.5),loop(.5,.5,.24,.25).concat(line([.74,.3],[.74,.68],[.88,.7],[1,.55])));
  // Common open-topped handwritten 3/5/6. These are independent style variants.
  add('digit3',line([.1,.08],[.6,0],[.85,.15],[.87,.3],[.64,.45],[.35,.5],[.65,.55],[.9,.72],[.85,.9],[.6,1],[.1,.94]));
  add('digit5',line([.92,0],[.15,0],[.15,.46],[.47,.41],[.72,.46],[.88,.61],[.89,.78],[.7,.96],[.22,.96]));
  add('digit6',line([.75,0],[.4,.05],[.18,.28],[.1,.59],[.14,.84],[.35,1],[.65,.97],[.83,.8],[.8,.56],[.6,.44],[.34,.45],[.12,.64]));
  const api={templates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingSymbols=api;
})(typeof globalThis!=='undefined'?globalThis:this);
