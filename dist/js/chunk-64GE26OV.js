import{l as L}from"./chunk-ZWVV5S2B.js";import{a as y}from"./chunk-CHNE4CLR.js";import{Ha as x,I as T,Q as A,ca as _,da as D,f as M,ka as p,la as w,ob as z,pb as C,ua as B}from"./chunk-E2XNRFP5.js";var P=y.signalTreeRows.flatMap(({start:t,end:r,treeStations:a})=>{let n=r[0]-t[0],i=r[1]-t[1],e=Math.hypot(n,i);return a.map(o=>{let l=t[0]+n*o/e,s=t[1]+i*o/e,d=Math.abs(Math.sin(l*2.3+s));return[l,s,4.7+1.3*d,2.9+d]})}),I=[...P,...y.parkTrees];function R(t,r,a,n){let i=I.filter(([e,o])=>(n===void 0||Math.floor(e/n)===r&&Math.floor(o/n)===a)&&!t.some(([l,s])=>Math.hypot(l-e,s-o)<2));return i.length?[...t,...i]:t}var u;function N(){if(u)return u;let t=[],r=[],a=[],n=[];for(let i=0;i<3;i++)for(let e=0;e<6;e++){let o=(e+.5)/6,l=(e+.004)/6,s=(e+.996)/6,d=1-(i+.996)/3,h=1-(i+.004)/3,m=i===0?[[-.5,0,o-.5],[.5,0,o-.5],[.5,1,o-.5],[-.5,1,o-.5]]:i===1?[[o-.5,0,.5],[o-.5,0,-.5],[o-.5,1,-.5],[o-.5,1,.5]]:[[-.5,o,.5],[.5,o,.5],[.5,o,-.5],[-.5,o,-.5]],v=[[0,0,1],[1,0,0],[0,1,0]][i],c=t.length/3;for(let f of m)t.push(...f),r.push(...v);a.push(l,d,s,d,s,h,l,h),n.push(c,c+1,c+2,c,c+2,c+3)}return u=new w,u.setAttribute("position",new p(t,3)),u.setAttribute("normal",new p(r,3)),u.setAttribute("uv",new p(a,2)),u.setIndex(n),u.computeBoundingSphere(),u.userData.sharedCanopy=!0,u}function Y(t,r,a=!1){let n=new z({map:t,side:M,alphaTest:.35,color:r?9345441:16777215}),i={value:Number(r)};return n.userData.setNight=e=>{n.color.setHex(e?9345441:16777215),i.value=Number(e)},n.customProgramCacheKey=()=>a?"street-tree-uplight":"street-tree",n.onBeforeCompile=e=>{e.uniforms.crownNight=i,e.uniforms.crownSun={value:L},e.vertexShader=`uniform vec3 crownSun; varying vec2 crownLight;
`+e.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
        mat4 treeWorld = modelMatrix * instanceMatrix;
        mat3 basis = mat3(normalize(treeWorld[0].xyz), normalize(treeWorld[1].xyz), normalize(treeWorld[2].xyz));
        vec3 eye = cameraPosition - (treeWorld * vec4(0.,.49,0.,1.)).xyz;
        vec3 v = abs(eye * basis);
        float axis = v.x >= v.y && v.x >= v.z ? normal.x : (v.y >= v.z ? normal.y : normal.z);
        if (axis < .5) transformed = vec3(0.);
        // All three stacks describe one crown illuminated from the southwest.
        vec3 crownOffset = basis * (position - vec3(0.,.55,0.));
        // Broad transmission through the thin outer leaves when looking sunward.
        float through = pow(max(0.,dot(-normalize(eye),crownSun)),4.);
        float shell = smoothstep(.23,.50,length(crownOffset));
        crownLight = vec2(clamp(.45 + dot(crownOffset,crownSun)*1.28,0.,1.) + .18*through*shell,
                          .81 + .25*position.y);`).replace("#include <shadowmap_vertex>",`#include <shadowmap_vertex>
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          // A crown has depth between its sampled layers. Start the visibility
          // lookup slightly towards the sun to avoid striping at their crossings.
          float layerBias = min(1.1, length(treeWorld[1].xyz)*.09);
          vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * (worldPosition + vec4(crownSun*layerBias,0.));
        #endif`),e.fragmentShader=`uniform float crownNight; varying vec2 crownLight;
`+e.fragmentShader.replace("#include <opaque_fragment>",`
        outgoingLight = diffuseColor.rgb;
        if (crownNight < .5) {
          float visibility = 1.;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            vec3 coord = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
            if (receiveShadow && all(greaterThanEqual(coord, vec3(0.))) && all(lessThanEqual(coord,vec3(1.)))) {
              coord.z += directionalLightShadows[0].shadowBias;
              // The leaf scan already supplies fine edges. A single depth sample
              // keeps urban occlusion inexpensive across overlapping alpha layers.
              #ifdef SHADOWMAP_TYPE_VSM
                visibility = VSMShadow(directionalShadowMap[0], coord.xy, coord.z);
              #else
                visibility = texture2DCompare(directionalShadowMap[0], coord.xy, coord.z);
              #endif
              visibility = mix(1., visibility, directionalLightShadows[0].shadowIntensity);
            }
          #endif
          vec3 diffuseSky = vec3(.95,1.10,1.49)*crownLight.y;
          vec3 direct = vec3(3.02,3.16,3.19)*crownLight.x;
          outgoingLight *= diffuseSky + direct*visibility;
        }
        #include <opaque_fragment>`),a&&(e.vertexShader=`varying float crownY;
`+e.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
 crownY=position.y;`),e.fragmentShader=`varying float crownY;
`+e.fragmentShader.replace("#include <opaque_fragment>",`
        float beam=(1.-smoothstep(.31,.94,crownY))*crownNight;
        outgoingLight+=diffuseColor.rgb*vec3(3.7,4.0,1.8)*beam;
        #include <opaque_fragment>
      `))},n}function F(t){let r=new w;for(let[a,n]of[["position",t.p],["normal",t.n],["color",t.c]])r.setAttribute(a,new p(n,3));return r.setIndex(t.i),r.computeBoundingSphere(),r.userData.sharedCanopy=!0,{geom:r,origin:t.origin}}var S=new WeakMap;function O(t){if(S.has(t))return S.get(t);let r=new C({depthPacking:T});return r.onBeforeCompile=a=>{a.vertexShader=a.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
 if (normal.y < .5) transformed = vec3(0.);`)},S.set(t,r),t.addEventListener("dispose",()=>r.dispose()),r}function U(t,r,a,n,i){let e=new x(N(),r,t.length),o=new _,l=new D,s=new x(a.geom,n,t.length),d=new A,h=0;for(let[v,[c,f,k,b,W]]of t.entries()){let g=Math.abs(Math.sin(c*3.17+f*1.31));o.position.set(c,i?i(c,f):.1,f),o.scale.set(b,k,b*(.89+.14*g)),o.rotation.y=(c*.42+f*.6)%6.283,d.set(a.origin[0]*o.scale.x,0,a.origin[1]*o.scale.z).applyQuaternion(o.quaternion),o.position.add(d),o.updateMatrix(),e.setMatrixAt(v,o.matrix),W?.limb||s.setMatrixAt(h++,o.matrix),l.setRGB(.82+g*.15,.84+g*.13,.76+g*.16),e.setColorAt(v,l)}s.count=h,e.customDepthMaterial=O(r),e.castShadow=s.castShadow=!0,e.receiveShadow=s.receiveShadow=!0,e.name="树冠高度图与实测行道树",e.computeBoundingSphere(),s.computeBoundingSphere(),s.name="扫描树干与分枝";let m=new B;return m.add(e,s),m}export{R as a,Y as b,F as c,U as d};
