(function(root){
  'use strict';
  const S=typeof module!=='undefined'&&module.exports?require('./shape-recognition.js'):root.NothingShapes;
  const G=typeof module!=='undefined'&&module.exports?require('./glyph-recognition.js'):root.NothingGlyphs;
  const E=typeof module!=='undefined'&&module.exports?require('./extended-input.js'):root.NothingExtended;
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  function intersects(a,b,c,e){return cross(a,b,c)*cross(a,b,e)<-1e-6&&cross(c,e,a)*cross(c,e,b)<-1e-6;}
  function inside(q,path){let yes=false;for(let i=0,j=path.length-1;i<path.length;j=i++){const a=path[i],b=path[j];if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;}
  function turns(p,closed){const angles=[];for(let i=closed?0:1;i<(closed?p.length:p.length-1);i++){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],u={x:b.x-a.x,y:b.y-a.y},v={x:c.x-b.x,y:c.y-b.y};angles.push(Math.atan2(u.x*v.y-u.y*v.x,u.x*v.x+u.y*v.y));}return angles;}
  function symmetry(strokes,mode){const b=G.bounds(strokes);if(b.size<10)return false;const sample=strokes.flatMap(p=>G.length(p)>.01?S.resample(p,32):p),err=sample.reduce((sum,p)=>{const q={x:mode==='ud'?p.x:2*b.cx-p.x,y:mode==='lr'?p.y:2*b.cy-p.y};return sum+Math.min(...sample.map(v=>d(q,v)));},0)/sample.length/b.size;return err<=.065;}
  function analyse(raw,w,h){
    const b=G.bounds([raw]),length=G.length(raw),closed=raw.length>=4&&length>b.size*2&&d(raw[0],raw.at(-1))<=b.size*.22;
    const normalized=raw.map(p=>({x:(p.x-b.x)/(b.size||1)*200,y:(p.y-b.y)/(b.size||1)*200})),sample=S.resample(raw,96),ring=closed?sample.slice(0,-1):sample;
    const turn=turns(ring,closed),sum=turn.reduce((s,a)=>s+Math.abs(a),0),smooth=sum>.7&&Math.max(...turn.map(Math.abs))<.75;
    let vertices;if(closed){let k=1;for(let i=2;i<sample.length;i++)if(d(sample[0],sample[i])>d(sample[0],sample[k]))k=i;vertices=[...E.simplify(sample.slice(0,k+1),b.size*.018).slice(0,-1),...E.simplify(sample.slice(k),b.size*.018).slice(0,-1)];}else vertices=E.simplify(sample,b.size*.035);
    let changed=true;while(changed&&vertices.length>3){changed=false;for(let i=0;i<(closed?vertices.length:vertices.length-1);i++){const j=(i+1)%vertices.length;if(d(vertices[i],vertices[j])<b.size*.08){vertices[i]={x:(vertices[i].x+vertices[j].x)/2,y:(vertices[i].y+vertices[j].y)/2};vertices.splice(j,1);changed=true;break;}}if(changed)continue;for(let i=closed?0:1;i<(closed?vertices.length:vertices.length-1);i++)if(G.segment(vertices[i],vertices[(i+vertices.length-1)%vertices.length],vertices[(i+1)%vertices.length])<b.size*.013){vertices.splice(i,1);changed=true;break;}}
    const vt=turns(vertices,closed),corners=vt.filter(a=>Math.abs(a)>.45).length;
    const concentrated=turn.map(Math.abs).sort((a,b)=>b-a).slice(0,Math.min(turn.length,vertices.length*3)).reduce((s,a)=>s+a,0)/(sum||1)>.65;
    const polygon=closed&&vertices.length<=10&&vertices.length>=3&&corners===vertices.length&&concentrated&&vertices.every((_,i)=>Math.sign(vt[i])===Math.sign(vt[0]));
    const kinds=new Set(b.size>=12?S.recognize(normalized):[]);if(polygon)kinds.delete('circle');
    if(b.size>=12)for(const kind of G.polygon(normalized))kinds.add(kind);
    if(polygon&&[7,8,10].includes(vertices.length))kinds.add(({7:'heptagon',8:'octagon',10:'decagon'})[vertices.length]);
    if(polygon&&vertices.length===4){const edges=vertices.map((p,i)=>({x:vertices[(i+1)%4].x-p.x,y:vertices[(i+1)%4].y-p.y})),parallel=(a,c)=>Math.abs(a.x*c.x+a.y*c.y)/(Math.hypot(a.x,a.y)*Math.hypot(c.x,c.y))>.92;if(parallel(edges[0],edges[2])&&parallel(edges[1],edges[3]))kinds.add('parallelogram');if(vt.every(a=>Math.abs(Math.abs(a)-Math.PI/2)<.35)){kinds.add('rectangle');kinds.add('square');}}
    const radii=sample.map(p=>Math.hypot((p.x-b.cx)/(b.w||1),(p.y-b.cy)/(b.h||1))),mean=radii.reduce((s,r)=>s+r,0)/radii.length,radial=Math.sqrt(radii.reduce((s,r)=>s+(r-mean)**2,0)/radii.length)/(mean||1);
    const round=closed&&!polygon&&smooth&&radial<.2;if(round){kinds.add('ellipse');if(b.w/b.h>.65&&b.w/b.h<1.55)kinds.add('circle');}
    if(!closed&&smooth){const a=raw[0],z=raw.at(-1),center={x:(a.x+z.x)/2,y:(a.y+z.y)/2},radius=d(a,z)/2,rs=sample.map(p=>d(p,center)),cv=Math.sqrt(rs.reduce((n,r)=>n+(r-radius)**2,0)/rs.length)/(radius||1);if(cv<.22&&length/(Math.PI*radius)>.7&&length/(Math.PI*radius)<1.3)kinds.add('semicircle');}
    const winding=turn.reduce((s,a)=>s+a,0);
    return {b,length,closed,smooth:smooth&&!polygon,corners:polygon?vertices.length:corners,kinds:[...kinds],vertices,winding,round,raw,sample};
  }
  function create({goal,recordShape}){
    let lines=[],figures=[],durations=[],rest=null;
    function reset(){lines=[];figures=[];durations=[];rest=null;}
    function pen(count,ms){if(count>=1&&count<=5)goal(['','onePen','twoPens','threePens','fourPens','fivePens'][count]);if(ms<=1000)goal('fastDrawing');}
    function figure(paths,ids,w,h,at){
      if(!ids.length)return;const b=G.bounds(paths),q={x:b.cx/w,y:b.cy/h},existing=figures.find(f=>Math.abs(f.q.x-q.x)<.015&&Math.abs(f.q.y-q.y)<.015&&Math.abs(f.b.size-b.size)<b.size*.06&&at-f.at<5000);if(existing){existing.ids=[...new Set([...existing.ids,...ids])];return;}
      for(const id of ids){const matches=figures.filter(f=>f.ids.includes(id)),positions=[];for(const f of [...matches,{q}])if(positions.every(p=>d(p,f.q)>.18))positions.push(f.q);if(positions.length>=3)goal('clones');}
      figures.push({paths:paths.map(p=>S.resample(p,32)),ids,q,b,at});if(figures.length>12)figures.shift();
    }
    function stroke(raw,w,h,{start,end,idle=0}){
      const a=analyse(raw,w,h);if(a.b.size<10)return;
      goal(a.closed?'closedWorld':'openWorld');if(a.closed)goal('homecoming');if(a.smooth)goal('curvedBeauty');if(a.corners)goal('angularWorld');if(a.corners>=3)goal('manyCorners');
      for(const [mode,id]of [['lr','mirrorLR'],['ud','mirrorUD'],['point','pointSymmetry']])if(symmetry([raw],mode))goal(id);
      if(a.closed&&a.b.w>a.b.h*1.35)goal('wideFigure');if(a.closed&&a.b.h>a.b.w*1.35)goal('tallFigure');if(a.b.size<=Math.min(w,h)*.2)goal('miniature');
      if(a.b.y+a.b.h<=h*.52)goal('northTraveler');if(a.b.y>=h*.48)goal('southTraveler');if(a.b.x+a.b.w<=w*.52)goal('westTraveler');if(a.b.x>=w*.48)goal('eastTraveler');
      for(const kind of a.kinds)recordShape(kind);
      if(a.round){goal(a.winding>0?'clockwiseCircle':'counterCircle');}
      if(G.doubleCircle([raw])){recordShape('circle');recordShape('ellipse');recordShape('doubleCircle');goal('secondLap');goal(a.winding>0?'clockwiseCircle':'counterCircle');}
      if(a.kinds.length)pen(1,end-start);
      const sample=S.resample(raw,32);for(const previous of lines)if(sample.some((p,i)=>i&&previous.some((q,j)=>j&&intersects(sample[i-1],p,previous[j-1],q)))){goal('crossPast');break;}
      if(a.closed){for(const f of figures){if(!f.paths.length||f.paths.some(p=>d(p[0],p.at(-1))>f.b.size*.25))continue;const other=f.paths[0],hit=sample.some((p,i)=>i&&other.some((q,j)=>j&&intersects(sample[i-1],p,other[j-1],q))),contained=sample.every(p=>inside(p,other)),contains=other.every(p=>inside(p,sample));if((contained&&a.b.size<f.b.size*.9)||(contains&&f.b.size<a.b.size*.9))goal('nested');if(hit||contained||contains)goal('overlapping');else if(a.b.x>f.b.x+f.b.w||a.b.x+a.b.w<f.b.x||a.b.y>f.b.y+f.b.h||a.b.y+a.b.h<f.b.y)goal('isolated');}}
      if(a.kinds.length)figure([raw],a.kinds,w,h,end);lines.push(sample);if(lines.length>16)lines.shift();
      if(idle>=10000)goal('stillThenMove');rest=end;durations.push(end-start);if(durations.length>3)durations.shift();if(durations.length===3&&Math.max(...durations)-Math.min(...durations)<=Math.max(150,durations.reduce((s,n)=>s+n,0)/3*.25))goal('sameTempo');
    }
    function recognized(paths,ids,w,h,start,end){if(!ids.length)return;pen(paths.length,end-start);for(const [mode,id]of [['lr','mirrorLR'],['ud','mirrorUD'],['point','pointSymmetry']])if(symmetry(paths,mode))goal(id);figure(paths,ids,w,h,end);}
    return {stroke,recognized,reset,activity(){rest=null;},tick(at,idle,pressed){if(rest!==null&&!pressed&&idle>=10000){goal('moveThenStill');rest=null;}},get historySize(){return {lines:lines.length,figures:figures.length};}};
  }
  const api={create,analyse,symmetry,intersects,inside};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingFigures=api;
})(typeof globalThis!=='undefined'?globalThis:this);
