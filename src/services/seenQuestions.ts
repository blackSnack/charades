import {questionKey} from "../core/game";

const key="party-deck-seen-v1";
let persistRequested=false;

type SeenStore={schema:1;words:string[];resetAt?:number};

/** Load the device-level set of seen question keys from localStorage. */
export function loadSeen():Set<string>{
 try{
  const parsed=JSON.parse(localStorage.getItem(key)||"null") as Partial<SeenStore>|null;
  if(parsed?.schema!==1||!Array.isArray(parsed.words))return new Set();
  const seen=new Set<string>();
  for(const word of parsed.words){
   if(typeof word!=="string")continue;
   const normalized=questionKey(word).trim();
   if(normalized)seen.add(normalized);
  }
  return seen;
 }catch{
  return new Set();
 }
}

/** Persist the device-level set of seen question keys to localStorage. */
export function saveSeen(seen:ReadonlySet<string>,resetAt?:number):boolean{
 try{
  const payload:SeenStore={schema:1,words:[...seen]};
  if(typeof resetAt==="number")payload.resetAt=resetAt;
  localStorage.setItem(key,JSON.stringify(payload));
  return true;
 }catch{
  return false;
 }
}

/** Request durable browser storage once per session so PWA history resists eviction. */
export function requestPersistentStorage():void{
 if(persistRequested)return;
 persistRequested=true;
 try{
  void navigator.storage?.persist?.().catch(()=>{});
 }catch{
  /* ignore unsupported environments */
 }
}
