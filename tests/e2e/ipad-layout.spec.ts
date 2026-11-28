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