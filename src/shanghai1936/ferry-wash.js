import * as T from 'three';
import {random} from './network.js';

// Double-ended passenger boats can leave a landing in either direction.
// Record wake origins in the river frame so turning the boat does not
// rotate an old wake, and a time skip cannot draw a line across a dock.
const life=6.6,step=.092,rows=Math.ceil(life/step)+3;
export function wakePath(trail,ship,t,wet){
 const {x,z,line,docked}=ship;
 const prev=trail.at(-1);
 if(prev&&t>=prev.t&&t-prev.t<step)return;
 const dist=prev?Math.hypot(x-prev.x,z-prev.z):0;
 const speed=prev?dist/(t-prev.t):0;
 if(prev&&(t<=prev.t||t-prev.t>1.05||speed>49||dist>17))trail.length=0;
 while(trail.length&&trail[0].t<=t-life)trail.shift();
 let u=prev?.u??0,v=prev?.v??1,power=0;
 if(trail.length&&dist>.002&&!docked){
  u=(x-prev.x)/dist;v=(z-prev.z)/dist;
  if(!prev.power){prev.u=u;prev.v=v;}
  // The route timetable is compressed. Use changes in travel speed
  // within a leg to drive the wave envelope, not its absolute speed.
  const k=T.MathUtils.smoothstep(speed,.4,line.long?32:12);
  if(k>0&&wet(x,z)&&wet(x+v*13,z-u*13)&&wet(x-v*13,z+u*13))power=k;
 }
 trail.push({x,z,t,u,v,power});
}
export function ferryWash(scene,net,night){
 const g=new T.BufferGeometry(),trails=new Map(),indices=[];
 const max=net.ferries.lines.length*rows*2;
 const pos=new T.BufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage);
 const aux=new T.BufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',pos);g.setAttribute('section',aux);
 for(let i=0;i<max-2;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3);
 g.setIndex(indices);g.setDrawRange(0,0);
 // Reuse one tiny, mip-filtered noise field for the whole fleet. Sample
 // two lengths in world metres to keep the foam from following the eye.
 const rng=random(193605),samples=new Uint8Array(128*128);
 for(let j=0;j<samples.length;j++)samples[j]=Math.floor(256*rng());
 const noise=new T.DataTexture(samples,128,128,T.RedFormat);
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.generateMipmaps=true;noise.needsUpdate=true;
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  uniforms:{grain:{value:noise},seconds:{value:0},foam:{value:new T.Color(night?0x7994a3:0xd9e1d9)}},
  vertexShader:`
   attribute vec3 section;
   varying vec3 ribbon;
   varying vec2 site;
   void main(){
    ribbon=section;site=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 ribbon;
   varying vec2 site;
   uniform float seconds;
   uniform vec3 foam;
   uniform sampler2D grain;
   void main(){
    float a=ribbon.x,age=ribbon.y;
    vec2 p=site*.0078125;
    float t=mod(seconds,1024.);
    float patchy=texture2D(grain,p*.736+vec2(t,-t)*.001953125).r-.5;
    float small=texture2D(grain,p*3.17+vec2(-t,t*2.)*.0029296875).r;
    float ripple=sin(site.x+site.y*1.73-seconds*1.82);
    float d=abs(a+.024*ripple+.086*patchy);
    float edge=d-.804;
    float broken=smoothstep(.28,.86,small+.68*patchy);
    float crest=exp(-edge*edge*202.)*(.192+.56*broken);
    float inner=exp(-pow(abs(d-.573)*12.,2.))*max(0.,patchy+.16);
    float propeller=exp(-d*d*9.)*broken*broken*(1.-smoothstep(1.3,5.4,age));
    float wake=.125*broken+crest+inner+propeller;
    float alpha=wake*(1.-smoothstep(.88,1.,d))*ribbon.z;
    gl_FragColor=vec4(foam,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 m.addEventListener('dispose',()=>noise.dispose());
 const mesh=new T.Mesh(g,m);
 mesh.frustumCulled=false;mesh.name='市轮渡 · 船行波';mesh.visible=false;mesh.renderOrder=1;
 scene.add(mesh);
 return (eye,t,ships)=>{
  let i=0;
  for(const ship of ships){
   const {line,x,z}=ship,d=Math.hypot(eye.x-x,eye.z-z);
   if(d>545){trails.delete(line);continue;}
   if(!trails.has(line))trails.set(line,[]);
   const path=trails.get(line);
   wakePath(path,ship,t,net.wet);
   if(path.length<2||d>=483||!path.some(a=>a.power>0))continue;
   const attenuation=1-T.MathUtils.smoothstep(d,190,483);
   // Degenerate link between different ferry routes in this single draw.
   if(i){
    pos.copyAt(i,pos,i-1);aux.copyAt(i,aux,i-1);i+=2;
   }
   const begin=i;
   for(const a of path){
    const age=t-a.t;
    const width=line.beam*.529+age*(line.long?1.633:1.281);
    const power=a.power*attenuation*T.MathUtils.smoothstep(age,.025,.25)*(1-T.MathUtils.smoothstep(age,.34,life));
    for(let s=-1;s<=1;s+=2){
     pos.setXYZ(i,a.x+s*a.v*width,-.074,a.z-s*a.u*width);
     aux.setXYZ(i++,s,age,power);
    }
   }
   if(begin){pos.copyAt(begin-1,pos,begin);aux.copyAt(begin-1,aux,begin);}
  }
  mesh.visible=i>2;
  g.setDrawRange(0,Math.max(0,(i/2-1)*6));
  if(!mesh.visible)return;
  m.uniforms.seconds.value=t;
  for(const a of [pos,aux]){
   a.clearUpdateRanges();a.addUpdateRange(0,i*3);a.needsUpdate=true;
  }
 };
}
