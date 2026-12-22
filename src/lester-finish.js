import {MeshStandardMaterial,MeshLambertMaterial,DoubleSide} from 'three';
import {Batch,linear,meshInto} from './city-geometry.js';
import {pt} from './pujiang-detail.js';

// A separate façade batch lets the institute use steel glazing bars and
// fluted spandrels without changing any of the adjacent curtain walls.
export function lesterFinish(k){
  const panes=new Batch(),stone=new Batch(),fluted=new Batch(),materials=[];
  let seed=0;
  function window(a,b,y,h,cols=2,rows=5){
    const u=++seed,v=cols*16+rows;
    panes.quad(pt(a,y),pt(b,y),pt(b,y+h),pt(a,y+h),linear(0x5a7176),[[u,v],[u+1,v],[u+1,v+1],[u,v+1]]);
  }
  function ribbed(a,b,y,h){
    fluted.quad(pt(a,y),pt(b,y),pt(b,y+h),pt(a,y+h),linear(0xc19976));
  }
  function apply(model){
    const evening={value:0};
    const settings={side:DoubleSide,vertexColors:true};
    function layer(batch,name,material,finish,code){
      const m=meshInto(k.group,batch,material);
      m.name=name;m.userData.flightStructure=true;
      m.receiveShadow=true;
      m.castShadow=batch===stone;
      materials.push(material);
      material.customProgramCacheKey=()=>finish;
      material.onBeforeCompile=shader=>{
        shader.uniforms.lesterNight=evening;
        shader.vertexShader='varying vec3 lutPosition; varying vec2 lutUV;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\n lutPosition=position; lutUV=uv;');
        // The reveals and dome consist of paired, two-sided sheets.
        // Bias the shadow query towards the visible side of each sheet.
        if(batch===stone)shader.vertexShader=shader.vertexShader.replace('#include <shadowmap_vertex>',`
          vec3 originalLesterNormal=transformedNormal;
          if(dot(transformedNormal,mvPosition.xyz)>0.)transformedNormal=-transformedNormal;
          #include <shadowmap_vertex>
          transformedNormal=originalLesterNormal;`);
        shader.fragmentShader='varying vec3 lutPosition; varying vec2 lutUV; uniform float lesterNight;\n'+shader.fragmentShader.replace(
          '#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+code);
      };
    }
    layer(panes,'雷士德 · 铁窗与楼层灯光',new MeshStandardMaterial({...settings,roughness:.236,metalness:.48}),'lester-steel',`
      vec2 uvw=fract(lutUV);
      float key=fract(sin(floor(lutUV.x)*157.2)*401.671);
      float grid=floor(lutUV.y);
      vec2 v=uvw*vec2(floor(grid/16.),mod(grid,16.));
      vec2 bars=abs(fract(v+.5)-.5);
      vec2 aa=max(fwidth(v),vec2(.0004));
      vec2 weight=smoothstep(vec2(.007,.019),vec2(.028,.064)+min(aa*.45,.15),bars);
      float pane=min(weight.x,weight.y);
      float frame=min(min(uvw.x,1.-uvw.x)*max(1.,grid/43.),min(uvw.y,1.-uvw.y));
      pane*=smoothstep(.027,.057,frame);
      float transom=mix(smoothstep(.012,.031,abs(uvw.y-.61)),1.,step(46.,grid));
      pane*=.19+.81*transom;
      float blind=step(.83,key)*smoothstep(.18,.23,uvw.y-key*.43);
      vec3 ray=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float sky=smoothstep(-.23,.48,reflect(-ray,n).y);
      vec3 tint=mix(vec3(.053,.086,.115),vec3(.166,.233,.276),sky);
      diffuseColor.rgb=mix(vec3(.014,.03,.023),tint*(.41+.47*key)+blind*.112,pane);
      float strip=exp(-abs(uvw.y-.86)*68.)*step(.17,uvw.x)*step(uvw.x,.83);
      float light=(.115+.59*smoothstep(.113,.68,key)+.31*strip)*(.65+.35*uvw.y);
      vec3 lamp=mix(vec3(.52,.39,.23),vec3(.36,.43,.48),smoothstep(.52,.86,key));
      totalEmissiveRadiance+=pane*((1.-lesterNight)*tint*.26+
        lamp*lesterNight*light+vec3(.13,.123,.096)*strip*key);
    `);
    layer(fluted,'雷士德 · 窗间竖纹面砖',new MeshLambertMaterial(settings),'lester-reeds',`
      float u=lutUV.x*15.;
      float rib=exp(-abs(fract(u)-.5)*9.);
      float mask=1.-smoothstep(.27,.89,fwidth(u));
      diffuseColor.rgb*=1.-rib*.43*mask;
      totalEmissiveRadiance+=diffuseColor.rgb*lesterNight*.172;
    `);
    layer(stone,'雷士德 · 斩假石、花岗石和穹顶',new MeshLambertMaterial(settings),'lester-cast-stone',`
      vec3 tile=lutPosition*4.;
      float variation=fract(sin(dot(floor(tile),vec3(9.31,43.5,19.8)))*7588.6);
      float fade=1.-smoothstep(.38,1.2,length(fwidth(tile)));
      float stoneJoint=1.-smoothstep(.006,.019+min(.16,fwidth(lutPosition.y)),abs(fract(lutPosition.y*2.)-.5));
      float grain=fract(sin(dot(floor(lutPosition*58.),vec3(1.73,4.91,7.79)))*813.145);
      float clear=1.-smoothstep(.35,1.02,length(fwidth(lutPosition*58.)));
      diffuseColor.rgb*=1.+(variation-.5)*fade*.049+(grain-.5)*clear*.102-stoneJoint*fade*.086;
      vec2 c=lutPosition.xz+vec2(259.03,2969.71);
      vec2 local=mat2(.953,-.303,.303,.953)*c;
      float y=lutPosition.y;
      float gable=smoothstep(18.5,23.,y);
      float arch=step(abs(local.x),14.1)*step(local.y,14.8)*step(7.,local.y)*step(y,6.);
      float pool=exp(-abs(y-4.78)*2.)*arch;
      float rhythm=pow(abs(cos(.672*local.x)),4.);
      float side=max(0.,abs(local.x)-13.69);
      float u=side*1.108;
      float uplight=exp(-abs(fract(u/5.87+.5)-.5)*(19./(1.+y*.27)));
      float wash=(.16+.53*rhythm)*exp(-abs(y-1.06)*.27)+
        step(1.,side)*uplight*exp(-.41*abs(y-.76))*3.11;
      totalEmissiveRadiance+=diffuseColor.rgb*lesterNight*vec3(.9,.617,.388)*
        (.22+.72*gable+.36*wash+arch*.24+.44*pool);
    `);
    const change=model.setNight,release=model.release;
    model.setNight=value=>{change(value);evening.value=+!!value;};
    model.release=()=>{for(const material of materials)material.dispose();release();};
  }
  return {stone,window,ribbed,apply};
}
