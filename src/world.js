import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { journeyPoint, JOURNEY_STOPS } from './shapes.js';

const BG = 0x060914;

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const VERT = /* glsl */ `
uniform float uMix; uniform float uTime; uniform float uFlow; uniform float uSize; uniform float uPR;
uniform vec3 uMouse; uniform float uMouseOn; uniform float uPulse;
uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uColC; uniform float uDim;
uniform float uAlt; uniform mat3 uAltRot;
uniform vec3 uShockPos; uniform float uShockT; uniform float uShockAmp;
uniform float uHold; uniform float uAudio;
uniform float uJOn; uniform float uJY; uniform vec3 uJStop;
attribute vec3 aFrom; attribute vec3 aTo; attribute vec3 aAlt; attribute vec4 aRand;
varying vec3 vColor; varying float vAlpha;
${NOISE}
void main(){
  float t = clamp((uMix - aRand.x * 0.3) / 0.7, 0., 1.);
  t = t * t * (3. - 2. * t);
  vec3 p = mix(aFrom, aTo, t);
  vec3 base = p;
  float mid = sin(t * 3.14159265);

  // hover shape, staggered so it assembles like a print head
  float ta = clamp((uAlt - aRand.w * 0.35) / 0.65, 0., 1.);
  ta = ta * ta * (3. - 2. * ta);
  p = mix(p, uAltRot * aAlt, ta);
  float amid = sin(ta * 3.14159265);

  float tt = uTime * 0.18;
  vec3 q = p * 0.55 + vec3(tt, tt * 0.7, -tt);
  vec3 flow = vec3(snoise(q), snoise(q + 17.3), snoise(q - 9.1));
  p += flow * (0.045 + mid * 1.1 + amid * 0.6 + uPulse * 0.25) * uFlow;

  // sound: radial ripple
  float rl = length(p);
  p += normalize(p + 1e-4) * sin(rl * 7. - uTime * 18. + aRand.x * 2.) * uAudio * 0.22;

  // hold: everything falls into a spinning well at the pointer
  vec3 toW = p - uMouse;
  float ang = uHold * (2.5 + 3.0 / (0.6 + length(toW)));
  float c = cos(ang), s = sin(ang);
  vec3 sw = vec3(toW.x * c - toW.y * s, toW.x * s + toW.y * c, toW.z);
  float pull = uHold * (0.55 + 0.4 * aRand.y);
  p = mix(p, uMouse + sw * (0.06 + 0.12 * aRand.z), pull);

  // release: a shockwave ring
  vec3 ds = p - uShockPos;
  float dsl = length(ds);
  float ring = exp(-pow((dsl - uShockT * 7.0) * 1.6, 2.)) * exp(-uShockT * 1.4);
  p += normalize(ds + 1e-4) * ring * uShockAmp * (0.6 + aRand.y);

  // pointer pushes particles away
  vec3 d = p - uMouse;
  float dist = length(d);
  p += normalize(d + 1e-4) * smoothstep(1.3, 0.0, dist) * 0.75 * uMouseOn * (1. - uHold);

  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float spark = step(0.965, aRand.w);
  gl_PointSize = uSize * (0.45 + aRand.y * 0.9 + spark * 0.8 + ring * 1.5) * uPR / -mv.z;
  vec3 col = mix(uColA, uColB, aRand.z);
  col = mix(col, uColC, max(spark, ta * step(0.82, aRand.z)));
  col += (mid + ring * 2. + uAudio) * 0.35 * uColB;
  // journey: the road ahead stays dim, the road behind is lit, the current stop glows
  float ahead = smoothstep(uJY - 0.12, uJY + 0.4, base.y);
  vec3 dj = base - uJStop;
  float nearStop = exp(-dot(dj, dj) * 7.) * uJOn;
  col = mix(col, uColC, nearStop * 0.85);
  gl_PointSize *= 1. + nearStop * 0.9;
  vColor = col;
  vAlpha = (0.22 + 0.3 * aRand.y + mid * 0.15 + ta * 0.12 + ring * 0.6 + uHold * 0.15 + nearStop * 0.35) * uDim;
  vAlpha *= mix(1., 1. - ahead * 0.8, uJOn);
}`;

const FRAG = /* glsl */ `
varying vec3 vColor; varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  gl_FragColor = vec4(vColor, a * vAlpha);
}`;

// Chromatic aberration, grain and vignette in one pass.
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAberration: { value: 0.0015 }, uGrain: { value: 0.035 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uAberration; uniform float uGrain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 off = c * r2 * uAberration * 40.;
      vec4 col = texture2D(tDiffuse, vUv);
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.b = texture2D(tDiffuse, vUv - off).b;
      col.rgb *= 1. - r2 * 0.9;
      col.rgb += (hash(vUv * 900.) - 0.5) * uGrain;
      gl_FragColor = col;
    }`,
};

// A floor of dots that runs to the horizon and slides as you scroll.
const FLOOR_VERT = /* glsl */ `
uniform float uTime; uniform float uTravel; uniform float uPR;
attribute vec2 aGrid;
varying float vFade; varying float vScan;
void main(){
  vec3 p = vec3(aGrid.x, 0., mod(aGrid.y + uTravel, 40.) - 34.);
  float r = length(p.xz - vec2(0., -6.));
  float wave = sin(r * 1.2 - uTime * 1.6) * 0.08;
  p.y += wave;
  vScan = smoothstep(0.6, 0.0, abs(r - mod(uTime * 4.5, 40.)));
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (2.0 + vScan * 2.5) * uPR * 20. / -mv.z;
  vFade = smoothstep(-34., -18., p.z) * smoothstep(6., -2., p.z);
}`;
const FLOOR_FRAG = /* glsl */ `
uniform vec3 uCol; uniform vec3 uHot;
varying float vFade; varying float vScan;
void main(){
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(mix(uCol, uHot, vScan), (0.3 + vScan * 0.6) * vFade);
}`;

export function createWorld(canvas, { shapes, reducedMotion = false }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  const small = Math.min(innerWidth, innerHeight) < 700;
  const pr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  renderer.setPixelRatio(pr);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const N = shapes[0].length / 3;

  // ---- particles ----
  const geo = new THREE.BufferGeometry();
  const from = new Float32Array(shapes[0]);
  const to = new Float32Array(shapes[1]);
  const alt = new Float32Array(N * 3);
  const rnd = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) rnd[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aFrom', new THREE.BufferAttribute(from, 3));
  geo.setAttribute('aTo', new THREE.BufferAttribute(to, 3));
  geo.setAttribute('aAlt', new THREE.BufferAttribute(alt, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);

  const uniforms = {
    uMix: { value: 0 }, uTime: { value: 0 }, uFlow: { value: reducedMotion ? 0 : 1 },
    uSize: { value: small ? 15 : 17 }, uPR: { value: pr },
    uMouse: { value: new THREE.Vector3(99, 99, 99) }, uMouseOn: { value: 0 }, uPulse: { value: 0 },
    uColA: { value: new THREE.Color(0x4f9fff) }, uDim: { value: small ? 1.9 : 1.2 },
    uColB: { value: new THREE.Color(0xe6eeff) },
    uColC: { value: new THREE.Color(0xff6b3d) },
    uAlt: { value: 0 }, uAltRot: { value: new THREE.Matrix3() },
    uShockPos: { value: new THREE.Vector3() }, uShockT: { value: 99 }, uShockAmp: { value: 0 },
    uHold: { value: 0 }, uAudio: { value: 0 },
    uJOn: { value: 0 }, uJY: { value: -9 }, uJStop: { value: new THREE.Vector3(0, -9, 0) },
  };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  const rig = new THREE.Group();   // moves between layout positions
  const spin = new THREE.Group();  // slow rotation, drag to spin
  rig.add(spin);
  spin.add(points);
  scene.add(rig);

  // ---- journey traveller: a hot point that rides the route ----
  const traveller = new THREE.Group();
  const tCore = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffd2bf, transparent: true }));
  const tHalo = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), new THREE.MeshBasicMaterial({ color: 0xff6b3d, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
  traveller.add(tCore, tHalo);
  traveller.visible = false;
  spin.add(traveller);
  const jp = [0, 0, 0];
  let jOnTarget = 0, jU = 0, jUTarget = 0, jStop = 0;
  const jStopTarget = new THREE.Vector3(0, -9, 0);

  // ---- orbit rings ----
  const ringMat = new THREE.LineBasicMaterial({ color: 0x4a6fa8, transparent: true, opacity: 0.28 });
  const rings = [];
  [[3.4, 1.15, 0.2], [4.1, 1.45, -0.5], [4.9, 1.3, 0.9]].forEach(([r, rx, rz], k) => {
    const pts = [];
    for (let i = 0; i <= 220; i++) {
      const t = (i / 220) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(t) * r, Math.sin(t) * r, 0));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), k === 1 ? ringMat.clone() : ringMat);
    if (k === 1) { line.material.color.set(0xff6b3d); line.material.opacity = 0.18; }
    line.userData.op = line.material.opacity;
    line.rotation.set(rx, 0, rz);
    // a bead that travels each ring
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: k === 1 ? 0xff6b3d : 0xbfe3ff }));
    bead.userData = { r, speed: 0.25 + k * 0.12, phase: k * 2 };
    line.add(bead);
    rings.push(line);
    rig.add(line);
  });

  // ---- stars ----
  const starN = small ? 700 : 1500;
  const starPos = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const r = 18 + Math.random() * 30;
    const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1);
    starPos.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph) - 10], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9db4d8, size: 0.08, transparent: true, opacity: 0.6, depthWrite: false }));
  scene.add(stars);

  // ---- floor ----
  const gx = small ? 36 : 60, gz = small ? 50 : 80;
  const grid = new Float32Array(gx * gz * 2);
  for (let i = 0; i < gx; i++) for (let j = 0; j < gz; j++) grid.set([(i - gx / 2) * (small ? 1.1 : 0.9), (j / gz) * 40], (i * gz + j) * 2);
  const floorGeo = new THREE.BufferGeometry();
  floorGeo.setAttribute('aGrid', new THREE.BufferAttribute(grid, 2));
  floorGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(gx * gz * 3), 3));
  const floorU = { uTime: { value: 0 }, uTravel: { value: 0 }, uPR: { value: pr }, uCol: { value: new THREE.Color(0x3f6fb5) }, uHot: { value: new THREE.Color(0xff6b3d) } };
  const floor = new THREE.Points(floorGeo, new THREE.ShaderMaterial({ uniforms: floorU, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  floor.frustumCulled = false;
  floor.position.y = -4.2;
  scene.add(floor);

  // ---- post ----
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), small ? 0.55 : 0.7, 0.45, 0.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass(FinishShader);
  composer.addPass(finish);

  // ---- state ----
  let w = 1, h = 1;
  let segment = -1;
  let mixTarget = 1, mix = 1;
  let intro = reducedMotion ? 1 : 0;
  let layoutTarget = { x: 0, y: 0, s: 1 };
  let altTarget = 0;
  let holdTarget = 0;
  let spinVel = 0.07;
  let audioLevel = 0;
  let travel = 0;
  const pointer = new THREE.Vector2(0, 0);
  const ptrSmooth = new THREE.Vector2(0, 0);
  let pointerActive = false;
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const tmp = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const fps = { frames: 0, t: 0, value: 60 };

  const setSegment = (i) => {
    if (i === segment) return;
    segment = i;
    from.set(shapes[i]);
    to.set(shapes[Math.min(i + 1, shapes.length - 1)]);
    geo.attributes.aFrom.needsUpdate = true;
    geo.attributes.aTo.needsUpdate = true;
  };

  // Screen point to the particles' own space, on a plane through the object.
  const toLocal = (ndc, out) => {
    raycaster.setFromCamera(ndc, camera);
    rig.updateMatrixWorld();
    plane.normal.set(0, 0, 1);
    plane.constant = -rig.getWorldPosition(tmp).z;
    if (!raycaster.ray.intersectPlane(plane, out)) return false;
    inv.copy(points.matrixWorld).invert();
    out.applyMatrix4(inv);
    return true;
  };

  const resize = () => {
    w = innerWidth; h = innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    camera.position.z = w < h ? 12.5 : 9;
    camera.updateProjectionMatrix();
  };

  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => {
    pointer.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1);
    pointerActive = e.pointerType !== 'touch' || holdTarget > 0;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointerActive = false; });

  let raf = 0, last = performance.now(), running = false, introStart = 0;
  const clock = { t: 0 };

  function frame(now) {
    raf = 0;
    const real = (now - last) / 1000;
    const dt = Math.min(0.05, real);
    last = now;
    clock.t += dt;
    uniforms.uTime.value = clock.t;
    floorU.uTime.value = clock.t;
    finish.uniforms.uTime.value = clock.t;
    fps.frames++; fps.t += real;
    if (fps.t > 0.5) { fps.value = Math.round(fps.frames / fps.t); fps.frames = 0; fps.t = 0; }

    if (intro < 1 && introStart) intro = Math.min(1, (now - introStart) / 2200);
    if (intro < 1) {
      uniforms.uMix.value = intro;
    } else {
      mix += (mixTarget - mix) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6));
      const i = Math.min(Math.floor(mix), shapes.length - 2);
      setSegment(i);
      uniforms.uMix.value = mix - i;
    }

    const k3 = 1 - Math.exp(-dt * 3);
    // journey state
    const kj = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
    uniforms.uJOn.value += (jOnTarget - uniforms.uJOn.value) * kj;
    const jOn = uniforms.uJOn.value;
    jU += (jUTarget - jU) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 5));
    journeyPoint(jU, jp);
    uniforms.uJY.value = jOn > 0.01 ? jp[1] : -9;
    uniforms.uJStop.value.lerp(jStopTarget, kj);
    traveller.visible = jOn > 0.03;
    traveller.position.set(jp[0], jp[1], jp[2]);
    tCore.material.opacity = jOn;
    tHalo.material.opacity = 0.3 * jOn * (0.8 + 0.2 * Math.sin(clock.t * 5));
    tHalo.scale.setScalar(1 + 0.25 * Math.sin(clock.t * 3));
    rings.forEach((r) => { r.material.opacity = r.userData.op * (1 - jOn * 0.8); });
    // keep the traveller near the same height on screen while the route scrolls past
    const ty = layoutTarget.y - jp[1] * layoutTarget.s * 0.6 * jOn;
    rig.position.x += (layoutTarget.x - rig.position.x) * k3;
    rig.position.y += (ty - rig.position.y) * k3;
    rig.scale.setScalar(rig.scale.x + (layoutTarget.s - rig.scale.x) * k3);

    ptrSmooth.lerp(pointer, 1 - Math.exp(-dt * 4));
    if (!reducedMotion) {
      // slow down while a hover shape is showing, so it stays readable
      const baseSpin = 0.07 * (1 - uniforms.uAlt.value) * (1 - jOn);
      spinVel += (baseSpin - spinVel) * (1 - Math.exp(-dt * 1.2));
      spin.rotation.y += dt * spinVel;
      if (jOn > 0.01) {
        // face the route and sway gently, so the path reads as a path
        const TAU = Math.PI * 2;
        const home = Math.round(spin.rotation.y / TAU) * TAU + Math.sin(clock.t * 0.35) * 0.32;
        spin.rotation.y += (home - spin.rotation.y) * (1 - Math.exp(-dt * 2.5)) * jOn;
      }
      rig.rotation.x = -ptrSmooth.y * 0.18;
      rig.rotation.y = ptrSmooth.x * 0.25;
      rings.forEach((r, k) => {
        r.rotation.z += dt * [0.05, -0.035, 0.02][k];
        const b = r.children[0], u = b.userData;
        const a = clock.t * u.speed + u.phase;
        b.position.set(Math.cos(a) * u.r, Math.sin(a) * u.r, 0);
      });
      stars.rotation.y += dt * 0.004;
      uniforms.uPulse.value *= Math.exp(-dt * 2.5);
      uniforms.uShockT.value += dt;
      travel += dt * 0.6;
    }
    floorU.uTravel.value = travel + mixTarget * 6;

    const ka = 1 - Math.exp(-dt * 3.2);
    uniforms.uAlt.value += (altTarget - uniforms.uAlt.value) * (reducedMotion ? 1 : ka);
    uniforms.uAltRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationY(-spin.rotation.y));
    uniforms.uHold.value += (holdTarget - uniforms.uHold.value) * (1 - Math.exp(-dt * (holdTarget ? 2.2 : 9)));
    audioLevel *= Math.exp(-dt * 2.2);
    uniforms.uAudio.value = audioLevel;

    if ((pointerActive || holdTarget) && !reducedMotion) {
      points.updateMatrixWorld();
      if (toLocal(pointer, tmp)) uniforms.uMouse.value.copy(tmp);
      uniforms.uMouseOn.value += (1 - uniforms.uMouseOn.value) * 0.1;
    } else {
      uniforms.uMouseOn.value *= 0.92;
    }

    composer.render(dt);
    if (running && !reducedMotion) raf = requestAnimationFrame(frame);
  }

  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); raf = 0; }
    else if (!reducedMotion) { running = true; last = performance.now(); kick(); } else kick();
  });

  from.set(shapes[0]);
  to.set(shapes[1]);
  segment = 0;
  resize();

  return {
    start() {
      introStart = performance.now();
      running = !reducedMotion;
      last = performance.now();
      kick();
    },
    setProgress(p) { mixTarget = p + 1; if (reducedMotion) kick(); },
    setJourney(on, u, stop) {
      jOnTarget = on; jUTarget = u;
      if (stop !== jStop || on) { jStop = stop; const s = JOURNEY_STOPS[Math.max(0, Math.min(JOURNEY_STOPS.length - 1, stop))]; jStopTarget.set(s[0], s[1], s[2]); }
      if (reducedMotion) kick();
    },
    setLayout(l) { layoutTarget = l; if (reducedMotion) { rig.position.set(l.x, l.y, 0); rig.scale.setScalar(l.s); kick(); } },
    // show a hover shape (positions in rig space), or null to let it go
    showAlt(positions) {
      if (positions) {
        alt.set(positions);
        geo.attributes.aAlt.needsUpdate = true;
        altTarget = 1;
      } else altTarget = 0;
      kick();
    },
    hold(on, x, y) {
      if (x !== undefined) pointer.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
      if (on) { holdTarget = 1; pointerActive = true; }
      else if (holdTarget) { holdTarget = 0; this.shock(); }
      kick();
    },
    shock(x, y) {
      if (x !== undefined) pointer.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
      points.updateMatrixWorld();
      if (toLocal(pointer, tmp)) uniforms.uShockPos.value.copy(tmp);
      uniforms.uShockT.value = 0;
      uniforms.uShockAmp.value = 1.4;
      uniforms.uPulse.value = 1;
      kick();
    },
    spinBy(v) { spinVel += v; },
    audio(level) { audioLevel = Math.max(audioLevel, level); },
    stats() {
      return { fps: fps.value, particles: N, morph: uniforms.uMix.value, alt: uniforms.uAlt.value, hold: uniforms.uHold.value };
    },
    resize: () => { resize(); kick(); },
  };
}
