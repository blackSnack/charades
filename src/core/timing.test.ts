import {describe,it,expect} from "vitest";
import {fresh,step,type Question,type GameConfig} from "./game";
const pool:Question[]=Array.from({length:40},(_,i)=>({id:String(i),word:"题"+i,catId:"a",cat:"测试",level:1+Math.floor(i/10),len:[...("题"+i)].length}));
const config:GameConfig={mode:"multi",names:["甲","乙"],target:1,limit:1,pool,progressive:false,fixed:1,pace:1,bankVersion:"test"};
describe("player timing and skip scope",()=>{
 it("records question outcomes and a completed turn using deterministic timestamps",()=>{
  let g=fresh({...config,target:1},1000);
  g=step(g,"begin",g.shown,2000).state;
  const first=g.current!.id;
  g=step(g,"skip",g.shown,3500).state;
  expect(g.current!.id).not.toBe(first);
  g=step(g,"correct",g.shown,5000).state;
  const turn=g.turnHistory![0];
  expect(turn.status).toBe("completed");
  expect(turn.startedAt).toBe(2000);
  expect(turn.endedAt).toBe(5000);
  expect(turn.durationMs).toBe(3000);
  expect(turn.questions.map(q=>q.outcome)).toEqual(["skipped","correct"]);
  expect(turn.questions.map(q=>q.durationMs)).toEqual([1500,1500]);
  expect(g.endedAt).toBeUndefined();
  g=step(g,"finish",g.shown,9000).state;
  expect(g.startedAt).toBe(1000);
  expect(g.endedAt).toBe(9000);
 });
 it("uses one per-player quota across turns when global scope is selected",()=>{
  let g=fresh({...config,target:1,limit:1,skipScope:"player"},0);
  g=step(g,"begin",g.shown,100).state;
  g=step(g,"skip",g.shown,200).state;
  expect(g.left).toBe(0);
  g=step(g,"correct",g.shown,300).state;
  g=step(g,"begin",g.shown,400).state;
  g=step(g,"correct",g.shown,500).state;
  g=step(g,"begin",g.shown,600).state;
  expect(g.player).toBe(0);
  expect(g.left).toBe(0);
 });
 it("keeps per-turn quota as the default and resets it on the next turn",()=>{
  let g=fresh({...config,target:1,limit:1},0);
  expect(g.skipScope).toBe("turn");
  g=step(g,"begin",g.shown,100).state;
  g=step(g,"skip",g.shown,200).state;
  g=step(g,"correct",g.shown,300).state;
  g=step(g,"begin",g.shown,400).state;
  g=step(g,"correct",g.shown,500).state;
  g=step(g,"begin",g.shown,600).state;
  expect(g.player).toBe(0);
  expect(g.left).toBe(1);
 });
 it("records an abandoned question and the currently visible question when a player abandons a turn",()=>{
  let g=fresh({...config,target:3,limit:0},1000);
  g=step(g,"begin",g.shown,2000).state;
  g=step(g,"abandon-question",g.shown,3000).state;
  g=step(g,"abandon",g.shown,5000).state;
  const turn=g.turnHistory![0];
  expect(turn.status).toBe("abandoned");
  expect(turn.durationMs).toBe(3000);
  expect(turn.questions.map(q=>q.outcome)).toEqual(["abandoned","turn-abandoned"]);
  expect(turn.questions.map(q=>q.durationMs)).toEqual([1000,2000]);
 });
 it("records a partial turn as interrupted when the game ends mid-turn",()=>{
  let g=fresh(config,1000);
  g=step(g,"begin",g.shown,2000).state;
  g=step(g,"finish",g.shown,4500).state;
  expect(g.turnHistory![0].status).toBe("interrupted");
  expect(g.turnHistory![0].durationMs).toBe(2500);
  expect(g.turnHistory![0].questions[0].outcome).toBe("interrupted");
 });
});