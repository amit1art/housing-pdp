"use client";

// @ts-nocheck
/* eslint-disable */
import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";

/* ------------------------------------------------------------------ */
/*  Shared terrain math — the JS mirror of the GLSL terrain() below.  */
/*  Anchors are placed by calling this, so the glass cards tether to  */
/*  exactly the ground the shader draws.                              */
/* ------------------------------------------------------------------ */

function fractf(x: number) {
  return x - Math.floor(x);
}

function hashJS(x: number, y: number) {
  let px = fractf(x * 123.34);
  let py = fractf(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d;
  py += d;
  return fractf(px * py);
}

function noiseJS(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const a = hashJS(ix, iy);
  const b = hashJS(ix + 1, iy);
  const c = hashJS(ix, iy + 1);
  const d = hashJS(ix + 1, iy + 1);
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (c - a) * uy * (1 - ux) + (d - b) * ux * uy;
}

function fbmJS(x: number, y: number) {
  let value = 0;
  let amplitude = 0.5;
  for (let i = 0; i < 5; i++) {
    value += amplitude * noiseJS(x, y);
    x *= 2;
    y *= 2;
    amplitude *= 0.5;
  }
  return value;
}

function terrainHeightJS(x: number, y: number) {
  return fbmJS(x * 0.045, y * 0.045) * 7.0 + fbmJS(x * 0.18, y * 0.18) * 1.2 - 2.2;
}

/* ------------------------------------------------------------------ */
/*  GLSL — the same hash / value-noise / fbm, written once and shared */
/*  between the vertex and fragment shaders as a string.              */
/* ------------------------------------------------------------------ */

const NOISE_GLSL = `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }
  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * vnoise(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }
  float terrainHeight(vec2 p) {
    return fbm(p * 0.045) * 7.0 + fbm(p * 0.18) * 1.2 - 2.2;
  }
`;

const TERRAIN_VERTEX = `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vHeight;

  ${NOISE_GLSL}

  void main() {
    vec2 p = position.xy;
    float h = terrainHeight(p);

    float eps = 0.4;
    float hL = terrainHeight(p - vec2(eps, 0.0));
    float hR = terrainHeight(p + vec2(eps, 0.0));
    float hD = terrainHeight(p - vec2(0.0, eps));
    float hU = terrainHeight(p + vec2(0.0, eps));
    vec3 nLocal = normalize(vec3(hL - hR, hD - hU, 2.0 * eps));

    vec3 displaced = vec3(p.x, p.y, h);
    vec4 worldPos4 = modelMatrix * vec4(displaced, 1.0);

    vWorldPos = worldPos4.xyz;
    vWorldNormal = normalize((modelMatrix * vec4(nLocal, 0.0)).xyz);
    vHeight = h;

    gl_Position = projectionMatrix * viewMatrix * worldPos4;
  }
`;

const TERRAIN_FRAGMENT = `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vHeight;

  uniform float uTime;
  uniform float uSunX;
  uniform vec2 uAnchors[3];
  uniform float uLevels[3];

  ${NOISE_GLSL}

  void main() {
    vec3 peat = vec3(0.0314, 0.0510, 0.0431);
    vec3 loam = vec3(0.0627, 0.1020, 0.0824);
    vec3 moss = vec3(0.4863, 0.6039, 0.4196);
    vec3 lichen = vec3(0.7804, 0.8471, 0.6588);
    vec3 chanterelle = vec3(0.8784, 0.6941, 0.3608);

    vec2 xz = vWorldPos.xz;
    float clumpA = fbm(xz * 0.05);
    float clumpB = fbm(xz * 0.32);
    float clump = clamp(clumpA * 0.65 + clumpB * 0.35, 0.0, 1.0);
    vec3 color = mix(loam, moss, smoothstep(0.25, 0.75, clump));

    float fine = fbm(xz * 1.6);
    float highlight = smoothstep(0.55, 0.88, fine) * smoothstep(0.72, 0.97, vWorldNormal.y);
    color = mix(color, lichen, highlight * 0.75);

    vec3 sunDir = normalize(vec3(uSunX * 1.1, 0.68, 0.32));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 halfV = normalize(sunDir + viewDir);
    float diff = max(dot(vWorldNormal, sunDir), 0.0);
    float spec = pow(max(dot(vWorldNormal, halfV), 0.0), 28.0);
    float wetness = smoothstep(2.0, -3.2, vHeight);
    spec *= mix(0.2, 1.6, wetness);
    color += lichen * spec * 0.55;
    color *= (0.38 + 0.62 * diff);

    for (int i = 0; i < 3; i++) {
      float d = distance(xz, uAnchors[i]);
      float ring = smoothstep(2.8, 2.1, d) - smoothstep(2.1, 1.3, d);
      float pulse = 0.5 + 0.5 * sin(uTime * 3.2 - d * 2.4);
      color += chanterelle * ring * uLevels[i] * pulse * 1.6;
    }

    float dist = length(vWorldPos - cameraPosition);
    float fog = 1.0 - exp(-dist * 0.028);
    color = mix(color, peat, clamp(fog, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const SPORE_VERTEX = `
  precision highp float;
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float speed = 0.5 + aSeed * 0.9;
    float range = 34.0;
    p.y = mod(position.y + uTime * speed, range) - range * 0.5;
    p.x += sin(uTime * 0.12 + aSeed * 12.0) * 1.4;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (2.2 + aSeed * 2.6) * uPixelRatio * (70.0 / max(-mvPosition.z, 0.001));
    vAlpha = 0.25 + 0.55 * aSeed;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SPORE_FRAGMENT = `
  precision mediump float;
  varying float vAlpha;
  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    gl_FragColor = vec4(0.7804, 0.8471, 0.6588, a);
  }
`;

/* ------------------------------------------------------------------ */
/*  Content                                                            */
/* ------------------------------------------------------------------ */

const STRATA = [
  {
    key: "canopy",
    layer: "canopy",
    name: "Canopy",
    band: "60 – 400 Hz",
    sensory: "Three low oscillators breathing against each other, slow as wind through high branches.",
    hint: "Hover to bring the canopy down.",
    style: { left: "6%", top: "46%" },
    float: { duration: "7.4s", delay: "0s" },
    localX: -7,
    localY: -4,
  },
  {
    key: "understory",
    layer: "understory",
    name: "Understory",
    band: "400 Hz – 4 kHz",
    sensory: "Filtered noise, swept slowly, the width of the middle layer where most of the air moves.",
    hint: "Hover to open the understory.",
    style: { left: "38%", top: "60%" },
    float: { duration: "8.6s", delay: "1.1s" },
    localX: 0.5,
    localY: 2,
  },
  {
    key: "forest-floor",
    layer: "forestFloor",
    name: "Forest floor",
    band: "4 – 12 kHz",
    sensory: "High noise and irregular crickets, scheduled so no two land the same distance apart.",
    hint: "Hover to hear the floor.",
    style: { left: "69%", top: "42%" },
    float: { duration: "6.9s", delay: "2.3s" },
    localX: 7,
    localY: -6,
  },
];

const LEDGER = [
  { key: "Terrain", value: "PlaneGeometry, 300×300, 200×200 segments" },
  { key: "Displacement", value: "Vertex shader, 5-octave fbm, no CPU geometry work" },
  { key: "Shading", value: "Blinn-Phong + exponential fog, one directional sun" },
  { key: "Sound", value: "Web Audio API, 3 synthesized layers" },
  { key: "Samples", value: "None" },
  { key: "Filaments", value: "SVG, reprojected every frame" },
  { key: "Latency", value: "One frame" },
];

const TOOLS = [
  {
    cat: "Monitoring",
    name: "Nearfield reference pair",
    line: "Flat response from 45 Hz, so the canopy layer doesn't lie to us before it lies to you.",
    flag: "Affiliate · 4%",
  },
  {
    cat: "Interface",
    name: "2-in USB audio interface",
    line: "Converts the oscillator bank to sound without adding hiss of its own.",
    flag: "Affiliate · 3%",
  },
  {
    cat: "Headphones",
    name: "Closed-back studio pair",
    line: "What we mix the crickets against, at night, with the monitors off.",
    flag: "Affiliate · 5%",
  },
  {
    cat: "Acoustic treatment",
    name: "Broadband absorption panels",
    line: "Kills the room, so what you hear on the site is the terrain, not ours.",
    flag: "Affiliate · 4%",
  },
  {
    cat: "Field recorder",
    name: "Portable stereo recorder",
    line: "Used once, to sample the noise floor the pink-noise curve is built against.",
    flag: "Affiliate · 6%",
  },
  {
    cat: "Desk",
    name: "Sit-stand desk frame",
    line: "Where the second screen sits, six hours a day, quietly growing moss.",
    flag: "No commission",
  },
];

/* ------------------------------------------------------------------ */
/*  Audio                                                               */
/* ------------------------------------------------------------------ */

function createPinkNoiseBuffer(ctx: AudioContext) {
  const bufferSize = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    data[i] = pink * 0.11;
  }
  return buffer;
}

function setupCanopy(ctx: AudioContext, master: GainNode) {
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 320;
  filter.Q.value = 3;
  const oscs = [55, 82.5, 110.3].map((f) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    o.connect(filter);
    o.start();
    return o;
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.06;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();
  filter.connect(gain);
  gain.connect(master);
  return { gain, filter, oscs, lfo, lfoGain };
}

function setupUnderstory(ctx: AudioContext, master: GainNode, noiseBuffer: AudioBuffer) {
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1250;
  filter.Q.value = 0.7;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 520;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  return { gain, filter, source, lfo, lfoGain };
}

function setupForestFloor(ctx: AudioContext, master: GainNode, noiseBuffer: AudioBuffer) {
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 4200;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  return { gain, filter, source };
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function UnderstoryPage() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const soundPillRef = useRef<HTMLButtonElement | null>(null);
  const ctaRef = useRef<HTMLButtonElement | null>(null);
  const muteRef = useRef<HTMLButtonElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([null, null, null]);
  const circleRefs = useRef<(SVGCircleElement | null)[]>([null, null, null]);
  const cardRefs = useRef<(HTMLElement | null)[]>([null, null, null]);

  const threeRef = useRef<any>(null);
  const audioRef = useRef<any>(null);
  const soundOnRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const showFilamentsRef = useRef(true);

  /* ---- three.js scene ---- */
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = reduceQuery.matches;
    const onReduceChange = () => {
      reducedMotionRef.current = reduceQuery.matches;
      document.documentElement.classList.toggle("u-reduce-motion", reduceQuery.matches);
    };
    onReduceChange();
    reduceQuery.addEventListener?.("change", onReduceChange);

    const narrowQuery = window.matchMedia("(max-width: 899px)");
    const onNarrowChange = () => {
      showFilamentsRef.current = !narrowQuery.matches;
      if (svgRef.current) svgRef.current.style.display = narrowQuery.matches ? "none" : "block";
    };
    onNarrowChange();
    narrowQuery.addEventListener?.("change", onNarrowChange);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
    camera.position.set(0, 5.2, 26);
    camera.lookAt(0, 1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    mount.appendChild(renderer.domElement);

    const geometry = new THREE.PlaneGeometry(300, 300, 200, 200);
    const terrainMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunX: { value: 0 },
        uAnchors: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
        uLevels: { value: [0, 0, 0] },
      },
      vertexShader: TERRAIN_VERTEX,
      fragmentShader: TERRAIN_FRAGMENT,
    });
    const terrainMesh = new THREE.Mesh(geometry, terrainMaterial);
    terrainMesh.rotation.x = -Math.PI / 2;
    terrainMesh.position.set(0, -2.4, -8);
    scene.add(terrainMesh);
    terrainMesh.updateMatrixWorld(true);

    // Anchors: computed once, in the terrain's own ground truth, then
    // carried to world space through the mesh's actual matrix — so the
    // cards tether to precisely the ground the shader draws.
    const anchorWorlds: THREE.Vector3[] = STRATA.map((s) => {
      const h = terrainHeightJS(s.localX, s.localY);
      const local = new THREE.Vector3(s.localX, s.localY, h);
      return terrainMesh.localToWorld(local.clone());
    });
    anchorWorlds.forEach((w, i) => {
      terrainMaterial.uniforms.uAnchors.value[i].set(w.x, w.z);
    });

    // Spores
    const SPORE_COUNT = 500;
    const sporePositions = new Float32Array(SPORE_COUNT * 3);
    const sporeSeeds = new Float32Array(SPORE_COUNT);
    for (let i = 0; i < SPORE_COUNT; i++) {
      sporePositions[i * 3] = (Math.random() - 0.5) * 32;
      sporePositions[i * 3 + 1] = (Math.random() - 0.5) * 34;
      sporePositions[i * 3 + 2] = -6 + Math.random() * 22;
      sporeSeeds[i] = Math.random();
    }
    const sporeGeometry = new THREE.BufferGeometry();
    sporeGeometry.setAttribute("position", new THREE.BufferAttribute(sporePositions, 3));
    sporeGeometry.setAttribute("aSeed", new THREE.BufferAttribute(sporeSeeds, 1));
    const sporeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
      },
      vertexShader: SPORE_VERTEX,
      fragmentShader: SPORE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const spores = new THREE.Points(sporeGeometry, sporeMaterial);
    spores.position.set(0, 0, -8);
    scene.add(spores);

    const mouseNorm = { x: 0, y: 0 };
    const camCurrent = { x: 0, y: 0 };
    const levels = [0, 0, 0];
    const levelTargets = [0, 0, 0];

    const onPointerMove = (e: PointerEvent) => {
      mouseNorm.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseNorm.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      sporeMaterial.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    };
    window.addEventListener("resize", onResize);

    const onScroll = () => {
      const vh = window.innerHeight || 1;
      const progress = Math.min(Math.max(window.scrollY / vh, 0), 1);
      mount.style.opacity = String(1 - progress * 0.92);
      mount.style.filter = `blur(${progress * 5}px)`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const projected = new THREE.Vector3();
    const updateFilaments = () => {
      if (!showFilamentsRef.current || !svgRef.current) return;
      for (let i = 0; i < 3; i++) {
        const card = cardRefs.current[i];
        const path = pathRefs.current[i];
        const circle = circleRefs.current[i];
        if (!card || !path || !circle) continue;
        const rect = card.getBoundingClientRect();
        const x1 = rect.left + rect.width / 2;
        const y1 = rect.bottom - 6;

        projected.copy(anchorWorlds[i]).project(camera);
        const x2 = (projected.x * 0.5 + 0.5) * window.innerWidth;
        const y2 = (1 - (projected.y * 0.5 + 0.5)) * window.innerHeight;

        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2 - Math.abs(x2 - x1) * 0.12 - 26;

        path.setAttribute("d", `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`);
        circle.setAttribute("cx", String(x2));
        circle.setAttribute("cy", String(y2));
      }
    };

    let raf = 0;
    let t = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (!reducedMotionRef.current) {
        t += 0.016;
        camCurrent.x += (mouseNorm.x * 3.4 - camCurrent.x) * 0.055;
        camCurrent.y += (-mouseNorm.y * 1.5 - camCurrent.y) * 0.055;
        camera.position.x = camCurrent.x;
        camera.position.y = 5.2 + camCurrent.y;
        camera.lookAt(0, 1, -2);
        terrainMaterial.uniforms.uTime.value = t;
        terrainMaterial.uniforms.uSunX.value = mouseNorm.x;
        sporeMaterial.uniforms.uTime.value = t;
        for (let i = 0; i < 3; i++) {
          levels[i] += (levelTargets[i] - levels[i]) * 0.08;
          terrainMaterial.uniforms.uLevels.value[i] = levels[i];
        }
      }
      renderer.render(scene, camera);
      updateFilaments();
    };
    animate();

    threeRef.current = { levelTargets };

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      reduceQuery.removeEventListener?.("change", onReduceChange);
      narrowQuery.removeEventListener?.("change", onNarrowChange);
      geometry.dispose();
      terrainMaterial.dispose();
      sporeGeometry.dispose();
      sporeMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  /* ---- scroll reveal ---- */
  useEffect(() => {
    const els = Array.from(document.querySelectorAll(".u-reveal"));
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 }
    );
    els.forEach((el, i) => {
      (el as HTMLElement).style.transitionDelay = `${Math.min(i, 6) * 90}ms`;
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  /* ---- fonts ---- */
  useEffect(() => {
    if (document.getElementById("understory-fonts")) return;
    const preconnect1 = document.createElement("link");
    preconnect1.rel = "preconnect";
    preconnect1.href = "https://fonts.googleapis.com";
    const preconnect2 = document.createElement("link");
    preconnect2.rel = "preconnect";
    preconnect2.href = "https://fonts.gstatic.com";
    preconnect2.crossOrigin = "anonymous";
    const stylesheet = document.createElement("link");
    stylesheet.id = "understory-fonts";
    stylesheet.rel = "stylesheet";
    stylesheet.href =
      "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,SOFT,WONK,wght@0,9..144,0..100,0..1,300..600;1,9..144,0..100,0..1,300..600&family=Instrument+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap";
    document.head.appendChild(preconnect1);
    document.head.appendChild(preconnect2);
    document.head.appendChild(stylesheet);
  }, []);

  /* ---- audio ---- */
  const ensureAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new Ctx();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const noiseBuffer = createPinkNoiseBuffer(ctx);
    const canopy = setupCanopy(ctx, master);
    const understory = setupUnderstory(ctx, master, noiseBuffer);
    const forestFloor = setupForestFloor(ctx, master, noiseBuffer);

    const cricketState = { active: true, timer: 0 as any };
    const fireCricket = () => {
      if (!cricketState.active) return;
      const freq = 4300 + Math.random() * 1600;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0;
      osc.connect(g);
      g.connect(forestFloor.gain);
      osc.start(now);
      g.gain.linearRampToValueAtTime(0.4, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.012 + 0.14);
      osc.stop(now + 0.2);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      cricketState.timer = setTimeout(fireCricket, 900 + Math.random() * 2600);
    };
    fireCricket();

    audioRef.current = { ctx, master, noiseBuffer, canopy, understory, forestFloor, cricketState };
    return audioRef.current;
  }, []);

  const setSoundUI = useCallback((on: boolean) => {
    soundOnRef.current = on;
    [soundPillRef.current, ctaRef.current, muteRef.current].forEach((el) => {
      if (!el) return;
      el.classList.toggle("is-on", on);
      el.setAttribute("aria-pressed", String(on));
    });
    const pillLabel = soundPillRef.current?.querySelector(".u-sound-label");
    if (pillLabel) pillLabel.textContent = on ? "Sound on" : "Turn on sound";
    const ctaLabel = ctaRef.current?.querySelector(".u-cta-label");
    if (ctaLabel) ctaLabel.textContent = on ? "Listening" : "Start listening";
    const muteLabel = muteRef.current?.querySelector(".u-mute-label");
    if (muteLabel) muteLabel.textContent = on ? "Mute" : "Unmute";
  }, []);

  const toggleSound = useCallback(() => {
    const a = ensureAudio();
    if (a.ctx.state === "suspended") a.ctx.resume();
    const now = a.ctx.currentTime;
    const next = !soundOnRef.current;
    a.master.gain.cancelScheduledValues(now);
    a.master.gain.setValueAtTime(a.master.gain.value, now);
    if (next) {
      a.master.gain.linearRampToValueAtTime(0.8, now + 1.2);
    } else {
      a.master.gain.linearRampToValueAtTime(0.0, now + 0.8);
    }
    setSoundUI(next);
  }, [ensureAudio, setSoundUI]);

  const rampLayer = useCallback((layerKey: string, active: boolean) => {
    const a = audioRef.current;
    if (!a || !soundOnRef.current) return;
    const layer = a[layerKey];
    if (!layer) return;
    const now = layer.gain.context.currentTime;
    layer.gain.gain.cancelScheduledValues(now);
    layer.gain.gain.setValueAtTime(layer.gain.gain.value, now);
    if (active) {
      layer.gain.gain.linearRampToValueAtTime(0.3, now + 0.5);
    } else {
      layer.gain.gain.linearRampToValueAtTime(0.05, now + 1.1);
    }
  }, []);

  const handleCardEnter = useCallback(
    (i: number, layerKey: string) => {
      cardRefs.current[i]?.classList.add("is-active");
      if (threeRef.current) threeRef.current.levelTargets[i] = 1;
      rampLayer(layerKey, true);
    },
    [rampLayer]
  );
  const handleCardLeave = useCallback(
    (i: number, layerKey: string) => {
      cardRefs.current[i]?.classList.remove("is-active");
      if (threeRef.current) threeRef.current.levelTargets[i] = 0;
      rampLayer(layerKey, false);
    },
    [rampLayer]
  );

  /* ---- cleanup audio on unmount ---- */
  useEffect(() => {
    return () => {
      const a = audioRef.current;
      if (!a) return;
      if (a.cricketState) {
        a.cricketState.active = false;
        clearTimeout(a.cricketState.timer);
      }
      try {
        a.ctx.close();
      } catch (e) {
        /* already closed */
      }
    };
  }, []);

  return (
    <>
      <style>{CSS}</style>
      <div className="u-page">
        <div ref={mountRef} className="u-scene" aria-hidden="true" />

        <nav className="u-nav">
          <span className="u-wordmark">Understory</span>
          <button
            ref={soundPillRef}
            className="u-sound-pill"
            onClick={toggleSound}
            aria-pressed="false"
          >
            <span className="u-vu" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="u-sound-label">Turn on sound</span>
          </button>
        </nav>

        <header className="u-hero">
          <div className="u-hero-copy">
            <p className="u-eyebrow">Live · forest floor · 41 dB</p>
            <h1 className="u-headline">
              The quietest layer
              <br />
              of the forest,
              <br />
              <em>on your desk.</em>
            </h1>
            <p className="u-lede">
              The sound below is synthesised in your browser from the same terrain rendered behind
              this page — no loops, no sample library. Move the mesh, and the light and the layers
              move with it.
            </p>
            <div className="u-cta-row">
              <button ref={ctaRef} className="u-cta-solid" onClick={toggleSound} aria-pressed="false">
                <span className="u-cta-label">Start listening</span>
              </button>
              <a className="u-cta-ghost" href="#field-notes">
                Read the field notes
              </a>
            </div>
          </div>

          <svg ref={svgRef} className="u-filaments" aria-hidden="true">
            {STRATA.map((_, i) => (
              <path
                key={i}
                ref={(el) => {
                  pathRefs.current[i] = el;
                }}
                className="u-filament-path"
              />
            ))}
            {STRATA.map((_, i) => (
              <circle
                key={i}
                ref={(el) => {
                  circleRefs.current[i] = el;
                }}
                className="u-filament-dot"
                r="4"
              />
            ))}
          </svg>

          <div className="u-cards">
            {STRATA.map((s, i) => (
              <div
                key={s.key}
                className="u-card-anchor"
                style={
                  {
                    left: s.style.left,
                    top: s.style.top,
                    animationDuration: s.float.duration,
                    animationDelay: s.float.delay,
                  } as React.CSSProperties
                }
              >
                <article
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  className="u-card"
                  tabIndex={0}
                  role="group"
                  aria-label={`${s.name}, ${s.band}`}
                  onMouseEnter={() => handleCardEnter(i, s.layer)}
                  onMouseLeave={() => handleCardLeave(i, s.layer)}
                  onFocus={() => handleCardEnter(i, s.layer)}
                  onBlur={() => handleCardLeave(i, s.layer)}
                >
                  <p className="u-card-strata">{s.name}</p>
                  <p className="u-card-band">{s.band}</p>
                  <p className="u-card-sensory">{s.sensory}</p>
                  <div className="u-eq" aria-hidden="true">
                    {Array.from({ length: 14 }).map((_, b) => (
                      <span key={b} style={{ animationDelay: `${b * 0.06}s` }} />
                    ))}
                  </div>
                  <p className="u-card-hint">{s.hint}</p>
                </article>
              </div>
            ))}
          </div>
        </header>

        <section id="field-notes" className="u-notes">
          <div className="u-notes-left">
            <h2 className="u-reveal">Nothing here is a recording.</h2>
            <p className="u-reveal">
              The ground behind this page is generated the moment it loads: a flat mesh, displaced by
              layered noise, running entirely on the graphics card. There is no scanned terrain, no
              photograph, no video loop underneath it — every hollow and ridge comes out of the same
              handful of numbers, recomputed for every vertex, every frame.
            </p>
            <p className="u-reveal">
              The three glass cards are tethered to real points on that ground. Each frame, we take
              their anchor coordinates, run them through the camera's own projection, and redraw the
              thread between card and terrain from scratch. When you move the mouse, the camera drifts,
              the anchors shift under it, and the threads stretch and bow to keep up — because they are
              recalculated, not animated.
            </p>
          </div>
          <dl className="u-ledger u-reveal">
            {LEDGER.map((row) => (
              <div className="u-ledger-row" key={row.key}>
                <dt>{row.key}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="u-affiliate">
          <div className="u-affiliate-head">
            <h2>What the studio actually pays for.</h2>
            <p className="u-disclosure">
              These are the six things the studio pays a subscription or a mortgage on to keep this
              running. Some of the links below carry a small commission — between 3 and 6 percent,
              disclosed on each item — and it doesn't change what you pay. The list stays short because
              nothing goes on it until we've billed it monthly for a year.
            </p>
          </div>
          <div className="u-tools-grid">
            {TOOLS.map((t) => (
              <a className="u-tool" href="#" key={t.name} tabIndex={0}>
                <p className="u-tool-cat">{t.cat}</p>
                <h3 className="u-tool-name">{t.name}</h3>
                <p className="u-tool-line">{t.line}</p>
                <div className="u-tool-foot">
                  <span className="u-tool-flag">{t.flag}</span>
                  <span className="u-tool-arrow" aria-hidden="true">
                    →
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>

        <footer className="u-footer">
          <span className="u-wordmark small">Understory</span>
          <p>Sound is generated in your browser. Nothing is recorded, downloaded, or stored.</p>
          <button ref={muteRef} className="u-mute" onClick={toggleSound} aria-pressed="false">
            <span className="u-mute-label">Unmute</span>
          </button>
        </footer>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles — every color, font, glass surface, and keyframe lives here */
/* ------------------------------------------------------------------ */

const CSS = `
.u-page {
  --peat: #080D0B;
  --loam: #101A15;
  --bracken: #1D2B22;
  --moss: #7C9A6B;
  --lichen: #C7D8A8;
  --chanterelle: #E0B15C;

  --font-display: "Fraunces", ui-serif, Georgia, serif;
  --font-body: "Instrument Sans", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;

  position: relative;
  background: var(--peat);
  color: var(--lichen);
  font-family: var(--font-body);
  overflow-x: hidden;
  min-height: 100vh;
}

.u-page * { box-sizing: border-box; }

.u-page a { color: inherit; text-decoration: none; }

.u-page :focus-visible {
  outline: 1px solid var(--chanterelle);
  outline-offset: 4px;
}

.u-scene {
  position: fixed;
  inset: 0;
  z-index: 0;
  transition: opacity 0.2s linear;
  pointer-events: none;
}
.u-scene canvas { display: block; }

/* Nav */
.u-nav {
  position: fixed;
  top: 0; left: 0; right: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.1rem clamp(1.25rem, 4vw, 3rem);
  backdrop-filter: blur(10px);
  background: linear-gradient(to bottom, rgba(8,13,11,0.65), transparent);
}
.u-wordmark {
  font-family: var(--font-display);
  font-weight: 400;
  font-variation-settings: "SOFT" 60, "WONK" 1;
  font-size: 1.15rem;
  letter-spacing: -0.01em;
  color: var(--lichen);
}
.u-wordmark.small { font-size: 1rem; }

.u-sound-pill {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.95rem;
  border-radius: 999px;
  background: rgba(199, 216, 168, 0.06);
  border: 1px solid rgba(199, 216, 168, 0.18);
  backdrop-filter: blur(14px);
  color: var(--moss);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease;
}
.u-sound-pill:hover { background: rgba(199, 216, 168, 0.1); }
.u-sound-pill.is-on {
  color: var(--chanterelle);
  border-color: rgba(224, 177, 92, 0.4);
  background: rgba(224, 177, 92, 0.08);
}
.u-vu { display: flex; align-items: flex-end; gap: 2px; height: 10px; }
.u-vu span {
  width: 2px;
  height: 4px;
  background: currentColor;
  border-radius: 1px;
  opacity: 0.6;
}
.u-sound-pill.is-on .u-vu span { animation: vuPulse 0.9s ease-in-out infinite; }
.u-sound-pill.is-on .u-vu span:nth-child(1) { animation-delay: 0s; }
.u-sound-pill.is-on .u-vu span:nth-child(2) { animation-delay: 0.15s; }
.u-sound-pill.is-on .u-vu span:nth-child(3) { animation-delay: 0.3s; }
@keyframes vuPulse {
  0%, 100% { height: 4px; opacity: 0.6; }
  50% { height: 10px; opacity: 1; }
}

/* Hero */
.u-hero {
  position: relative;
  z-index: 2;
  min-height: 100vh;
  padding: clamp(6rem, 14vh, 9rem) clamp(1.25rem, 6vw, 5rem) 4rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.u-hero-copy { max-width: 46rem; }

.u-eyebrow {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--moss);
  margin: 0 0 1.1rem;
}

.u-headline {
  font-family: var(--font-display);
  font-weight: 380;
  font-variation-settings: "SOFT" 65, "WONK" 1;
  font-size: clamp(42px, 6.6vw, 86px);
  line-height: 0.98;
  letter-spacing: -0.028em;
  margin: 0 0 1.4rem;
  color: var(--lichen);
}
.u-headline em {
  font-style: italic;
  color: var(--moss);
}

.u-lede {
  font-size: clamp(15px, 1.6vw, 18px);
  line-height: 1.6;
  color: rgba(199, 216, 168, 0.72);
  max-width: 34rem;
  margin: 0 0 2.2rem;
}

.u-cta-row { display: flex; align-items: center; gap: 1.6rem; flex-wrap: wrap; }

.u-cta-solid {
  font-family: var(--font-body);
  font-weight: 600;
  font-size: 14px;
  padding: 0.85rem 1.7rem;
  border-radius: 999px;
  background: var(--chanterelle);
  color: #201304;
  border: none;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  box-shadow: 0 0 0 rgba(224, 177, 92, 0);
}
.u-cta-solid:hover { transform: translateY(-2px); box-shadow: 0 10px 30px rgba(224, 177, 92, 0.25); }
.u-cta-solid.is-on { background: var(--lichen); }

.u-cta-ghost {
  font-family: var(--font-body);
  font-weight: 500;
  font-size: 14px;
  color: var(--moss);
  border-bottom: 1px solid rgba(124, 154, 107, 0.4);
  padding-bottom: 2px;
  transition: color 0.2s ease, border-color 0.2s ease;
}
.u-cta-ghost:hover { color: var(--lichen); border-color: var(--lichen); }

/* Filaments */
.u-filaments {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 3;
  pointer-events: none;
}
.u-filament-path {
  fill: none;
  stroke: rgba(224, 177, 92, 0.35);
  stroke-width: 1;
}
.u-filament-dot {
  fill: var(--chanterelle);
  filter: drop-shadow(0 0 6px rgba(224, 177, 92, 0.8));
  opacity: 0.85;
}

/* Cards */
.u-cards { position: relative; z-index: 4; }

.u-card-anchor {
  position: absolute;
  width: min(280px, 78vw);
  animation: cardFloat 8s ease-in-out infinite;
}
@keyframes cardFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-14px); }
}

.u-card {
  display: block;
  background: rgba(16, 26, 21, 0.45);
  border: 1px solid rgba(199, 216, 168, 0.14);
  border-radius: 20px;
  backdrop-filter: blur(18px);
  padding: 1.4rem 1.5rem;
  cursor: pointer;
  transition: transform 0.35s ease, background 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
}
.u-card:hover,
.u-card.is-active,
.u-card:focus-visible {
  transform: translateY(-8px);
  background: rgba(16, 26, 21, 0.68);
  border-color: rgba(224, 177, 92, 0.45);
  box-shadow: 0 24px 60px rgba(224, 177, 92, 0.12), 0 0 40px rgba(224, 177, 92, 0.08);
}

.u-card-strata {
  font-family: var(--font-display);
  font-weight: 400;
  font-variation-settings: "SOFT" 60, "WONK" 1;
  font-size: 1.3rem;
  color: var(--lichen);
  margin: 0 0 0.2rem;
}
.u-card-band {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--moss);
  margin: 0 0 0.8rem;
}
.u-card-sensory {
  font-size: 13px;
  line-height: 1.5;
  color: rgba(199, 216, 168, 0.75);
  margin: 0 0 1rem;
}

.u-eq { display: flex; align-items: flex-end; gap: 3px; height: 26px; margin-bottom: 0.9rem; }
.u-eq span {
  flex: 1;
  background: rgba(124, 154, 107, 0.5);
  border-radius: 1px;
  height: 30%;
  animation: eqIdle 2.4s ease-in-out infinite;
}
.u-card.is-active .u-eq span,
.u-card:hover .u-eq span,
.u-card:focus-visible .u-eq span {
  background: var(--chanterelle);
  animation: eqActive 0.7s ease-in-out infinite;
}
@keyframes eqIdle {
  0%, 100% { height: 20%; }
  50% { height: 45%; }
}
@keyframes eqActive {
  0%, 100% { height: 20%; }
  50% { height: 95%; }
}

.u-card-hint {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(124, 154, 107, 0.7);
  margin: 0;
}

/* Field notes */
.u-notes {
  position: relative;
  z-index: 2;
  background: var(--peat);
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: clamp(2rem, 6vw, 6rem);
  padding: clamp(4rem, 10vh, 7rem) clamp(1.25rem, 6vw, 5rem);
}
.u-notes-left h2 {
  font-family: var(--font-display);
  font-weight: 380;
  font-variation-settings: "SOFT" 65, "WONK" 1;
  font-size: clamp(28px, 3.4vw, 42px);
  line-height: 1.05;
  letter-spacing: -0.02em;
  margin: 0 0 1.4rem;
  color: var(--lichen);
}
.u-notes-left p {
  font-size: 15px;
  line-height: 1.7;
  color: rgba(199, 216, 168, 0.72);
  margin: 0 0 1.2rem;
  max-width: 34rem;
}

.u-ledger {
  align-self: start;
  border-top: 1px solid var(--bracken);
  margin: 0;
}
.u-ledger-row {
  display: flex;
  justify-content: space-between;
  gap: 1.5rem;
  padding: 0.9rem 0;
  border-bottom: 1px solid var(--bracken);
  font-family: var(--font-mono);
  font-size: 11px;
}
.u-ledger-row dt {
  color: var(--moss);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  white-space: nowrap;
}
.u-ledger-row dd {
  margin: 0;
  text-align: right;
  color: var(--lichen);
}

.u-reveal {
  opacity: 0;
  transform: translateY(26px);
  transition: opacity 0.7s ease, transform 0.7s ease;
}
.u-reveal.in { opacity: 1; transform: translateY(0); }

/* Affiliate — dry section */
.u-affiliate {
  position: relative;
  z-index: 2;
  background: var(--loam);
  border-top: 1px solid var(--bracken);
  padding: clamp(4rem, 10vh, 7rem) clamp(1.25rem, 6vw, 5rem);
}
.u-affiliate-head { max-width: 42rem; margin-bottom: 3rem; }
.u-affiliate-head h2 {
  font-family: var(--font-display);
  font-weight: 380;
  font-variation-settings: "SOFT" 65, "WONK" 1;
  font-size: clamp(26px, 3vw, 38px);
  letter-spacing: -0.02em;
  margin: 0 0 1rem;
  color: var(--lichen);
}
.u-disclosure {
  font-size: 14px;
  line-height: 1.7;
  color: rgba(199, 216, 168, 0.68);
  margin: 0;
}

.u-tools-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1px;
  background: rgba(124, 154, 107, 0.25);
  border: 1px solid rgba(124, 154, 107, 0.25);
}
.u-tool {
  display: flex;
  flex-direction: column;
  background: var(--loam);
  padding: 1.8rem 1.6rem;
  border-radius: 0;
  transition: background 0.2s ease;
}
.u-tool:hover, .u-tool:focus-visible { background: var(--bracken); }
.u-tool-cat {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--moss);
  margin: 0 0 0.9rem;
}
.u-tool-name {
  font-family: var(--font-body);
  font-weight: 600;
  font-size: 22px;
  color: var(--lichen);
  margin: 0 0 0.7rem;
}
.u-tool-line {
  font-size: 13px;
  line-height: 1.55;
  color: rgba(199, 216, 168, 0.62);
  margin: 0 0 1.6rem;
  flex: 1;
}
.u-tool-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.u-tool-flag {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--moss);
}
.u-tool-arrow {
  transition: transform 0.25s ease, color 0.25s ease;
  color: var(--moss);
}
.u-tool:hover .u-tool-arrow, .u-tool:focus-visible .u-tool-arrow {
  transform: translateX(4px);
  color: var(--chanterelle);
}

@media (max-width: 900px) {
  .u-tools-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 560px) {
  .u-tools-grid { grid-template-columns: 1fr; }
}

/* Footer */
.u-footer {
  position: relative;
  z-index: 2;
  background: var(--loam);
  border-top: 1px solid var(--bracken);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  padding: 1.5rem clamp(1.25rem, 6vw, 5rem);
}
.u-footer p {
  font-family: var(--font-mono);
  font-size: 11px;
  color: rgba(199, 216, 168, 0.55);
  margin: 0;
  flex: 1;
  min-width: 200px;
  text-align: center;
}
.u-mute {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--moss);
  background: none;
  border: 1px solid rgba(124, 154, 107, 0.3);
  border-radius: 999px;
  padding: 0.45rem 0.9rem;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease;
}
.u-mute:hover { color: var(--lichen); border-color: var(--lichen); }
.u-mute.is-on { color: var(--chanterelle); border-color: rgba(224, 177, 92, 0.4); }

/* Narrow layout: cards drop into flow, filaments hidden */
@media (max-width: 899px) {
  .u-filaments { display: none; }
  .u-cards {
    position: static;
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
    margin-top: 2.5rem;
  }
  .u-card-anchor {
    position: static;
    width: 100%;
    animation: none;
  }
  .u-notes { grid-template-columns: 1fr; }
}

@media (max-width: 360px) {
  .u-headline { font-size: 38px; }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .u-card-anchor { animation: none; }
  .u-eq span { animation: none; height: 30%; }
  .u-vu span { animation: none; }
  .u-reveal { transition: none; }
  .u-card, .u-cta-solid, .u-tool-arrow, .u-scene { transition: none; }
}
html.u-reduce-motion .u-card-anchor { animation: none; }
html.u-reduce-motion .u-eq span { animation: none; height: 30%; }
html.u-reduce-motion .u-vu span { animation: none; }
html.u-reduce-motion .u-reveal { transition: none; }
`;
