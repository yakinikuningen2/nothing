const {test,expect}=require('@playwright/test');
test('migration, stats, safe ranking names and own profile render without changing gameplay',async({page,isMobile})=>{
  const uploads=[];let name='名無し';await page.addInitScript(()=>localStorage.setItem('nothing-is-here.v1',JSON.stringify({version:1,unlocked:{circle:1700000000000},visits:1,settings:{reduceMotion:false},progress:{walkWidths:12}})));
  await page.route('https://auth.test/**',route=>route.fulfill({json:{access_token:'a'.repeat(30),refresh_token:'refresh',expires_in:3600,user:{id:'test'}}}));
  await page.route('**/api/**',async route=>{const path=new URL(route.request().url()).pathname;let body={};if(path==='/api/config')body={enabled:true,url:'https://auth.test',publishableKey:'public-only'};
    else if(path==='/api/achievements/unlock'){const rows=route.request().postDataJSON().unlocks;uploads.push(...rows);body={accepted:rows.map(r=>r.achievement_id)};}
    else if(path==='/api/achievements/stats')body={players:40,achievements:[{achievement_id:'circle',rate:2.5,unlocked:1,players:40},{achievement_id:'letterA',rate:10,unlocked:4,players:40}]};
    else if(path==='/api/rankings')body={entries:[{rank:1,display_name:'<img src=x onerror=alert(1)>',points:40,count:1,is_me:true}],me:{rank:1,points:40,count:1}};
    else if(path==='/api/player'&&route.request().method()==='PATCH'){name=route.request().postDataJSON().display_name;body={display_name:name};}
    else if(path==='/api/player')body={player:{display_name:name},unlocks:[{achievement_id:'circle',source:'legacy'}],ranking:{rank:1,points:10,count:1}};
    await route.fulfill({json:body});});
  await page.goto('/');const box=await page.locator('#world').boundingBox();if(isMobile)await page.touchscreen.tap(box.width*.28,box.height*.32);else await page.mouse.click(box.width*.28,box.height*.32);
  await expect.poll(()=>uploads.length).toBeGreaterThan(0);expect(uploads.find(r=>r.achievement_id==='circle').source).toBe('legacy');expect(uploads.find(r=>r.achievement_id==='first').source).toBe('client_claim');
  await page.locator('#online-open').click();await expect(page.locator('#online-content')).toContainText('2.5%');await expect(page.locator('#online-content')).toContainText('1 / 40人');
  await expect(page.locator('.online-stat[data-achievement="circle"]')).toContainText('自分：解除済み');await expect(page.locator('.online-stat[data-achievement="letterA"]')).toContainText('A');await expect(page.locator('.online-stat[data-achievement="letterA"]')).toContainText('自分：未解除');
  await page.getByRole('button',{name:'ポイント順位',exact:true}).click();await expect(page.locator('#online-content')).toContainText('<img src=x onerror=alert(1)>');await expect(page.locator('#online-content img')).toHaveCount(0);
  await page.getByRole('button',{name:'プロフィール',exact:true}).click();await page.locator('#online-name').fill('旅人');await page.getByRole('button',{name:'名前を保存',exact:true}).click();await expect(page.locator('#online-name')).toHaveValue('旅人');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('nothing-is-here.v1')));expect(saved.unlocked.circle).toBe(1700000000000);expect(saved.progress.walkWidths).toBe(12);expect(saved).not.toHaveProperty('points');
});
