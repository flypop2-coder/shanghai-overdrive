import {DataTexture,LinearFilter,RedFormat} from 'three';

// Bake attenuation in ground metres once, keeping the number of lights in
// the renderer independent of the length of the promenade.
export function greenwayLights(model,lamps){
  const width=720,height=240,x0=320,z0=-2920;
  const pixels=new Uint8Array(width*height);
  for(const [[x,z],radius,strength] of lamps){
    const u=x-x0,v=z-z0;
    const edge=Math.ceil(radius*1.65);
    for(let j=Math.max(0,Math.floor(v)-edge);j<=Math.min(height-1,v+edge);j++){
      for(let i=Math.max(0,Math.floor(u)-edge);i<=Math.min(width-1,u+edge);i++){
        const r2=((i+.5-u)**2+(j+.5-v)**2)/(radius*radius);
        const t=Math.max(0,Math.exp(-r2*1.64)-.012);
        const n=j*width+i;
        pixels[n]=Math.min(255,pixels[n]+Math.round(t*strength*255));
      }
    }
  }
  const map=new DataTexture(pixels,width,height,RedFormat);
  map.minFilter=map.magFilter=LinearFilter;map.needsUpdate=true;
  const evening={value:0};
  for(const name of ['花岗岩广场与步道','檐口、屋顶与滨江栏杆']){
    const m=model.group.getObjectByName(name).material;
    m.onBeforeCompile=shader=>{
      shader.uniforms.promenadeNight=evening;
      shader.uniforms.parkLight={value:map};
      shader.vertexShader='varying vec3 parkXYZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nparkXYZ=position;');
      shader.fragmentShader='varying vec3 parkXYZ;uniform float promenadeNight;uniform sampler2D parkLight;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(promenadeNight>.5){
          float lux=texture2D(parkLight,(parkXYZ.xz-vec2(320.,-2920.))/vec2(720.,240.)).r;
          float level=(.074+.82*lux)/(1.+.16*parkXYZ.y*parkXYZ.y);
          totalEmissiveRadiance+=level*vec3(1.,.71,.44)*diffuseColor.rgb;
        }`);
    };
    m.customProgramCacheKey=()=>'zhiyang-lamps';
  }
  const release=model.release;
  model.release=()=>{map.dispose();release();};
  return value=>evening.value=+!!value;
}
