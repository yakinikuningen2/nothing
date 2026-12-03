const {press}=require('./pointer.cjs');
const {freezeClock}=require('./clock.cjs');
const {test,expect}=require('@playwright/test');
const key='nothing-is-here.v1',retiredIds=['key','escape','sequence','selectAll','undo','resize'];
const save=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
async function stroke(page,points,isMobile,browserName){
  if(isMobile&&browserName==='chromium'){const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});for(const point of points.slice(1)){await page.clock.runFor(20);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
  else{await page.mouse.move(points[0].x,points[0].y);await page.mouse.down();for(const point of points.slice(1)){await page.clock.runFor(20);await page.mouse.move(point.x,point.y);}await page.mouse.up();}
}
test('PC achievement history is preserved but absent from archive and counters',async({page})=>{
  await page.addInitScript(({key,retiredIds})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem(key,JSON.stringify({unlocked:{first:1000,circle:2000,...Object.fromEntries(retiredIds.map((id,i)=>[id,3000+i]))},visits:0,progress:{walkWidths:12}}));},{key,retiredIds});
  await page.goto('/');const before=await save(page);expect(before.retiredUnlocked).toEqual(Object.fromEntries(retiredIds.map((id,i)=>[id,3000+i])));expect(before.unlocked).toMatchObject({first:1000,circle:2000});
  await page.getByRole('button',{name:'実績を開く',exact:true}).click();for(const id of retiredIds)await expect(page.locator('.achievement-card[data-achievement="'+id+'"]').first()).toHaveCount(0);await expect(page.locator('.achievement-card')).toHaveCount(228);await expect(page.locator('#archive-keys')).toHaveCount(0);await expect(page.locator('#touch-keys')).toHaveCount(0);
  await page.reload();expect((await save(page)).retiredUnlocked).toEqual(before.retiredUnlocked);expect((await save(page)).progress.walkWidths).toBe(12);
});
for(const shape of ['circle','triangle'])test(shape+' can be drawn through shared pointer events at device-sized coordinates',async({page,isMobile,browserName})=>{
  await freezeClock(page);await page.goto('/');const {width:w,height:h}=page.viewportSize();const radius=Math.min(100,w*.23),cx=w*.5,cy=h*.35;
  const circle=Array.from({length:65},(_,i)=>({x:cx+radius*Math.cos(i/64*Math.PI*2),y:cy+radius*Math.sin(i/64*Math.PI*2)}));
  const vertices=[{x:w*.24,y:h*.63},{x:w*.5,y:h*.23},{x:w*.76,y:h*.63},{x:w*.24,y:h*.63}],triangle=[];for(let i=0;i<3;i++)for(let step=0;step<=24;step++)triangle.push({x:vertices[i].x+(vertices[i+1].x-vertices[i].x)*step/24,y:vertices[i].y+(vertices[i+1].y-vertices[i].y)*step/24});
  // Independent attempts avoid drawing on a previous achievement's draggable toast.
  await stroke(page,shape==='circle'?circle:triangle,isMobile,browserName);const unlocked=(await save(page)).unlocked;expect(unlocked[shape]).toBeTruthy();expect(unlocked[shape==='circle'?'triangle':'circle']).toBeUndefined();
});
test('timed hold and two-finger interaction remain achievable without keyboard controls',async({page,isMobile,browserName})=>{
  await freezeClock(page);await page.goto('/');const {width,height}=page.viewportSize(),x=width*.2,y=height*.3;
  if(isMobile&&browserName==='chromium'){const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await page.clock.runFor(3080);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});expect((await save(page)).unlocked.timing).toBeTruthy();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1},{x:x+80,y:y+20,id:2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
  else{await page.mouse.move(x,y);await page.mouse.down();await page.clock.runFor(3080);await page.mouse.up();expect((await save(page)).unlocked.timing).toBeTruthy();await page.keyboard.down('Shift');await page.mouse.click(x,y);await page.keyboard.up('Shift');}
  const progress=await save(page);expect(progress.unlocked.hold).toBeTruthy();expect(progress.unlocked.two).toBeTruthy();for(const id of retiredIds)expect(progress.unlocked[id]).toBeUndefined();
});
