import {useEffect,useRef} from "react";
import type {DeckQuality} from "@/services/deckTheme";

// Metal orbit path, mechanically ported from ismnoiet/BorderBeam at a817441f885af515fad49398b2a7be1077fb110b (MIT).
// sdRoundedBox, perimeterParam, boundaryPoint, samplePalette, orbitGlowBlobs and original
// large style weights are preserved. WebGL-specific changes: uniform palette, coordinate
// conversion, premultiplied output, and a highp requirement (mediump may overflow dot).
const vertex=`attribute vec2 aPosition;void main(){gl_Position=vec4(aPosition,0.0,1.0);}`;
const fragment=`
precision highp float;
uniform vec2 uSize,uPixels;
uniform float uPhase;
uniform vec4 uColors[7];
uniform int uCount;
const float PI=3.141592653589793;
float sdRoundedBox(vec2 p,vec2 hs,float r){vec2 q=abs(p)-(hs-r);
return length(max(q,vec2(0.0)))+min(max(q.x,q.y),0.0)-r;
}
float perimeterParam(vec2 p,vec2 hs,float r){vec2 ih=max(hs-r,vec2(0.0));
float q=PI*r*0.5;
float L=4.0*ih.x+4.0*ih.y+4.0*q;
float baseBL=ih.y+q+2.0*ih.x;
float baseL=baseBL+q;
float baseTL=baseL+2.0*ih.y;
float baseTR=baseTL+q+2.0*ih.x;
vec2 ap=abs(p);
float s;
if(ap.x>ih.x && ap.y>ih.y){vec2 v=ap-ih;
float ang=atan(v.y,v.x);
if(p.x>=0.0 && p.y>=0.0){s=ih.y+r*ang;
}
else if(p.x<0.0 && p.y>=0.0){s=baseBL+r*(PI*0.5-ang);
}
else if(p.x<0.0){s=baseTL+r*ang;
}
else{s=baseTR+r*(PI*0.5-ang);
}
}
else if((hs.x-ap.x)<(hs.y-ap.y)){if(p.x>=0.0){s=p.y>=0.0?p.y:L+p.y;
}
else{s=baseL+(ih.y-p.y);
}
}
else{if(p.y>=0.0){s=ih.y+q+(ih.x-p.x);
}
else{s=baseTL+q+(p.x+ih.x);
}
}
return fract(s/max(L,0.001));
}
vec4 samplePalette(int count,float t){int n=count/4;
if(n<=0)return vec4(1.0);
if(n==1)return uColors[0];
float x=clamp(t,0.0,1.0)*float(n-1);
vec4 result=uColors[0];
for(int i=0;
i<6;
i++){if(i<n-1 && x>=float(i))result=mix(uColors[i],uColors[i+1],clamp(x-float(i),0.0,1.0));
}
return result;
}
vec2 boundaryPoint(float s,vec2 hs,float r){vec2 ih=max(hs-r,vec2(0.0));
float q=PI*r*0.5;
float L=4.0*ih.x+4.0*ih.y+4.0*q;
s=s-L*floor(s/max(L,0.001));
float l;
l=ih.y;
if(s<l){return vec2(hs.x,s);
}
s-=l;
l=q;
if(s<l){float a=s/r;
return vec2(ih.x,ih.y)+r*vec2(cos(a),sin(a));
}
s-=l;
l=2.0*ih.x;
if(s<l){return vec2(ih.x-s,hs.y);
}
s-=l;
l=q;
if(s<l){float a=PI*0.5+s/r;
return vec2(-ih.x,ih.y)+r*vec2(cos(a),sin(a));
}
s-=l;
l=2.0*ih.y;
if(s<l){return vec2(-hs.x,ih.y-s);
}
s-=l;
l=q;
if(s<l){float a=PI+s/r;
return vec2(-ih.x,-ih.y)+r*vec2(cos(a),sin(a));
}
s-=l;
l=2.0*ih.x;
if(s<l){return vec2(-ih.x+s,-hs.y);
}
s-=l;
l=q;
if(s<l){float a=PI*1.5+s/r;
return vec2(ih.x,-ih.y)+r*vec2(cos(a),sin(a));
}
s-=l;
return vec2(hs.x,-ih.y+s);
}
vec4 orbitGlowBlobs(vec2 p,float dist,vec2 hs,float r,float phase,float direction,float arc,float sigmaBase,int count){vec2 ih=max(hs-r,vec2(0.0));
float q=PI*r*0.5;
float L=4.0*ih.x+4.0*ih.y+4.0*q;
const int K=24;
float delta=arc*L/float(K);
float sigma=max(sigmaBase,0.8*delta);
if(dist>3.0*sigma){return vec4(0.0);
}
float inv2s2=0.5/(sigma*sigma);
float norm=delta/(sigma*2.50663);
float start=1.0-arc;
vec4 acc=vec4(0.0);
for(int k=0;
k<K;
k++){float t=(float(k)+0.5)/float(K);
float sp=fract(start+t*arc+direction*phase);
vec2 pt=boundaryPoint(sp*L,hs,r);
vec2 dv=p-pt;
float g=exp(-dot(dv,dv)*inv2s2);
if(g<0.003){continue;
}
float bell=pow(max(0.0,sin(PI*t)),1.6);
vec4 c4=samplePalette(count,t);
float v=g*norm*bell*clamp(c4.a,0.0,1.0);
acc+=vec4(c4.rgb*v,v);
}
return acc;
}
void main(){
vec2 size=uSize,position=vec2(gl_FragCoord.x/uPixels.x,1.0-gl_FragCoord.y/uPixels.y)*size;
float cornerRadius=25.0,phase=uPhase,direction=1.0,arc=0.36,glow=20.0,intensity=1.0;
int count=uCount*4;
vec2 hs=size*0.5;
float r=min(cornerRadius,min(hs.x,hs.y));
vec2 p=position-hs;
float dist=-sdRoundedBox(p,hs,r);
if(dist<0.0){{gl_FragColor=vec4(0.0);
return;
}
}
vec4 acc=vec4(0.0);
{float a=perimeterParam(p,hs,r);
float tt=(fract(a-direction*phase)-(1.0-arc))/arc;
if(tt>=0.0){float profile=pow(max(0.0,sin(PI*clamp(tt,0.0,1.0))),1.2);
float crisp=1.0-smoothstep(0.5,2.25,dist);
float halo=0.6*exp(-dist/max(glow*0.1,0.6));
vec4 c4=samplePalette(count,tt);
float w=(crisp+halo)*profile*clamp(c4.a,0.0,1.0);
acc+=vec4(c4.rgb*w,w);
}
acc+=0.55*orbitGlowBlobs(p,dist,hs,r,phase,direction,arc,max(glow,0.001)*0.7,count);
}
float total=acc.a;
if(total<=0.0001){{gl_FragColor=vec4(0.0);
return;
}
}
vec3 rgb=acc.rgb/total;
float a=clamp(total*intensity,0.0,1.0);
gl_FragColor=vec4(rgb*a,a);
}
`;
// Original BeamPalette: aurora, spectrum, neon, sunset, mapped to four difficulty levels.
const palettes=[[[0.3,1,0.7,1],[0.2,0.8,1,1],[0.5,0.4,1,1],[0.9,0.5,1,1]],[[0.26,0.5,0.96,1],[0.25,0.7,0.9,1],[0.25,0.82,0.85,1],[0.25,0.78,0.4,1],[0.98,0.74,0.2,1],[0.98,0.52,0.22,1],[0.92,0.28,0.25,1]],[[0,0.9,1,1],[0.3,0.4,1,1],[0.85,0.2,1,1],[1,0.2,0.6,1]],[[1,0.78,0.3,1],[1,0.5,0.3,1],[1,0.3,0.45,1],[0.7,0.3,0.9,1]]];
const duration=2400;
function compile(gl:WebGLRenderingContext,type:number,source:string){
 const shader=gl.createShader(type);
 if(!shader)return null;
 gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);return null;}
 return shader;
}

export default function BorderBeam({level,quality,reduced=false}:{level:number;quality:DeckQuality;reduced?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current;if(!canvas||quality==="off")return;
  let gl:WebGLRenderingContext|null;
  try{gl=canvas.getContext("webgl",{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:true});}catch{return;}
  if(!gl||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return;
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
  const palette=palettes[level],packed=new Float32Array(28);
  palette.forEach((c,i)=>packed.set(c,i*4));
  gpu.uniform4fv(u("uColors[0]"),packed);gpu.uniform1i(u("uCount"),palette.length);
  let frame=0,last:number|null=null,lastPaint=-Infinity,lost=false,progress=0.15;
  const ratio=Math.min(window.devicePixelRatio||1,quality==="low"?1:1.5);
  function paint(progress:number){
   const w=canvas!.clientWidth,h=canvas!.clientHeight;
   if(!w||!h||lost)return;
   const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
   if(canvas!.width!==pw||canvas!.height!==ph){canvas!.width=pw;canvas!.height=ph;}
   gpu.viewport(0,0,pw,ph);gpu.uniform2f(size,w,h);gpu.uniform2f(pixels,pw,ph);
   gpu.uniform1f(phase,progress);
   gpu.drawArrays(gpu.TRIANGLES,0,3);
  }
  function tick(now:number){
   if(lost||reduced)return;
   if(last!==null)progress=(progress+Math.min(Math.max(now-last,0),100)/duration)%1;
   last=now;
   if(now-lastPaint>=(quality==="low"?32:15)){paint(progress);lastPaint=now;}
   frame=requestAnimationFrame(tick);
  }
  function onLost(event:Event){event.preventDefault();lost=true;cancelAnimationFrame(frame);canvas!.style.visibility="hidden";canvas!.dataset.state="fallback";}
  const observer=new ResizeObserver(()=>{if(!lost)paint(progress);});
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost",onLost);
  canvas.style.visibility="";canvas.dataset.state=reduced?"static":"running";
  paint(progress);if(!reduced)frame=requestAnimationFrame(tick);
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();canvas.removeEventListener("webglcontextlost",onLost);dispose();};
 },[level,quality,reduced]);
 return <canvas ref={ref} className="beam-canvas" aria-hidden="true" data-testid="border-beam" data-state="fallback"/>;
}
