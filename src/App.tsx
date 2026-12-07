import {useEffect,useMemo,useReducer,useRef,useState,type ReactNode,type ComponentType} from "react";
import {motion,MotionConfig} from "motion/react";
import {ArrowLeft,ArrowRight,Check,Shuffle,Users,User,Pause,Flag,PartyPopper,Timer,RotateCcw} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Card} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Checkbox} from "@/components/ui/checkbox";
import {defaults,filter,excludeSeen,questionKey,counts,eligible,fresh,step,levels,levelAt,turnOutcomes,turnProcessed,type Config,type Game,type Action} from "@/core/game";
import {useQuestionBank} from "@/services/useQuestionBank";
import {Toast} from "radix-ui";
import {load,save} from "@/services/storage";
import {loadSeen,saveSeen,requestPersistentStorage} from "@/services/seenQuestions";
import {useAppUpdate} from "@/services/useAppUpdate";
import {APP_VERSION} from "@/services/version";
import UpdateDialog from "@/components/UpdateDialog";
import QuestionWord from "@/components/QuestionWord";
import {loadDeck,saveDeck,type DeckPreference} from "@/services/deckTheme";
import {loadAudio,saveAudio,type AudioProfile} from "@/services/audioPreference";
import {useGameAudio} from "@/components/audio/useGameAudio";
type Page="home"|"setup"|"bank"|"resetSeen"|"game"|"confirm"|"abandon"|"replace"|"result"|"playerDetail"|"lab"|"cardLab"|"audioLab";
type Mode="solo"|"multi";
type GameAction={kind:"new";game:Game}|{kind:"step";action:Action;instance:number;at:number;seen?:ReadonlySet<string>}|{kind:"clear"};
type Session={game:Game|null;serial:number;events:string[]};
function reducer(s:Session,a:GameAction):Session{
 if(a.kind==="new")return {game:a.game,serial:s.serial+1,events:a.game.phase==="play"?["GAME_STARTED","QUESTION_CHANGED"]:[]};
 if(a.kind==="clear")return {game:null,serial:s.serial+1,events:[]};
 if(!s.game)return s;const r=step(s.game,a.action,a.instance,a.at,a.seen);if(r.state===s.game)return s;
 return {game:r.state,serial:s.serial+1,events:a.action==="begin"?["TURN_STARTED",...r.events]:r.events}
}
function Options<T extends string|number>({label,values,value,onChange}:{label:string;values:[T,string][];value:T;onChange:(x:T)=>void}){return <section className="group"><h2>{label}</h2><div className="options" role="group" aria-label={label}>{values.map(([v,t])=><Button key={v} variant="noShadow" aria-pressed={v===value} className={v===value?"bg-[#FFDB63] min-h-11":"bg-[#FFFCF5] min-h-11"} onClick={()=>onChange(v)}>{t}</Button>)}</div></section>}
function FieldSelect({label,value,options,onChange,disabled=false}:{label:string;value:string;options:[string,string][];onChange:(v:string)=>void;disabled?:boolean}){return <label className="group font-bold">{label}<select aria-label={label} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)} className="min-h-11 w-full rounded-base border-2 border-border bg-secondary-background px-2 text-base font-medium disabled:opacity-50">{options.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>}
function Primary({children,onClick,disabled=false,pink=false}:{children:ReactNode;onClick:()=>void;disabled?:boolean;pink?:boolean}){return <Button size="lg" className={`btn-primary w-full min-h-12 whitespace-normal text-base font-bold ${pink?"bg-[#FFB6C7]":"bg-[#80D9A8]"}`} disabled={disabled} onClick={onClick}>{children}</Button>}
function TurnProgress({game}:{game:Game}){
 const outcomes=turnOutcomes(game),processed=turnProcessed(game);
 return <div className="progress" role="progressbar" aria-label="本回合题目进度" aria-valuenow={processed} aria-valuemin={0} aria-valuemax={game.target} aria-valuetext={`已处理 ${processed} / ${game.target} 题，答对 ${game.done} 题，放弃 ${processed-game.done} 题${game.phase==="play"&&game.current&&processed<game.target?`，正在答第 ${processed+1} 题`:""}`}>
 {Array.from({length:game.target},(_,i)=>{const outcome=outcomes[i]??(game.phase==="play"&&game.current&&i===processed?"active":"pending");return <div className="segment" key={i} data-outcome={outcome} title={`第 ${i+1} 题：${outcome==="correct"?"答对":outcome==="abandoned"?"放弃":outcome==="active"?"正在答题":"未完成"}`}><i aria-hidden="true">{outcome==="abandoned"?"×":outcome==="correct"?<Check size={12} strokeWidth={3}/>:null}</i></div>})}
 </div>
}
function clockDuration(ms:number){
 const total=Math.max(0,Math.floor(ms/1000)),hours=Math.floor(total/3600),minutes=Math.floor(total/60)%60,seconds=total%60;
 return (hours?String(hours).padStart(2,"0")+":":"")+String(minutes).padStart(2,"0")+":"+String(seconds).padStart(2,"0");
}
function RoundTimer({game}:{game:Game}){
 const [now,setNow]=useState(Date.now);
 const turn=game.currentTurn,pausedAt=game.pausedAt;
 useEffect(()=>{setNow(Date.now());if(!turn||pausedAt!==undefined)return;const id=window.setInterval(()=>setNow(Date.now()),250);return()=>window.clearInterval(id)},[turn?.startedAt,pausedAt,Boolean(turn)]);
 const elapsed=turn?Math.max(0,(pausedAt??now)-turn.startedAt-(turn.pausedDurationMs??0)):undefined;
 return <span className="round-timer" role="timer" aria-label="本回合用时"><Timer size={18} aria-hidden="true"/><strong data-testid="round-timer">{elapsed===undefined?"—":clockDuration(elapsed)}</strong></span>;
}
function TurnTimes({game}:{game:Game}){
 const turns=(game.turnHistory??[]).filter(t=>t.playerIndex===game.player);
 const last=turns.find(t=>t.round===game.round);
 return <div className="turn-times"><div><small><Timer size={14} aria-hidden="true"/>本回合用时</small><strong data-testid="turn-time">{last?clockDuration(last.durationMs):"未记录"}</strong></div><div><small>累计用时</small><strong data-testid="player-total-time">{turns.length?clockDuration(turns.reduce((sum,t)=>sum+t.durationMs,0)):"未记录"}</strong></div></div>;
}
const nums=(a:number[],suffix=""): [number,string][]=>a.map(n=>[n,n+suffix]);

function formatDuration(ms:number){
 const total=Math.max(0,Math.floor(ms/1000));const hours=Math.floor(total/3600);const minutes=Math.floor((total%3600)/60);const seconds=total%60;
 if(hours)return hours+"小时"+minutes+"分"+seconds+"秒";
 if(minutes)return minutes+"分"+seconds+"秒";
 return seconds+"秒";
}
function formatDateTime(timestamp?:number){
 return typeof timestamp==="number"?new Date(timestamp).toLocaleString("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}):"未记录";
}
function questionOutcomeLabel(outcome:string){
 if(outcome==="correct")return "答对";
 if(outcome==="skipped")return "换题跳过";
 if(outcome==="abandoned")return "放弃当前题";
 if(outcome==="turn-abandoned")return "放弃回合时正在答";
 return "结束游戏时未完成";
}
function turnStatusLabel(status:string){
 if(status==="completed")return "正常完成";
 if(status==="abandoned")return "主动放弃";
 return "游戏中途结束";
}
export default function App(){
 const [initial]=useState(load),[cfg,setCfg]=useState<Config>(()=>({...defaults,...initial?.cfg})),[session,dispatch]=useReducer(reducer,{game:initial?.game??null,serial:0,events:[]});const g=session.game;

 const [page,setPage]=useState<Page>("home"),[mode,setMode]=useState<Mode>("solo"),[pendingMode,setPendingMode]=useState<Mode>("solo"),[storageError,setStorageError]=useState(false),[selectedPlayer,setSelectedPlayer]=useState(0);
 const rankings=g?.mode==="multi"?g.names.map((name,index)=>{const turns=(g.turnHistory??[]).filter(t=>t.playerIndex===index);return {index,name,turns,totalMs:turns.reduce((sum,t)=>sum+t.durationMs,0),correct:g.stats[index]?.correct??0,skips:g.stats[index]?.skip??0,abandonedQuestions:g.stats[index]?.questionAbandoned??0,abandonedTurns:g.stats[index]?.abandoned??0}}).sort((a,b)=>(b.turns.length?1:0)-(a.turns.length?1:0)||a.totalMs-b.totalMs):[];
 const selectedTurns=g?.mode==="multi"?(g.turnHistory??[]).filter(t=>t.playerIndex===selectedPlayer):[];
 const selectedQuestions=selectedTurns.flatMap(t=>t.questions);
 const selectedTotalMs=selectedTurns.reduce((sum,t)=>sum+t.durationMs,0);
 const longestQuestionMs=selectedQuestions.reduce((max,q)=>Math.max(max,q.durationMs),0);
 const [preference,setPreference]=useState(loadDeck),[DeckRenderer,setDeckRenderer]=useState<ComponentType<{level:number;word:string;category:string;preference:DeckPreference}>|null>(null);
 const [Lab,setLab]=useState<ComponentType<{onBack:()=>void;preference:DeckPreference;onApply:(p:DeckPreference)=>boolean}>|null>(null),[labBusy,setLabBusy]=useState(false),[labError,setLabError]=useState(""),[deckLoadFailed,setDeckLoadFailed]=useState(false);
 const [audio,setAudio]=useState(loadAudio),[audioSaveError,setAudioSaveError]=useState(false);
 const sound=useGameAudio(audio,page,g,session.serial,session.events);
 const applyAudio=(p:AudioProfile)=>{const saved=saveAudio(p);setAudioSaveError(!saved);setAudio(p);sound.unlock(p);return saved};
 const toggleAudio=()=>{if(audio)applyAudio({...audio,enabled:!audio.enabled})};
 const [AudioLab,setAudioLab]=useState<ComponentType<{onBack:()=>void;profile:AudioProfile|null;onApply:(p:AudioProfile)=>boolean}>|null>(null);
 const update=useAppUpdate();
 const applyDeck=(p:DeckPreference)=>{if(!saveDeck(p))return false;setPreference(p);return true};
 useEffect(()=>{if(preference.theme==="original")return;let live=true;setDeckLoadFailed(false);void import("./components/effects/VfxLab").then(m=>{if(live){m.warmDeckArt(preference.theme);setDeckRenderer(()=>m.DeckGameCard)}}).catch(()=>{if(live)setDeckLoadFailed(true)});return()=>{live=false}},[preference.theme]);
 const {bank,loading:bankLoading,issue:bankIssue,notice:bankNotice,dismiss:bankDismiss,retry:bankRetry}=useQuestionBank();
 const [seen,setSeen]=useState<Set<string>>(loadSeen),[seenSaveError,setSeenSaveError]=useState(false),[seenResetNotice,setSeenResetNotice]=useState(false);
 const seenRef=useRef(seen),lastRecordedRef=useRef<string|null>(null);
 seenRef.current=seen;
 const patch=(p:Partial<Config>)=>setCfg(c=>({...c,...p}));
 const go=(p:Page)=>{if(p!=="bank")setSeenResetNotice(false);setPage(p);window.scrollTo(0,0)};

 useEffect(()=>{setStorageError(!save(cfg,g))},[cfg,g]);
 useEffect(()=>{if(page==="game"&&g?.phase==="result")go("result")},[g?.phase,page]);
 useEffect(()=>{
  if(page!=="game"||g?.phase!=="play"||!g.current)return;
  const token=`${g.startedAt??0}:${g.shown}:${g.current.id}`;
  if(lastRecordedRef.current===token)return;
  lastRecordedRef.current=token;
  const key=questionKey(g.current.word);
  if(seenRef.current.has(key))return;
  const next=new Set(seenRef.current);
  next.add(key);
  seenRef.current=next;
  setSeen(next);
  setSeenSaveError(!saveSeen(next));
  setSeenResetNotice(false);
  requestPersistentStorage();
 },[page,g?.phase,g?.startedAt,g?.shown,g?.current]);
 const openLab=async()=>{if(labBusy)return;setLabError("");setLabBusy(true);try{const module=await import("./components/effects/VfxLab");setLab(()=>module.default);setDeckRenderer(()=>module.DeckGameCard);go("cardLab")}catch{setLabError("实验资源加载失败，请联网重试。")}finally{setLabBusy(false)}};
 const openAudioLab=async()=>{if(labBusy)return;setLabError("");setLabBusy(true);try{const module=await import("./components/audio/AudioLab");setAudioLab(()=>module.default);go("audioLab")}catch{setLabError("音频实验加载失败，请联网重试。")}finally{setLabBusy(false)}};
 const matchedPool=useMemo(()=>filter(bank?.items??[],cfg),[bank,cfg]);
 const unseenPool=useMemo(()=>excludeSeen(matchedPool,seen),[matchedPool,seen]);
 const activePool=cfg.filterSeen?unseenPool:matchedPool;
 const tiers=counts(activePool);
 const bankSeenCount=useMemo(()=>bank?bank.items.filter(x=>seen.has(questionKey(x.word))).length:seen.size,[bank,seen]);
 const catUnseenMap=useMemo(()=>{
  const countsMap=new Map<string,number>();
  if(!bank)return countsMap;
  for(const item of bank.items){
   if(!seen.has(questionKey(item.word)))countsMap.set(item.catId,(countsMap.get(item.catId)??0)+1);
  }
  return countsMap;
 },[bank,seen]);
 const choose=(m:Mode)=>{setMode(m);if(m==="solo"&&cfg.diff==="p")patch({diff:"0"});go(m==="solo"?"bank":"setup")};
 const requestMode=(m:Mode)=>{if(g&&g.phase!=="result"){setPendingMode(m);go("replace")}else choose(m)};
 const start=()=>{if(!bank||!eligible(activePool,cfg))return;dispatch({kind:"new",game:fresh({mode,names:mode==="multi"?cfg.names.slice(0,cfg.count).map((n,i)=>n.trim()||"玩家 "+(i+1)):[],target:cfg.target,limit:cfg.limit,skipScope:cfg.skipScope,pool:matchedPool,progressive:cfg.diff==="p",fixed:+cfg.diff||0,pace:cfg.pace,bankVersion:bank.version,filterSeen:cfg.filterSeen},Date.now(),seenRef.current)});go("game")};
 const act=(action:Action)=>{if(g)dispatch({kind:"step",action,instance:g.shown,at:Date.now(),seen:seenRef.current})};
 const resetSeen=()=>{const empty=new Set<string>();seenRef.current=empty;lastRecordedRef.current=null;setSeen(empty);setSeenSaveError(!saveSeen(empty,Date.now()));setSeenResetNotice(true);go("bank")};
 const nav=(title:string,back:Page)=><header><Button variant="neutral" size="icon-lg" className="nav-back-btn" aria-label="返回" onClick={()=>go(back)}><ArrowLeft/></Button><h2>{title}</h2><span className="text-xs font-bold">PARTY DECK</span></header>;
 const gameHead=g&&<header><strong>{g.mode==="solo"?"Solo 模式":"第 "+g.round+" 轮"}</strong><div className="flex gap-2">{audio&&<Button variant="neutral" size="sm" className="min-h-11" aria-label={audio.enabled?"静音":"开启声音"} onClick={toggleAudio}>{audio.enabled?"🔊":"🔇"}</Button>}<Button variant="neutral" size="sm" className="min-h-11" onClick={()=>{act("pause");go("home")}}><Pause/>暂停</Button><Button variant="neutral" size="sm" className="min-h-11" onClick={()=>go("confirm")}><Flag/>结束</Button></div></header>;
 return <MotionConfig reducedMotion="user"><Toast.Provider duration={4500} swipeDirection="right"><main data-audio-state={sound.status} data-audio-cue={sound.lastCue} onClickCapture={e=>{if((e.target as Element).closest("button")){sound.unlock();sound.tap()}}} className={"shell "+(page==="home"?"home":page==="setup"?"setup":page==="game"&&g?.phase==="play"?"playing":page==="game"&&g?.phase==="handoff"?"handoff":page==="game"&&g?.phase==="ready"?"ready":"")}>
 {page==="home"&&<><div className="hero"><motion.img src={import.meta.env.BASE_URL+"icon.svg"} alt="" initial={{rotate:-8,scale:.9}} animate={{rotate:0,scale:1}}/><h1>你比划我猜</h1><p>比划一下，笑成一团！</p><small>{bank?bank.items.length+" 道题 · "+bank.categories.length+" 大题库":bankIssue?"暂无可用题库":"正在加载题库"}</small></div>{g&&g.phase!=="result"&&<Primary onClick={()=>{act("resume");go("game")}}>继续游戏 <ArrowRight/></Primary>}<Button className="mode-card" onClick={()=>requestMode("solo")}><span><span className="flex items-center gap-2 text-2xl font-black"><User/> Solo 模式</span><small>自由出题 · 无限换题</small></span><ArrowRight/></Button><Button className="mode-card bg-[#CCB8FF]" onClick={()=>requestMode("multi")}><span><span className="flex items-center gap-2 text-2xl font-black"><Users/> 多人模式</span><small>轮流挑战 · 渐进难度</small></span><ArrowRight/></Button><Button variant="neutral" className="min-h-12" onClick={()=>{setLabError("");go("lab")}}>实验室 <ArrowRight/></Button>{audio&&<Button variant="neutral" className="min-h-11" aria-pressed={audio.enabled} onClick={toggleAudio}>{audio.enabled?"关闭游戏声音":"开启游戏声音"}</Button>}{labError&&<small role="alert" className="error">{labError}</small>}{update.ready&&<Primary onClick={update.open}>新版本已就绪 · 更新</Primary>}{!update.ready&&update.release&&<small role="status">新版本正在准备中…</small>}<footer className="update-footer" data-testid="update-footer"><small data-testid="app-version">v{APP_VERSION}</small><small className="update-feedback" role="status" aria-live="polite" title={update.message}>{update.checking?"检查中…":update.message}</small><Button variant="noShadow" className="bg-secondary-background" size="sm" disabled={update.checking} onClick={update.check}>检查更新</Button></footer></>}
 {page==="lab"&&<>{nav("实验室","home")}<Button className="mode-card bg-[#FFDB63]" disabled={labBusy} onClick={()=>void openLab()}><span><span className="text-xl font-black">卡牌实验</span><small>卡组、难度、翻牌与流光</small></span><ArrowRight/></Button><Button className="mode-card bg-[#CCB8FF]" disabled={labBusy} onClick={()=>void openAudioLab()}><span><span className="text-xl font-black">音频实验</span><small>音乐 EP、游戏音效、试听评审</small></span><ArrowRight/></Button>{labBusy&&<small role="status">正在加载实验资源…</small>}{labError&&<small role="alert" className="error">{labError}</small>}</>}
 {page==="cardLab"&&Lab&&<Lab onBack={()=>go("lab")} preference={preference} onApply={applyDeck}/>}
 {page==="audioLab"&&AudioLab&&<AudioLab onBack={()=>go("lab")} profile={audio} onApply={applyAudio}/>}
 {page==="replace"&&<>{nav("开始新游戏","home")}<h1>覆盖未结束的游戏？</h1><p>当前进度将在新游戏开始时被替换。</p><div className="confirm-actions"><Primary onClick={()=>choose(pendingMode)}>继续设置新游戏</Primary><Button variant="neutral" className="min-h-12" onClick={()=>go("home")}>取消</Button></div></>}
 {page==="setup"&&<>{nav("多人设置","home")}<h1>今天谁来挑战？</h1><Options label="玩家人数" values={nums([2,3,4,5,6,7,8])} value={cfg.count} onChange={count=>patch({count})}/><section className="group"><h2>玩家昵称（选填）</h2><div className="grid2">{Array.from({length:cfg.count},(_,i)=><Input key={i} aria-label={"玩家 "+(i+1)} placeholder={"玩家 "+(i+1)} defaultValue={cfg.names[i]} className="min-h-12 border-2 bg-secondary-background text-base md:text-base" onChange={e=>{if(!(e.nativeEvent as InputEvent).isComposing){const value=e.currentTarget.value;setCfg(c=>({...c,names:c.names.map((n,j)=>j===i?value:n)}))}}} onCompositionEnd={e=>{const value=e.currentTarget.value;setCfg(c=>({...c,names:c.names.map((n,j)=>j===i?value:n)}))}}/>)}</div></section><Options label="每人每轮题数" values={nums([5,10,15,20],"题")} value={cfg.target} onChange={target=>patch({target})}/><Options label="每人换题额度" values={[[0,"0次"],[1,"1次"],[3,"3次"],[5,"5次"],[-1,"无限"]]} value={cfg.limit} onChange={limit=>patch({limit})}/><Options label="换题额度范围" values={[["turn","每回合恢复"],["player","整局共享"]]} value={cfg.skipScope} onChange={skipScope=>patch({skipScope})}/><Card className="p-4 bg-secondary-background"><strong>{cfg.count} 人 · 每轮共 {cfg.count*cfg.target} 题</strong><small>换题不占题数，放弃当前题占一题。{cfg.skipScope==="turn"?"每位玩家每次开始新回合恢复额度。":"每位玩家整局共享额度，跨回合不恢复。"}</small></Card><div className="dock"><Primary onClick={()=>go("bank")}>下一步：选择题库 <ArrowRight/></Primary></div></>}
 {page==="bank"&&<>{nav("题库与难度",mode==="multi"?"setup":"home")}<h1>选你想玩的！</h1><Card className="seen-card p-3 bg-secondary-background" data-testid="seen-settings-card"><div className="seen-card-row"><label className="seen-toggle"><Checkbox aria-label="过滤本机已出过的题" checked={cfg.filterSeen} className="size-6 border-2" onCheckedChange={v=>patch({filterSeen:Boolean(v)})}/><span><strong>过滤本机已出过的题</strong><small data-testid="seen-summary">{bank?`本机累计已出过 ${bankSeenCount} / ${bank.items.length} 题`:`本机累计已出过 ${seen.size} 题`}</small></span></label><Button variant="neutral" size="sm" className="min-h-11" disabled={seen.size===0} onClick={()=>go("resetSeen")}><RotateCcw size={16}/>重置出题记录</Button></div>{seenResetNotice&&<small role="status" data-testid="seen-reset-status">已重置本机出题记录，全部题目可重新抽到。</small>}{seenSaveError&&<small role="alert" className="error">无法保存已出题记录。</small>}</Card><Button variant="noShadow" aria-pressed={cfg.selected===null} className={"min-h-12 "+(cfg.selected===null?"bg-[#FFDB63]":"bg-secondary-background")} onClick={()=>patch({selected:null})}><Shuffle/>全部混合</Button><div className="grid2">{bank?.categories.map(c=>{const on=cfg.selected?.includes(c.id)??false;const catUnseen=catUnseenMap.get(c.id)??0;return <label className="category" data-selected={on} key={c.id}><span className="category-copy"><span>{c.name}</span>{cfg.filterSeen&&<small className="category-count">剩 {catUnseen}/{c.count}</small>}</span><Checkbox aria-label={c.name} checked={on} className="size-6 border-2" onCheckedChange={v=>patch({selected:v?[...(cfg.selected??[]),c.id]:(cfg.selected??[]).filter(x=>x!==c.id)})}/></label>})}</div><div className="grid2"><FieldSelect label="字数筛选" value={cfg.lenType} options={[["any","不限字数"],["exact","指定字数"],["max","最大字数"]]} onChange={v=>patch({lenType:v as Config["lenType"]})}/><FieldSelect label="字数" value={String(cfg.len)} options={Array.from({length:12},(_,i)=>[String(i+1),(i+1)+"字"])} disabled={cfg.lenType==="any"} onChange={v=>patch({len:+v})}/><FieldSelect label="难度" value={cfg.diff} options={[...levels.map((t,i):[string,string]=>[String(i),t]),...(mode==="multi"?[["p","渐进挑战"] as [string,string]]:[])]} onChange={diff=>patch({diff})}/>{cfg.diff==="p"&&<FieldSelect label="升级速度" value={String(cfg.pace)} options={[1,2,3,5].map(n=>[String(n),"每 "+n+" 轮"])} onChange={v=>patch({pace:+v})}/>}</div>{cfg.diff==="p"&&<div className="grid2">{tiers.map((n,i)=><Card key={i} className="p-3 bg-[#CCB8FF]"><strong>{levels[i+1]} · {n} 题</strong><small>第 {i*cfg.pace+1} 轮起</small></Card>)}</div>}<div className="dock"><p aria-live="polite" data-testid="pool-count">{cfg.filterSeen?`剩余 ${activePool.length} / ${matchedPool.length} 道未出过的题目`:`${matchedPool.length} 道符合条件的题目（已关闭本机去重）`}</p>{bank&&!eligible(activePool,cfg)&&(cfg.filterSeen&&eligible(matchedPool,cfg)?<><small className="error">当前筛选下的未出题不足，请重置出题记录、调整筛选或关闭去重。</small>{seen.size>0&&<Button variant="neutral" className="min-h-11" onClick={()=>go("resetSeen")}><RotateCcw size={16}/>去重置出题记录</Button>}</>:<small className="error">题目不足，请调整筛选条件。</small>)}{!bank&&bankIssue?<Primary disabled={bankLoading} onClick={bankRetry}>{bankLoading?"正在重试…":"重新加载题库"}</Primary>:<Primary disabled={!bank||!eligible(activePool,cfg)} onClick={start}>开始游戏 <ArrowRight/></Primary>}</div></>}
 {page==="resetSeen"&&<>{nav("重置出题记录","bank")}<h1>重置本机出题记录？</h1><p>将清空本机已记录的 {bank?bankSeenCount:seen.size} 道已出题目，清空后所有题目都可以重新抽到。当前筛选和玩家设置不受影响。</p><div className="confirm-actions"><Primary pink onClick={resetSeen}>确认全部重置</Primary><Button variant="neutral" className="min-h-12" onClick={()=>go("bank")}>取消</Button></div></>}
 {page==="game"&&g&&<>{gameHead}{g.phase==="ready"||g.phase==="handoff"?<div className={g.phase==="handoff"?"handoff-stage":"center flex-1 justify-center"}>{g.phase==="handoff"&&<Card className={"turn-summary w-full p-4 "+(g.turnAbandoned?"bg-[#FFB6C7]":"bg-[#80D9A8]")}>{!g.turnAbandoned&&<PartyPopper size={32}/>}<h1>{g.turnAbandoned?"已放弃本回合":"回合完成！"}</h1><h2>{g.names[g.player]}</h2><strong className="turn-result-score" data-testid="turn-result">{g.done} / {g.target}</strong><TurnProgress game={g}/><small>答对 {g.done} 题 · 放弃 {turnProcessed(g)-g.done} 题 · 换题 {g.turnSkips} 次</small><TurnTimes game={g}/></Card>}<div className={g.phase==="handoff"?"handoff-next":"ready-next"}>{g.phase==="handoff"&&g.player===g.names.length-1&&levelAt(g,g.round+1)>levelAt(g)&&<motion.div initial={{scale:.9}} animate={{scale:1}} className="w-full rounded-base border-2 bg-[#CCB8FF] p-4 font-black">LEVEL UP! {levels[levelAt(g)]} → {levels[levelAt(g,g.round+1)]}</motion.div>}<p>请将设备交给</p><h1>{g.names[g.phase==="ready"?0:(g.player+1)%g.names.length]}</h1><p>{g.target} 题 · {g.limit===-1?"无限":g.limit+" 次"}换题</p><Primary onClick={()=>act("begin")}>准备好了，开始！</Primary></div></div>:g.current&&<div className="game-stage"><div className="hud group">{g.mode==="multi"?<><div className="flex justify-between gap-2"><h2 className="turn-player"><span className="turn-player-name">{g.names[g.player]}</span><span className="turn-player-suffix">的回合</span></h2><strong className="turn-progress-count text-2xl tabular-nums" data-testid="turn-progress">{turnProcessed(g)} / {g.target}</strong></div><TurnProgress game={g}/><div className="hud-meta"><small>{levels[levelAt(g)]}难度 · 答对 {g.done} · 放弃 {turnProcessed(g)-g.done}</small><RoundTimer game={g}/></div></>:<small>第 {g.shown} 题</small>}</div>{preference.theme!=="original"&&DeckRenderer?<DeckRenderer key={g.shown} level={g.current.level} word={g.current.word} category={g.current.cat} preference={preference}/>:preference.theme!=="original"&&!deckLoadFailed?<Card className="question question-default" role="status">正在准备卡牌…</Card>: <Card className="question question-default bg-[#FFDB63] shadow-[6px_6px_0_#252526] rounded-[22px]"><div className="flex justify-between gap-2"><span className="pill">{g.current.cat}</span><span className="pill">{levels[g.current.level]}</span></div><motion.div key={g.shown} initial={{opacity:0,x:12}} animate={{opacity:1,x:0}} transition={{duration:.18}} className="question-word-zone"><QuestionWord word={g.current.word}/></motion.div></Card>}<div className={g.mode==="multi"?"actions multiplayer-actions":"actions"}>{g.mode==="solo"?<Primary onClick={()=>act("next")}>下一题 / 跳过 <ArrowRight/></Primary>:<><Primary onClick={()=>act("correct")}><Check/>答对！</Primary>{g.left===0?<Primary pink onClick={()=>act("abandon-question")}><Flag/>放弃当前题</Primary>:<Primary pink onClick={()=>act("skip")}><Shuffle/>换题 · {g.left===-1?"无限":"剩余 "+g.left+" 次"}</Primary>}<Button variant="neutral" className="abandon-turn-button" onClick={()=>go("abandon")}>放弃本回合</Button></>}</div></div>}</>}
 {page==="abandon"&&g&&<>{nav("放弃本回合","game")}<h1>放弃本回合？</h1><p>保留已答对的 {g.done} 题和已放弃的 {turnProcessed(g)-g.done} 题，剩余 {g.target-turnProcessed(g)} 题不再进行，交给下一位玩家。</p><div className="confirm-actions"><Primary pink onClick={()=>{act("abandon");go("game")}}>确认放弃本回合</Primary><Button variant="neutral" className="min-h-12" onClick={()=>go("game")}>继续答题</Button></div></>}
 {page==="confirm"&&g&&<>{nav("结束游戏","game")}<h1>结束当前游戏？</h1><p>本局成绩将保留在结算页面。</p><div className="confirm-actions"><Primary onClick={()=>{act("finish");go("result")}}>结束并查看结算</Primary><Button variant="neutral" className="min-h-12" onClick={()=>go("game")}>继续游戏</Button></div></>}
 {page==="result"&&g&&<><div className="center"><PartyPopper size={48}/><h1>玩得漂亮！</h1></div><section className="session-timing"><div><small>开始时间</small><strong>{formatDateTime(g.startedAt)}</strong></div><div><small>结束时间</small><strong>{formatDateTime(g.endedAt)}</strong></div><div><small>游戏总时长</small><strong>{typeof g.startedAt==="number"&&typeof g.endedAt==="number"?formatDuration(g.endedAt-g.startedAt):"未记录"}</strong></div></section>{g.mode==="solo"?<Card className="p-4"><small>累计浏览题目</small><strong className="text-4xl">{g.shown}</strong></Card>:<><div className="stats">{[["完整轮次",Math.floor(g.stats.reduce((a,s)=>a+s.turns,0)/g.names.length),"#CCB8FF"],["累计答对",g.stats.reduce((a,s)=>a+s.correct,0),"#80D9A8"],["累计换题",g.stats.reduce((a,s)=>a+s.skip,0),"#FFB6C7"]].map(([label,n,color])=><Card key={label} className="stat" style={{background:String(color)}}><strong className="text-3xl">{n}</strong><small>{label}</small></Card>)}</div><h2>玩家用时排名</h2><div className="player-rankings">{rankings.map((p,i)=><button type="button" key={p.index} className="player-row player-ranking-row" onClick={()=>{setSelectedPlayer(p.index);go("playerDetail")}}><span className="rank-position">{p.turns.length?"#"+(i+1):"—"}</span><span className="rank-player"><strong>{p.name}</strong><small>{"答对 "+p.correct+" · 换题 "+p.skips+(p.abandonedQuestions>0?" · 放弃 "+p.abandonedQuestions+" 题":"")+(p.abandonedTurns>0?" · 放弃 "+p.abandonedTurns+" 回合":"")}</small><small>{p.turns.length+" 个计时回合"}</small></span><span className="rank-time"><strong>{p.turns.length?formatDuration(p.totalMs):"未记录"}</strong><small>累计用时</small></span><ArrowRight size={18}/></button>)}</div></>}<div className="dock"><Primary onClick={()=>{dispatch({kind:"new",game:fresh(g,Date.now(),seenRef.current)});go("game")}}>按原设置再玩一次</Primary><Button variant="neutral" className="min-h-12" onClick={()=>go("home")}>返回首页</Button></div></>}
 {page==="playerDetail"&&g&&g.mode==="multi"&&<>{nav(g.names[selectedPlayer]+" · 用时详情","result")}<section className="player-detail-summary"><div><small>累计用时</small><strong>{selectedTurns.length?formatDuration(selectedTotalMs):"未记录"}</strong></div><div><small>已记录回合</small><strong>{selectedTurns.length}</strong></div><div><small>最长单题</small><strong>{selectedQuestions.length?formatDuration(longestQuestionMs):"未记录"}</strong></div></section>{selectedTurns.length===0?<p>暂无可用计时记录。升级前开始的旧存档不会补造历史耗时。</p>:selectedTurns.map(turn=><section className="turn-detail" key={turn.round+"-"+turn.startedAt}><div className="turn-detail-header"><h2>第 {turn.round} 轮</h2><strong>{formatDuration(turn.durationMs)}</strong></div><small>{formatDateTime(turn.startedAt)} – {formatDateTime(turn.endedAt)} · {turnStatusLabel(turn.status)}</small>{turn.questions.length>0?<div className="question-history">{turn.questions.map((q,i)=><div className="question-log-row" data-outcome={q.outcome} key={q.questionId+"-"+q.startedAt+"-"+i}><div className="question-log-copy"><strong>{q.word}</strong><small>{q.category} · {levels[q.level]} · {questionOutcomeLabel(q.outcome)}</small></div><div className="question-log-time"><strong>{formatDuration(q.durationMs)}</strong>{longestQuestionMs>0&&q.durationMs===longestQuestionMs&&<small>最耗时</small>}</div></div>)}</div>:<small>本回合没有可展示的题目记录。</small>}</section>)}<div className="dock"><Button variant="neutral" className="min-h-12" onClick={()=>go("result")}>返回结算</Button></div></>}
 {storageError&&<small role="status" className="error">无法保存游戏进度。</small>}{audioSaveError&&<small role="alert" className="error">无法保存声音设置，本次会话仍可体验。</small>}{sound.status==="error"&&audio?.enabled&&page!=="audioLab"&&<small role="alert" className="error">声音暂不可用，请点击游戏按钮重试或关闭声音。</small>}
 {update.ready&&!update.dismissed&&(page==="home"||page==="result")&&<UpdateDialog release={update.release} busy={update.busy} error={update.error} onLater={update.later} onRestart={()=>void update.restart(()=>save(cfg,g))}/>}
 </main><Toast.Root className="bank-toast" data-testid="bank-toast" open={!!bankNotice} onOpenChange={open=>{if(!open)bankDismiss()}} type="background"><Toast.Title className="font-bold">{bank?"题库暂未更新":"题库加载失败"}</Toast.Title><Toast.Description className="text-sm">{bankNotice?.message}</Toast.Description><div className="flex items-center gap-3"><Toast.Action altText="重试题库下载" asChild><Button variant="noShadow" size="sm" onClick={bankRetry}>重试</Button></Toast.Action><Toast.Close asChild><Button variant="noShadow" className="bg-secondary-background" size="sm">关闭</Button></Toast.Close></div></Toast.Root><Toast.Viewport className="bank-toast-viewport"/></Toast.Provider></MotionConfig>
}
