const {test,expect}=require('@playwright/test');
const C=require('../../dist/core.js');
const save=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('nothing-is-here.v1')));
async function mockOnline(page){
  const calls=[];let available=true;
  await page.route('https://auth.test/**',route=>route.fulfill({json:{access_token:'a'.repeat(30),refresh_token:'refresh',expires_in:3600,user:{id:'test'}}}));
  await page.route('**/api/**',async route=>{const path=new URL(route.request().url()).pathname;calls.push(path);if(!available)return route.fulfill({status:503,json:{error:'online_unavailable'}});
    let body={};if(path==='/api/config')body={enabled:true,url:'https://auth.test',publishableKey:'public-only'};
    else if(path==='/api/achievements/unlock')body={accepted:route.request().postDataJSON().unlocks.map(a=>a.achievement_id)};
    else if(path==='/api/achievements/stats')body={players:40,achievements:C.achievements.map(a=>({achievement_id:a.id,unlocked:4,players:40,rate:10}))};
    else if(path==='/api/rankings')body={entries:[{rank:1,display_name:'長い表示名でも画面内に収まる旅人',points:10,count:1,is_me:true}],me:{rank:1,points:10,count:1}};
    else if(path==='/api/player')body={player:{display_name:'名無し'},unlocks:[],ranking:{rank:1,points:10,count:1}};
    await route.fulfill({json:body});});
  return {calls,setAvailable(value){available=value;}};
}
async function play(page,isMobile){const box=await page.locator('#world').boundingBox(),x=box.x+box.width*.28,y=box.y+box.height*.32;if(isMobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);}
async function fits(page){const box=await page.locator('#online-panel').boundingBox(),view=page.viewportSize();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(view.width);expect(box.y+box.height).toBeLessThanOrEqual(view.height);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
test('visible result links open both rankings, achievement comparison and profile on desktop and touch',async({page,isMobile},testInfo)=>{
  await mockOnline(page);await page.goto('/');await play(page,isMobile);
  for(const [label,heading]of [['ランキング','実績数順位'],['実績比較','実績比較'],['プロフィール','プロフィール']]){
    await page.getByRole('button',{name:'結果を開く',exact:true}).click();await page.getByRole('button',{name:label,exact:true}).click();await expect(page.locator('#panel')).not.toBeVisible();await expect(page.locator('#online-content h3')).toHaveText(heading);
    if(label==='ランキング'){await expect(page.locator('#online-content table tbody tr')).toHaveCount(1);await page.getByRole('button',{name:'ポイント順位',exact:true}).click();await expect(page.locator('#online-content h3')).toHaveText('ポイント順位');await expect(page.locator('button[data-online-view="points"]')).toHaveAttribute('aria-pressed','true');}
    if(label==='実績比較'){await expect(page.locator('.online-stat[data-achievement="first"]')).toContainText('自分：解除済み');await expect(page.locator('.online-stat[data-achievement="letterA"]')).toContainText('自分：未解除');}
    if(label==='プロフィール')await expect(page.locator('#online-name')).toHaveValue('名無し');
    await fits(page);await page.screenshot({path:testInfo.outputPath(label==='ランキング'?'rankings.png':label==='実績比較'?'comparison.png':'profile.png')});await page.locator('#close-online').click();
  }
  expect((await save(page)).progress.tapCount).toBe(1);
});
test('the archive text entry stays discoverable before play without registering a passive visitor',async({page})=>{
  const online=await mockOnline(page);await page.goto('/');await page.getByRole('button',{name:'実績を開く',exact:true}).click();await page.getByRole('button',{name:'オンライン記録',exact:true}).click();await expect(page.locator('#online-content h3')).toHaveText('実績比較');await expect(page.locator('#online-content')).toContainText('暗闇に触れると');expect(online.calls).toEqual([]);expect((await save(page)).progress.tapCount).toBe(0);await fits(page);
});
test('profile failure and explicit retry leave local progress intact and fit landscape mobile screens',async({page,isMobile})=>{
  const online=await mockOnline(page);online.setAvailable(false);await page.goto('/');await play(page,isMobile);await page.getByRole('button',{name:'結果を開く',exact:true}).click();await page.getByRole('button',{name:'プロフィール',exact:true}).click();await expect(page.locator('#online-content')).toContainText('ローカルのゲーム');const before=(await save(page)).unlocked.first;
  online.setAvailable(true);await page.locator('#online-retry').click();await expect(page.locator('#online-name')).toHaveValue('名無し');expect((await save(page)).unlocked.first).toBe(before);
  await page.setViewportSize({width:844,height:390});await fits(page);await page.locator('#close-online').click();await expect(page.locator('#online-panel')).not.toBeVisible();expect((await save(page)).progress.tapCount).toBe(1);
});
