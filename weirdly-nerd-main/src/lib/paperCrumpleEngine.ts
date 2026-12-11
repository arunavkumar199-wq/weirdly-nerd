import * as THREE from "three";
import {
  createPaperGrainCanvas,
  generatePaperGrainDataUrl,
} from "./paperTear";

export type CrumpleTrigger = "load" | "scroll" | "hover" | "click" | "manual";

export type CrumplePhase =
  | "idle"
  | "gather"
  | "crumple"
  | "hold"
  | "unfold"
  | "rest";

export interface PaperCrumpleOptions {
  /** Container element that hosts the fallback <img> and WebGL <canvas>. */
  container: HTMLElement;
  /** URL/path to the lossless transparent RGBA cutout PNG. */
  assetSrc: string;
  /** Accessible alt text for the fallback image. */
  alt: string;
  /** Animation trigger mode. Defaults to "load". */
  trigger?: CrumpleTrigger;
  /** Total active animation duration (ms) excluding initial delay. Defaults to 2800. */
  durationMs?: number;
  /** Hold duration (ms) in the crumpled paper ball state. Defaults to 380. */
  holdMs?: number;
  /** Initial delay (ms) before on-load animation starts so rest state is readable. Defaults to 260. */
  initialDelayMs?: number;
  /** Repeat behavior: false (once), true (loop), or finite number of plays. Defaults to false. */
  repeat?: boolean | number;
  /** Deterministic seed controlling fold plane angles and crease facets. */
  seed?: number;
  /** Crumple intensity multiplier (0.5 - 1.35). Defaults to 1.0. */
  intensity?: number;
  /** Mesh subdivision along width; height subdivisions scale with aspect ratio. Defaults to 80. */
  segmentsX?: number;
  /** Optional starting crumple progress (0 = flat, 1 = crumpled ball). Defaults to 0. */
  initialProgress?: number;
  /** Overlay the site paper grain and 28px grid strictly onto the mascot silhouette. Defaults to true. */
  paperTexture?: boolean;
  /** Optional callback whenever phase or progress changes. */
  onStateChange?: (state: { phase: CrumplePhase; progress: number; webglActive: boolean }) => void;
}

export interface PaperCrumpleController {
  play: () => void;
  reset: () => void;
  setProgress: (progress: number) => void;
  setAsset: (assetSrc: string, alt: string, seed?: number) => void;
  getState: () => { phase: CrumplePhase; progress: number; webglActive: boolean };
  destroy: () => void;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uSeed;
  uniform float uIntensity;
  uniform vec2 uPlaneSize;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vViewPos;
  varying float vCrease;
  varying float vValley;

  // Deterministic 2D hash & gradient-style value noise
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21) + uSeed * 0.137);
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Deterministic seeded crease-plane fold field (creates crisp angular paper facets)
  vec3 evalCreaseField(vec2 centeredUv) {
    float foldHeight = 0.0;
    float ridgeSum = 0.0;
    float valleySum = 0.0;

    // 10 deterministic intersecting paper fold planes
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      float angle = hash21(vec2(fi * 1.73, uSeed * 0.91)) * 6.2831853;
      vec2 dir = vec2(cos(angle), sin(angle));
      float offset = (hash21(vec2(fi * 3.17, uSeed * 2.13)) - 0.5) * 0.85;
      float freq = mix(1.8, 5.2, hash21(vec2(fi * 5.41, uSeed * 1.47)));
      float polarity = hash21(vec2(fi * 7.11, uSeed * 0.53)) > 0.5 ? 1.0 : -1.0;

      float d = dot(centeredUv, dir) - offset;
      // Sharp triangular fold crease using smooth abs
      float wave = abs(fract(d * freq * 0.5 + 0.5) - 0.5) * 2.0;
      float sharp = 1.0 - sqrt(wave * wave + 0.0025);
      float hinge = smoothstep(0.0, 0.65, abs(d)) * sign(d) * polarity;

      float weight = 1.0 / (1.0 + fi * 0.28);
      foldHeight += (sharp - 0.35) * weight * polarity + hinge * 0.14 * weight;
      ridgeSum += sharp * weight;
      valleySum += (1.0 - sharp) * weight;
    }

    // Add mid-scale organic paper crinkle
    float n1 = vnoise(centeredUv * 4.5 + vec2(uSeed * 0.7, uSeed * 1.3));
    float n2 = 1.0 - abs(vnoise(centeredUv * 9.5 - vec2(uSeed * 1.9, uSeed * 0.4)) * 2.0 - 1.0);
    foldHeight += (n1 - 0.5) * 0.32 + (n2 - 0.5) * 0.24;

    return vec3(foldHeight, ridgeSum * 0.32, valleySum * 0.28);
  }

  vec3 deformPaper(vec2 uv, float progress, out float outCrease, out float outValley) {
    vec2 c = uv - 0.5;
    vec3 basePos = vec3(c.x * uPlaneSize.x, c.y * uPlaneSize.y, 0.0);

    if (progress <= 0.0001) {
      outCrease = 0.0;
      outValley = 0.0;
      return basePos;
    }

    // Phase shaping:
    // Early progress -> gather & hinge corners inward; late progress -> tight irregular ball
    float p = clamp(progress, 0.0, 1.0);
    float gather = smoothstep(0.0, 0.48, p);
    float tight = smoothstep(0.22, 1.0, p);
    float ball = pow(tight, 1.25);

    vec3 field = evalCreaseField(c);
    float foldH = field.x;
    outCrease = field.y * p;
    outValley = field.z * p;

    // 1. Hinge/wrap outer perimeter inward like closing a fist around a die-cut sticker
    float r = length(c * vec2(1.0, uPlaneSize.y / max(uPlaneSize.x, 0.001)));
    float radialAngle = atan(c.y, c.x);

    // Deterministic asymmetric lobe folding around the perimeter
    float lobe =
      0.55 * sin(radialAngle * 3.0 + uSeed * 1.7) +
      0.30 * cos(radialAngle * 5.0 - uSeed * 2.3) +
      0.15 * sin(radialAngle * 7.0 + uSeed * 0.9);

    // Cup/wrap curvature: edges fold forward and tuck inward rather than shrinking uniformly
    float cupZ = smoothstep(0.08, 0.68, r) * (0.36 + 0.14 * lobe);
    float curlInward = smoothstep(0.15, 0.72, r) * gather;

    // 2. Folded paper ball target coordinates with real Z depth & layered flaps
    float minDim = min(uPlaneSize.x, uPlaneSize.y);
    float compactScale = mix(1.0, 0.34, ball * uIntensity);

    // Deterministic lateral tuck along crease directions so lobes overlap
    vec2 tuckDir = normalize(c + vec2(0.0001));
    float tuckAmount = (0.12 + 0.16 * abs(foldH)) * curlInward * uIntensity;
    vec2 foldedXY = basePos.xy * compactScale - tuckDir * (tuckAmount * minDim * (0.4 + 0.6 * ball));

    // Additional angular origami buckling in XY as paper folds over itself
    float twist = (foldH * 0.55 + lobe * 0.25) * ball * uIntensity;
    float cs = cos(twist * 0.55);
    float sn = sin(twist * 0.55);
    foldedXY = mat2(cs, -sn, sn, cs) * foldedXY;

    // Z depth: combine macro paper-ball cupping + crisp crease ridges
    float macroBallZ = (cupZ * 0.55 + (0.28 - r * 0.55) * 0.42) * minDim * gather;
    float creaseZ = foldH * minDim * (0.16 * gather + 0.22 * ball) * uIntensity;

    // Subtle secondary spherical wrapping near full crumple so silhouette reads as a 3D paper wad
    float sphereBump = cos(clamp(r * 2.1, 0.0, 1.5707963)) * 0.26 * minDim * ball;
    float z = macroBallZ + creaseZ + sphereBump * (0.65 + 0.35 * sign(foldH));

    // Slight whole-object tilt during crumple, returning strictly to 0 at rest
    vec3 p3 = vec3(foldedXY, z);
    float tiltX = 0.22 * sin(uSeed * 1.3) * ball;
    float tiltY = 0.28 * cos(uSeed * 2.1) * ball;
    float cx = cos(tiltX);
    float sx = sin(tiltX);
    float cy = cos(tiltY);
    float sy = sin(tiltY);
    p3.yz = mat2(cx, -sx, sx, cx) * p3.yz;
    p3.xz = mat2(cy, sy, -sy, cy) * p3.xz;

    return p3;
  }

  void main() {
    vUv = uv;

    float crease = 0.0;
    float valley = 0.0;
    vec3 pos = deformPaper(uv, uProgress, crease, valley);
    vCrease = crease;
    vValley = valley;

    // Compute accurate deformed normal via finite differences in UV space
    vec3 finalNormal = vec3(0.0, 0.0, 1.0);
    if (uProgress > 0.0001) {
      float eps = 0.008;
      float c1, v1, c2, v2;
      vec3 px = deformPaper(uv + vec2(eps, 0.0), uProgress, c1, v1);
      vec3 py = deformPaper(uv + vec2(0.0, eps), uProgress, c2, v2);
      vec3 dPdu = px - pos;
      vec3 dPdv = py - pos;
      vec3 n = cross(dPdu, dPdv);
      float len = length(n);
      if (len > 0.00001) {
        finalNormal = n / len;
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPosition.xyz;
    vWorldNormal = normalize(normalMatrix * finalNormal);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uGrainMap;
  uniform vec2 uSurfaceSize;
  uniform float uTextureStrength;
  uniform float uProgress;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vViewPos;
  varying float vCrease;
  varying float vValley;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.015) {
      discard;
    }

    vec3 artworkRgb = tex.rgb;
    if (uTextureStrength > 0.01 && gl_FrontFacing) {
      vec2 surfacePx = vec2(vUv.x, 1.0 - vUv.y) * uSurfaceSize;
      vec4 grain = texture2D(uGrainMap, surfacePx / 160.0);
      vec2 gridCell = mod(surfacePx, 28.0);
      float onGrid = (gridCell.x < 1.0 || gridCell.y < 1.0) ? 1.0 : 0.0;

      // Blend in perceptual sRGB space so WebGL matches the DOM/CSS paper texture
      vec3 srgbBase = pow(max(artworkRgb, vec3(0.0)), vec3(1.0 / 2.2));
      srgbBase = mix(srgbBase, grain.rgb, grain.a * 0.46 * uTextureStrength);
      srgbBase = mix(srgbBase, vec3(0.502, 0.518, 0.557), 0.065 * onGrid * uTextureStrength);
      artworkRgb = pow(clamp(srgbBase, 0.0, 1.0), vec3(2.2));
    }

    // At rest (uProgress == 0), output unlit textured artwork pixel-for-pixel
    float lightMix = smoothstep(0.0, 0.14, uProgress);
    if (lightMix <= 0.0001) {
      gl_FragColor = vec4(artworkRgb, tex.a);
      return;
    }

    vec3 n = normalize(vWorldNormal);
    if (!gl_FrontFacing) {
      n = -n;
    }

    // Crisp crease micro-normal from screen-space derivatives of crease height
    vec3 dPosX = dFdx(vViewPos);
    vec3 dPosY = dFdy(vViewPos);
    float dCrX = dFdx(vCrease - vValley);
    float dCrY = dFdy(vCrease - vValley);
    vec3 microGrad = normalize(n - (dPosX * dCrX + dPosY * dCrY) * 1.6);
    n = normalize(mix(n, microGrad, 0.35 * lightMix));

    vec3 keyDir = normalize(vec3(-0.48, 0.72, 0.62));
    vec3 fillDir = normalize(vec3(0.65, -0.25, 0.55));
    vec3 viewDir = normalize(vViewPos);

    float ndlKey = max(dot(n, keyDir), 0.0);
    float ndlFill = max(dot(n, fillDir), 0.0);
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.4);

    // Subtle paper ambient occlusion in recessed folds
    float ao = clamp(1.0 - vValley * 0.48, 0.56, 1.0);
    // Crisp paper highlight along raised crease ridges
    float ridgeBoost = vCrease * 0.14;

    float diffuse = 0.52 + 0.52 * ndlKey + 0.18 * ndlFill;
    vec3 litColor = artworkRgb * diffuse * ao + vec3(0.06, 0.06, 0.07) * (rim + ridgeBoost);

    // Back-of-sticker paper appearance when folded over itself
    if (!gl_FrontFacing) {
      vec3 paperBack = mix(vec3(0.93, 0.93, 0.94), tex.rgb, 0.16);
      litColor = paperBack * (0.48 + 0.45 * ndlKey + 0.16 * ndlFill) * ao;
    }

    vec3 finalRgb = mix(artworkRgb, clamp(litColor, 0.0, 1.0), lightMix);
    gl_FragColor = vec4(finalRgb, tex.a);
  }
`;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function createPaperCrumple(options: PaperCrumpleOptions): PaperCrumpleController {
  const {
    container,
    assetSrc,
    alt,
    trigger = "load",
    durationMs = 2800,
    holdMs = 380,
    initialDelayMs = 260,
    repeat = false,
    seed = 1.0,
    intensity = 1.0,
    segmentsX = 80,
    initialProgress = 0,
    paperTexture = true,
    onStateChange,
  } = options;

  container.style.position = container.style.position || "relative";

  // Static fallback / pixel-aligned rest image underneath WebGL canvas
  const fallbackImg = document.createElement("img");
  fallbackImg.src = assetSrc;
  fallbackImg.alt = alt;
  fallbackImg.decoding = "async";
  fallbackImg.draggable = false;
  Object.assign(fallbackImg.style, {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "contain",
    pointerEvents: "none",
    userSelect: "none",
    position: "relative",
    zIndex: "1",
  });
  container.appendChild(fallbackImg);

  let textureOverlay: HTMLDivElement | null = null;
  const setOverlayMask = (srcUrl: string) => {
    if (!textureOverlay) return;
    const masked = `url("${srcUrl}")`;
    textureOverlay.style.maskImage = masked;
    textureOverlay.style.setProperty("-webkit-mask-image", masked);
  };

  if (paperTexture) {
    textureOverlay = document.createElement("div");
    textureOverlay.className = "mascot-paper-texture";
    textureOverlay.setAttribute("aria-hidden", "true");
    textureOverlay.style.zIndex = "2";
    textureOverlay.style.maskSize = "contain";
    textureOverlay.style.setProperty("-webkit-mask-size", "contain");
    setOverlayMask(assetSrc);

    const grainUrl = generatePaperGrainDataUrl(42);
    if (grainUrl) {
      const grainEl = document.createElement("div");
      grainEl.className = "mascot-paper-grain";
      grainEl.style.backgroundImage = `url(${grainUrl})`;
      textureOverlay.appendChild(grainEl);
    }

    const gridEl = document.createElement("div");
    gridEl.className = "mascot-paper-grid";
    textureOverlay.appendChild(gridEl);

    container.appendChild(textureOverlay);
  }

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedMotionQuery.matches;

  let phase: CrumplePhase = "idle";
  let progress = reducedMotion ? 0 : Math.max(0, Math.min(1, initialProgress));
  let webglActive = false;
  let destroyed = false;
  let rafId: number | null = null;
  let delayTimer: number | null = null;
  let playsCompleted = 0;
  let isVisible = true;
  let animating = false;
  let animStartTime = 0;

  // WebGL handles
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let mesh: THREE.Mesh | null = null;
  let shadowMesh: THREE.Mesh | null = null;
  let material: THREE.ShaderMaterial | null = null;
  let shadowMaterial: THREE.ShaderMaterial | null = null;
  let texture: THREE.Texture | null = null;
  let grainTexture: THREE.Texture | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let currentSeed = seed;
  let assetRequestToken = 0;
  let textureLoader: THREE.TextureLoader | null = null;
  let loadTextureAsset: ((srcUrl: string, triggerOnFirstLoad: boolean) => void) | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let intersectionObserver: IntersectionObserver | null = null;

  const emitState = () => {
    onStateChange?.({ phase, progress, webglActive });
  };

  const setRestVisibility = (showRest: boolean) => {
    const restOpacity = showRest ? "1" : "0";
    fallbackImg.style.opacity = restOpacity;
    if (textureOverlay) textureOverlay.style.opacity = restOpacity;
  };

  const syncVisibilityLayers = () => {
    if (!canvas) {
      setRestVisibility(true);
      return;
    }
    if (reducedMotion || !webglActive) {
      canvas.style.opacity = "0";
      setRestVisibility(true);
      return;
    }
    // Keep crisp native <img> visible when resting at progress == 0 and WebGL active during motion
    if (progress <= 0.0005 && !animating) {
      canvas.style.opacity = "0";
      setRestVisibility(true);
    } else {
      canvas.style.opacity = "1";
      setRestVisibility(false);
    }
  };

  const renderFrame = () => {
    if (destroyed || !renderer || !scene || !camera || !material) return;
    material.uniforms.uProgress.value = progress;
    if (shadowMaterial) {
      shadowMaterial.uniforms.uProgress.value = progress;
    }
    renderer.render(scene, camera);
    syncVisibilityLayers();
  };

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const updateCameraFraming = () => {
    if (!renderer || !camera || !mesh || !container) return;
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    // Fit the plane cleanly inside the container matching CSS object-fit: contain
    const planeSize = material?.uniforms.uPlaneSize.value as THREE.Vector2 | undefined;
    if (planeSize) {
      const fovRad = (camera.fov * Math.PI) / 180;
      const fitHeight = planeSize.y / (2 * Math.tan(fovRad / 2));
      const fitWidth = planeSize.x / (2 * Math.tan(fovRad / 2) * camera.aspect);
      camera.position.set(0, 0, Math.max(fitHeight, fitWidth));
      camera.lookAt(0, 0, 0);

      const imgAspect = planeSize.x / Math.max(planeSize.y, 0.001);
      let containW = width;
      let containH = height;
      if (width / Math.max(height, 1) > imgAspect) {
        containW = height * imgAspect;
      } else {
        containH = width / Math.max(imgAspect, 0.001);
      }
      const surfaceSize = material?.uniforms.uSurfaceSize?.value as THREE.Vector2 | undefined;
      surfaceSize?.set(Math.max(containW, 1), Math.max(containH, 1));
    }
    renderFrame();
  };

  const canRepeat = (): boolean => {
    if (repeat === true) return true;
    if (typeof repeat === "number") return playsCompleted < repeat;
    return false;
  };

  const stepAnimation = (now: number) => {
    if (destroyed || !animating || !isVisible) {
      rafId = null;
      return;
    }

    const crumpleDur = Math.max(300, (durationMs - holdMs) * 0.44);
    const unfoldDur = Math.max(350, (durationMs - holdMs) * 0.56);
    const total = crumpleDur + holdMs + unfoldDur;
    const elapsed = now - animStartTime;

    if (elapsed < crumpleDur) {
      const t = elapsed / crumpleDur;
      progress = easeInOutCubic(t);
      phase = t < 0.42 ? "gather" : "crumple";
    } else if (elapsed < crumpleDur + holdMs) {
      progress = 1.0;
      phase = "hold";
    } else if (elapsed < total) {
      const t = (elapsed - crumpleDur - holdMs) / unfoldDur;
      // Smooth unfold with tiny gentle paper-settling tail
      const settle = t < 0.85 ? easeInOutSine(t / 0.85) * 0.96 : 0.96 + easeOutQuart((t - 0.85) / 0.15) * 0.04;
      progress = Math.max(0, 1.0 - settle);
      phase = "unfold";
    } else {
      progress = 0;
      phase = "rest";
      animating = false;
      playsCompleted += 1;
      renderFrame();
      emitState();

      if (canRepeat() && !reducedMotion) {
        delayTimer = window.setTimeout(() => {
          if (!destroyed) startCycle();
        }, 320);
      }
      rafId = null;
      return;
    }

    renderFrame();
    emitState();
    rafId = requestAnimationFrame(stepAnimation);
  };

  const startCycle = () => {
    if (destroyed || reducedMotion || !webglActive) return;
    if (delayTimer !== null) {
      clearTimeout(delayTimer);
      delayTimer = null;
    }
    animating = true;
    animStartTime = performance.now();
    if (rafId === null) {
      rafId = requestAnimationFrame(stepAnimation);
    }
  };

  const reset = () => {
    if (delayTimer !== null) {
      clearTimeout(delayTimer);
      delayTimer = null;
    }
    animating = false;
    stopLoop();
    progress = 0;
    phase = "idle";
    renderFrame();
    emitState();
  };

  const setProgress = (nextProgress: number) => {
    if (delayTimer !== null) {
      clearTimeout(delayTimer);
      delayTimer = null;
    }
    animating = false;
    stopLoop();
    progress = Math.max(0, Math.min(1, nextProgress));
    phase = progress === 0 ? "rest" : progress >= 0.99 ? "hold" : "crumple";
    renderFrame();
    emitState();
  };

  // Initialize Three.js WebGL scene
  if (supportsWebGL()) {
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        powerPreference: "high-performance",
      });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      canvas = renderer.domElement;
      Object.assign(canvas.style, {
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        display: "block",
        pointerEvents: "none",
        opacity: "0",
        zIndex: "3",
      });
      container.appendChild(canvas);

      const grainCanvas = createPaperGrainCanvas(42);
      if (grainCanvas) {
        grainTexture = new THREE.CanvasTexture(grainCanvas);
      } else {
        grainTexture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      }
      grainTexture.flipY = false;
      grainTexture.wrapS = THREE.RepeatWrapping;
      grainTexture.wrapT = THREE.RepeatWrapping;
      grainTexture.minFilter = THREE.LinearFilter;
      grainTexture.magFilter = THREE.LinearFilter;
      grainTexture.needsUpdate = true;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);

      // Subtle soft ground contact shadow behind the crumpling paper ball
      shadowMaterial = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uProgress: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uProgress;
          varying vec2 vUv;
          void main() {
            float d = length((vUv - 0.5) * vec2(1.4, 2.2));
            float alpha = smoothstep(0.6, 0.0, d) * 0.18 * smoothstep(0.08, 0.85, uProgress);
            gl_FragColor = vec4(0.05, 0.07, 0.14, alpha);
          }
        `,
      });
      const shadowGeo = new THREE.PlaneGeometry(1.1, 0.45);
      shadowMesh = new THREE.Mesh(shadowGeo, shadowMaterial);
      shadowMesh.position.set(0, -0.52, -0.25);
      scene.add(shadowMesh);

      textureLoader = new THREE.TextureLoader();

      loadTextureAsset = (srcUrl: string, triggerOnFirstLoad: boolean) => {
        if (!textureLoader) return;
        const reqToken = ++assetRequestToken;
        textureLoader.load(
          srcUrl,
          (loadedTex) => {
            if (destroyed || !scene || !renderer || reqToken !== assetRequestToken) {
              loadedTex.dispose();
              return;
            }
            loadedTex.colorSpace = THREE.SRGBColorSpace;
            loadedTex.generateMipmaps = true;
            loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
            loadedTex.magFilter = THREE.LinearFilter;
            loadedTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
            loadedTex.needsUpdate = true;

            const prevTexture = texture;
            texture = loadedTex;
            prevTexture?.dispose();

            const imgW = loadedTex.image?.width || 1000;
            const imgH = loadedTex.image?.height || 1400;
            const aspect = imgW / imgH;
            const planeHeight = 1.4;
            const planeWidth = planeHeight * aspect;
            const segmentsY = Math.max(24, Math.round(segmentsX / aspect));
            const nextGeometry = new THREE.PlaneGeometry(planeWidth, planeHeight, segmentsX, segmentsY);

            if (!material || !mesh) {
              material = new THREE.ShaderMaterial({
                transparent: true,
                depthWrite: true,
                alphaTest: 0.015,
                side: THREE.DoubleSide,
                uniforms: {
                  uMap: { value: loadedTex },
                  uGrainMap: { value: grainTexture },
                  uSurfaceSize: {
                    value: new THREE.Vector2(
                      Math.max(container.clientWidth, 1),
                      Math.max(container.clientHeight, 1)
                    ),
                  },
                  uTextureStrength: { value: paperTexture ? 1.0 : 0.0 },
                  uProgress: { value: progress },
                  uSeed: { value: currentSeed },
                  uIntensity: { value: intensity },
                  uPlaneSize: { value: new THREE.Vector2(planeWidth, planeHeight) },
                },
                vertexShader: VERTEX_SHADER,
                fragmentShader: FRAGMENT_SHADER,
              });
              mesh = new THREE.Mesh(nextGeometry, material);
              scene.add(mesh);
            } else {
              const prevGeometry = mesh.geometry;
              mesh.geometry = nextGeometry;
              prevGeometry.dispose();
              material.uniforms.uMap.value = loadedTex;
              material.uniforms.uSeed.value = currentSeed;
              material.uniforms.uPlaneSize.value.set(planeWidth, planeHeight);
            }

            if (shadowMesh) {
              shadowMesh.position.set(0, -planeHeight * 0.36, -0.22);
              shadowMesh.scale.set(planeWidth * 0.85, planeHeight * 0.45, 1);
            }

            webglActive = true;
            updateCameraFraming();
            emitState();

            if (triggerOnFirstLoad && !reducedMotion && trigger === "load") {
              delayTimer = window.setTimeout(() => {
                if (!destroyed && isVisible) startCycle();
              }, initialDelayMs);
            }
          },
          undefined,
          () => {
            if (reqToken !== assetRequestToken) return;
            webglActive = false;
            syncVisibilityLayers();
            emitState();
          }
        );
      };

      loadTextureAsset(assetSrc, true);

      resizeObserver = new ResizeObserver(() => updateCameraFraming());
      resizeObserver.observe(container);

      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isVisible = Boolean(entry?.isIntersecting);
          if (!isVisible) {
            stopLoop();
            return;
          }
          if (trigger === "scroll" && playsCompleted === 0 && !animating && !reducedMotion && webglActive) {
            startCycle();
          } else if (animating && rafId === null) {
            rafId = requestAnimationFrame(stepAnimation);
          }
        },
        { threshold: 0.2 }
      );
      intersectionObserver.observe(container);
    } catch {
      webglActive = false;
      syncVisibilityLayers();
    }
  }

  const handlePointerEnter = () => {
    if (trigger === "hover" && !animating && !reducedMotion) {
      startCycle();
    }
  };

  const handleClick = () => {
    if (trigger === "click" && !reducedMotion) {
      startCycle();
    }
  };

  const handleReducedMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      reset();
    }
    syncVisibilityLayers();
    emitState();
  };

  container.addEventListener("pointerenter", handlePointerEnter);
  container.addEventListener("click", handleClick);
  reducedMotionQuery.addEventListener("change", handleReducedMotionChange);

  return {
    play: () => {
      if (!reducedMotion && webglActive) startCycle();
    },
    reset,
    setProgress,
    setAsset: (nextSrc: string, nextAlt: string, nextSeed?: number) => {
      if (destroyed) return;
      fallbackImg.alt = nextAlt;
      if (typeof nextSeed === "number") {
        currentSeed = nextSeed;
        if (material) material.uniforms.uSeed.value = nextSeed;
      }
      if (fallbackImg.getAttribute("src") === nextSrc) {
        renderFrame();
        return;
      }
      fallbackImg.src = nextSrc;
      setOverlayMask(nextSrc);
      loadTextureAsset?.(nextSrc, false);
    },
    getState: () => ({ phase, progress, webglActive }),
    destroy: () => {
      destroyed = true;
      if (delayTimer !== null) clearTimeout(delayTimer);
      stopLoop();
      container.removeEventListener("pointerenter", handlePointerEnter);
      container.removeEventListener("click", handleClick);
      reducedMotionQuery.removeEventListener("change", handleReducedMotionChange);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();

      if (mesh) {
        mesh.geometry.dispose();
      }
      if (shadowMesh) {
        shadowMesh.geometry.dispose();
      }
      material?.dispose();
      shadowMaterial?.dispose();
      texture?.dispose();
      grainTexture?.dispose();
      renderer?.dispose();
      canvas?.remove();
      textureOverlay?.remove();
      fallbackImg.remove();
    },
  };
}
