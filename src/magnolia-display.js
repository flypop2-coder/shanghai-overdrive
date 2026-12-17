import {hotelWindow} from './w-window.js';
import {MeshStandardMaterial,DoubleSide} from 'three';
import {Batch,meshInto,linear} from './city-geometry.js';
import {pt} from './pujiang-detail.js';

// The public sides of the podium use deeper display windows than the
// offices. Module coordinates are continuous even on a curved shopfront.
export function magnoliaDisplay(k){
  const hotel=new Batch(),windows=new Batch(),metal=new Batch(),cascade=new Batch(),lobby=new Batch(),entrance=new Batch();
  const night={value:0},phase={value:0};
  const panel=(batch,a,b,h,H,u,v,tone=0x8799a0)=>
    batch.quad(pt(a,h),pt(b,h),pt(b,H),pt(a,H),linear(tone),[[u,0],[v,0],[v,1],[u,1]]);
  function install(model){
    const mats=[];
    function layer(batch,name,key,finish,roughness=.27,metalness=.4){
      if(!batch.p.length)return;
      const m=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness,metalness});
      mats.push(m);
      const mesh=meshInto(k.group,batch,m);
      mesh.name=name;mesh.receiveShadow=true;mesh.userData.flightStructure=true;
      m.customProgramCacheKey=()=>key;
      m.onBeforeCompile=s=>{
        s.uniforms.promenadeTime=phase;
        s.uniforms.promenadeNight=night;
        s.vertexShader='varying vec2 promenadeUV; varying vec3 promenadeXYZ;\n'+s.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\npromenadeUV=uv;promenadeXYZ=position;');
        s.fragmentShader='varying vec2 promenadeUV; varying vec3 promenadeXYZ; uniform float promenadeTime; uniform float promenadeNight;\n'+
          s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          vec3 sight=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          vec3 outward=inverseTransformDirection(normal,viewMatrix);
          vec3 r=reflect(-sight,outward);
          vec2 p=promenadeUV;
          float sky=smoothstep(.045,.31,r.y+.078*sin(r.x*19.+r.z*7.));
          float dusk=promenadeNight;
          `+finish);
      };
      return mesh;
    }
    layer(windows,'白玉兰 · 弧形橱窗与临街店面','magnolia-retail',`
      float s=p.x;
      float bay=floor(s);
      float k=fract(sin(12.76*bay+3.683)*5691.34);
      float wide=max(.01,fwidth(s));
      float edge=abs(fract(s+.5)-.5);
      float frame=smoothstep(.007,.027+min(.19,wide*.39),edge);
      frame*=smoothstep(.01,.036,min(p.y,1.-p.y));
      float side=dot(vec2(-outward.z,outward.x),sight.xz);
      vec2 q=vec2(s-side*.84,p.y-sight.y*.396);
      float azimuth=atan(r.z,r.x);
      float reflection=fract(azimuth*8.91);
      float roof=mix(.11,.38,fract(sin(floor(azimuth*8.91)*47.08)*962.7));
      float view=smoothstep(roof-.01,roof+.01,r.y);
      vec3 mirror=mix(vec3(.057,.093,.099),vec3(.19,.327,.45),sky*view);
      mirror*=.753+.247*step(.2,reflection);
      vec2 room=vec2(q.x+side*.243,q.y+sight.y*.092);
      vec2 cell=room*vec2(4.2,6.86);
      vec2 grid=fract(cell);
      float section=floor(room.x*.48);
      vec3 enamel=diffuseColor.rgb;
      float zone=fract(.01*floor(dot(enamel,vec3(930.,410.,740.))+.5));
      float textureKey=fract(sin(section*41.71+11.+zone*13.7)*11274.517);
      float bayType=fract(room.x*.48);
      float shade=step(.17,textureKey);
      float shelfMask=step(.03,bayType)*step(bayType,.59)*step(.12,room.y)*step(room.y,.695)*shade;
      float tintKey=fract(sin(dot(floor(cell),vec2(39.,7.1)))*10624.);
      float trim=step(.83,grid.y);
      float box=step(.1,grid.x)*step(grid.x,.74)*step(.02,grid.y)*step(grid.y,.13+.61*tintKey);
      float lamp=exp(-abs(q.y-.828)*142.)*step(.26,fract(q.x*.74));
      float spot=length(vec2((fract(q.x*1.11)-.5)*.38,q.y-.901));
      float wallGlow=max(0.,1.-1.76*abs(room.y-.491))*(.27+.66*textureKey);
      float column=step(.084,fract(q.x*.59))*step(.026,fract(s*.4));
      float furniture=step(.673,bayType)*step(.11,room.y)*step(room.y,.301);
      float shelf=(.082+.43*wallGlow+.137*step(.426,q.y))*(1.-.72*furniture);
      shelf=mix(shelf,.132+trim*.477+box*.704*tintKey,shelfMask);
      // Counters, lamps, rail-hung garments and timber fins use a
      // separate parallax plane in front of the back of the shop.
      vec2 front=vec2(s-side*.21,p.y-sight.y*.105);
      float roomKey=fract(zone*.88+textureKey*.41);
      float shadeWidth=fwidth(q.x);
      float pendant=length(vec2((fract(room.x*.915)-.5)*.52,room.y-.652));
      float wire=step(.653,room.y)*step(abs(fract(room.x*.915)-.5),.009);
      float table=step(abs(front.y-.263),.016)*step(.057,fract(front.x*.947));
      float rib=abs(fract(front.x*11.1)-.5);
      float cabinet=step(front.y,.258)*step(.044,front.y)*step(.06,fract(front.x*.947));
      if(roomKey<.4){
        float timber=mix(.33,.57,smoothstep(.071,.101,rib));
        float lining=.43+.37*wallGlow+.16*cos(room.x*14.);
        shelf=.49*lining*(1.-wire)+table;
        shelf=mix(shelf,.45*timber,cabinet);
        shelf+=2.4*(1.-smoothstep(.021,.046,pendant))+.71*exp(-19.*pendant);
        shelf+=.57*exp(-abs(front.y-.224)*178.)*cabinet;
      }else if(roomKey<.72){
        float hanger=fract(front.x*3.);
        float suit=abs(hanger-.5);
        float belt=step(.494,front.y)*step(front.y,.532)*step(.111,bayType);
        float outline=step(suit,.388)*step(front.y,.489-.093*suit)*step(.126+.063*tintKey,front.y);
        float shade=.112+.296*fract(sin(floor(front.x*3.)+42.5)*5416.2);
        shelf=.36+.437*wallGlow+.087*cos(room.x*3.14159);
        shelf=mix(shelf,shade,outline*step(.117,bayType));
        shelf*=1.-belt*.766;
        shelf+=.513*exp(-abs(room.y-.733)*68.);
      }
      shelf=mix(shelf,.314+.27*textureKey,smoothstep(.06,.29,shadeWidth));
      shelf*=column*step(-.03,q.y)*step(q.y,.79);
      shelf+=.25*exp(-spot*22.)+step(spot,.017);
      float depth=clamp(dot(sight,outward),.02,1.);
      vec3 glow=mix(vec3(.997,.496,.193),vec3(1.,.864,.632),k);
      glow=mix(glow,vec3(.466,.821,.839),step(enamel.r+.031,enamel.b)*.57);
      glow*=.86+.614*enamel;
      float lit=(.174+.417*dusk)+.085;
      float indoor=step(promenadeXYZ.y,-.22);
      diffuseColor.rgb=mix(vec3(.034,.032,.033),mirror*(.52+.28*k)*(1.-indoor*.89),frame);
      totalEmissiveRadiance+=frame*(glow*(shelf*(lit+.384*indoor)+lamp*.76)*(.48+.52*depth)
        +mirror*(.11+.27*view)*(1.-dusk)*(1.-indoor));
    `,.218,.39);
    layer(lobby,'白玉兰 · 办公楼通高玻璃','magnolia-office',`
      vec2 q=vec2(p.x,p.y*8.25);
      vec2 offset=vec2(dot(vec2(-outward.z,outward.x),sight.xz),sight.y);
      vec2 room=q-offset*2.56;
      vec2 wall=q-offset*7.6;
      float horizon=.35*sin(wall.x*.293);
      float pilaster=abs(fract(room.x/8.48+.5)-.5)*8.48;
      float behind=.207+.212*smoothstep(.8,6.,wall.y);
      float sash=smoothstep(.007,.026+fwidth(q.x)*.17,abs(fract(q.x/1.53+.5)-.5));
      float slat=abs(fract((wall.y-horizon)*.93+.5)-.5);
      float shadow=1.-smoothstep(.52,.54,pilaster);
      vec3 tint=vec3(.98,.764,.51);
      float shade=1.-smoothstep(.01,.11,abs(wall.y-4.32));
      float atrium=step(.53,fract((wall.x+2.)*.049));
      vec3 hall=(.19+behind*.48+.19*shade)*vec3(.794,.73,.632);
      hall*=.77+.23*step(.04,fract(room.x*.46));
      hall+=tint*(smoothstep(.451,.497,slat)+.27*exp(-9.*slat))*step(.56,wall.y)*step(wall.y,7.9);
      float mezzanine=step(.036,fract(wall.x*1.016))*step(.034,fract(wall.y*.48));
      float backdrop=.67+.28*cos(floor(wall.x)*1.041);
      vec3 towers=mix(vec3(.042,.034,.037),vec3(.49,.591,.56)*backdrop,mezzanine);
      hall=mix(hall,towers,.78*atrium);
      hall=mix(hall,vec3(.252,.249,.234)+pow(max(.0,pilaster*1.714),4.)*.49,shadow);
      hall*=.62+.38*smoothstep(.0,.4,wall.y);
      float theta=atan(r.z,r.x);
      float roof=.18+.28*fract(sin(floor(theta*8.44)*5.9)*1237.);
      float cloud=smoothstep(roof,roof+.01,r.y);
      vec3 mirror=mix(vec3(.042,.089,.083),vec3(.26,.392,.482),cloud*.69+.31*sky);
      mirror*=.763+.237*step(.063,fract(theta*33.77));
      mirror*=.89+.11*smoothstep(.2,.5,r.y);
      float reflection=1.-.86*pow(max(.0,dot(sight,outward)),1.73);
      float bay=sash*smoothstep(.01,.063,abs(q.y-4.23));
      diffuseColor.rgb=mix(vec3(.022,.027,.026),mirror*(.48+.36*reflection),bay);
      totalEmissiveRadiance+=bay*(hall*(.286+.643*dusk)*(1.-reflection*.643)+
        (.114+.373*reflection)*mirror*(1.-dusk));
    `,.163,.434);
    layer(hotel,'旅顺路 · 酒店门厅玻璃','w-vestibule',hotelWindow,.158,.492);
    layer(entrance,'白玉兰 · 商场室内倒影','magnolia-entrance',`
      // Recessed entrance glazing. The jambs, glass and door pulls in
      // front are real geometry. Near and far shops move in parallax.
      vec2 v=vec2(dot(vec2(-outward.z,outward.x),sight.xz),sight.y);
      vec2 q=p*vec2(1.,4.16);
      vec2 room=q-v*2.11,shop=q-v*6.83;
      float beam=1.-smoothstep(.04,.068,abs(fract(room.x*.416)-.5));
      float girder=1.-smoothstep(.06,.087,abs(room.y-3.15));
      vec2 tile=abs(fract(shop*vec2(.553,1.236)+.5)-.5);
      float grout=1.-smoothstep(.003,.027,min(tile.x,tile.y));
      float upper=smoothstep(2.65,3.51,room.y);
      float low=1.-smoothstep(.22,1.2,shop.y);
      float edge=1.-smoothstep(.15,.34,abs(fract(.196*shop.x)-.5));
      float column=step(.065,fract(shop.x*.394));
      float stripe=step(.136,fract(shop.x*3.315))*step(.091,fract(shop.y*3.04));
      vec3 hall=mix(vec3(.147,.108,.088),vec3(1.,.723,.506),.33+.63*edge*column*(.41+.59*stripe));
      hall=mix(hall,vec3(.88,.758,.542)*(.67-.13*grout),low);
      float band=pow(max(.0,cos(12.7*room.y)),15.);
      hall=mix(hall,vec3(1.,.814,.594)*(.57+.27*band),upper);
      hall=mix(hall,vec3(.576,.542,.49),beam*.79+girder*.13);
      hall+=vec3(1.,.778,.433)*(.44*girder+2.11*exp(-8.5*length(vec2(fract(room.x*.636)-.5,room.y-3.522))));
      float sheen=1.-pow(clamp(dot(outward,sight),0.,1.),1.35);
      diffuseColor.rgb=mix(vec3(.091,.067,.052),vec3(.273,.389,.443)*(.43+.57*sky),sheen);
      totalEmissiveRadiance+=hall*(.936+.425*dusk)*(1.-.51*sheen);
    `,.132,.46);
    layer(metal,'白玉兰 · 钛色曲面板和黄铜肋条','magnolia-panel',`
      vec2 q=fract(p);
      float seam=1.-.34*(1.-smoothstep(.002,.014+min(.16,fwidth(p.x)*.24),min(q.x,1.-q.x)));
      float glint=pow(max(0.,r.x*.78+r.z*.62),12.);
      diffuseColor.rgb*=seam*(.807+.19*sky+.13*glint);
      totalEmissiveRadiance+=diffuseColor.rgb*(.087*dusk+.027)+vec3(.051,.032,.018)*glint;
    `,.376,.489);
    const screen=layer(cascade,'白玉兰 · 下沉广场竖向饰面','magnolia-wall',`
      float line=smoothstep(.007,.041,abs(fract(p.x+.5)-.5));
      float ripple=.47+.18*sin(159.*p.x+3.*p.y+1.887*promenadeTime)+.17*sin(p.x*96.+p.y*13.+4.21*promenadeTime);
      float stream=.58+.39*cos(41.*p.x+.49*sin(2.94*p.y+promenadeTime));
      float edge=pow(1.-max(0.,dot(sight,outward)),2.1);
      float shine=.32+.32*sky+.16*edge+.15*stream;
      diffuseColor.rgb*=shine*(.61+.39*line);
      vec3 bulb=mix(vec3(.26,.48,.91),vec3(.82,.896,1.),.38*ripple+.22*stream);
      totalEmissiveRadiance+=bulb*(.034+.18*dusk)*shine*(.48+.52*line);
      totalEmissiveRadiance+=vec3(.47,.63,.943)*(.17+.56*dusk)*exp(-p.y*7.2)*
        (.258+.66*stream+.22*ripple);
    `,.239,.543);
    if(screen)screen.onBeforeRender=()=>{phase.value=performance.now()*.001%1000;};
    const set=model.setNight,dispose=model.release;
    model.setNight=value=>{set(value);night.value=+!!value;};
    model.release=()=>{for(const m of mats)m.dispose();dispose();};
  }
  return {windows,hotel,metal,cascade,lobby,entrance,panel,install};
}
