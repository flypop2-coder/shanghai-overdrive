import {Color,BufferAttribute,Vector2} from 'three';

// Period motifs are generated in metres on the unposed panels. Only the
// dyed fabric gets the weave; piping, metal, hands and hats retain their colours.
export function weavePeriodCloth(mesh,coat,style,variant){
  const g=mesh.geometry,m=mesh.material,c=g.attributes.color;
  const ref=new Color(coat),mask=new Uint8Array(c.count);
  for(let i=0;i<c.count;i++){
    const r=c.getX(i)/ref.r,b=c.getZ(i)/ref.b;
    mask[i]=Number(Math.abs(r-b)<.03 && r>=.75&&r<=1.1);
  }
  g.setAttribute('_dyed',new BufferAttribute(mask,1));
  const silk=style==='cheongsam',pattern=silk?2:style==='suit'?1:0;
  m.shininess=silk?28:13;
  m.specular.setHex(silk?0x2f2926:0x121110);
  m.onBeforeCompile=shader=>{
    shader.uniforms.periodStyle={value:new Vector2(pattern,variant)};
    shader.vertexShader='attribute float _dyed; varying vec4 panel;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\npanel=vec4(position,_dyed);');
    shader.fragmentShader='varying vec4 panel; uniform vec2 periodStyle;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 seam=vec2(panel.x+.55*panel.z,panel.y);
        float resolution=max(fwidth(seam.x),fwidth(seam.y));
        float fade=1.-smoothstep(.004,.014,resolution);
        if(panel.w>.01 && resolution<.018){
          float warp=cos(seam.x*1630.+seam.y*620.)*(1.-smoothstep(.0005,.0028,resolution));
          float pleat=sin(seam.x*112.+sin(seam.y*27.)*.8+seam.y*4.);
          vec3 surface=diffuseColor.rgb*(1.+.055*warp+.047*pleat);
          if(periodStyle.x>1.5){
            vec2 grid=seam*vec2(14.2,12.);
            grid.x+=.5*mod(floor(grid.y),2.);
            vec2 local=fract(grid)-.5;
            float angle=atan(local.y,local.x+.0001)+periodStyle.y;
            float petal=length(local)-.15-.062*cos(5.*angle);
            float floral=1.-smoothstep(.004,.036,abs(petal));
            float dotting=1.-smoothstep(.021,.051,length(local));
            surface+=vec3(.103,.076,.039)*(floral*.73+dotting);
          }else if(periodStyle.x>.5){
            float thread=1.-smoothstep(.018,.065+resolution*40.,abs(fract(seam.x*58.)-.5));
            surface+=vec3(.022,.024,.026)*thread*mix(.38,1.,step(9.,periodStyle.y));
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,surface,fade*panel.w);
        }`);
  };
  m.customProgramCacheKey=()=>'shanghai-1936-weave';
}
