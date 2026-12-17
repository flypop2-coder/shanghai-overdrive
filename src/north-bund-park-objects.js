import {reflectiveSurface} from './plaza-reflections.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Local geometry in metres, +Y up. Proportions use the Hongkou 2023 opening
// and unveiling photographs, including the finished oars and the lift doorway.
function surface(positions, indices) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function metal(color, roughness, metalness) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, side:T.DoubleSide });
}

function mount(root, geometry, material) {
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

// Hull centre line traced along the September side elevation. The underbody
// forms a shallow metal trough with a return lip and a separately visible well.
const hull = new T.CubicBezierCurve3(
  new T.Vector3(-3.52,4.62,0), new T.Vector3(-2.32,.35,0),
  new T.Vector3(.68,-.56,0), new T.Vector3(3.52,.94,0)
);
function hullSection(t) {
  const p = hull.getPoint(t), belly = Math.sin(Math.PI*t) ** .7;
  const tangent = hull.getTangent(t);
  return { x:p.x, y:p.y+.15, nx:-tangent.y, ny:tangent.x, width:.22+.40*belly, depth:.35+.055*belly };
}

// Long axis X, elevated bow at -X. The mechanical oars travel about their
// actual gunwale pivots; the game camera's approach wakes the rowing cycle.
export function createDreamBoat() {
  const group = new T.Group();
  group.name='北外滩航海公园 · 梦舟';
  const polished = metal(0xdce1e2,.19,.88), positions=[], indices=[];
  const contour = [[-1,1],[-.94,.52],[-.62,.12],[0,0],[.62,.12],[.94,.52],[1,1],
    [.93,1.07],[.83,.68],[.53,.31],[0,.22],[-.53,.31],[-.83,.68],[-.93,1.07]];
  const sides=contour.length;
  for(let i=0;i<=48;i++) {
    const s=hullSection(i/48);
    for(const [u,h] of contour) positions.push(s.x+s.nx*h*s.depth,s.y+s.ny*h*s.depth,u*s.width);
    if(!i)continue;
    for(let j=0;j<sides;j++) {
      const a=(i-1)*sides+j, b=(i-1)*sides+(j+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
  }
  // Close the narrow shell at both bow and stern.
  const endShape=T.ShapeUtils.triangulateShape(contour.map(([x,y])=>new T.Vector2(x,y)),[]);
  for(const [a,b,c] of endShape) indices.push(a,c,b,48*sides+a,48*sides+b,48*sides+c);
  mount(group,surface(positions,indices),polished);
  const cradle=mount(group,new T.CylinderGeometry(.115,.19,.42,14),metal(0x575853,.38,.6));
  cradle.position.set(1,.21,0);
  const stations=10, count=stations*2;
  const bladePositions=[], bladeIndices=[];
  const bladeSections=[[0,.021,.021],[.9,.026,.025],[1.20,.047,.028],[1.47,.112,.036],
    [2.08,.156,.041],[2.45,.131,.035],[2.63,.072,.023],[2.70,.009,.009]];
  for (const [at,[height,width,thickness]] of bladeSections.entries()) {
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      bladePositions.push(width*Math.cos(a),height,thickness*Math.sin(a));
      if(at){
        const v=(at-1)*12+j, n=(at-1)*12+(j+1)%12;
        bladeIndices.push(v,v+12,n,n,v+12,n+12);
      }
    }
  }
  const paddles=new T.InstancedMesh(surface(bladePositions,bladeIndices),polished,count);
  paddles.name='两舷联动船桨';
  paddles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  paddles.castShadow=paddles.receiveShadow=true;
  const sockets = new T.InstancedMesh(new T.SphereGeometry(.087,10,8),metal(0x484d50,.31,.65),count);
  const pivots=[];
  const transform=new T.Object3D(), yAxis=new T.Vector3(0,1,0), direction=new T.Vector3();
  const roll=new T.Quaternion().setFromAxisAngle(yAxis,.37);
  for(let i=0;i<stations;i++){
    const s=hullSection(.09+.82*i/(stations-1));
    for(const bank of [-1,1]) {
      const position=new T.Vector3(s.x+s.nx*s.depth*.94,s.y+s.ny*s.depth*.94,bank*s.width*.97);
      pivots.push({position,bank,t:i/(stations-1)});
      transform.position.copy(position);
      transform.updateMatrix(); sockets.setMatrixAt(pivots.length-1,transform.matrix);
    }
  }
  function row(phase) {
    for(const [i,p] of pivots.entries()){
      const angle=.40+.41*p.t+.19*Math.sin(phase-.35*p.t);
      direction.set(Math.cos(angle),Math.sin(angle),p.bank*(.57-.09*p.t)).normalize();
      transform.position.copy(p.position);
      transform.quaternion.setFromUnitVectors(yAxis,direction).multiply(roll);
      transform.updateMatrix();paddles.setMatrixAt(i,transform.matrix);
    }
    paddles.instanceMatrix.needsUpdate=true;
  }
  row(0);
  paddles.boundingSphere=new T.Sphere(new T.Vector3(0,2.8,0),6.8);
  let previous=0,phase=0;
  const world=new T.Vector3();
  paddles.onBeforeRender=(_renderer,_scene,camera)=>{
    const now=performance.now();
    if(now-previous<48)return;
    const elapsed=Math.min(now-previous,100)/1000;previous=now;
    if(camera.position.distanceToSquared(paddles.getWorldPosition(world))>32**2)return;
    phase+=elapsed*.88;row(phase);
  };
  group.add(sockets,paddles);
  return group;
}
// Fixed sign artwork typeset from Noto Sans SC Black (SIL Open Font License).
const lettering = [
  ["6,78 44,78 44,60 6,60", "67,105 86,105 86,16 86,14 86,12 86,10 87,9 88,8 89,8 90,8 91,8 92,8 93,8 94,8 95,8 96,8 97,8 98,8 99,8 100,8 101,8 102,9 103,9 103,10 104,11 104,13 105,15 105,18 105,21 105,24 106,28 106,33 107,32 108,31 110,31 111,30 113,29 114,28 116,27 118,27 119,26 121,26 122,25 123,25 123,19 122,14 121,9 120,5 119,1 118,-2 116,-4 114,-6 112,-8 109,-9 106,-10 102,-10 101,-10 100,-10 99,-10 98,-10 97,-10 96,-10 94,-10 93,-10 92,-10 91,-10 90,-10 89,-10 88,-10 87,-10 83,-10 80,-9 77,-8 75,-7 73,-6 71,-4 70,-2 68,1 68,4 67,8 67,12 67,16", "35,105 54,105 54,-10 35,-10", "108,87 121,70 118,68 114,66 111,64 107,62 103,59 100,57 96,55 92,54 88,52 85,50 81,48 78,46 77,48 76,50 76,52 74,54 73,56 72,57 71,59 70,61 74,62 77,64 80,66 84,68 87,71 90,73 94,75 97,78 100,80 103,82 106,84 108,87", "2,22 4,23 7,24 10,25 14,26 17,27 20,28 24,29 28,31 32,32 35,33 39,34 43,36 46,19 42,17 37,15 32,13 28,11 23,9 18,7 14,5 10,4"],
  ["27,89 57,89 57,72 27,72", "72,107 91,107 91,-12 72,-12", "20,43 31,56 33,55 34,53 36,52 38,50 40,49 42,48 44,46 46,45 47,43 49,42 50,41 52,39 40,25 39,27 38,28 36,29 34,31 33,33 31,34 29,36 27,37 25,39 24,40 22,42 20,43", "23,107 41,104 40,98 38,92 37,86 35,80 33,74 31,69 29,63 27,58 25,53 22,49 19,45 17,41 16,42 15,43 14,44 12,45 11,46 10,47 8,48 7,49 5,50 4,51 3,52 2,52 4,56 7,59 9,63 11,67 13,72 15,76 17,81 18,86 20,91 21,96 22,102 23,107", "50,89 54,89 57,90 70,86 69,74 66,62 64,51 61,41 57,32 53,24 48,16 43,10 37,4 31,-2 24,-6 17,-10 17,-9 16,-8 14,-7 13,-5 12,-4 10,-2 9,-1 7,1 6,2 5,3 3,4 2,5 9,8 15,12 21,17 26,22 31,27 35,33 39,40 42,48 45,56 47,65 49,74 50,85", "84,59 98,69 100,67 102,65 104,62 107,60 109,57 111,55 114,52 116,49 118,47 120,45 122,43 123,40 108,28 106,30 105,33 103,35 101,38 99,40 97,43 94,46 92,49 90,51 88,54 85,56 84,59"],
  ["5,94 15,106 17,105 19,104 21,103 22,102 24,101 26,100 28,98 30,97 31,96 33,95 34,94 35,93 24,80 23,81 22,82 21,83 19,84 18,85 16,87 14,88 12,89 10,91 9,92 7,93 5,94", "2,61 12,73 14,72 16,72 17,71 19,70 21,69 23,67 25,66 26,65 28,64 30,63 31,62 32,61 22,47 21,48 20,49 18,50 16,52 15,53 13,54 11,55 9,57 8,58 6,59 4,60 2,61", "3,-2 4,1 6,4 7,7 8,10 10,13 11,17 12,20 14,24 15,27 16,31 18,35 19,38 32,30 31,26 30,23 29,20 28,16 27,13 26,10 25,6 24,3 22,-1 21,-4 20,-7 19,-10", "87,83 121,83 121,68 87,68 87,-11 72,-11 72,73 80,83", "81,58 119,58 119,43 81,43", "81,34 119,34 119,19 81,19", "82,10 122,10 122,-6 82,-6", "96,74 111,74 111,1 96,1", "81,107 97,103 95,99 93,94 91,90 89,86 87,82 85,77 82,73 80,69 77,65 75,62 72,58 69,55 68,57 67,58 66,60 65,62 64,64 62,65 61,67 60,68 62,70 65,73 67,76 69,80 71,83 73,86 74,90 76,94 77,97 79,101 80,104 81,107", "94,98 108,103 109,101 110,99 111,97 112,94 114,92 114,90 115,88 116,86 102,80 101,82 101,84 100,87 99,89 98,91 97,94 95,96 94,98", "33,90 56,90 56,74 33,74", "52,90 55,90 58,90 68,88 66,72 65,57 62,44 59,31 55,20 50,10 45,2 38,-6 37,-4 36,-3 34,-1 33,1 31,3 30,4 28,6 27,7 31,11 34,15 37,20 40,26 42,32 45,39 46,46 48,54 49,62 50,70 51,78 52,86", "30,59 42,65 44,62 46,59 48,55 50,52 52,48 54,45 56,41 58,38 60,34 62,30 64,27 65,24 67,21 68,17 69,15 70,12 57,4 56,7 55,10 54,13 53,17 51,20 50,24 48,27 46,31 44,34 42,38 40,42 38,45 36,49 34,53 32,56 30,59"],
  ["57,88 121,88 121,72 57,72", "76,64 102,64 102,49 76,49", "64,64 81,64 81,38 81,35 81,32 81,29 80,26 80,22 80,19 79,15 78,12 78,9 77,5 75,2 74,-1 73,-4 71,-7 69,-10 67,-12 66,-12 65,-11 64,-10 63,-9 61,-8 60,-7 59,-6 57,-6 56,-5 55,-4 53,-3 52,-3 55,0 57,3 59,7 60,10 62,14 63,18 63,21 64,25 64,29 64,32 64,35 64,39", "93,64 110,64 110,9 110,7 110,6 110,5 110,4 111,4 112,4 112,5 112,6 112,7 112,8 112,9 112,11 113,12 113,14 113,16 113,18 113,20 113,22 114,21 115,20 116,19 118,18 119,18 121,17 122,16 124,16 124,13 123,11 123,9 123,6 123,4 123,2 122,0 122,-2 122,-4 121,-6 120,-7 118,-9 117,-10 116,-10 115,-10 114,-11 113,-11 112,-11 111,-11 110,-11 109,-11 108,-11 107,-11 106,-11 105,-11 104,-11 102,-11 101,-10 100,-10 99,-9 98,-9 97,-8 96,-7 95,-6 94,-5 94,-4 94,-2 93,0 93,2 93,5 93,8", "18,92 43,92 43,78 18,78", "40,92 56,92 56,5 56,3 55,0 55,-2 55,-3 54,-5 53,-6 52,-8 50,-9 49,-10 47,-10 45,-11 43,-11 41,-11 39,-12 37,-12 34,-12 34,-10 34,-8 33,-6 32,-4 32,-2 31,0 30,2 30,4 31,4 32,4 33,4 35,4 36,4 37,4 38,4 39,4 40,4 40,5", "11,92 26,92 26,45 26,41 26,38 26,34 26,30 26,26 26,22 25,18 25,15 24,11 23,7 22,3 22,0 20,-4 19,-7 18,-10 16,-13 15,-13 14,-12 13,-11 12,-10 11,-9 9,-9 8,-8 7,-7 5,-6 4,-5 3,-5 2,-4 4,-1 6,3 7,7 8,11 9,15 10,19 10,24 10,28 11,32 11,37 11,41 11,45", "24,73 35,77 35,75 36,73 37,71 38,68 39,66 40,64 40,62 41,60 30,56 29,58 29,60 28,62 27,64 26,66 26,69 25,71 24,73", "25,107 43,104 42,102 41,99 40,96 40,93 39,91 38,88 37,86 36,84 22,87 22,90 23,92 23,95 24,97 24,100 25,102 25,105 25,107", "3,54 52,54 52,40 3,40", "24,34 34,39 35,36 36,34 37,32 38,30 39,27 40,25 41,23 41,21 30,16 30,18 29,20 28,22 27,25 26,27 25,30 24,32 24,34", "74,104 92,108 93,106 94,104 95,101 96,99 96,96 97,94 98,92 98,90 80,85 80,87 79,89 78,91 78,94 77,97 76,99 75,101 74,104"],
  ["52,73 69,73 68,69 68,64 67,60 67,56 66,51 66,47 65,42 65,38 64,34 64,29 63,25 62,21 62,18 61,14 61,10 60,7 43,7 44,11 44,14 45,18 46,22 46,26 47,30 47,34 48,38 49,43 49,47 50,52 50,56 51,60 51,65 51,69 52,73", "71,55 80,61 82,60 83,58 84,57 86,56 88,54 89,53 90,52 91,50 82,44 81,45 80,46 78,48 77,49 75,51 74,52 73,54 71,55", "68,30 77,36 79,35 81,33 82,32 84,30 86,29 88,27 89,26 90,25 80,18 79,19 78,20 76,22 75,24 73,25 71,27 69,28 68,30", "54,95 119,95 119,79 54,79", "58,73 103,73 103,58 58,58", "36,49 122,49 122,32 36,32", "52,23 119,23 119,7 52,7", "53,107 70,102 69,99 68,95 66,91 64,87 63,83 61,79 59,76 57,72 55,69 53,66 51,63 49,60 48,61 47,62 46,63 44,64 43,65 41,66 40,67 39,68 37,68 36,69 35,70 34,70 35,73 37,75 39,78 41,81 43,84 45,87 46,90 48,94 49,97 51,100 52,104 53,107", "98,73 115,73 115,72 115,71 115,70 115,69 115,68 115,67 115,66 114,57 114,49 114,42 113,36 113,30 112,25 112,20 111,16 111,12 110,8 110,5 109,3 109,1 108,-1 107,-3 106,-4 105,-5 104,-7 103,-8 102,-8 100,-9 99,-10 97,-10 96,-10 94,-11 92,-11 91,-11 89,-11 86,-11 84,-11 82,-11 80,-11 80,-9 79,-7 79,-5 78,-3 78,-1 77,0 76,2 75,4 77,4 79,4 81,3 82,3 84,3 85,3 86,3 87,3 88,3 89,3 89,4 90,4 91,4 91,5 92,6 93,8 93,9 94,11 94,13 95,16 95,19 96,22 96,27 96,31 97,36 97,42 97,48 98,54 98,62 98,70", "11,92 21,105 23,104 25,103 27,102 29,101 31,100 33,98 35,97 37,96 39,95 41,94 42,93 44,92 33,78 32,79 30,80 29,81 27,83 25,84 23,85 21,87 19,88 17,89 15,90 13,91 11,92", "4,57 14,70 16,69 17,68 19,67 21,66 23,65 25,63 27,62 29,61 31,60 32,59 34,58 35,57 24,43 23,44 22,45 20,47 19,48 17,49 15,50 13,52 11,53 9,54 7,55 6,56 4,57", "7,0 8,2 10,5 11,8 13,11 14,15 16,18 17,22 19,25 20,29 22,33 23,36 24,40 38,30 37,27 36,23 35,20 34,17 32,13 31,10 30,7 28,3 27,0 26,-3 24,-7 23,-10"],
  ["73,33 91,41 93,38 96,34 98,30 101,26 103,22 106,19 108,15 111,11 113,7 115,4 117,0 118,-3 100,-12 98,-9 97,-6 95,-2 93,2 91,6 88,10 86,14 83,18 81,22 78,26 76,30 73,33", "35,104 55,99 53,94 51,89 48,84 46,79 43,74 40,69 37,65 34,61 31,57 27,53 24,49 21,46 20,47 19,48 17,49 16,51 14,52 13,53 11,54 10,56 8,57 6,58 5,59 4,59 7,62 10,65 13,68 16,72 19,75 22,79 25,83 27,87 30,92 32,96 34,100 35,104", "88,105 90,103 91,100 93,97 95,94 97,91 99,88 101,85 103,82 106,80 108,77 110,74 113,72 115,69 117,67 120,64 122,62 121,61 120,60 118,59 117,58 115,56 114,55 113,53 111,52 110,50 109,49 108,48 107,46 105,49 102,52 100,55 97,58 95,61 92,64 90,67 88,71 85,74 83,77 80,81 78,84 76,88 74,91 72,95 70,98", "18,-7 18,-6 17,-4 17,-3 16,-1 16,1 15,2 15,4 14,6 13,8 12,10 12,11 11,12 13,13 14,14 16,15 17,16 18,17 20,18 22,20 23,22 24,23 26,25 27,27 29,29 31,31 33,34 35,37 37,40 39,44 41,47 43,51 45,55 47,58 49,62 51,66 53,70 73,62 70,56 67,51 64,45 60,40 57,35 53,30 49,25 46,20 42,16 38,12 35,8 31,4 31,3 30,3 29,2 28,2 27,1 26,0 24,0 23,-1 22,-2 21,-3 20,-4 19,-5 18,-6 18,-7", "18,-7 18,9 28,15 90,20 90,18 90,15 91,13 91,10 92,8 93,6 93,4 94,2 86,2 80,1 74,0 68,0 63,-1 58,-1 53,-2 49,-2 46,-2 42,-3 39,-3 36,-3 34,-4 32,-4 30,-4 28,-4 26,-5 25,-5 23,-5 22,-5 21,-6 20,-6 19,-6 18,-7"],
  ["43,56 59,56 59,52 58,48 58,44 58,40 57,37 56,34 55,31 54,28 53,25 51,22 49,20 47,18 44,16 41,14 38,12 34,10 34,12 33,14 32,16 30,18 29,19 28,21 26,23 25,24 29,25 32,27 35,29 37,31 38,33 40,36 41,38 41,41 42,44 42,48 42,52 43,56", "63,56 79,56 79,31 79,30 79,29 79,28 79,27 80,27 81,27 82,27 83,28 83,29 83,30 83,31 83,32 83,34 84,36 84,38 85,37 86,36 88,35 90,34 92,34 94,33 96,33 97,32 97,29 96,25 96,23 95,20 94,19 93,17 92,16 90,15 89,14 87,13 85,13 83,13 82,13 81,13 80,13 79,13 78,13 77,13 74,13 72,13 70,14 68,15 67,16 66,17 65,18 64,20 64,22 63,25 63,28 63,31", "29,59 95,59 95,45 29,45", "34,79 91,79 91,65 34,65", "8,102 117,102 117,-12 98,-12 98,85 26,85 26,-12 8,-12", "19,10 105,10 105,-7 19,-7"],
];

// Individual channel letters, built from outlined glyphs so they retain their
// depth and counters at both street and foliage level. Front normal +Z.
export function createParkEntranceSign() {
  const group = new T.Group(), letters=[], posts=[];
  group.name='东大名路 · 北外滩航海公园立体字';
  const pitch=1.11;
  for(const [i,loops] of lettering.entries()) {
    const outline=new T.ShapePath(), offset=(i-3.5)*pitch;
    for(const ring of loops) {
      const points=ring.split(' ').map(s=>s.split(',').map(Number));
      for(const [n,[x,y]] of points.entries()) {
        const xx=offset+x*.0085, yy=.34+y*.0085;
        if(!n)outline.moveTo(xx,yy);else outline.lineTo(xx,yy);
      }
      outline.currentPath.closePath();
    }
    const geometry = new T.ExtrudeGeometry(outline.toShapes(),{depth:.115,bevelEnabled:false});
    geometry.translate(0,0,-.06);letters.push(geometry);
    for(const dx of [.28,.75]){
      const post=new T.BoxGeometry(.035,.32,.035);post.translate(offset+dx,.16,-.018);posts.push(post);
    }
  }
  mount(group,mergeGeometries(letters),metal(0xf0f1f3,.43,.1));
  mount(group,mergeGeometries(posts),metal(0xb9c1c3,.42,.32));
  for(const g of [...letters,...posts])g.dispose();
  return group;
}

// The seed in front of Rainbow Bridge encloses the lift. Rings stop at the
// real doorway so the brushed inset leaves are recessed into the mirror shell.
// +Z faces the garden path, local origin is the centre of the threshold level.
export function createCloudSeed(x,z,base) {
  const group=new T.Group(), pos=[], idx=[];
  group.name='云影园 · 镜面种子与电梯门';
  const profile=new T.SplineCurve([[2.02,0],[2.54,.68],[2.9,1.42],[3.08,2.1],
    [3.13,2.68],[3.09,3.28],[2.92,3.99],[2.6,4.75],[2.15,5.48],[1.53,6.06],[.72,6.47],[.001,6.75]]
    .map(([r,y])=>new T.Vector2(r,y)));
  const cols=81, top=2.68, revealHalf=1.02;
  function surfaceRing(start,end,cutaway) {
    const first=pos.length/3;
    for(let j=start;j<=end;j++){
      const {x:r,y}=profile.getPoint(j/66);
      const opening=cutaway?Math.asin(revealHalf/r):0;
      for(let k=0;k<cols;k++){
        const a=opening+(2*Math.PI-2*opening)*k/(cols-1);
        // Broad, barely perceptible panel undulations carry the reflected skyline.
        const radius=r*(1+.0019*Math.sin(a*12+.13*y)*Math.sin(.98*y));
        pos.push(radius*Math.sin(a),y,radius*Math.cos(a));
        if(k && j>start) {
          const b=first+(j-start)*cols+k;idx.push(b-cols-1,b-cols,b-1,b-1,b-cols,b);
        }
      }
    }
  }
  surfaceRing(0,24,true);surfaceRing(24,66,false);
  const sides=pos.length/3;
  const innerZ=1.57;
  for(let k=0;k<=24;k++) {
    const {x:r,y}=profile.getPoint(k/66), outside=Math.sqrt(r*r-revealHalf*revealHalf);
    for(const sign of [-1,1]) pos.push(sign*revealHalf,y,outside,sign*revealHalf,y,innerZ);
    if(k)for(const j of [0,2]){
      const b=sides+k*4+j;idx.push(b-4,b,b-3,b-3,b,b+1);
    }
  }
  // Shape the lintel to the curved opening at the header height.
  const rTop=profile.getPoint(24/66).x;
  for(let i=0,base=pos.length/3;i<=20;i++){
    const x=-revealHalf+revealHalf*i/10;
    pos.push(x,top,innerZ,x,top,Math.sqrt(rTop*rTop-x*x));
    if(i){const b=base+2*i;idx.push(b-2,b-1,b,b,b-1,b+1);}
  }
  // Weld the lighting normals across the rear meridian and the cut at
  // lintel height. Keep the door jambs sharp and the opening physically clear.
  const shell=surface(pos,idx),norm=shell.attributes.normal;
  const v=new T.Vector3(),w=new T.Vector3();
  for(let j=0;j<=42;j++){
    const a=(j+25)*cols,b=a+cols-1;
    v.fromBufferAttribute(norm,a).add(w.fromBufferAttribute(norm,b)).normalize();
    for(const i of [a,b])norm.setXYZ(i,v.x,v.y,v.z);
  }
  const model={group,setNight(){},release(){}};
  model.surface=reflectiveSurface(model,shell,[x,base+2.78,z],false,{ground:base,hide:group,name:'云影园 · 镜面不锈钢'});
  const frame=metal(0x717b7d,.29,.77), steel=metal(0x9ba1a0,.31,.82);
  const doorway=mount(group,new T.BoxGeometry(2*revealHalf,top,.072),frame);
  doorway.position.set(0,top/2,innerZ-.04);
  for(const s of [-1,1]){
    const leaf=mount(group,new T.BoxGeometry(.771,2.16,.04),steel);
    leaf.position.set(s*.389,1.08,innerZ+.01);
  }
  const button=mount(group,new T.BoxGeometry(.09,.22,.022),metal(0x48504d,.4,.55));
  button.position.set(.9,1.08,innerZ+.016);
  const rim=metal(0x90999c,.27,.35);
  const detail=(w,h,d,x,y,z,mat=rim)=>{
    const obj=mount(group,new T.BoxGeometry(w,h,d),mat);
    obj.position.set(x,y,z);
  };
  const trim=new T.MeshLambertMaterial({color:0x3b4242});
  for(const s of [-1,1]){
    detail(.048,2.29,.094,.79*s,1.145,innerZ+.038);
    detail(.026,2.15,.02,.016*s,1.075,innerZ+.032,trim);
  }
  detail(1.67,.07,.102,0,2.27,innerZ+.04);
  detail(.36,.132,.046,0,2.446,innerZ+.029,trim);
  const indicator=new T.MeshBasicMaterial({color:0xf5d385});
  detail(.016,.069,.014,0,2.45,innerZ+.06,indicator);
  detail(.046,.041,.013,.9,1.12,innerZ+.032,indicator);
  detail(1.68,.043,.29,0,.023,innerZ+.096);
  detail(1.76,.028,.124,0,2.65,innerZ+.52,indicator);
  const apply=model.setNight;
  model.setNight=value=>{
    apply(value);
    indicator.color.setScalar(value?2.12:.84);
    steel.emissive.setHex(value?0x403b33:0x171818);
    frame.emissive.setHex(value?0x292720:0x111314);
  };
  return model;
}
