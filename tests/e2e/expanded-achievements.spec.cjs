const {test,expect}=require('@playwright/test');
const {freezeClock}=require('./clock.cjs');
const {press}=require('./pointer.cjs');
const S=require('../../dist/shape-recognition.js');
const save=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('nothing-is-here.v1')));
async function tap(page,x,y,isMobile){if(isMobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);}
test('five actual reloads are counted separately from visits, using native navigation metadata',async({page,isMobile})=>{await page.goto('/');const {width,height}=page.viewportSize();await tap(page,width*.025,height*.035,isMobile);const before=await save(page);for(let i=0;i<5;i++)await page.reload();const after=await save(page);expect(after.progress.reloadCount,JSON.stringify(await page.evaluate(()=>({types:performance.getEntriesByType('navigation').map(e=>e.type),legacy:performance.navigation?.type})))).toBe(5);expect(after.unlocked.revisit).toBeTruthy();expect(after.unlocked.reload5).toBeTruthy();expect(after.unlocked.first).toBe(before.unlocked.first);});
test('tap counters are not duplicated by compatibility clicks, and rapid windows are reachable',async({page,isMobile})=>{
  await freezeClock(page);await page.goto('/');const {width,height}=page.viewportSize(),x=width*.025,y=height*.035;
  await tap(page,x,y,isMobile);expect((await save(page)).progress.tapCount).toBe(1);
  for(let i=1;i<50;i++){await page.clock.runFor(120);await tap(page,x,y,isMobile);}const state=await save(page);expect(state.progress.tapCount).toBe(50);for(const id of ['first','tap2','tap10','double','triple','hasty','rapidClick','leftist'])expect(state.unlocked[id],id).toBeTruthy();
  await page.reload();const after=await save(page);expect(after.progress.tapCount).toBe(50);expect(after.unlocked.rapidClick).toBe(state.unlocked.rapidClick);
});
test('long hold milestones work without visible rings, tap markers or trails',async({page,isMobile,browserName})=>{
  await freezeClock(page);await page.goto('/');const {width,height}=page.viewportSize(),input=await press(page,width*.05,height*.2,isMobile,browserName);
  await page.clock.runFor(60000);await input.release();const state=await save(page);for(const id of ['hold','hold10','hold30','hold60'])expect(state.unlocked[id],id).toBeTruthy();expect(state.progress.tapCount).toBe(0);expect(state.unlocked.idle45).toBeUndefined();
  for(const selector of ['#hold-ring','#trace','#tap-marker','canvas'])await expect(page.locator(selector)).toHaveCount(0);expect(await page.locator('#game-title').evaluate(el=>getComputedStyle(el).userSelect)).toBe('none');
});
test('one-stroke region coverage works after rotating to a landscape viewport',async({page,isMobile,browserName})=>{
  await freezeClock(page);await page.goto('/');await page.setViewportSize({width:851,height:393});const points=[[.03,.03],[.5,.03],[.97,.03],[.97,.5],[.5,.5],[.03,.5],[.03,.97],[.5,.97],[.97,.97]],input=await press(page,points[0][0]*851,points[0][1]*393,isMobile,browserName);
  for(const [x,y]of points.slice(1)){await page.clock.runFor(80);await input.move(x*851,y*393);}await input.release();const state=await save(page);expect(state.unlocked.oneStroke).toBeTruthy();expect(state.unlocked.drag).toBeTruthy();expect(state.progress.tapCount).toBe(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
for(const shape of ['square','star','heart'])test(shape+' is recognized without rendering the drawn path',async({page,isMobile,browserName})=>{
  await freezeClock(page);await page.goto('/');const {width,height}=page.viewportSize(),size=Math.min(width,height)*.5;
  let raw;if(shape==='square')raw=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1},{x:0,y:0}];else raw=S.templates[shape][0];
  const points=S.resample(raw,80),xs=points.map(p=>p.x),ys=points.map(p=>p.y),minX=Math.min(...xs),minY=Math.min(...ys),extent=Math.max(Math.max(...xs)-minX,Math.max(...ys)-minY),scaled=points.map(p=>({x:width*.12+(p.x-minX)/extent*size,y:height*.15+(p.y-minY)/extent*size}));
  const input=await press(page,scaled[0].x,scaled[0].y,isMobile,browserName);for(const p of scaled.slice(1)){await page.clock.runFor(20);await input.move(p.x,p.y);}await input.release();expect((await save(page)).unlocked[shape]).toBeTruthy();await expect(page.locator('#trace')).toHaveCount(0);
});
test('a two-stroke X is recognized from distinct gestures',async({page,isMobile,browserName})=>{
  await freezeClock(page);await page.goto('/');const {width,height}=page.viewportSize(),x=width*.025,y=height*.03,size=Math.min(width,height)*.5;
  for(const [a,b]of [[{x,y},{x:x+size,y:y+size}],[{x:x+size,y},{x,y:y+size}]]){const input=await press(page,a.x,a.y,isMobile,browserName);for(let i=1;i<=20;i++){await page.clock.runFor(20);await input.move(a.x+(b.x-a.x)*i/20,a.y+(b.y-a.y)*i/20);}await input.release();}
  expect((await save(page)).unlocked.crossMark).toBeTruthy();
});
