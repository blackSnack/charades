import {test,expect} from "@playwright/test";

const FILM_5_SIMPLE=["泰坦尼克号","玩具总动员","海底总动员","疯狂动物城"];

test.describe("local question deduplication",()=>{
 test("persists seen words across solo and multi reloads, falls back mid-game, and keeps gameplay clean",async({page})=>{
  await page.goto("./");
  await expect(page.getByText("3290 道题")).toBeVisible();

  await page.getByRole("button",{name:/Solo 模式/}).click();
  await expect(page.getByTestId("seen-settings-card")).toBeVisible();
  await expect(page.getByLabel("过滤本机已出过的题")).toBeChecked();
  await expect(page.getByTestId("seen-summary")).toContainText("本机累计已出过 0 / 3290 题");

  await page.getByLabel("电影电视作品").check();
  await page.getByLabel("字数筛选").selectOption("exact");
  await page.getByLabel("字数",{exact:true}).selectOption("5");
  await page.getByLabel("难度",{exact:true}).selectOption("1");
  await expect(page.getByTestId("pool-count")).toHaveText("剩余 4 / 4 道未出过的题目");

  await page.getByRole("button",{name:/开始游戏/}).click();
  await expect(page.getByTestId("seen-settings-card")).toHaveCount(0);
  await expect(page.getByTestId("seen-summary")).toHaveCount(0);
  await expect(page.getByRole("button",{name:/重置出题记录/})).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("已出过");
  await expect(page.locator("main")).not.toContainText("未出过");

  const soloWords:string[]=[];
  soloWords.push((await page.getByTestId("word").innerText()).trim());
  await page.getByRole("button",{name:/下一题 \/ 跳过/}).click();
  soloWords.push((await page.getByTestId("word").innerText()).trim());
  expect(new Set(soloWords).size).toBe(2);
  for(const w of soloWords)expect(FILM_5_SIMPLE).toContain(w);

  await page.getByRole("button",{name:"结束",exact:true}).click();
  await page.getByRole("button",{name:"结束并查看结算"}).click();
  await page.getByRole("button",{name:"返回首页"}).click();

  await page.reload();
  await page.getByRole("button",{name:/多人模式/}).click();
  await page.getByRole("button",{name:"2",exact:true}).click();
  await page.getByRole("button",{name:"5题",exact:true}).click();
  await page.getByRole("button",{name:/下一步：选择题库/}).click();

  await expect(page.getByTestId("seen-summary")).toContainText("本机累计已出过 2 / 3290 题");
  await expect(page.getByTestId("pool-count")).toHaveText("剩余 2 / 4 道未出过的题目");

  await page.getByRole("button",{name:/开始游戏/}).click();
  await page.getByRole("button",{name:/准备好了/}).click();
  await expect(page.getByTestId("seen-settings-card")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("已出过");

  const multiWords:string[]=[];
  for(let i=0;i<5;i++){
   const word=(await page.getByTestId("word").innerText()).trim();
   multiWords.push(word);
   await page.getByRole("button",{name:"答对！",exact:true}).click();
  }
  await expect(page.getByText("回合完成！")).toBeVisible();

  // First 2 questions in multiplayer must be the 2 remaining unseen words from FILM_5_SIMPLE.
  const firstTwo=multiWords.slice(0,2);
  for(const w of firstTwo){
   expect(FILM_5_SIMPLE).toContain(w);
   expect(soloWords).not.toContain(w);
  }
  expect(new Set(firstTwo).size).toBe(2);

  // Mid-game Strategy A fallback covers all 4 words before repeating within the session.
  expect(new Set(multiWords.slice(0,4))).toEqual(new Set(FILM_5_SIMPLE));
 });

 test("blocks exhausted filter, allows toggling off dedup, and resets all seen history with confirmation",async({page})=>{
  await page.goto("./");
  await page.getByRole("button",{name:/Solo 模式/}).click();
  await page.getByLabel("影视动漫人物").check();
  await page.getByLabel("字数筛选").selectOption("exact");
  await page.getByLabel("字数",{exact:true}).selectOption("5");
  await page.getByLabel("难度",{exact:true}).selectOption("1");
  await expect(page.getByTestId("pool-count")).toHaveText("剩余 1 / 1 道未出过的题目");

  await page.getByRole("button",{name:/开始游戏/}).click();
  await expect(page.getByTestId("word")).toHaveText("樱桃小丸子");
  await page.getByRole("button",{name:"结束",exact:true}).click();
  await page.getByRole("button",{name:"结束并查看结算"}).click();
  await page.getByRole("button",{name:"返回首页"}).click();

  await page.getByRole("button",{name:/Solo 模式/}).click();
  await expect(page.getByTestId("seen-summary")).toContainText("本机累计已出过 1 / 3290 题");
  await expect(page.getByTestId("pool-count")).toHaveText("剩余 0 / 1 道未出过的题目");
  await expect(page.getByText("当前筛选下的未出题不足，请重置出题记录、调整筛选或关闭去重。")).toBeVisible();
  const startBtn=page.getByRole("button",{name:/开始游戏/});
  await expect(startBtn).toBeDisabled();

  // Turning off the dedup toggle lets the user replay without clearing history.
  await page.getByLabel("过滤本机已出过的题").uncheck();
  await expect(page.getByTestId("pool-count")).toHaveText("1 道符合条件的题目（已关闭本机去重）");
  await expect(startBtn).toBeEnabled();

  // Re-enable dedup, then perform global reset via confirmation screen.
  await page.getByLabel("过滤本机已出过的题").check();
  await expect(startBtn).toBeDisabled();
  await page.getByRole("button",{name:"重置出题记录",exact:true}).click();
  await expect(page.getByRole("heading",{name:"重置本机出题记录？"})).toBeVisible();
  await page.getByRole("button",{name:"确认全部重置"}).click();

  await expect(page.getByTestId("seen-reset-status")).toBeVisible();
  await expect(page.getByTestId("seen-summary")).toContainText("本机累计已出过 0 / 3290 题");
  await expect(page.getByTestId("pool-count")).toHaveText("剩余 1 / 1 道未出过的题目");
  await expect(startBtn).toBeEnabled();
 });
});
