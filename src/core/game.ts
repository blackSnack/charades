export type Question={id:string;word:string;catId:string;cat:string;level:number;len:number};
export type Category={id:string;name:string;file:string;count:number};
export type Bank={version:string;categories:Category[];items:Question[]};
export type SkipScope="turn"|"player";
export type Config={count:number;names:string[];target:number;limit:number;skipScope:SkipScope;selected:string[]|null;lenType:"any"|"exact"|"max";len:number;diff:string;pace:number;filterSeen:boolean};
export type GameConfig={mode:"solo"|"multi";names:string[];target:number;limit:number;skipScope?:SkipScope;pool:Question[];progressive:boolean;fixed:number;pace:number;bankVersion:string;filterSeen?:boolean};
export type QuestionOutcome="correct"|"abandoned";
export type QuestionRecordOutcome="correct"|"skipped"|"abandoned"|"turn-abandoned"|"interrupted";
export type TurnStatus="completed"|"abandoned"|"interrupted";
export type QuestionRecord={questionId:string;word:string;category:string;level:number;startedAt:number;endedAt:number;durationMs:number;outcome:QuestionRecordOutcome};
export type TurnRecord={playerIndex:number;playerName:string;round:number;startedAt:number;endedAt:number;durationMs:number;status:TurnStatus;questions:QuestionRecord[]};
export type ActiveTurn={playerIndex:number;playerName:string;round:number;startedAt:number;questions:QuestionRecord[];pausedDurationMs?:number};
export type Game=GameConfig&{skipScope:SkipScope;filterSeen:boolean;player:number;round:number;done:number;turnSkips:number;left:number;phase:"play"|"ready"|"handoff"|"result";decks:Record<number,Question[]>;cycles:Record<number,number>;sessionSeen?:string[];shown:number;last:string;current:Question|null;turnAbandoned?:boolean;outcomes?:QuestionOutcome[];startedAt?:number;endedAt?:number;questionStartedAt?:number;questionPausedMs?:number;pausedAt?:number;currentTurn?:ActiveTurn|null;turnHistory?:TurnRecord[];stats:{correct:number;skip:number;turns:number;abandoned?:number;questionAbandoned?:number}[]};
export type Action="begin"|"finish"|"next"|"skip"|"correct"|"abandon"|"abandon-question"|"pause"|"resume";
export const levels=["混合","简单","中等","困难","地狱"];
export const questionKey=(word:string)=>word.normalize("NFKC");
export const defaults:Config={count:3,names:Array(8).fill(""),target:10,limit:3,skipScope:"turn",selected:null,lenType:"any",len:3,diff:"0",pace:2,filterSeen:true};
export const filter=(items:Question[],c:Config)=>[...new Map(items.filter(x=>(c.selected===null||c.selected.includes(x.catId))&&(c.lenType==="any"||(c.lenType==="exact"?x.len===c.len:x.len<=c.len))&&(c.diff==="p"||c.diff==="0"||x.level===+c.diff)).map(x=>[questionKey(x.word),x])).values()];
export const excludeSeen=(items:Question[],seen?:ReadonlySet<string>)=>seen&&seen.size?items.filter(x=>!seen.has(questionKey(x.word))):items;
export const counts=(p:Question[])=>[1,2,3,4].map(l=>p.filter(x=>x.level===l).length);
export const eligible=(p:Question[],c:Config)=>p.length>0&&(c.diff!=="p"||counts(p).every(n=>n>0));
export const levelAt=(s:Game,r=s.round)=>s.progressive?Math.min(4,1+Math.floor((r-1)/s.pace)):s.fixed;
function shuffle(a:Question[]){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function draw(s:Game,now:number,seen?:ReadonlySet<string>){
 const l=levelAt(s);
 let q=s.decks[l]||[];
 if(!q.length){
  const levelPool=s.pool.filter(x=>!l||x.level===l);
  if(!levelPool.length)throw Error("empty deck");
  const sessionSet=new Set(s.sessionSeen??[]);
  let candidates=levelPool;
  if(s.filterSeen&&seen&&seen.size){
   const unseen=levelPool.filter(x=>!seen.has(questionKey(x.word))&&!sessionSet.has(questionKey(x.word)));
   if(unseen.length>0)candidates=unseen;
   else{
    const notThisSession=levelPool.filter(x=>!sessionSet.has(questionKey(x.word)));
    candidates=notThisSession.length>0?notThisSession:levelPool;
   }
  }
  q=shuffle(candidates);
  if(q.length>1&&q[0].word===s.last)[q[0],q[1]]=[q[1],q[0]];
  s.cycles[l]=(s.cycles[l]||0)+1;
 }
 s.current=q.shift()!;
 s.last=s.current.word;
 const key=questionKey(s.current.word);
 if(!s.sessionSeen)s.sessionSeen=[key];
 else if(!s.sessionSeen.includes(key))s.sessionSeen.push(key);
 s.decks[l]=q;s.shown++;s.questionStartedAt=now;s.questionPausedMs=0;return s;
}
export const turnOutcomes=(g:Game):QuestionOutcome[]=>g.outcomes??Array.from({length:g.done},()=>"correct");
export const turnProcessed=(g:Game)=>g.outcomes?.length??g.done;
function recordQuestion(s:Game,outcome:QuestionRecordOutcome,now:number){
 const q=s.current;if(!q){s.questionStartedAt=undefined;s.questionPausedMs=0;return}
 const startedAt=s.questionStartedAt??now;
 if(s.currentTurn){s.currentTurn.questions.push({questionId:q.id,word:q.word,category:q.cat,level:q.level,startedAt,endedAt:now,durationMs:Math.max(0,now-startedAt-(s.questionPausedMs??0)),outcome})}
 s.questionStartedAt=undefined;s.questionPausedMs=0;
}
function finalizeTurn(s:Game,now:number,status:TurnStatus){
 const active=s.currentTurn;
 if(active){const endedAt=now;s.turnHistory=[...(s.turnHistory??[]),{...active,endedAt,durationMs:Math.max(0,endedAt-active.startedAt-(active.pausedDurationMs??0)),status,questions:[...active.questions]}]}
 s.currentTurn=null;s.questionStartedAt=undefined;s.questionPausedMs=0;s.pausedAt=undefined;
}
function resumeTiming(s:Game,now:number){
 const pausedMs=Math.max(0,now-(s.pausedAt??now));
 if(s.currentTurn)s.currentTurn.pausedDurationMs=(s.currentTurn.pausedDurationMs??0)+pausedMs;
 if(typeof s.questionStartedAt==="number")s.questionPausedMs=(s.questionPausedMs??0)+pausedMs;
 s.pausedAt=undefined;
}
export function fresh(c:GameConfig,now=Date.now(),seen?:ReadonlySet<string>):Game{
 const s:Game={...c,skipScope:c.skipScope??"turn",filterSeen:c.filterSeen??false,player:0,round:1,done:0,outcomes:[],turnAbandoned:false,turnSkips:0,left:c.limit,phase:c.mode==="solo"?"play":"ready",decks:{},cycles:{},sessionSeen:[],shown:0,last:"",current:null,startedAt:now,endedAt:undefined,questionStartedAt:undefined,questionPausedMs:0,pausedAt:undefined,currentTurn:null,turnHistory:[],stats:c.names.map(()=>({correct:0,skip:0,turns:0}))};
 return c.mode==="solo"?draw(s,now,seen):s;
}
export function step(old:Game,action:Action,instance:number,now=Date.now(),seen?:ReadonlySet<string>){
 const s=structuredClone(old);const events:string[]=[];
 if(action==="begin"&&(s.phase==="ready"||s.phase==="handoff")){
  if(s.phase==="handoff"){
   s.player=(s.player+1)%s.names.length;
   if(!s.player){const before=levelAt(s);s.round++;if(levelAt(s)>before)events.push("LEVEL_UP")}
   s.done=0;s.outcomes=[];s.turnSkips=0;
   s.left=s.limit===-1?-1:Math.max(0,s.limit-(s.skipScope==="player"?(s.stats[s.player]?.skip??0):0));
   s.turnAbandoned=false;
  }
  s.phase="play";
  s.currentTurn={playerIndex:s.player,playerName:s.names[s.player],round:s.round,startedAt:now,questions:[]};
  draw(s,now,seen);events.push("QUESTION_CHANGED");return {state:s,events};
 }
 if(action==="pause"&&s.phase==="play"&&s.pausedAt===undefined){s.pausedAt=now;return {state:s,events:[]}}
 if(action==="resume"&&s.phase==="play"&&typeof s.pausedAt==="number"){resumeTiming(s,now);return {state:s,events:[]}}
 if(action==="finish"&&s.phase!=="result"){
  if(typeof s.pausedAt==="number")resumeTiming(s,now);
  if(s.phase==="play"){recordQuestion(s,"interrupted",now);finalizeTurn(s,now,"interrupted")}
  s.phase="result";s.current=null;s.endedAt=now;s.questionStartedAt=undefined;return {state:s,events:["GAME_ENDED"]};
 }
 if(s.phase!=="play"||instance!==s.shown)return {state:old,events};
 if(action==="next"&&s.mode==="solo"){draw(s,now,seen);events.push("QUESTION_CHANGED")}
 else if(action==="skip"&&s.mode==="multi"&&s.left!==0){
  recordQuestion(s,"skipped",now);if(s.left>0)s.left--;s.stats[s.player].skip++;s.turnSkips++;draw(s,now,seen);events.push("QUESTION_SKIPPED","QUESTION_CHANGED");
 }
 else if(action==="abandon"&&s.mode==="multi"){
  recordQuestion(s,"turn-abandoned",now);endTurn(s,events,true,now);
 }
 else if(s.mode==="multi"&&turnProcessed(s)<s.target&&(action==="correct"||(action==="abandon-question"&&s.left===0))){
  recordQuestion(s,action==="correct"?"correct":"abandoned",now);
  const outcomes=turnOutcomes(s);
  if(action==="correct"){s.done++;s.stats[s.player].correct++;outcomes.push("correct");events.push("ANSWER_CORRECT")}
  else{const stats=s.stats[s.player];stats.questionAbandoned=(stats.questionAbandoned??0)+1;outcomes.push("abandoned");events.push("QUESTION_ABANDONED")}
  s.outcomes=outcomes;
  if(turnProcessed(s)===s.target)endTurn(s,events,false,now);
  else{draw(s,now,seen);events.push("QUESTION_CHANGED")}
 }else return {state:old,events};
 return {state:s,events};
}
function endTurn(s:Game,events:string[],abandoned:boolean,now:number){
 const stats=s.stats[s.player];stats.turns++;s.turnAbandoned=abandoned;
 if(abandoned){stats.abandoned=(stats.abandoned??0)+1;events.push("TURN_ABANDONED")}
 else events.push("TURN_COMPLETED");
 finalizeTurn(s,now,abandoned?"abandoned":"completed");
 s.current=null;s.phase="handoff";
 if(s.player===s.names.length-1)events.push("ROUND_COMPLETED");
}