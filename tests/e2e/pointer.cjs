async function press(page,x,y,isMobile,browserName){
  if(isMobile&&browserName==='chromium'){const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});return {move:async(x,y)=>cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]}),release:async()=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}};}
  // WebKit has no CDP native-touch drag API: its shared Pointer Events path is tested with a mouse.
  await page.mouse.move(x,y);await page.mouse.down();return {move:async(x,y)=>page.mouse.move(x,y),release:async()=>page.mouse.up()};
}
module.exports={press};
