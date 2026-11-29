import {test,expect,type Page} from "@playwright/test";
async function open(page:Page){
 await page.goto("./");await expect(page.getByText("3290 道题")).toBeVisible();
 await page.getByRole("button",{name:"实验室",exact:true}).click();
 await page.getByRole("button",{name:/卡牌实验/}).click();
 await page.getByRole("button",{name:/环形流光/}).click();
}
test("beam animates on the perimeter, freezes, and applies to actual game",async({page},testInfo)=>{
 await page.emulateMedia({reducedMotion:"no-preference"});await open(page);
 for(const [i,name] of ["简单","中等","困难","地狱"].entries()){
  await page.getByRole("button",{name,exact:true}).click();
  await page.getByRole("button",{name:/翻牌揭晓/}).click();
  await expect(page.getByTestId("vfx-stage")).toHaveAttribute("data-level",String(i+1));
  await expect(page.getByTestId("vfx-word")).toHaveText(["大熊猫","金鸡独立","草木皆兵","沆瀣一气"][i]);
  await expect(page.getByTestId("border-beam")).toHaveAttribute("data-state","running");
  if(i===3){
   const canvas=page.getByTestId("border-beam");
   await expect.poll(()=>canvas.evaluate((el:HTMLCanvasElement)=>{
    const gl=el.getContext("webgl");if(!gl)return false;
    const w=el.width,h=el.height,bytes=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    let lit=false;for(let i=3;i<bytes.length;i+=4)if(bytes[i]>30){lit=true;break;}
    return lit&&bytes[(Math.floor(h/2)*w+Math.floor(w/2))*4+3]===0;
   })).toBe(true);
   await expect(canvas).toHaveAttribute("data-state","frozen",{timeout:8000});
   await page.screenshot({path:testInfo.outputPath("beam-card.png")});
  }
  await page.getByRole("button",{name:/重置卡背/}).click();
 }
 await page.getByRole("button",{name:"关闭",exact:true}).click();
 await page.getByRole("button",{name:/翻牌揭晓/}).click();
 await expect(page.getByTestId("border-beam")).toHaveCount(0);
 await page.getByRole("button",{name:"简洁",exact:true}).click();
 await expect(page.getByTestId("border-beam")).toHaveAttribute("data-state","running");
 await page.getByRole("button",{name:"应用到游戏"}).click();
 await expect(page.getByText("已应用到游戏")).toBeVisible();
 await page.getByRole("button",{name:"返回实验室"}).click();
 await page.getByRole("button",{name:"返回",exact:true}).click();
 await page.getByRole("button",{name:/Solo 模式/}).click();
 await page.getByRole("button",{name:/开始游戏/}).click();
 await expect(page.getByTestId("vfx-stage")).toHaveAttribute("data-theme","beam");
 await expect(page.getByTestId("word")).toBeVisible();
 await page.reload();await page.getByRole("button",{name:/继续游戏/}).click();
 await expect(page.getByTestId("vfx-stage")).toHaveAttribute("data-theme","beam");
 await expect(page.getByTestId("word")).toBeVisible();
});
test("beam is static with reduced motion or unavailable WebGL",async({page})=>{
 await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext;
  Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{value:function(this:HTMLCanvasElement,...args:unknown[]){
   if(args[0]==="webgl")return null;
   return Reflect.apply(original,this,args);
  }});
 });
 await open(page);await page.getByRole("button",{name:/翻牌揭晓/}).click();
 await expect(page.getByTestId("vfx-word")).toBeVisible();
 await expect(page.getByTestId("border-beam")).toHaveCount(0);
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.getByRole("button",{name:/重置卡背/}).click();
 await page.getByRole("button",{name:/翻牌揭晓/}).click();
 await expect(page.getByTestId("border-beam")).toHaveAttribute("data-state","fallback");
 await expect(page.getByTestId("vfx-word")).toBeVisible();
});
