import * as T from 'three';

// Last height is measured as a fraction of the fitted scan's heel-to-toe length.
// References, collection dates and the provenance of wearable meshes are in shoe-sources.html.
export const fashionSoles={
  gyakusou: {height:.44,heel:.040,toe:.025,rocker:.017,width:.052,colors:[0xe2dfd4,0x3e4744,0xeae8dc,0x4b4241,0xcec8b7]},
  euphoria: {height:.47,heel:.041,toe:.021,rocker:.009,width:.060,colors:[0xc33631,0x771e25,0xa92824,0x3d2728,0xe2594b]},
  whisper: {height:.44,heel:.029,toe:.017,rocker:.007,width:.055,colors:[0x8b8175,0x4d4548,0xaaa397,0x34333a,0xcabda7]},
  pearlSkate: {height:.35,heel:.021,toe:.018,rocker:.003,width:.054,colors:[0x282831,0x17171d,0xd6cfbe,0x7d6046,0xe0d6cb]},
  jordan41: {height:.51,heel:.033,toe:.023,rocker:.006,width:.058,colors:[0x9e2438,0x4b1b2d,0x9b3545,0x6b2237,0xbf5262]},
  ballet: {height:.29,heel:.010,toe:.007,rocker:.004,width:.049,colors:[0xa9aaae,0x393639,0x3d383b,0x26252a,0x3c363b]},
};
const pi=Math.PI, mix=T.MathUtils.lerp, sat=T.MathUtils.clamp;
const paint=(color,roughness=.6,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});

// Bind-space textile nap is resolved only while the projected weave exceeds one pixel.
// Filtering it here keeps very fine yarn from sparkling on moving feet.
function textile(color,fine) {
  const m=paint(color,.84);
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 yarnPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n yarnPoint=position;');
    s.fragmentShader='varying vec3 yarnPoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 weave=vec2(yarnPoint.z*.65+yarnPoint.x+yarnPoint.y*.66,yarnPoint.z*.88-yarnPoint.x-yarnPoint.y*.76)*${fine.toFixed(1)};
      vec2 fade=1.-smoothstep(vec2(.13),vec2(.55),fwidth(weave));
      vec2 thread=cos(6.2831853*weave)*fade;
      vec2 warp=weave*.23;
      float rib=cos(6.2831853*(warp.x+.23*cos(warp.y*1.57)))*(1.-smoothstep(.17,.55,fwidth(warp.x)));
      diffuseColor.rgb*=1.+.11*thread.x+.085*thread.y+.06*thread.x*thread.y+.085*pow(max(0.,rib),4.);`);
  };
  m.customProgramCacheKey=()=>'shoe-textile-'+fine;
  return m;
}
function lettering(text){
  const m=paint(0x242a28,.74);m.transparent=true;m.depthWrite=false;m.polygonOffset=true;m.polygonOffsetFactor=-2;
  if(typeof document==='undefined'){m.opacity=0;return m;}
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d');ctx.font='bold 80px Arial, sans-serif';ctx.textBaseline='middle';ctx.fillStyle='white';
  const width=ctx.measureText(text).width;ctx.scale(490/width,1);ctx.fillText(text,1,51);
  m.map=new T.CanvasTexture(canvas);m.map.anisotropy=4;return m;
}

// Both procedural lasts describe the anatomical left foot, pointing along +Z.
// The inside waist cuts in on -X and the big-toe end extends toward that side.
export function leftLastOffset(t, across) {
  const waist=Math.max(0,1-((t-.43)/.22)**2);
  return .17*waist*waist*Math.max(0,-across)**2 - .24*T.MathUtils.smoothstep(t,.69,.99);
}

export function buildSeasonShoe(style,{add,cord,patch,curve,vec}) {
  const spec=fashionSoles[style], [cloth,overlay,foam,tread,lace]=spec.colors;
  const sprint=style==='gyakusou', cage=style==='euphoria', trail=style==='whisper',
    skate=style==='pearlSkate', court=style==='jordan41', flat=style==='ballet';
  const palette={
    upper:flat?paint(cloth,.32,.63):textile(cloth,court?580:460),
    overlay:paint(overlay,flat?.42:trail?.64:.48), midsole:paint(foam,cage?.55:.76),
    tread:paint(tread,.87), lace:textile(lace,630), stitch:paint(skate?0xb7b3ac:lace,.78),
    liner:textile(flat?0x514c50:overlay,510), glint:paint(skate?0xe8ddcc:flat?0xb2afb1:lace,.25,skate?.32:.48),
    window:paint(court?0xd27785:sprint?0x792e32:0x712327,.22,.33)
  };
  if(skate) palette.glint=new T.MeshPhysicalMaterial({color:0xeae2d5,roughness:.26,iridescence:.42,iridescenceThicknessRange:[220,415],clearcoat:.72});
  if(sprint)palette.print=lettering('GYAKUSOU');
  const widthStops=[[0,.13],[.045,.59],[.15,.76],[.27,.78],[.43,cage?.83:.71],[.56,.84],[.71,1],[.81,.96],[.90,.83],[.96,.63],[1,.09]];
  const riseStops=[[0,.60],[.08,.93],[.19,.99],[.30,.97],[.42,1],[.53,.82],[.65,.60],[.78,.36],[.89,.30],[.97,.18],[1,.03]];
  const ankleHeight=court?.092:flat?.061:skate?.066:.073;
  function bottom(t) {
    const arch=sprint?.0068*Math.exp(-(((t-.45)/.13)**2)):cage?.0035*Math.exp(-(((t-.41)/.16)**2)):0;
    return arch+spec.rocker*Math.max(0,(t-.64)/.36)**2+(.004+(sprint?.007:0))*Math.max(0,(.16-t)/.16)**2;
  }
  const sole=t=>mix(spec.heel,spec.toe,t)+((sprint||cage)?.003*Math.sin(2*pi*t):0);
  function point(t,x,y) {
    return vec(spec.width*(curve(widthStops,t)*x+leftLastOffset(t,x)),bottom(t)+y,.278*t);
  }
  function vamp(t,a,offset=0) {
    const scaled=.97-(cage?.05:0),h=curve(riseStops,t)*ankleHeight;
    const p=point(t,scaled*Math.cos(a),sole(t)+h*Math.max(0,Math.sin(a))**.78);
    p.x+=offset*Math.cos(a);p.y+=offset*Math.sin(a);return p;
  }
  for(const s of [-1,1]) {
    add('tread',patch(2,38,(t,v)=>point(t,s*(1+.014*Math.sin(v*pi)),.0005+v*(skate?.004:.0035))));
    const wall=(t,v)=>{
      const bevel=.075*Math.sin(pi*v)*(cage?1.4:sprint?1:.45);
      const arch=(sprint||cage)?.17*Math.sin(pi*v)**1.5*Math.exp(-((t-.39)**2)/.018):0;
      let foot=point(t,s*(1+bevel-arch),mix(.0036,sole(t),v));
      if(sprint)foot.z-=.013*Math.max(0,(.25-t)/.25)**1.25*Math.sin(pi*v)**.45;
      return foot;
    };
    add('midsole',patch(12,60,wall));
    if(sprint){
      add('print',patch(4,24,(u,v)=>{const p=wall(mix(.057,.43,s>0?1-u:u),mix(.18,.72,v));p.x+=s*.0012;return p;}));
      add('overlay',patch(4,24,(u,v)=>{
        const t=.60+.18*u,amp=Math.sin(pi*u)**.55,p=wall(t,.27+v*.50*amp);p.x+=s*.00085;return p;
      }));
      add('window',patch(5,22,(u,v)=>{
        const t=.616+.149*u,amp=Math.sin(pi*u)**.6,p=wall(t,.32+v*.32*amp);p.x+=s*.0016;return p;
      }));
    }
    if(skate) cord('overlay',Array.from({length:35},(_,i)=>point(i/34,s*1.014,sole(i/34)-.004)),.0012);
  }
  add('tread',patch(1,38,(t,u)=>point(t,2*u-1,.0005)));
  // The collar is a real opening around the ankle. Closing the rear upper
  // into a continuous ellipsoid would cover the shoe tongue and the sock.
  const opening=flat?.68:court?.37:.34;
  function openAngle(t){
    if(t>=opening||t<=.04)return pi*.5;
    const arch=Math.sin(pi*sat((t-.04)/(opening-.04),0,1))**.56;
    return pi*.5-(flat?1.18:.71)*arch;
  }
  for(const side of [-1,1]) {
    const angle=(t,v)=>side>0?openAngle(t)*v:pi-openAngle(t)*v;
    add('upper',patch(17,56,(t,v)=>vamp(t,angle(t,v))));
    const rim=Array.from({length:28},(_,i)=>{const t=.04+(opening-.04)*i/27;return vamp(t,angle(t,1),.0004);});
    cord(flat?'overlay':'liner',rim,flat?.0018:.0031);
    add('liner',patch(3,26,(u,v)=>{
      const t=.04+(opening-.04)*u,p=vamp(t,angle(t,1));
      p.x*=1-.13*v;p.y-=.006*v;return p;
    }));
  }
  if(flat){
    // A stockinged instep is visible between two crossed elastic straps.
    add('liner',patch(10,28,(u,v)=>{
      const t=.06+.59*u;return vamp(t,mix(openAngle(t),pi-openAngle(t),v),-.003);
    }));
    for(const s of [-1,1])add('overlay',patch(2,26,(u,v)=>vamp(.38+s*(u-.5)*.19+v*.024,.32+u*(pi-.64),.0023)));
  }else{
    const end=skate?.64:.68;
    // A separate textile tongue has bound edges. Laces cross on its surface.
    add('liner',patch(8,20,(u,v)=>vamp(.25+.45*u,.97+v*1.20,.0023)));
    // Sewn eyestays run on each side of the tongue. Each crossing lace lies
    // on the curved upper, down to the last eyelet instead of floating in air.
    for(const s of [-1,1]) {
      panel(s,.22,end+.03,u=>.95+.07*u,u=>.20*Math.sin(pi*u)**.40,'overlay',.0023);
      const row=Array.from({length:16},(_,j)=>vamp(.24+(end-.23)*j/15,s>0?.875:pi-.875,.0031));
      cord('stitch',row,.00058);
    }
    for(let j=0;j<(trail?5:6);j++){
      const t=.32+j*(end-.32)/(trail?5:6);
      for(const s of [-1,1]){
        const a=s>0?.83:pi-.83;
        const p=vamp(t,a,.003);
        if(!trail){const g=new T.SphereGeometry(.0021,8,5);g.scale(1,.68,1);add('overlay',g.translate(p.x,p.y,p.z));}
        function crossing(u,v){
          const offset=.0035+(s>0?.001:0)*Math.sin(pi*u);
          return vamp(t+.044*u+(v-.5)*(trail?.006:.015),mix(a,pi-a,u),offset);
        }
        if(trail)cord('lace',Array.from({length:8},(_,i)=>crossing(i/7,.5)),.0011);
        else add('lace',patch(2,15,crossing));
      }
    }
    if(trail){
      const p=vamp(.37,pi*.5,.009);
      add('overlay',new T.BoxGeometry(.010,.006,.014).translate(p.x,p.y,p.z));
      cord('lace',[p,vamp(.31,1.49,.008),vamp(.27,1.38,.006)],.0013);
    }
  }
  function panel(side,t0,t1,angle,width,key,offset=.0017) {
    add(key,patch(3,30,(u,v)=>{
      const t=mix(t0,t1,u),a=angle(u)+(v-.5)*width(u);
      return vamp(t,side>0?a:pi-a,offset);
    }));
  }
  for(const s of [-1,1]){
    if(cage||trail){
      // Euphoria has a quarter cage. The trail shoe uses a mudguard, toe
      // bumper and zig-zag support arms running into its quicklace anchors.
      panel(s,.02,.98,u=>.14+.065*Math.cos(2*pi*u),u=>(trail?.24:.14)*Math.sin(pi*u)**.35,'overlay');
      for(let i=0;i<(cage?6:4);i++){
        const start=.06+i*(cage?.094:.13);
        panel(s,start,start+.19,u=>.18+.82*u,u=>(trail?.12:.075)*(.4+.6*Math.sin(pi*u)**.4),'overlay',.0021);
        if(cage)panel(s,start+.05,start+.22,u=>1.02-.80*u,()=>.055,'overlay',.0023);
      }
      if(trail){
        panel(s,.52,1,u=>.30+.28*u,u=>.28*Math.pow(u,.7),'overlay');
        for(let i=0;i<4;i++)panel(s,.095+i*.137,.23+i*.137,u=>.28+.69*u,()=>.035,'stitch',.0030);
        for(let i=0;i<7;i++){
          const t=.12+.110*i;
          add('tread',patch(2,7,(u,v)=>{const k=t+u*.041;return point(k,s*(1.016+.017*Math.sin(pi*v)),.002+v*(.003+.004*Math.sin(pi*u)));}));
        }
      }
    }else if(skate){
      panel(s,.04,.22,u=>.49+.11*u,()=>.77,'overlay');
      panel(s,.69,.975,u=>.84+.35*u,u=>.43*Math.sin(pi*u)**.3,'overlay');
      panel(s,.06,.83,u=>.34+.23*Math.sin(2*pi*u-.5)+.19*u,u=>.12*Math.sin(pi*u)**.24,'stitch',.003);
      // Small pearl studs alternate with faceted crystals across the dark canvas.
      for(let i=0;i<21;i++){
        const t=.15+.65*(i%7)/7+.017*Math.sin(i*3.1),a=.26+.27*Math.floor(i/7)+.08*Math.cos(i*3);
        const p=vamp(t,s>0?a:pi-a,.0023),r=i%3===0?.0025:.00165;
        const g=i%3?new T.OctahedronGeometry(r):new T.SphereGeometry(r,9,6);
        add('glint',g.translate(p.x,p.y,p.z));
      }
    }else if(sprint){
      panel(s,.13,.96,u=>.46+.66*u**3-.06*Math.sin(pi*u),u=>(.055+.30*u**2)*Math.sin(pi*u)**.38,'overlay');
      for(let i=0;i<11;i++) {
        const t=.18+i*.061,a=.51+.32*(i/10)**2;
        const p=vamp(t,s>0?a:pi-a,.0026);
        add('stitch',new T.SphereGeometry(.0012,5,4).translate(p.x,p.y,p.z));
      }
      // The foam is particularly scooped at the arch and rolls up at the forefoot.
      cord('stitch',Array.from({length:23},(_,j)=>{const t=.15+.61*j/22;return point(t,s*.994,sole(t)*(.47+.09*Math.cos(2*pi*t)));}),.00135);
    }else if(court){
      panel(s,.10,.85,u=>.34+.24*Math.sin(pi*u),u=>.30*Math.sin(pi*u)**.7,'overlay');
      panel(s,.20,.70,u=>.36+.13*Math.sin(pi*u),u=>.19*Math.sin(pi*u)**.6,'window',.0030);
      for(let j=0;j<7;j++)panel(s,.13+j*.082,.22+j*.082,u=>.25+.77*u,()=>.024,'lace');
      const a=Array.from({length:20},(_,i)=>{const t=.065+.28*i/19;return vamp(t,s>0?.95:pi-.95,.003);});
      cord('overlay',a,.0034);
      add('upper',patch(7,22,(u,v)=>{
        const t=.045+.34*u,p=vamp(t,s>0?mix(.36,1.14,v):pi-mix(.36,1.14,v),.0017);
        p.y+=(.020+(s>0?.008:0))*v*Math.sin(pi*u)**.65;return p;
      }));
    }else if(flat){
      panel(s,.12,.88,u=>.21+.28*Math.sin(pi*u),u=>.13*Math.sin(pi*u)**.6,'overlay');
      const line=Array.from({length:23},(_,i)=>{const t=.15+i*.64/22;return vamp(t,s>0?.44:pi-.44,.002);});
      cord('stitch',line,.0007);
    }
    // Separate rubber contact patches use the right tread for each discipline.
    for(let j=0;j<(trail?12:16);j++){
      const t=.066+j*(trail?.079:.057),z=Math.min(.988,t+.026),a=point(t,s*.77,.001),b=point(z,s*.32,.001);
      if(trail) {
        const g=new T.BoxGeometry(.022,.005,.011).rotateY(s*(j%2?.41:-.36));
        const p=point(t,s*.61,.0005);add('tread',g.translate(p.x,p.y,p.z));
      }else cord('tread',[a,a.clone().lerp(b,.55),b],.0014);
    }
  }
  return palette;
}
