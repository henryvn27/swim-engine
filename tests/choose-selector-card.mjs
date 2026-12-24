// Full menu regressions navigate the real selector; cards beyond immediate
// neighbors are deliberately untappable, even in browser automation.
export async function chooseCard(page,rail,key,id){
 const target=page.locator(rail+' button['+key+'="'+id+'"]');
 const active=page.locator(rail+' button[aria-pressed="true"]');
 await active.waitFor();
 const order=await page.locator(rail+' button').evaluateAll((buttons,key)=>buttons.map(button=>button.getAttribute(key)),key);
 let from=order.indexOf(await active.getAttribute(key));
 const to=order.indexOf(id);
 if(to<0)throw Error('No selector card: '+id);
 for(;from!==to;){
  await active.focus();
  const step=Math.sign(to-from);
  await page.keyboard.press(step===1?'ArrowRight':'ArrowLeft');
  from+=step;
  await page.locator(rail+' button['+key+'="'+order[from]+'"][aria-pressed="true"]').waitFor();
 }
 await target.waitFor();
}
