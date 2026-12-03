async function freezeClock(page){
  // Freeze on the blank page so navigation starts the game with no elapsed idle time.
  await page.clock.install({time:new Date('2026-12-03T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-03T01:00:00Z'));
}
module.exports={freezeClock};
