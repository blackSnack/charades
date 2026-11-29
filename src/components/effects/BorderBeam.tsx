import {useEffect,useRef} from "react";
import type {DeckQuality} from "@/services/deckTheme";

// Rounded-box distance and perimeter parameter adapted from BorderBeam.metal
// by ismnoiet (MIT); see licenses/border-beam-ios.txt. Local GLSL halo/palette.
const vertex=`
attribute vec2 aPosition;
void main(){gl_Position=vec4(aPosition,0.0,1.0);}
`;
const fragment=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uSize;
uniform vec2 uPixels;
uniform float uPhase;
uniform float uGlow;
uniform vec3 uTail;
uniform vec3 uHead;
const float PI=3.14159265;
float roundedDistance(vec2 p,vec2 hs,float r){
 vec2 q=abs(p)-(hs-r);
 return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;
}
float perimeter(vec2 p,vec2 hs,float r){
 vec2 ih=max(hs-r,0.0),ap=abs(p);
 float q=PI*r*0.5,L=4.0*(ih.x+ih.y+q);
 float bl=ih.y+q+2.0*ih.x,l=bl+q,tl=l+2.0*ih.y,tr=tl+q+2.0*ih.x,s;
 if(ap.x>ih.x&&ap.y>ih.y){
  vec2 v=ap-ih;float a=atan(v.y,v.x);
  if(p.x>=0.0&&p.y>=0.0)s=ih.y+r*a;
  else if(p.x<0.0&&p.y>=0.0)s=bl+r*(PI*0.5-a);
  else if(p.x<0.0)s=tl+r*a;
  else s=tr+r*(PI*0.5-a);
 }else if(hs.x-ap.x<hs.y-ap.y){
  if(p.x>=0.0)s=p.y>=0.0?p.y:L+p.y;
  else s=l+ih.y-p.y;
 }else{
  if(p.y>=0.0)s=ih.y+q+ih.x-p.x;
  else s=tl+q+p.x+ih.x;
 }
 return fract(s/max(L,0.001));
}
void main(){
 vec2 pos=vec2(gl_FragCoord.x/uPixels.x,1.0-gl_FragCoord.y/uPixels.y)*uSize;
 vec2 hs=uSize*0.5;
 float r=min(19.0,min(hs.x,hs.y));
 vec2 p=pos-hs;
 float d=-roundedDistance(p,hs,r);
 // Only a narrow strip at the perimeter can contribute; exact zero alpha elsewhere.
 if(d<0.0||d>uGlow){gl_FragColor=vec4(0.0);return;}
 float t=(fract(perimeter(p,hs,r)-uPhase)-0.74)/0.26;
 if(t<0.0){gl_FragColor=vec4(0.0);return;}
 t=clamp(t,0.0,1.0);
 float profile=pow(max(0.0,sin(PI*t)),0.9);
 float crisp=1.0-smoothstep(0.8,2.4,d);
 float halo=0.46*exp(-d/2.5)*(1.0-smoothstep(uGlow-2.0,uGlow,d));
 vec3 c=mix(uTail,uHead,t);
 c=mix(c,vec3(0.96,0.98,1.0),0.28*crisp*t);
 gl_FragColor=vec4(c,clamp((crisp+halo)*profile,0.0,1.0));
}
`;
const palettes=[
 [[0.10,0.48,0.38],[0.52,1.0,0.80]],
 [[0.12,0.32,0.95],[0.38,0.95,1.0]],
 [[0.45,0.18,0.92],[1.0,0.50,0.87]],
 [[0.92,0.16,0.16],[1.0,0.87,0.43]]
];
const duration=3000;
function compile(gl:WebGLRenderingContext,type:number,source:string){
 const shader=gl.createShader(type);
 if(!shader)return null;
 gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);return null;}
 return shader;
}

export default function BorderBeam({level,quality}:{level:number;quality:DeckQuality}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current;if(!canvas||quality==="off")return;
  let gl:WebGLRenderingContext|null;
  try{gl=canvas.getContext("webgl",{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:true});}catch{return;}
  if(!gl)return;
  const gpu=gl;
  const vs=compile(gpu,gpu.VERTEX_SHADER,vertex),fs=compile(gpu,gpu.FRAGMENT_SHADER,fragment);
  const program=gpu.createProgram(),buffer=gpu.createBuffer();
  const dispose=()=>{if(vs)gpu.deleteShader(vs);if(fs)gpu.deleteShader(fs);if(program)gpu.deleteProgram(program);if(buffer)gpu.deleteBuffer(buffer)};
  if(!vs||!fs||!program||!buffer){dispose();return;}
  gpu.attachShader(program,vs);gpu.attachShader(program,fs);gpu.linkProgram(program);
  if(!gpu.getProgramParameter(program,gpu.LINK_STATUS)){dispose();return;}
  gpu.useProgram(program);gpu.bindBuffer(gpu.ARRAY_BUFFER,buffer);
  gpu.bufferData(gpu.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gpu.STATIC_DRAW);
  const position=gpu.getAttribLocation(program,"aPosition");gpu.enableVertexAttribArray(position);gpu.vertexAttribPointer(position,2,gpu.FLOAT,false,0,0);
  const u=(name:string)=>gpu.getUniformLocation(program,name);
  const size=u("uSize"),pixels=u("uPixels"),phase=u("uPhase");
  const [tail,head]=palettes[level];
  gpu.uniform3fv(u("uTail"),tail);gpu.uniform3fv(u("uHead"),head);gpu.uniform1f(u("uGlow"),quality==="low"?5:9);
  let frame=0,start:number|null=null,last=-Infinity,lost=false,finished=false;
  const ratio=Math.min(window.devicePixelRatio||1,quality==="low"?1:1.5);
  function paint(progress:number){
   const w=canvas!.clientWidth,h=canvas!.clientHeight;
   if(!w||!h||lost)return;
   const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
   if(canvas!.width!==pw||canvas!.height!==ph){canvas!.width=pw;canvas!.height=ph;}
   gpu.viewport(0,0,pw,ph);gpu.uniform2f(size,w,h);gpu.uniform2f(pixels,pw,ph);
   gpu.uniform1f(phase,0.32+progress);
   gpu.drawArrays(gpu.TRIANGLES,0,3);
  }
  function tick(now:number){
   if(lost||finished)return;
   if(start===null)start=now;
   const progress=Math.min(1,(now-start)/duration);
   if(now-last>=(quality==="low"?32:15)||progress===1){paint(progress);last=now;}
   if(progress===1){finished=true;canvas!.dataset.state="frozen";return;}
   frame=requestAnimationFrame(tick);
  }
  function onLost(event:Event){event.preventDefault();lost=true;cancelAnimationFrame(frame);canvas!.style.visibility="hidden";canvas!.dataset.state="fallback";}
  const observer=new ResizeObserver(()=>{if(!lost)paint(finished?1:Math.max(0,Math.min(1,start===null?0:(performance.now()-start)/duration)));});
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost",onLost);
  canvas.style.visibility="";canvas.dataset.state="running";
  frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();canvas.removeEventListener("webglcontextlost",onLost);dispose();};
 },[level,quality]);
 return <canvas ref={ref} className="beam-canvas" aria-hidden="true" data-testid="border-beam" data-state="fallback"/>;
}
