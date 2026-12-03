(function(root){
  'use strict';
  const T=typeof module!=='undefined'&&module.exports?require('./glyph-templates.js'):root.NothingGlyphTemplates;
  const S=typeof module!=='undefined'&&module.exports?require('./shape-recognition.js'):root.NothingShapes;
  const U=typeof module!=='undefined'&&module.exports?require('./symbol-templates.js'):root.NothingSymbols;
  const templates=[...T.templates,...U.templates].map(t=>({...t,ids:t.ids.includes('crossMark')?[...t.ids,'multiply']:t.ids.includes('letterU')?[...t.ids,'union']:t.ids}));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function bounds(strokes){const points=strokes.flat(),xs=points.map(p=>p.x),ys=points.map(p=>p.y);const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;return {x,y,w,h,size:Math.max(w,h),cx:x+w/2,cy:y+h/2};}
  function length(p){let n=0;for(let i=1;i<p.length;i++)n+=distance(p[i-1],p[i]);return n;}
  function segment(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
  function prepare(strokes){
    const b=bounds(strokes),total=strokes.reduce((s,p)=>s+length(p),0),scaleX=Math.max(b.w,b.size*.15),scaleY=Math.max(b.h,b.size*.15);
    const paths=strokes.map(p=>(length(p)<.001?Array.from({length:4},()=>p[0]):S.resample(p,Math.max(4,Math.round(80*length(p)/(total||1))))).map(q=>({x:(q.x-b.cx)/scaleX,y:(q.y-b.cy)/scaleY})));
    const segments=paths.flatMap(path=>path.slice(1).map((p,i)=>{const a=path[i],dx=p.x-a.x,dy=p.y-a.y;return {x:a.x,y:a.y,dx,dy,inv:1/(dx*dx+dy*dy||1)};}));
    return {b,total,paths,points:paths.flat(),segments};
  }
  const prepared=templates.map(t=>({...t,cloud:prepare(t.strokes)}));
  // X and the existing cross are the same drawing. Normalize both axes before
  // testing line intersections, so unequal arms and a tall/wide X stay valid.
  function crossGlyph(a,b){
    if([a,b].some(path=>!Array.isArray(path)||path.length<2||path.length>3000||path.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))))return false;
    const box=bounds([a,b]);if(box.size<30||Math.min(box.w,box.h)<box.size*.2||Math.min(distance(a[0],a.at(-1)),distance(b[0],b.at(-1)))<30)return false;
    const normalized=[a,b].map(path=>path.map(p=>({x:(p.x-box.x)/box.w*100,y:(p.y-box.y)/box.h*100})));
    return S.crossMark(...normalized);
  }
  function directed(points,segments){let sum=0,max=0;for(const p of points){let best=Infinity;for(const a of segments){const t=Math.max(0,Math.min(1,((p.x-a.x)*a.dx+(p.y-a.y)*a.dy)*a.inv)),x=p.x-a.x-t*a.dx,y=p.y-a.y-t*a.dy,d=x*x+y*y;if(d<best)best=d;}const value=Math.sqrt(best);sum+=value;max=Math.max(max,value);}return {mean:sum/points.length,max};}
  function compare(a,b){const ab=directed(a.points,b.segments),ba=directed(b.points,a.segments);return {error:(ab.mean+ba.mean)/2,max:Math.max(ab.max,ba.max)};}
  function recognize(strokes,{minimum=30,diagnostics=false}={}){
    if(!Array.isArray(strokes)||!strokes.length||strokes.length>8||strokes.some(p=>!Array.isArray(p)||p.length<1||p.length>3000||p.some(q=>!q||typeof q!=='object'||!Number.isFinite(q.x)||!Number.isFinite(q.y))))return diagnostics?{ids:[],scores:[]}:[];
    const polygonKind=strokes.length===1?polygon(strokes[0]):[];
    const input=prepare(strokes),{b,total}=input;if(b.size<minimum||total<b.size*.65||total>b.size*15)return diagnostics?{ids:[],scores:[]}:[];
    if(strokes.length===2&&crossGlyph(...strokes)){const ids=['letterX','crossMark','multiply'];return diagnostics?{ids,scores:[]}:ids;}
    // Deskew before anisotropic normalization: doing it afterwards amplifies a
    // tiny tilt in a thin line into a large error. Trial clouds are shared.
    const variants=[-.18,-.12,-.06,0,.06,.12,.18].map(angle=>{if(!angle)return input;const c=Math.cos(angle),s=Math.sin(angle);return prepare(strokes.map(path=>path.map(p=>({x:b.cx+(p.x-b.cx)*c-(p.y-b.cy)*s,y:b.cy+(p.x-b.cx)*s+(p.y-b.cy)*c}))));});
    const scores=[];
    for(const t of prepared){
      if(polygonKind.length&&t.ids.includes('digit0'))continue;
      const tb=t.cloud.b,thin=b.w/b.size<.22||b.h/b.size<.22,tThin=tb.w/tb.size<.22||tb.h/tb.size<.22;
      if(thin!==tThin)continue;
      if(tThin&&((b.w>b.h)!==(tb.w>tb.h)))continue;
      const ratio=(b.w/Math.max(b.h,1))/(tb.w/Math.max(tb.h,.001));if(!thin&&(ratio<.5||ratio>2))continue;
      const lengthRatio=(total/b.size)/(t.cloud.total/tb.size);if(lengthRatio<.65||lengthRatio>1.5)continue;
      let best={error:Infinity,max:Infinity};
      for(const cloud of variants){const result=compare(cloud,t.cloud);if(result.error<best.error)best=result;}
      scores.push({ids:t.ids,...best});
    }
    scores.sort((a,b)=>a.error-b.error);const first=scores[0],second=scores.find(s=>s.ids.join()!==first?.ids.join());
    const ids=first&&first.error<.036&&first.max<.16&&(!second||second.error-first.error>=.009)?first.ids.slice():[];
    return diagnostics?{ids,scores:scores.slice(0,4)}:ids;
  }
  // Closed polygons use edge distance, corner angle and circularity together.
  function polygon(raw){
    const b=bounds([raw]);if(b.size<30||Math.min(b.w,b.h)<b.size*.35||distance(raw[0],raw.at(-1))>b.size*.15)return [];
    const p=S.resample(raw,96);let k=1;for(let i=2;i<p.length;i++)if(distance(p[0],p[i])>distance(p[0],p[k]))k=i;
    function simplify(points){if(points.length<3)return points;let far=0,index=0;for(let i=1;i<points.length-1;i++){const d=segment(points[i],points[0],points.at(-1));if(d>far){far=d;index=i;}}return far>b.size*.035?[...simplify(points.slice(0,index+1)).slice(0,-1),...simplify(points.slice(index))]:[points[0],points.at(-1)];}
    const v=[...simplify(p.slice(0,k+1)).slice(0,-1),...simplify(p.slice(k)).slice(0,-1)];let changed=true;while(changed&&v.length>3){changed=false;for(let i=0;i<v.length;i++)if(segment(v[i],v[(i+v.length-1)%v.length],v[(i+1)%v.length])<b.size*.045){v.splice(i,1);changed=true;break;}}
    if(![4,5,6].includes(v.length))return [];
    let area=0,sign=0;const angles=[];for(let i=0;i<v.length;i++){const a=v[i],q=v[(i+1)%v.length],r=v[(i+2)%v.length],cross=(q.x-a.x)*(r.y-q.y)-(q.y-a.y)*(r.x-q.x);if(sign&&Math.sign(cross)!==sign)return [];sign=Math.sign(cross);area+=a.x*q.y-q.x*a.y;angles.push(Math.acos(Math.max(-1,Math.min(1,((a.x-q.x)*(r.x-q.x)+(a.y-q.y)*(r.y-q.y))/(distance(a,q)*distance(r,q)))))*180/Math.PI);}
    const error=p.reduce((n,q)=>n+Math.min(...v.map((a,i)=>segment(q,a,v[(i+1)%v.length]))),0)/p.length/b.size;
    if(Math.abs(area)/2<b.w*b.h*.35||error>.015||!angles.every(a=>a>=45&&a<=150))return [];
    if(v.length===4){const top=v.reduce((a,q)=>q.y<a.y?q:a),bottom=v.reduce((a,q)=>q.y>a.y?q:a),left=v.reduce((a,q)=>q.x<a.x?q:a),right=v.reduce((a,q)=>q.x>a.x?q:a);if(Math.abs(top.x-b.cx)<b.w*.2&&Math.abs(bottom.x-b.cx)<b.w*.2&&Math.abs(left.y-b.cy)<b.h*.2&&Math.abs(right.y-b.cy)<b.h*.2)return ['diamond'];return [];}
    return [v.length===5?'pentagon':'hexagon'];
  }
  function doubleCircle(strokes){
    if(strokes.length===2&&strokes.every(p=>S.recognize(p).includes('circle'))){const [a,b]=strokes.map(p=>bounds([p])),ratio=Math.min(a.size,b.size)/Math.max(a.size,b.size);return ratio>=.35&&ratio<=.8&&Math.hypot(a.cx-b.cx,a.cy-b.cy)<=Math.max(a.size,b.size)*.18;}
    if(strokes.length!==1)return false;const raw=S.resample(strokes[0],193),mid=96;return raw.length===193&&S.recognize(raw.slice(0,mid+1)).includes('circle')&&S.recognize(raw.slice(mid)).includes('circle')&&distance(raw[0],raw[mid])<bounds(strokes).size*.2;
  }
  const api={recognize,crossGlyph,polygon,doubleCircle,bounds,length,segment,templates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingGlyphs=api;
})(typeof globalThis!=='undefined'?globalThis:this);
