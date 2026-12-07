import {test,expect} from "@playwright/test";
test("tablet landscape uses aligned two-column gameplay and portrait remains stacked",async({page})=>{
 await page.setViewportSize({width:1180,height:820});
 await page.goto("./");
 await expect(page.getByText("3290 道题")).toBeVisible();
 await page.getByRole("button",{name:/Solo 模式/}).click();
 await page.getByRole("button",{name:/开始游戏/}).click();
 const layout=await page.locator(".game-stage").evaluate(el=>{
  const stage=el.getBoundingClientRect();
  const card=el.children[1].getBoundingClientRect();
  const actions=el.children[2].getBoundingClientRect();
  const hud=el.children[0].getBoundingClientRect();
  return {display:getComputedStyle(el).display,columns:getComputedStyle(el).gridTemplateColumns,stageRight:stage.right,cardRight:card.right,actionsLeft:actions.left,hudLeft:hud.left,actionsRight:actions.right,stageWidth:el.clientWidth,scrollWidth:el.scrollWidth};
 });
 expect(layout.display).toBe("grid");
 expect(layout.columns.split(" ").length).toBe(2);
 expect(layout.cardRight).toBeLessThanOrEqual(layout.actionsLeft+1);
 expect(Math.abs(layout.hudLeft-layout.actionsLeft)).toBeLessThanOrEqual(1);
 expect(layout.actionsRight).toBeLessThanOrEqual(layout.stageRight+1);
 expect(layout.scrollWidth).toBeLessThanOrEqual(layout.stageWidth+1);
 await page.setViewportSize({width:820,height:1180});
 await expect(page.locator(".game-stage")).toHaveCSS("display","flex");
});

async function buttonMetrics(locator:import("@playwright/test").Locator){
 return locator.evaluate(el=>{
  const r=el.getBoundingClientRect();
  const fs=parseFloat(getComputedStyle(el).fontSize);
  const svg=el.querySelector("svg");
  const icon=svg?svg.getBoundingClientRect().width:0;
  return {width:r.width,height:r.height,x:r.x,y:r.y,fontSize:fs,icon};
 });
}

test("tablet buttons scale cleanly across non-home views while home stays unchanged",async({page})=>{
 await page.setViewportSize({width:1180,height:820});
 await page.goto("./");
 await expect(page.getByText("3290 道题")).toBeVisible();

 // Home stays unchanged (vertical stack, original sizing)
 const soloCard=await buttonMetrics(page.getByRole("button",{name:/Solo 模式/}));
 const multiCard=await buttonMetrics(page.getByRole("button",{name:/多人模式/}));
 expect(multiCard.y).toBeGreaterThanOrEqual(soloCard.y+soloCard.height-1);

 // Solo gameplay on tablet landscape
 await page.getByRole("button",{name:/Solo 模式/}).click();
 const startSolo=await buttonMetrics(page.getByRole("button",{name:/开始游戏/}));
 expect(startSolo.height).toBeGreaterThanOrEqual(56);
 expect(startSolo.fontSize).toBeGreaterThanOrEqual(18);
 await page.getByRole("button",{name:/开始游戏/}).click();
 const soloNext=await buttonMetrics(page.getByRole("button",{name:/下一题/}));
 expect(soloNext.height).toBeGreaterThanOrEqual(110);
 expect(soloNext.fontSize).toBeGreaterThanOrEqual(22);
 expect(soloNext.icon).toBeLessThanOrEqual(26);

 // Confirm dialog secondary button fixed on tablet
 await page.getByRole("button",{name:"结束",exact:true}).click();
 const resumeGame=await buttonMetrics(page.getByRole("button",{name:"继续游戏",exact:true}));
 expect(resumeGame.height).toBeGreaterThanOrEqual(50);
 expect(resumeGame.fontSize).toBeGreaterThanOrEqual(16);
 await page.getByRole("button",{name:"继续游戏",exact:true}).click();
 await page.getByRole("button",{name:"暂停",exact:true}).click();

 // Multiplayer setup & ready/play/handoff across landscape & portrait
 await page.getByRole("button",{name:/多人模式/}).click();
 await page.getByRole("button",{name:/继续设置新游戏/}).click();
 const opt5=await buttonMetrics(page.getByRole("button",{name:"5题",exact:true}));
 expect(opt5.height).toBeGreaterThanOrEqual(50);
 expect(opt5.fontSize).toBeGreaterThanOrEqual(17);
 const nextStep=await buttonMetrics(page.getByRole("button",{name:/下一步/}));
 expect(nextStep.height).toBeGreaterThanOrEqual(56);
 expect(nextStep.fontSize).toBeGreaterThanOrEqual(18);
 await page.getByRole("button",{name:"5题",exact:true}).click();
 await page.getByRole("button",{name:/下一步/}).click();
 await page.getByRole("button",{name:/开始游戏/}).click();

 // Ready screen on iPad portrait
 await page.setViewportSize({width:820,height:1180});
 await expect.poll(async()=>(await buttonMetrics(page.getByRole("button",{name:/准备好了/}))).width).toBeGreaterThanOrEqual(680);
 const readyBtn=await buttonMetrics(page.getByRole("button",{name:/准备好了/}));
 expect(readyBtn.height).toBeGreaterThanOrEqual(80);
 expect(readyBtn.fontSize).toBeGreaterThanOrEqual(22);

 // Gameplay on iPad portrait
 await page.getByRole("button",{name:/准备好了/}).click();
 await expect.poll(async()=>(await buttonMetrics(page.getByRole("button",{name:/答对！/}))).height).toBeGreaterThanOrEqual(80);
 const portCorrect=await buttonMetrics(page.getByRole("button",{name:/答对！/}));
 const portAbandon=await buttonMetrics(page.getByRole("button",{name:"放弃本回合",exact:true}));
 expect(portCorrect.fontSize).toBeGreaterThanOrEqual(22);
 expect(portAbandon.height).toBeGreaterThanOrEqual(50);
 expect(portAbandon.fontSize).toBeGreaterThanOrEqual(16);

 // Gameplay on iPad landscape
 await page.setViewportSize({width:1180,height:820});
 await expect.poll(async()=>(await buttonMetrics(page.getByRole("button",{name:/答对！/}))).fontSize).toBeGreaterThanOrEqual(24);
 const landCorrect=await buttonMetrics(page.getByRole("button",{name:/答对！/}));
 const landSkip=await buttonMetrics(page.getByRole("button",{name:/换题/}));
 const landAbandon=await buttonMetrics(page.getByRole("button",{name:"放弃本回合",exact:true}));
 const landPause=await buttonMetrics(page.getByRole("button",{name:"暂停",exact:true}));
 expect(landCorrect.icon).toBeLessThanOrEqual(26);
 expect(landSkip.fontSize).toBeGreaterThanOrEqual(19);
 expect(landAbandon.height).toBeGreaterThanOrEqual(50);
 expect(landAbandon.fontSize).toBeGreaterThanOrEqual(16);
 expect(landPause.height).toBeGreaterThanOrEqual(44);
 expect(landPause.fontSize).toBeGreaterThanOrEqual(15);

 // Handoff on iPad landscape & portrait
 for(let i=0;i<5;i++)await page.getByRole("button",{name:/答对！/}).click();
 await expect.poll(async()=>(await buttonMetrics(page.getByRole("button",{name:/准备好了/}))).width).toBeGreaterThanOrEqual(430);
 const landHandoff=await buttonMetrics(page.getByRole("button",{name:/准备好了/}));
 expect(landHandoff.height).toBeGreaterThanOrEqual(84);
 expect(landHandoff.fontSize).toBeGreaterThanOrEqual(22);

 await page.setViewportSize({width:820,height:1180});
 await expect.poll(async()=>(await buttonMetrics(page.getByRole("button",{name:/准备好了/}))).width).toBeGreaterThanOrEqual(680);
 const portHandoff=await buttonMetrics(page.getByRole("button",{name:/准备好了/}));
 expect(portHandoff.height).toBeGreaterThanOrEqual(80);
 expect(portHandoff.fontSize).toBeGreaterThanOrEqual(22);
});