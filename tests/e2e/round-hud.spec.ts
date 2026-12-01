import {test,expect,type Page} from "@playwright/test";
async function start(page:Page){
 await page.goto("./");await expect(page.getByText("3290 道题")).toBeVisible();
 await page.getByRole("button",{name:/多人模式/}).click();
 await page.getByRole("button",{name:"2",exact:true}).click();
 await page.getByRole("textbox",{name:"玩家 1",exact:true}).fill("哼哼");
 await page.getByRole("textbox",{name:"玩家 2",exact:true}).fill("哈哈");
 await page.getByRole("button",{name:"5题",exact:true}).click();
 await page.getByRole("button",{name:"1次",exact:true}).click();
 await page.getByRole("button",{name:/下一步/}).click();
 await page.getByRole("button",{name:/开始游戏/}).click();
}
test("round clock uses existing timing records, excludes pause and resets for the next player",async({page})=>{
 await page.setViewportSize({width:390,height:844});await start(page);
 const base=new Date("2026-01-01T10:00:00Z").getTime();
 await page.clock.setFixedTime(base);
 await page.getByRole("button",{name:/准备好了/}).click();
 const timer=page.getByTestId("round-timer"),active=page.locator('.segment[data-outcome="active"]');
 await expect(timer).toHaveText("00:00");
 await expect(page.locator(".round-timer svg")).toBeVisible();
 await expect(page.locator(".turn-player-name")).toHaveText("哼哼");
 await expect(page.locator(".turn-player-suffix")).toHaveText("的回合");
 await expect(active).toHaveCount(1);await expect(page.locator(".segment").nth(0)).toHaveAttribute("data-outcome","active");
 await page.clock.setFixedTime(base+4000);await expect(timer).toHaveText("00:04");
 await page.getByRole("button",{name:/换题 · 剩余 1/}).click();
 await expect(page.locator(".segment").nth(0)).toHaveAttribute("data-outcome","active");
 await page.getByRole("button",{name:"答对！",exact:true}).click();
 await expect(page.locator(".segment").nth(1)).toHaveAttribute("data-outcome","active");
 await page.getByRole("button",{name:"暂停",exact:true}).click();
 await page.clock.setFixedTime(base+14000);
 await page.getByRole("button",{name:/继续游戏/}).click();
 await expect(timer).toHaveText("00:04");
 await page.clock.setFixedTime(base+17000);await expect(timer).toHaveText("00:07");
 for(let i=0;i<4;i++)await page.getByRole("button",{name:"答对！",exact:true}).click();
 await expect(page.getByTestId("turn-time")).toHaveText("00:07");
 await expect(page.getByTestId("player-total-time")).toHaveText("00:07");
 await expect(active).toHaveCount(0);
 await expect(page.locator('.turn-summary .segment[data-outcome="correct"] i').first()).toHaveCSS("background-color","rgb(34, 106, 73)");
 await page.clock.setFixedTime(base+30000);
 await expect(page.getByTestId("turn-time")).toHaveText("00:07");
 await page.getByRole("button",{name:/准备好了/}).click();await expect(timer).toHaveText("00:00");
 await expect(page.locator(".turn-player-name")).toHaveText("哈哈");
 await page.clock.setFixedTime(base+33000);
 for(let i=0;i<5;i++)await page.getByRole("button",{name:"答对！",exact:true}).click();
 await expect(page.getByTestId("player-total-time")).toHaveText("00:03");
 await page.clock.setFixedTime(base+40000);await page.getByRole("button",{name:/准备好了/}).click();
 await expect(timer).toHaveText("00:00");await expect(page.locator(".turn-player-name")).toHaveText("哼哼");
 await page.clock.setFixedTime(base+42000);
 for(let i=0;i<5;i++)await page.getByRole("button",{name:"答对！",exact:true}).click();
 await expect(page.getByTestId("turn-time")).toHaveText("00:02");
 await expect(page.getByTestId("player-total-time")).toHaveText("00:09");
});
test("HUD remains above card on phone; tablet controls and handoff align",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});await start(page);
 await page.getByRole("button",{name:/准备好了/}).click();
 await page.emulateMedia({reducedMotion:"reduce"});
 const active=page.locator('.segment[data-outcome="active"]');
 await expect(active).toHaveCSS("background-color","rgb(255, 219, 99)");
 expect(await active.evaluate(el=>getComputedStyle(el,"::after").display)).toBe("none");
 const phone=await page.locator(".game-stage").evaluate(el=>Array.from(el.children).map(c=>{const r=c.getBoundingClientRect();return {top:r.top,bottom:r.bottom}}));
 expect(phone[0].bottom).toBeLessThanOrEqual(phone[1].top);
 expect(phone[1].bottom).toBeLessThanOrEqual(phone[2].top);
 await page.screenshot({path:info.outputPath("phone-game.png")});
 await page.setViewportSize({width:1180,height:820});
 await expect(page.locator(".game-stage")).toHaveCSS("display","grid");
 const controls=page.locator(".multiplayer-actions");
 await expect(controls).toHaveCSS("display","grid");
 const measure=()=>controls.evaluate(el=>Array.from(el.children).map(c=>{const r=c.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height}}));
 // Resize and media-query changes may be applied on a later rendering frame.
 // Keep the original geometric requirement and poll the real rendered buttons.
 try{await expect.poll(async()=>{const b=await measure();return b[0].height/b[1].height}).toBeGreaterThan(1.3)}
 catch(error){
  console.log("Tablet layout diagnostic",await controls.evaluate(el=>({viewport:[innerWidth,innerHeight],media:matchMedia("(orientation:landscape) and (min-width:900px)").matches,stage:getComputedStyle(el.parentElement!).gridTemplateRows,tracks:getComputedStyle(el).gridTemplateRows,rect:el.getBoundingClientRect().toJSON(),buttons:Array.from(el.children).map(c=>({tag:c.tagName,rect:c.getBoundingClientRect().toJSON(),height:getComputedStyle(c).height,minHeight:getComputedStyle(c).minHeight}))})));
  await page.screenshot({path:info.outputPath("tablet-layout-failure.png")});throw error;
 }
 const tablet=await measure();
 expect(tablet[1].top-tablet[0].bottom).toBeLessThanOrEqual(20);
 expect(tablet[2].top-tablet[1].bottom).toBeLessThanOrEqual(20);
 await page.screenshot({path:info.outputPath("tablet-game.png")});
 for(let i=0;i<5;i++)await page.getByRole("button",{name:"答对！",exact:true}).click();
 const handoff=await page.locator(".handoff-stage").evaluate(el=>Array.from(el.children).map(c=>{const r=c.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}}));
 expect(handoff[0].right).toBeLessThan(handoff[1].left);
 expect(Math.abs(handoff[0].top-handoff[1].top)).toBeLessThanOrEqual(1);
 await page.screenshot({path:info.outputPath("tablet-handoff.png")});
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.locator(".handoff-stage").evaluate(el=>{const a=el.children[0].getBoundingClientRect(),b=el.children[1].getBoundingClientRect();return b.top-a.bottom})).toBeGreaterThanOrEqual(0);
 await page.screenshot({path:info.outputPath("phone-handoff.png")});
});
