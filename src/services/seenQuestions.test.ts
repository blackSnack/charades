import {describe,it,expect,beforeEach,afterEach} from "vitest";
import {loadSeen,saveSeen} from "./seenQuestions";

function createMemoryStorage(){
 const data=new Map<string,string>();
 return {
  getItem:(k:string)=>data.get(k)??null,
  setItem:(k:string,v:string)=>{data.set(k,v)},
  removeItem:(k:string)=>{data.delete(k)},
  clear:()=>{data.clear()},
  key:(i:number)=>Array.from(data.keys())[i]??null,
  get length(){return data.size}
 };
}

describe("seenQuestions storage",()=>{
 const originalStorage=globalThis.localStorage;

 beforeEach(()=>{
  Object.defineProperty(globalThis,"localStorage",{value:createMemoryStorage(),configurable:true});
 });

 afterEach(()=>{
  Object.defineProperty(globalThis,"localStorage",{value:originalStorage,configurable:true});
 });

 it("round-trips normalized words and clears cleanly on reset",()=>{
  expect(loadSeen().size).toBe(0);
  expect(saveSeen(new Set(["刷牙","ＡＢＣ"]))).toBe(true);
  expect([...loadSeen()]).toEqual(["刷牙","ABC"]);

  expect(saveSeen(new Set(),Date.now())).toBe(true);
  expect(loadSeen().size).toBe(0);
 });

 it("handles corrupt or invalid localStorage payloads safely",()=>{
  localStorage.setItem("party-deck-seen-v1","{not-json");
  expect(loadSeen().size).toBe(0);

  localStorage.setItem("party-deck-seen-v1",JSON.stringify({schema:99,words:["刷牙"]}));
  expect(loadSeen().size).toBe(0);

  localStorage.setItem("party-deck-seen-v1",JSON.stringify({schema:1,words:[123,"","  ","洗脸"]}));
  expect([...loadSeen()]).toEqual(["洗脸"]);
 });
});
