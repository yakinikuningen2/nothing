(function(root){
  'use strict';
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function resample(points,n=64){
    let length=0;for(let i=1;i<points.length;i++)length+=dist(points[i-1],points[i]);if(length<1e-8)return [];
    const out=[{...points[0]}],step=length/(n-1);let carry=0,previous=points[0];
    for(let i=1;i<points.length;i++){const end=points[i];let d=dist(previous,end);while(carry+d>=step&&out.length<n){const t=(step-carry)/d;previous={x:previous.x+(end.x-previous.x)*t,y:previous.y+(end.y-previous.y)*t};out.push(previous);d=dist(previous,end);carry=0;}carry+=d;previous=end;}
    while(out.length<n)out.push({...points.at(-1)});return out;
  }
  function bounds(p){const xs=p.map(q=>q.x),ys=p.map(q=>q.y);return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};}
  function segment(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
  function simplify(p,tolerance){if(p.length<3)return p;let far=0,k=0;for(let i=1;i<p.length-1;i++){const d=segment(p[i],p[0],p.at(-1));if(d>far){far=d;k=i;}}return far>tolerance?[...simplify(p.slice(0,k+1),tolerance).slice(0,-1),...simplify(p.slice(k),tolerance)]:[p[0],p.at(-1)];}
  function polygon(p,size){let k=1;for(let i=2;i<p.length;i++)if(dist(p[0],p[i])>dist(p[0],p[k]))k=i;const v=[...simplify(p.slice(0,k+1),size*.06).slice(0,-1),...simplify(p.slice(k),size*.06).slice(0,-1)];let changed=true;while(changed&&v.length>3){changed=false;for(let i=0;i<v.length;i++)if(segment(v[i],v[(i+v.length-1)%v.length],v[(i+1)%v.length])<size*.07){v.splice(i,1);changed=true;break;}}return v;}
  function normalize(points){const b=bounds(points),size=Math.max(b.right-b.left,b.bottom-b.top)||1;const mean=points.reduce((s,p)=>({x:s.x+p.x/points.length,y:s.y+p.y/points.length}),{x:0,y:0});return points.map(p=>({x:(p.x-mean.x)/size,y:(p.y-mean.y)/size}));}
  function polyline(vertices){return [...vertices,vertices[0]];}
  const starVertices=Array.from({length:5},(_,i)=>({x:Math.cos(-Math.PI/2+i*Math.PI*2/5),y:Math.sin(-Math.PI/2+i*Math.PI*2/5)}));
  const templates={star:[polyline([0,2,4,1,3].map(i=>starVertices[i])),polyline(Array.from({length:10},(_,i)=>({x:Math.cos(-Math.PI/2+i*Math.PI/5)*(i%2?.42:1),y:Math.sin(-Math.PI/2+i*Math.PI/5)*(i%2?.42:1)})))],heart:[Array.from({length:129},(_,i)=>{const t=i/128*Math.PI*2;return {x:16*Math.sin(t)**3,y:-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))};})]};
  const prepared=Object.fromEntries(Object.entries(templates).map(([id,paths])=>[id,paths.map(path=>normalize(resample(path)))]));
  function match(points,template){
    const p=normalize(resample(points));let best=Infinity;
    for(const reverse of [false,true])for(let offset=0;offset<64;offset+=4){const ordered=Array.from({length:64},(_,i)=>p[(offset+(reverse?64-i:i))%64]);let dot=0,cross=0;for(let i=0;i<64;i++){dot+=ordered[i].x*template[i].x+ordered[i].y*template[i].y;cross+=ordered[i].x*template[i].y-ordered[i].y*template[i].x;}const angle=Math.atan2(cross,dot),c=Math.cos(angle),s=Math.sin(angle);let error=0;for(let i=0;i<64;i++){const q=ordered[i];error+=Math.hypot(q.x*c-q.y*s-template[i].x,q.x*s+q.y*c-template[i].y);}best=Math.min(best,error/64);}
    return best;
  }
  function recognize(raw){
    if(raw.length<5||raw.length>3000||raw.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return [];
    const b=bounds(raw),w=b.right-b.left,h=b.bottom-b.top,size=Math.max(w,h);if(size<30||Math.min(w,h)<size*.18||dist(raw[0],raw.at(-1))>size*.25)return [];
    let path=0;for(let i=1;i<raw.length;i++){path+=dist(raw[i-1],raw[i]);if(path>size*12)return [];}
    if(path<size*2)return [];const p=resample(raw),cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2,radii=p.map(q=>Math.hypot(q.x-cx,q.y-cy)),r=radii.reduce((s,x)=>s+x,0)/p.length;
    let angle=0,absolute=0;for(let i=1;i<p.length;i++){let d=Math.atan2(p[i].y-cy,p[i].x-cx)-Math.atan2(p[i-1].y-cy,p[i-1].x-cx);d=Math.atan2(Math.sin(d),Math.cos(d));angle+=d;absolute+=Math.abs(d);}
    const radialError=Math.sqrt(radii.reduce((s,x)=>s+(x-r)**2,0)/p.length)/r,v=polygon(p,size);
    if(v.length>=7&&w/h>.7&&w/h<1.43&&radialError<.18&&Math.abs(angle)>Math.PI*1.7&&Math.abs(angle)<Math.PI*2.3&&absolute<Math.PI*2.8&&path/(2*Math.PI*r)>.78&&path/(2*Math.PI*r)<1.3)return ['circle'];
    let area=0,perimeter=0,convex=true,lastSign=0;
    for(let i=0;i<v.length;i++){const a=v[i],q=v[(i+1)%v.length],c=v[(i+2)%v.length];area+=a.x*q.y-q.x*a.y;perimeter+=dist(a,q);const sign=Math.sign((q.x-a.x)*(c.y-q.y)-(q.y-a.y)*(c.x-q.x));if(lastSign&&sign&&sign!==lastSign)convex=false;if(sign)lastSign=sign;}
    const closeToEdges=p.every(q=>Math.min(...v.map((a,i)=>segment(q,a,v[(i+1)%v.length])))<size*.08);
    if(v.length===3&&convex&&Math.abs(area)/2>w*h*.25&&path/perimeter<1.2&&closeToEdges)return ['triangle'];
    if(v.length===4&&convex&&Math.abs(area)/2>w*h*.45&&path/perimeter<1.2&&closeToEdges){const angles=v.map((a,i)=>{const l=v[(i+3)%4],r=v[(i+1)%4];return Math.acos(Math.max(-1,Math.min(1,((l.x-a.x)*(r.x-a.x)+(l.y-a.y)*(r.y-a.y))/(dist(l,a)*dist(r,a)))))*180/Math.PI;});if(angles.every(a=>a>=50&&a<=130))return ['square'];}
    const scores=Object.entries(prepared).map(([id,values])=>({id,error:Math.min(...values.map(t=>match(raw,t)))})).sort((a,b)=>a.error-b.error);
    return scores[0].error<.085?[scores[0].id]:[];
  }
  function crossMark(a,b){
    if(a.length<2||b.length<2)return false;const p=a[0],q=a.at(-1),r=b[0],s=b.at(-1),u={x:q.x-p.x,y:q.y-p.y},v={x:s.x-r.x,y:s.y-r.y};const la=Math.hypot(u.x,u.y),lb=Math.hypot(v.x,v.y);if(Math.min(la,lb)<30)return false;
    const straight=path=>{let length=0;for(let i=1;i<path.length;i++)length+=dist(path[i-1],path[i]);return length/dist(path[0],path.at(-1))<1.15;};if(!straight(a)||!straight(b))return false;
    const angle=Math.acos(Math.max(-1,Math.min(1,(u.x*v.x+u.y*v.y)/(la*lb))))*180/Math.PI;if(angle<50||angle>130)return false;const det=u.x*v.y-u.y*v.x;if(Math.abs(det)<1e-8)return false;const t=((r.x-p.x)*v.y-(r.y-p.y)*v.x)/det,k=((r.x-p.x)*u.y-(r.y-p.y)*u.x)/det;
    if(Math.min(Math.abs(u.x),Math.abs(u.y))/la<.3||Math.min(Math.abs(v.x),Math.abs(v.y))/lb<.3)return false;
    return t>.15&&t<.85&&k>.15&&k<.85;
  }
  const api={recognize,crossMark,resample,templates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingShapes=api;
})(typeof globalThis!=='undefined'?globalThis:this);
