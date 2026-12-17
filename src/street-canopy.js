import * as T from 'three';
import { streetSunDirection } from './race-atmosphere.js';
import promenade from './bund-promenade-layout.json' with {type:'json'};

const squareTrees = promenade.signalTreeRows.flatMap(({start,end,treeStations})=>{
  const dx=end[0]-start[0], dz=end[1]-start[1], len=Math.hypot(dx,dz);
  return treeStations.map(station=>{
    const x=start[0]+dx*station/len, z=start[1]+dz*station/len;
    const variation=Math.abs(Math.sin(x*2.3+z));
    return [x,z,4.7+1.3*variation,2.9+variation];
  });
});

const promenadeTrees = [...squareTrees, ...promenade.parkTrees];

export function withBundPromenadeTrees(mapped, tileX, tileZ, tileSize) {
  const additions=promenadeTrees.filter(([x,z])=>
    (tileSize===undefined || (Math.floor(x/tileSize)===tileX && Math.floor(z/tileSize)===tileZ))
    && !mapped.some(([a,b])=>Math.hypot(a-x,b-z)<2));
  return additions.length ? [...mapped,...additions] : mapped;
}

// Each row of the atlas is an actual render of a scan along one axis. Its six
// depth slices retain branches and leaf clusters when a camera goes under a tree.
let volumes;
function crownGeometry() {
  if (volumes) return volumes;
  const pos = [],
    norm = [],
    uv = [],
    idx = [];
  for (let axis = 0; axis < 3; axis++)
    for (let slice = 0; slice < 6; slice++) {
      const k = (slice + 0.5) / 6,
        u0 = (slice + 0.004) / 6,
        u1 = (slice + 0.996) / 6;
      const v0 = 1 - (axis + 0.996) / 3,
        v1 = 1 - (axis + 0.004) / 3;
      const verts =
        axis === 0
          ? [
              [-0.5, 0, k - 0.5],
              [0.5, 0, k - 0.5],
              [0.5, 1, k - 0.5],
              [-0.5, 1, k - 0.5],
            ]
          : axis === 1
            ? [
                [k - 0.5, 0, 0.5],
                [k - 0.5, 0, -0.5],
                [k - 0.5, 1, -0.5],
                [k - 0.5, 1, 0.5],
              ]
            : [
                [-0.5, k, 0.5],
                [0.5, k, 0.5],
                [0.5, k, -0.5],
                [-0.5, k, -0.5],
              ];
      const n = [
          [0, 0, 1],
          [1, 0, 0],
          [0, 1, 0],
        ][axis],
        start = pos.length / 3;
      for (const v of verts) {
        pos.push(...v);
        norm.push(...n);
      }
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  volumes = new T.BufferGeometry();
  volumes.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  volumes.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  volumes.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  volumes.setIndex(idx);
  volumes.computeBoundingSphere();
  volumes.userData.sharedCanopy = true;
  return volumes;
}
export function canopyMaterial(map, night, uplight = false) {
  const mat = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.35,
    color: night ? 0x8e99a1 : 0xffffff,
  });
  const dark = {value:Number(night)};
  mat.userData.setNight = value => {
    mat.color.setHex(value ? 0x8e99a1 : 0xffffff);
    dark.value = Number(value);
  };
  mat.customProgramCacheKey = () => uplight ? 'street-tree-uplight' : 'street-tree';
  mat.onBeforeCompile = shader => {
    shader.uniforms.crownNight = dark;
    shader.uniforms.crownSun = {value:streetSunDirection};
    shader.vertexShader = 'uniform vec3 crownSun; varying vec2 crownLight;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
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
                          .81 + .25*position.y);`)
      .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          // A crown has depth between its sampled layers. Start the visibility
          // lookup slightly towards the sun to avoid striping at their crossings.
          float layerBias = min(1.1, length(treeWorld[1].xyz)*.09);
          vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * (worldPosition + vec4(crownSun*layerBias,0.));
        #endif`);
    shader.fragmentShader = 'uniform float crownNight; varying vec2 crownLight;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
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
        #include <opaque_fragment>`);
    if (uplight) {
      shader.vertexShader='varying float crownY;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n crownY=position.y;');
      shader.fragmentShader='varying float crownY;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
        float beam=(1.-smoothstep(.31,.94,crownY))*crownNight;
        outgoingLight+=diffuseColor.rgb*vec3(3.7,4.0,1.8)*beam;
        #include <opaque_fragment>
      `);
    }
  };
  return mat;
}
export function scanTrunk(data) {
  const geom = new T.BufferGeometry();
  for (const [key, items] of [
    ['position', data.p],
    ['normal', data.n],
    ['color', data.c],
  ]) {
    geom.setAttribute(key, new T.Float32BufferAttribute(items, 3));
  }
  geom.setIndex(data.i);
  geom.computeBoundingSphere();
  geom.userData.sharedCanopy = true;
  return { geom, origin: data.origin };
}
// The high afternoon sun sees the top stack of the scan. Collapsing the
// other quads before rasterization avoids opaque, triple-layered shadows.
const depthMaterials = new WeakMap();
function crownDepth(material) {
  if (depthMaterials.has(material)) return depthMaterials.get(material);
  const depth = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n if (normal.y < .5) transformed = vec3(0.);');
  };
  depthMaterials.set(material, depth);
  material.addEventListener('dispose', () => depth.dispose());
  return depth;
}
export function makeCanopies(crowns, mat, trunk, bark, groundHeight) {
  const mesh = new T.InstancedMesh(crownGeometry(), mat, crowns.length),
    o = new T.Object3D(),
    col = new T.Color();
  const stems = new T.InstancedMesh(trunk.geom, bark, crowns.length),
    offset = new T.Vector3();
  let count=0;
  for (const [i, [x, z, h, width, detail]] of crowns.entries()) {
    const noise = Math.abs(Math.sin(x * 3.17 + z * 1.31));
    o.position.set(x, groundHeight ? groundHeight(x,z) : 0.1, z);
    o.scale.set(width, h, width * (0.89 + 0.14 * noise));
    o.rotation.y = (x * 0.42 + z * 0.6) % 6.283;
    // Align the base of the scanned trunk with its mapped coordinate.
    offset
      .set(trunk.origin[0] * o.scale.x, 0, trunk.origin[1] * o.scale.z)
      .applyQuaternion(o.quaternion);
    o.position.add(offset);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if(!detail?.limb)stems.setMatrixAt(count++, o.matrix);
    col.setRGB(0.82 + noise * 0.15, 0.84 + noise * 0.13, 0.76 + noise * 0.16);
    mesh.setColorAt(i, col);
  }
  stems.count=count;
  mesh.customDepthMaterial = crownDepth(mat);
  mesh.castShadow = stems.castShadow = true;
  mesh.receiveShadow = stems.receiveShadow = true;
  mesh.name = '树冠高度图与实测行道树';
  mesh.computeBoundingSphere();
  stems.computeBoundingSphere();
  stems.name = '扫描树干与分枝';
  const group = new T.Group();
  group.add(mesh, stems);
  return group;
}
