import * as T from 'three';

// The night textures already contain the reflected street light. Day surfaces
// receive sun and shadows through the ordinary diffuse material.
export function unlitAtNight(material, night) {
  const enabled = {value: night};
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bakedAtNight = enabled;
    shader.fragmentShader = 'uniform bool bakedAtNight;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>',
        'if (bakedAtNight) outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>');
  };
  material.userData.setNight = (value) => { enabled.value = value; };
  return material;
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function surface(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
function texture(c, repeat = true) {
  const m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  if (repeat) m.wrapS = m.wrapT = T.RepeatWrapping;
  m.anisotropy = 4;
  return m;
}
export function foliage() {
  const c = surface(256),
    x = c.getContext('2d'),
    rand = random(5971);
  const clusters = [];
  for (let i = 0; i < 39; i++) {
    const a = rand() * Math.PI * 2,
      r = Math.sqrt(rand());
    clusters.push([
      128 + Math.cos(a) * r * 84,
      118 + Math.sin(a) * r * 78,
      19 + rand() * 23,
    ]);
  }
  x.strokeStyle = '#394245';
  x.lineCap = 'round';
  for (const [a, b] of clusters) {
    x.lineWidth = 2 + rand() * 3;
    x.beginPath();
    x.moveTo(126, 221);
    x.quadraticCurveTo(128 + (a - 128) * 0.32, b + 56, a, b);
    x.stroke();
  }
  clusters.sort((a, b) => b[1] - a[1]);
  for (const [a, b, r] of clusters) {
    for (let i = 0; i < 125; i++) {
      const th = rand() * Math.PI * 2,
        rr = Math.sqrt(rand()) * r,
        lx = a + Math.cos(th) * rr,
        ly = b + Math.sin(th) * rr * 0.83;
      const glow = Math.max(
        0,
        (1 - ly / 255) * 0.41 + (1 - lx / 255) * 0.15 + rand() * 0.33,
      );
      x.fillStyle =
        'rgb(' +
        Math.round(13 + glow * 53) +
        ',' +
        Math.round(26 + glow * 64) +
        ',' +
        Math.round(29 + glow * 43) +
        ')';
      x.beginPath();
      x.ellipse(
        lx,
        ly,
        1.3 + rand() * 3.1,
        1 + rand() * 2.8,
        th,
        0,
        Math.PI * 2,
      );
      x.fill();
    }
  }
  return texture(c, false);
}
