import {test,expect,type Page} from "@playwright/test";
async function open(page:Page){
 await page.goto("./");await expect(page.getByText("3290 道题")).toBeVisible();
 await page.getByRole("button",{name:"实验室",exact:true}).click();
 await page.getByRole("button",{name:/卡牌实验/}).click();
 await page.getByRole("button",{name:/环形流光/}).click();
}
test("upstream beam has a soft halo and keeps orbiting at every difficulty",async({page},testInfo)=>{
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
   // Distinguish original Gaussian glow from a hard colored strip.
   await expect.poll(()=>canvas.evaluate((el:HTMLCanvasElement)=>{
    const gl=el.getContext("webgl")!;const w=el.width,h=el.height,b=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
    const sx=w/el.clientWidth,sy=h/el.clientHeight;
    let soft=0,bright=0,invalid=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=(y*w+x)*4,a=b[i+3];
     const depth=Math.min((x+.5)/sx,(w-x-.5)/sx,(y+.5)/sy,(h-y-.5)/sy);
     if(a>3&&a<100&&depth>12&&depth<32)soft++;
     if(a>120&&depth<4)bright++;
     if(Math.max(b[i],b[i+1],b[i+2])>a+1)invalid++;
    }
    return soft>20&&bright>10&&invalid===0;
   })).toBe(true);
   const snapshot=()=>canvas.evaluate((el:HTMLCanvasElement)=>{const gl=el.getContext("webgl")!;const b=new Uint8Array(el.width*el.height*4);gl.readPixels(0,0,el.width,el.height,gl.RGBA,gl.UNSIGNED_BYTE,b);return b.reduce((sum,v,i)=>(Math.imul(sum,31)+v+i)|0,0)});
   // Beyond one full lap, the beam must still move.
   await page.waitForTimeout(2600);
   await expect(canvas).toHaveAttribute("data-state","running");
   const before=await snapshot();
   await expect.poll(snapshot).not.toBe(before);
   for(let frame=0;frame<3;frame++){
    await page.locator(".vfx-front").screenshot({path:testInfo.outputPath("beam-card-"+frame+".png")});
    await page.waitForTimeout(300);
   }
  }
  await page.getByRole("button",{name:/重置卡背/}).click();
 }
});
test("beam quality controls, apply and reload work in actual game",async({page})=>{
 await page.emulateMedia({reducedMotion:"no-preference"});await open(page);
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
test("beam remains visible and static under reduced motion",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});await open(page);
 await page.getByRole("button",{name:/翻牌揭晓/}).click();
 const canvas=page.getByTestId("border-beam");await expect(canvas).toHaveAttribute("data-state","static");
 await expect(page.getByTestId("vfx-word")).toBeVisible();
});
test("beam falls back when WebGL is unavailable",async({page})=>{
 await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext;
  Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{value:function(this:HTMLCanvasElement,...args:unknown[]){
   if(args[0]==="webgl")return null;
   return Reflect.apply(original,this,args);
  }});
 });
 await open(page);await page.getByRole("button",{name:/翻牌揭晓/}).click();
 await expect(page.getByTestId("vfx-word")).toBeVisible();
 await expect(page.getByTestId("border-beam")).toHaveAttribute("data-state","fallback");
 await page.emulateMedia({reducedMotion:"no-preference"});
 await open(page);
 await page.getByRole("button",{name:/翻牌揭晓/}).click();
 await expect(page.getByTestId("border-beam")).toHaveAttribute("data-state","fallback");
 await expect(page.getByTestId("vfx-word")).toBeVisible();
});
