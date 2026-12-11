import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { ScreenPhase } from "./pager-config";
import { drawPagerOledScreen, OLED_H, OLED_W } from "./pagerOledCanvas";

export type PagerHardwareAction =
  | "btn1-instagram"
  | "btn2-linkedin"
  | "btn3-github"
  | "dial-spin"
  | "dial-click"
  | "jog-spin"
  | "side1-plug"
  | "side2-replay"
  | "screen-email"
  | "screen-call";

export type CableAnimPhase =
  | "hidden"
  | "approaching"
  | "paused"
  | "inserting"
  | "seated"
  | "detaching";

interface Pager3DCanvasProps {
  screenPhase: ScreenPhase;
  cablePhase: CableAnimPhase;
  reducedMotion: boolean;
  inViewport: boolean;
  onHardwareAction: (action: PagerHardwareAction, detail?: string) => void;
  onFloatSample?: (liftNorm: number) => void;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function createOrangeGrainBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(110 + rand() * 55 + (rand() > 0.88 ? 28 : 0));
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 4.5);
  return tex;
}

function createStudioEnvTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x281008);

  const mkPanel = (
    color: number,
    intensity: number,
    pos: [number, number, number],
    scale: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.scale.set(...scale);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };

  mkPanel(0xfff8f0, 2.2, [-6, 7, 5], [7, 7, 1]);
  mkPanel(0xffffff, 2.6, [8, 2, 4], [5, 9, 1]);
  mkPanel(0xff9e74, 1.4, [0, -7, 4], [10, 5, 1]);
  mkPanel(0xffffff, 1.8, [0, 4, -8], [10, 8, 1]);

  const rt = pmrem.fromScene(scene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

function normalizePlanarUVs(geo: THREE.BufferGeometry, w: number, h: number) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + w * 0.5) / w, (y + h * 0.5) / h);
  }
  uv.needsUpdate = true;
}

function createPixelEmblemTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = "#1c1310";
    const px = 6.2;
    const ox = 46;
    const oy = 24;
    const grid = [
      "....#####....",
      "..##.....##..",
      ".#.........#.",
      ".#.........#.",
      "#...#...#...#",
      "#...#...#...#",
      "#...........#",
      "#..#.....#..#",
      "#...#####...#",
      ".#.........#.",
      ".#.........#.",
      "..##.....##..",
      "....#####....",
    ];
    grid.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        if (row[rx] === "#") {
          ctx.fillRect(ox + rx * px, oy + ry * px, px + 0.4, px + 0.4);
        }
      }
    });

    const sx = 178;
    const sy = 50;
    const sr = 18;
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.quadraticCurveTo(sx + 2, sy - 2, sx + sr, sy);
    ctx.quadraticCurveTo(sx + 2, sy + 2, sx, sy + sr);
    ctx.quadraticCurveTo(sx - 2, sy + 2, sx - sr, sy);
    ctx.quadraticCurveTo(sx - 2, sy - 2, sx, sy - sr);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDialSmileyTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1f2126";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "#0e1013";
    ctx.lineCap = "round";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(104, 82);
    ctx.lineTo(104, 114);
    ctx.moveTo(152, 82);
    ctx.lineTo(152, 114);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(128, 128, 48, 0.24 * Math.PI, 0.76 * Math.PI);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type SocialButtonIcon = "instagram" | "linkedin" | "github";

const LINKEDIN_SVG_PATH =
  "M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z";

const GITHUB_SVG_PATH =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

function createButtonIconTexture(icon: SocialButtonIcon): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    const capGrad = ctx.createRadialGradient(108, 96, 16, 128, 128, 128);
    capGrad.addColorStop(0, "#2b2d34");
    capGrad.addColorStop(1, "#1e2025");
    ctx.fillStyle = capGrad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.stroke();

    // Scale standard 24x24 SVG vector geometry cleanly into center of round cap
    ctx.save();
    ctx.translate(128, 128);
    const scale = 136 / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);

    ctx.fillStyle = "#f8f5ee";
    ctx.strokeStyle = "#f8f5ee";

    if (icon === "instagram") {
      ctx.lineWidth = 2.15;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.roundRect(2.5, 2.5, 19, 19, 5.2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(12, 12, 4.35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(17.35, 6.65, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (icon === "linkedin") {
      ctx.fill(new Path2D(LINKEDIN_SVG_PATH), "evenodd");
    } else {
      ctx.fill(new Path2D(GITHUB_SVG_PATH));
    }

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Pre-allocated deformable cylindrical cable tube (zero per-frame allocations). */
function createDeformableCable(
  material: THREE.Material,
  tubularSegs = 28,
  radialSegs = 14,
  radius = 0.118
) {
  const vertCount = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      uvs[idx * 2] = i / tubularSegs;
      uvs[idx * 2 + 1] = j / radialSegs;
    }
  }
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  geo.setAttribute("position", posAttr);
  geo.setAttribute("normal", normAttr);
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  // Scratch vectors reused inside update()
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const prevTan = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const rotAxis = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);

  const update = (
    startPos: THREE.Vector3,
    startTangent: THREE.Vector3,
    endPos: THREE.Vector3
  ) => {
    p0.copy(startPos);
    p1.copy(startPos).addScaledVector(startTangent, 1.05);
    p3.copy(endPos);
    p2.set(endPos.x - 0.55, endPos.y + 1.55, endPos.z + 0.15);

    // Compute initial frame using reference right axis
    curve.getTangent(0, prevTan).normalize();
    norm.set(1, 0, 0);
    if (Math.abs(prevTan.dot(norm)) > 0.92) norm.set(0, 0, 1);
    binorm.crossVectors(prevTan, norm).normalize();
    norm.crossVectors(binorm, prevTan).normalize();

    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      curve.getPoint(t, pt);
      if (i > 0) {
        curve.getTangent(t, tan).normalize();
        rotAxis.crossVectors(prevTan, tan);
        const sinA = rotAxis.length();
        if (sinA > 1e-5) {
          rotAxis.divideScalar(sinA);
          const ang = Math.atan2(sinA, prevTan.dot(tan));
          norm.applyAxisAngle(rotAxis, ang).normalize();
          binorm.crossVectors(tan, norm).normalize();
        }
        prevTan.copy(tan);
      }

      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        tmpV
          .set(0, 0, 0)
          .addScaledVector(norm, cosT)
          .addScaledVector(binorm, sinT);

        const idx = (i * (radialSegs + 1) + j) * 3;
        positions[idx] = pt.x + tmpV.x * radius;
        positions[idx + 1] = pt.y + tmpV.y * radius;
        positions[idx + 2] = pt.z + tmpV.z * radius;

        normals[idx] = tmpV.x;
        normals[idx + 1] = tmpV.y;
        normals[idx + 2] = tmpV.z;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  return { mesh, geo, update };
}

export function Pager3DCanvas({
  screenPhase,
  cablePhase,
  reducedMotion,
  inViewport,
  onHardwareAction,
  onFloatSample,
}: Pager3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const propsRef = useRef({
    screenPhase,
    cablePhase,
    reducedMotion,
    inViewport,
    onHardwareAction,
    onFloatSample,
  });
  propsRef.current = {
    screenPhase,
    cablePhase,
    reducedMotion,
    inViewport,
    onHardwareAction,
    onFloatSample,
  };

  const phaseChangeAtRef = useRef(performance.now());
  const prevScreenPhaseRef = useRef<ScreenPhase>(screenPhase);
  if (prevScreenPhaseRef.current !== screenPhase) {
    prevScreenPhaseRef.current = screenPhase;
    phaseChangeAtRef.current = performance.now();
  }

  const cableChangeAtRef = useRef(performance.now());
  const connectImpulseAtRef = useRef(-1);
  const prevCablePhaseRef = useRef<CableAnimPhase>(cablePhase);
  if (prevCablePhaseRef.current !== cablePhase) {
    prevCablePhaseRef.current = cablePhase;
    cableChangeAtRef.current = performance.now();
    if (cablePhase === "seated") {
      connectImpulseAtRef.current = performance.now();
    }
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.cursor = "grab";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = createStudioEnvTexture(renderer);
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    camera.position.set(0, -0.56, 9.8);

    const hemi = new THREE.HemisphereLight(0xfff5ec, 0x6b1e08, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.25);
    keyLight.position.set(-4.2, 5.4, 6.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.55);
    rimLight.position.set(6.5, 1.5, 3.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffb48a, 0.72);
    fillLight.position.set(1.5, -5.0, 5.0);
    scene.add(fillLight);

    const disposables: { dispose: () => void }[] = [envTex];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const root = new THREE.Group();
    scene.add(root);

    // 1. Main Powder-Coated Vivid Orange Shell
    const SHELL_W = 2.94;
    const SHELL_H = 3.16;
    const SHELL_CORNER = 0.28;
    const grainBump = track(createOrangeGrainBumpTexture());

    const orangeShellMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf74a0e,
        roughness: 0.44,
        metalness: 0.04,
        clearcoat: 0.14,
        clearcoatRoughness: 0.45,
        bumpMap: grainBump,
        bumpScale: 0.015,
        envMapIntensity: 0.85,
      })
    );

    const cableMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6430c,
        roughness: 0.48,
        metalness: 0.04,
        clearcoat: 0.12,
        clearcoatRoughness: 0.5,
        bumpMap: grainBump,
        bumpScale: 0.012,
        envMapIntensity: 0.8,
      })
    );

    const shellGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(SHELL_W, SHELL_H, SHELL_CORNER), {
        depth: 0.44,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.12,
        bevelSegments: 8,
        curveSegments: 16,
      })
    );
    shellGeo.center();
    const shellMesh = new THREE.Mesh(shellGeo, orangeShellMat);
    root.add(shellMesh);

    const seamGeo = track(
      new THREE.ExtrudeGeometry(
        roundedRectShape(SHELL_W + 0.244, SHELL_H + 0.244, SHELL_CORNER + 0.12),
        { depth: 0.016, bevelEnabled: false, curveSegments: 16 }
      )
    );
    seamGeo.center();
    const darkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x16181d,
        roughness: 0.65,
        metalness: 0.08,
      })
    );
    const seamMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x5c1704,
        roughness: 0.7,
        metalness: 0.1,
      })
    );
    const seamMesh = new THREE.Mesh(seamGeo, seamMat);
    seamMesh.position.z = -0.1;
    root.add(seamMesh);

    const FRONT_Z = 0.34;

    // 2. 4 Corner Screws
    const screwMetal = track(
      new THREE.MeshStandardMaterial({
        color: 0x5e6268,
        roughness: 0.32,
        metalness: 0.85,
      })
    );
    const matteButtonMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x22252b,
        roughness: 0.48,
        metalness: 0.05,
        clearcoat: 0.08,
      })
    );
    const screwHeadGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.025, 24));
    const slotGeo = track(new THREE.BoxGeometry(0.082, 0.018, 0.014));
    const cornerCoords: [number, number][] = [
      [-1.28, 1.38],
      [1.28, 1.38],
      [-1.28, -1.38],
      [1.28, -1.38],
    ];
    for (const [sx, sy] of cornerCoords) {
      const screwG = new THREE.Group();
      screwG.position.set(sx, sy, FRONT_Z - 0.002);
      const head = new THREE.Mesh(screwHeadGeo, screwMetal);
      head.rotation.x = Math.PI / 2;
      screwG.add(head);
      const s1 = new THREE.Mesh(slotGeo, darkMat);
      s1.position.z = 0.012;
      const s2 = new THREE.Mesh(slotGeo, darkMat);
      s2.position.z = 0.012;
      s2.rotation.z = Math.PI / 2;
      screwG.add(s1, s2);
      root.add(screwG);
    }

    // 3. Top Half Glossy Black Screen Bezel & Dynamic 3D OLED Display
    const BEZEL_W = 2.66;
    const BEZEL_H = 1.66;
    const bezelGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(BEZEL_W, BEZEL_H, 0.2), {
        depth: 0.03,
        bevelEnabled: true,
        bevelThickness: 0.022,
        bevelSize: 0.022,
        bevelSegments: 4,
        curveSegments: 14,
      })
    );
    bezelGeo.center();
    const bezelMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x101217,
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
    );
    const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
    bezelMesh.position.set(0, 0.59, FRONT_Z + 0.002);
    root.add(bezelMesh);

    const oledCanvas = document.createElement("canvas");
    oledCanvas.width = OLED_W;
    oledCanvas.height = OLED_H;
    const oledCtx = oledCanvas.getContext("2d");
    const oledTex = track(new THREE.CanvasTexture(oledCanvas));
    oledTex.colorSpace = THREE.SRGBColorSpace;
    oledTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const SCREEN_W = 2.48;
    const SCREEN_H = 1.5;
    const screenGeo = track(
      new THREE.ShapeGeometry(roundedRectShape(SCREEN_W, SCREEN_H, 0.14), 16)
    );
    normalizePlanarUVs(screenGeo, SCREEN_W, SCREEN_H);
    const screenMat = track(
      new THREE.MeshPhysicalMaterial({
        map: oledTex,
        emissiveMap: oledTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.88,
        roughness: 0.1,
        metalness: 0.0,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
      })
    );
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, 0.59, FRONT_Z + 0.042);
    screenMesh.userData.kind = "screen";
    root.add(screenMesh);

    // Interactive hardware hit targets
    const interactiveMeshes: THREE.Object3D[] = [screenMesh];

    // 4. 3 Front Round Tactile Push Buttons (Instagram, LinkedIn, GitHub SVG Caps)
    const btnConfigs: {
      x: number;
      action: PagerHardwareAction;
      icon: SocialButtonIcon;
    }[] = [
      { x: -1.04, action: "btn1-instagram", icon: "instagram" },
      { x: -0.64, action: "btn2-linkedin", icon: "linkedin" },
      { x: -0.24, action: "btn3-github", icon: "github" },
    ];
    const smallBtnMeshes: { mesh: THREE.Object3D; baseZ: number; press: number }[] = [];
    const btnCapGeo = track(new THREE.CylinderGeometry(0.135, 0.148, 0.12, 28));
    const btnFaceGeo = track(new THREE.CircleGeometry(0.128, 32));
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    btnConfigs.forEach(({ x, action, icon }, idx) => {
      const btnGroup = new THREE.Group();
      const baseZ = FRONT_Z + 0.036;
      btnGroup.position.set(x, -0.58, baseZ);

      const m = new THREE.Mesh(btnCapGeo, matteButtonMat);
      m.rotation.x = Math.PI / 2;
      m.userData.kind = "button";
      m.userData.action = action;
      m.userData.idx = idx;

      const iconTex = track(createButtonIconTexture(icon));
      iconTex.anisotropy = maxAniso;
      const faceMat = track(
        new THREE.MeshPhysicalMaterial({
          map: iconTex,
          roughness: 0.42,
          metalness: 0.06,
          clearcoat: 0.16,
        })
      );
      const face = new THREE.Mesh(btnFaceGeo, faceMat);
      face.position.z = 0.0615;
      face.userData.kind = "button";
      face.userData.action = action;
      face.userData.idx = idx;

      btnGroup.add(m, face);
      root.add(btnGroup);
      interactiveMeshes.push(m, face);
      smallBtnMeshes.push({ mesh: btnGroup, baseZ, press: 0 });
    });

    // 5. 3 Horizontal Speaker Vent Slots
    const ventGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(0.56, 0.044, 0.02), {
        depth: 0.02,
        bevelEnabled: false,
        curveSegments: 8,
      })
    );
    ventGeo.center();
    [-0.96, -1.06, -1.16].forEach((vy) => {
      const v = new THREE.Mesh(ventGeo, darkMat);
      v.position.set(-0.92, vy, FRONT_Z - 0.002);
      root.add(v);
    });

    // 6. Debossed Pixel Smiley + Star Emblem on Front Shell
    const emblemTex = track(createPixelEmblemTexture());
    const emblemMat = track(
      new THREE.MeshBasicMaterial({
        map: emblemTex,
        transparent: true,
        depthWrite: false,
      })
    );
    const emblemMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.68, 0.34)),
      emblemMat
    );
    emblemMesh.position.set(-0.18, -1.06, FRONT_Z + 0.004);
    root.add(emblemMesh);

    // 7. Large Black :) Smiley Rotary Knob (Rotatable + Clickable!)
    const dialTex = track(createDialSmileyTexture());
    const dialTopMat = track(
      new THREE.MeshPhysicalMaterial({
        map: dialTex,
        roughness: 0.42,
        metalness: 0.06,
        clearcoat: 0.14,
      })
    );
    const dialGroup = new THREE.Group();
    const dialBaseZ = FRONT_Z + 0.045;
    dialGroup.position.set(0.78, -0.82, dialBaseZ);
    const dialBody = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.39, 0.415, 0.16, 40)),
      matteButtonMat
    );
    dialBody.rotation.x = Math.PI / 2;
    dialBody.userData.kind = "dial";
    const dialFace = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.375, 40)),
      dialTopMat
    );
    dialFace.position.z = 0.082;
    dialFace.userData.kind = "dial";
    dialGroup.add(dialBody, dialFace);
    root.add(dialGroup);
    interactiveMeshes.push(dialBody, dialFace);

    // 8. Right-Edge Hardware: 4 Louvers, Rotatable Knurled Jog Wheel, 2 Clickable Side Buttons
    const RIGHT_X = SHELL_W * 0.5 + 0.12;
    const sideSlotGeo = track(new THREE.BoxGeometry(0.03, 0.052, 0.36));
    [0.82, 0.94, 1.06, 1.18].forEach((sy) => {
      const sl = new THREE.Mesh(sideSlotGeo, darkMat);
      sl.position.set(RIGHT_X - 0.005, sy, -0.02);
      sl.rotation.x = 0.25;
      root.add(sl);
    });

    const jogGroup = new THREE.Group();
    jogGroup.position.set(RIGHT_X + 0.04, 0.14, -0.02);
    const jogCore = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 32)),
      matteButtonMat
    );
    jogCore.rotation.z = Math.PI / 2;
    jogCore.userData.kind = "jog";
    jogGroup.add(jogCore);
    interactiveMeshes.push(jogCore);

    const ribGeo = track(new THREE.BoxGeometry(0.165, 0.032, 0.032));
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const rib = new THREE.Mesh(ribGeo, darkMat);
      rib.position.set(0, Math.cos(ang) * 0.275, Math.sin(ang) * 0.275);
      rib.rotation.x = ang;
      rib.userData.kind = "jog";
      jogGroup.add(rib);
      interactiveMeshes.push(rib);
    }
    root.add(jogGroup);

    const pillGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(0.16, 0.24, 0.075), {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 3,
      })
    );
    pillGeo.center();
    const sideBtns: { mesh: THREE.Mesh; baseX: number; press: number }[] = [];
    const sideActions: PagerHardwareAction[] = ["side1-plug", "side2-replay"];
    [-0.48, -0.86].forEach((py, idx) => {
      const p = new THREE.Mesh(pillGeo, matteButtonMat);
      p.rotation.y = Math.PI / 2;
      const baseX = RIGHT_X + 0.012;
      p.position.set(baseX, py, -0.02);
      p.userData.kind = "side-btn";
      p.userData.idx = idx;
      p.userData.action = sideActions[idx];
      root.add(p);
      interactiveMeshes.push(p);
      sideBtns.push({ mesh: p, baseX, press: 0 });
    });

    // 9. Bottom-Edge Recessed USB-C Port + Silver Rim
    const BOT_Y = -(SHELL_H * 0.5 + 0.12);
    const usbcGroup = new THREE.Group();
    usbcGroup.position.set(0, BOT_Y + 0.002, 0.02);
    usbcGroup.rotation.x = Math.PI / 2;

    const rimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xbac0c8,
        roughness: 0.24,
        metalness: 0.92,
      })
    );
    const goldPinMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe3b857,
        roughness: 0.3,
        metalness: 0.9,
      })
    );

    const portOuter = new THREE.Mesh(
      track(
        new THREE.ExtrudeGeometry(roundedRectShape(0.64, 0.22, 0.1), {
          depth: 0.03,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.01,
          bevelSegments: 3,
        })
      ),
      rimMat
    );
    portOuter.geometry.center();
    usbcGroup.add(portOuter);

    const portHole = new THREE.Mesh(
      track(
        new THREE.ExtrudeGeometry(roundedRectShape(0.55, 0.15, 0.072), {
          depth: 0.04,
          bevelEnabled: false,
        })
      ),
      darkMat
    );
    portHole.geometry.center();
    portHole.position.z = 0.004;
    usbcGroup.add(portHole);

    const tongueMat = track(
      new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.5, metalness: 0.3 })
    );
    const tongue = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.032, 0.032)),
      tongueMat
    );
    tongue.position.z = 0.01;
    usbcGroup.add(tongue);
    root.add(usbcGroup);

    // 10. Full 3D USB-C Connector Plug + Ribbed Boot + Live Deformable 3D Cable!
    const plugGroup = new THREE.Group();
    const PLUG_SEATED_Y = BOT_Y - 0.13; // Rubber gasket seats flush right against port mouth
    plugGroup.position.set(0, PLUG_SEATED_Y, 0.02);
    root.add(plugGroup);

    // Metallic silver USB-C prong pointing upward (+Y) into socket
    const prongGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(0.49, 0.132, 0.062), {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 2,
      })
    );
    prongGeo.center();
    const prongMesh = new THREE.Mesh(prongGeo, rimMat);
    prongMesh.rotation.x = Math.PI / 2;
    prongMesh.position.y = 0.25;
    plugGroup.add(prongMesh);

    // Dark recessed interior of metallic prong tip + 4 visible gold contact pins
    const prongHoleGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(0.42, 0.088, 0.04), {
        depth: 0.04,
        bevelEnabled: false,
      })
    );
    prongHoleGeo.center();
    const prongHole = new THREE.Mesh(prongHoleGeo, darkMat);
    prongHole.rotation.x = Math.PI / 2;
    prongHole.position.y = 0.415;
    plugGroup.add(prongHole);

    const pinGeo = track(new THREE.BoxGeometry(0.038, 0.04, 0.018));
    [-0.12, -0.04, 0.04, 0.12].forEach((px) => {
      const pin = new THREE.Mesh(pinGeo, goldPinMat);
      pin.position.set(px, 0.415, 0);
      plugGroup.add(pin);
    });

    // Black rubber gasket collar
    const gasketGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(0.56, 0.19, 0.085), {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      })
    );
    gasketGeo.center();
    const gasketMesh = new THREE.Mesh(gasketGeo, darkMat);
    gasketMesh.rotation.x = Math.PI / 2;
    gasketMesh.position.y = 0.08;
    plugGroup.add(gasketMesh);

    // Vivid textured orange connector housing body
    const plugBodyGeo = track(
      new THREE.ExtrudeGeometry(roundedRectShape(0.76, 0.34, 0.14), {
        depth: 0.56,
        bevelEnabled: true,
        bevelThickness: 0.045,
        bevelSize: 0.045,
        bevelSegments: 5,
      })
    );
    plugBodyGeo.center();
    const plugBodyMesh = new THREE.Mesh(plugBodyGeo, orangeShellMat);
    plugBodyMesh.rotation.x = Math.PI / 2;
    plugBodyMesh.position.y = -0.23;
    plugBodyMesh.userData.kind = "plug";
    plugGroup.add(plugBodyMesh);

    // Matching pixel smiley + star emblem on front of 3D connector housing
    const plugEmblem = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.56, 0.28)),
      emblemMat
    );
    plugEmblem.position.set(0.02, -0.23, 0.22);
    plugGroup.add(plugEmblem);

    // 5 Tapering Strain-Relief Ribs below orange connector housing
    const ribRadii = [0.21, 0.185, 0.165, 0.145, 0.128];
    ribRadii.forEach((rad, i) => {
      const rGeo = track(new THREE.CylinderGeometry(rad, rad * 0.96, 0.042, 24));
      const rMesh = new THREE.Mesh(rGeo, orangeShellMat);
      rMesh.position.y = -0.57 - i * 0.068;
      plugGroup.add(rMesh);

      if (i < ribRadii.length - 1) {
        const neckGeo = track(
          new THREE.CylinderGeometry(rad * 0.72, rad * 0.72, 0.032, 20)
        );
        const neck = new THREE.Mesh(neckGeo, darkMat);
        neck.position.y = -0.604 - i * 0.068;
        plugGroup.add(neck);
      }
    });

    // Anchor marker nested cleanly inside base of final strain-relief collar
    const bootAnchor = new THREE.Object3D();
    bootAnchor.position.set(0, -0.845, 0);
    plugGroup.add(bootAnchor);

    // Interactive click on plug itself toggles attach/detach too
    plugBodyMesh.userData.action = "btn3-plug";
    interactiveMeshes.push(plugBodyMesh);

    // Live Deformable 3D Cable Mesh in Scene Space
    const cable = createDeformableCable(cableMat, 28, 14, 0.122);
    track(cable.geo);
    scene.add(cable.mesh);

    // Resize handling
    const handleResize = () => {
      const w = container.clientWidth || 600;
      const h = container.clientHeight || 520;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Raycast + Interactive Knob Rotation + Free 3D Orbit
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    type DragTarget =
      | { kind: "none" }
      | { kind: "orbit" }
      | { kind: "dial"; lastAngle: number; accum: number }
      | { kind: "jog"; lastY: number; accum: number };

    let dragTarget: DragTarget = { kind: "none" };
    let pointerDownPos = { x: 0, y: 0 };
    let prevPointerPos = { x: 0, y: 0 };
    let pointerMoved = false;
    let lastOrbitReleaseAt = -10000;

    let hoverYaw = 0;
    let hoverPitch = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let currYaw = -0.32;
    let currPitch = -0.22;

    let dialAngle = 0;
    let dialPress = 0;
    let jogAngle = 0;
    let brightness = 1.0;

    const baseHeroYaw = -0.32;
    const baseHeroPitch = -0.22;
    const baseHeroRoll = 0.065;

    const bootWorldPos = new THREE.Vector3();
    const cableDirWorld = new THREE.Vector3();
    const endCablePos = new THREE.Vector3();
    const plugQuatWorld = new THREE.Quaternion();

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const projectWorldToScreen = (worldPos: THREE.Vector3) => {
      const v = worldPos.clone().project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        x: rect.left + ((v.x + 1) * 0.5) * rect.width,
        y: rect.top + ((-v.y + 1) * 0.5) * rect.height,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerMoved = false;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      prevPointerPos = { x: e.clientX, y: e.clientY };
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);

      if (hits.length > 0) {
        const kind = hits[0].object.userData.kind as string | undefined;
        if (kind === "dial") {
          const dialWorld = new THREE.Vector3();
          dialGroup.getWorldPosition(dialWorld);
          const ctr = projectWorldToScreen(dialWorld);
          dragTarget = {
            kind: "dial",
            lastAngle: Math.atan2(e.clientY - ctr.y, e.clientX - ctr.x),
            accum: 0,
          };
          renderer.domElement.setPointerCapture(e.pointerId);
          renderer.domElement.style.cursor = "grabbing";
          return;
        }
        if (kind === "jog") {
          dragTarget = { kind: "jog", lastY: e.clientY, accum: 0 };
          renderer.domElement.setPointerCapture(e.pointerId);
          renderer.domElement.style.cursor = "ns-resize";
          return;
        }
      }

      dragTarget = { kind: "orbit" };
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = "grabbing";
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      hoverYaw = nx * 0.14;
      hoverPitch = ny * 0.11;

      if (dragTarget.kind !== "none") {
        if (
          Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) >
          5
        ) {
          pointerMoved = true;
        }
      }

      if (dragTarget.kind === "dial") {
        const dialWorld = new THREE.Vector3();
        dialGroup.getWorldPosition(dialWorld);
        const ctr = projectWorldToScreen(dialWorld);
        const ang = Math.atan2(e.clientY - ctr.y, e.clientX - ctr.x);
        let dAng = ang - dragTarget.lastAngle;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        dragTarget.lastAngle = ang;
        dialAngle -= dAng;
        dragTarget.accum += Math.abs(dAng);
        brightness = Math.max(0.55, Math.min(1.0, brightness - dAng * 0.15));
        if (dragTarget.accum > 0.35) {
          dragTarget.accum = 0;
          propsRef.current.onHardwareAction("dial-spin");
        }
        return;
      }

      if (dragTarget.kind === "jog") {
        const dy = e.clientY - dragTarget.lastY;
        dragTarget.lastY = e.clientY;
        jogAngle += dy * 0.028;
        dragTarget.accum += Math.abs(dy);
        if (dragTarget.accum > 36) {
          dragTarget.accum = 0;
          propsRef.current.onHardwareAction("jog-spin");
        }
        return;
      }

      if (dragTarget.kind === "orbit") {
        const dx = e.clientX - prevPointerPos.x;
        const dy = e.clientY - prevPointerPos.y;
        prevPointerPos = { x: e.clientX, y: e.clientY };
        dragYaw = Math.max(-1.25, Math.min(1.25, dragYaw + dx * 0.0085));
        dragPitch = Math.max(-0.95, Math.min(0.95, dragPitch + dy * 0.0085));
        return;
      }

      // Hover cursor
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const k = hits[0].object.userData.kind;
        if (k === "screen") {
          const uv = hits[0].uv;
          const overCard =
            propsRef.current.screenPhase === "contact" &&
            !!uv &&
            uv.y >= 0.14 &&
            uv.y <= 0.65;
          renderer.domElement.style.cursor = overCard ? "pointer" : "grab";
        } else {
          renderer.domElement.style.cursor =
            k === "jog" ? "ns-resize" : "pointer";
        }
      } else {
        renderer.domElement.style.cursor = "grab";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
      if (dragTarget.kind === "orbit") {
        lastOrbitReleaseAt = performance.now();
      }
      dragTarget = { kind: "none" };
      renderer.domElement.style.cursor = "grab";

      if (!pointerMoved) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(interactiveMeshes, false);
        if (hits.length > 0) {
          const obj = hits[0].object;
          const kind = obj.userData.kind as string | undefined;
          const action = obj.userData.action as PagerHardwareAction | undefined;

          if (kind === "button" && action) {
            const idx = (obj.userData.idx as number) ?? 0;
            smallBtnMeshes[idx].press = 1;
            propsRef.current.onHardwareAction(action);
          } else if (kind === "side-btn" && action) {
            const idx = (obj.userData.idx as number) ?? 0;
            sideBtns[idx].press = 1;
            propsRef.current.onHardwareAction(action);
          } else if (kind === "dial") {
            dialPress = 1;
            dialAngle += Math.PI * 0.4;
            propsRef.current.onHardwareAction("dial-click");
          } else if (kind === "jog") {
            jogAngle += Math.PI * 0.5;
            propsRef.current.onHardwareAction("jog-spin");
          } else if (kind === "plug" && action) {
            propsRef.current.onHardwareAction(action);
          } else if (kind === "screen" && propsRef.current.screenPhase === "contact") {
            const uv = hits[0].uv;
            if (uv && uv.y >= 0.4 && uv.y <= 0.66) {
              propsRef.current.onHardwareAction("screen-email");
            } else if (uv && uv.y >= 0.13 && uv.y < 0.4) {
              propsRef.current.onHardwareAction("screen-call");
            }
          }
        }
      }
    };

    const onPointerLeave = () => {
      hoverYaw = 0;
      hoverPitch = 0;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", onPointerDown);
    domEl.addEventListener("pointermove", onPointerMove);
    domEl.addEventListener("pointerup", onPointerUp);
    domEl.addEventListener("pointerleave", onPointerLeave);

    let rafId: number | null = null;
    const t0 = performance.now();
    let lastDraw = 0;

    const tick = (now: number) => {
      const {
        screenPhase: curPhase,
        cablePhase: curCable,
        reducedMotion: rm,
        inViewport: active,
        onFloatSample: sampleCb,
      } = propsRef.current;

      if (active) {
        const tSec = (now - t0) / 1000;
        const pAge = Math.max(0, (now - phaseChangeAtRef.current) / 1000);
        const cAge = Math.max(0, (now - cableChangeAtRef.current) / 1000);

        // Redraw 3D OLED CanvasTexture cleanly
        if (oledCtx && now - lastDraw > 14) {
          lastDraw = now;
          drawPagerOledScreen(oledCtx, {
            phase: curPhase,
            timeSec: tSec,
            phaseAgeSec: pAge,
            cableConnected: curCable === "seated",
            brightness,
          });
          oledTex.needsUpdate = true;
        }

        // Smooth return to hero pose 1.8s after dragging finishes
        if (dragTarget.kind !== "orbit" && now - lastOrbitReleaseAt > 1800) {
          dragYaw *= 0.94;
          dragPitch *= 0.94;
        }

        let floatY = rm ? 0 : Math.sin(tSec * 1.45) * 0.085;
        let floatZRoll = rm ? 0 : Math.sin(tSec * 1.05) * 0.018;
        const floatXPitch = rm ? 0 : Math.cos(tSec * 1.15) * 0.018;

        // Subtle upward mechanical contact recoil when 3D USB-C plug seats
        const impAt = connectImpulseAtRef.current;
        if (!rm && impAt > 0) {
          const impAge = (now - impAt) / 1000;
          if (impAge < 1.1) {
            floatY += Math.exp(-impAge * 6.5) * Math.cos(impAge * 16.0) * 0.075;
            floatZRoll += Math.exp(-impAge * 6.5) * Math.sin(impAge * 14.0) * 0.016;
          }
        }

        const targetYaw = baseHeroYaw + hoverYaw + dragYaw;
        const targetPitch = baseHeroPitch + hoverPitch + dragPitch + floatXPitch;
        currYaw += (targetYaw - currYaw) * 0.14;
        currPitch += (targetPitch - currPitch) * 0.14;

        root.position.set(0, floatY + 0.16, 0);
        root.rotation.set(currPitch, currYaw, baseHeroRoll + floatZRoll);

        // 3D USB-C Plug insertion & alignment kinematics
        let plugOffsetY = 0;
        let plugOffsetX = 0;
        let plugPitch = 0;
        let showCable = true;

        if (curCable === "hidden") {
          plugOffsetY = -2.9;
          plugOffsetX = 0.65;
          showCable = false;
        } else if (curCable === "approaching") {
          const k = easeOutCubic(clamp01(cAge / 0.72));
          plugOffsetX = 0.65 * (1 - k);
          plugOffsetY = -2.4 + 1.88 * k; // Halts cleanly ~0.52 beneath USB-C socket
          plugPitch = 0.18 * (1 - k);
        } else if (curCable === "paused") {
          plugOffsetY = -0.52 + Math.sin(cAge * 5) * 0.012;
        } else if (curCable === "inserting") {
          const k = easeInOutCubic(clamp01(cAge / 0.28));
          plugOffsetY = -0.52 * (1 - k);
        } else if (curCable === "detaching") {
          const k = easeInOutCubic(clamp01(cAge / 0.42));
          plugOffsetY = -2.8 * k;
          plugOffsetX = 0.55 * k;
          if (k >= 0.98) showCable = false;
        } else {
          // seated
          plugOffsetY = 0;
          plugOffsetX = 0;
        }

        plugGroup.visible = showCable;
        cable.mesh.visible = showCable;
        plugGroup.position.set(plugOffsetX, PLUG_SEATED_Y + plugOffsetY, 0.02);
        plugGroup.rotation.set(plugPitch, 0, 0);

        // Sync mechanical buttons & knobs
        for (const btn of smallBtnMeshes) {
          btn.press *= 0.84;
          btn.mesh.position.z = btn.baseZ - btn.press * 0.045;
        }
        for (const sb of sideBtns) {
          sb.press *= 0.84;
          sb.mesh.position.x = sb.baseX - sb.press * 0.04;
        }
        dialPress *= 0.84;
        dialGroup.position.z = dialBaseZ - dialPress * 0.048;
        dialGroup.rotation.z += (dialAngle - dialGroup.rotation.z) * 0.25;
        jogGroup.rotation.x += (jogAngle - jogGroup.rotation.x) * 0.25;

        // Update matrixWorld and compute live Bezier 3D cord starting at ribbed boot!
        root.updateMatrixWorld(true);
        if (showCable) {
          bootAnchor.getWorldPosition(bootWorldPos);
          plugGroup.getWorldQuaternion(plugQuatWorld);
          cableDirWorld.set(0, -1, 0).applyQuaternion(plugQuatWorld).normalize();
          endCablePos.set(0.45, -4.6, -0.35);
          cable.update(bootWorldPos, cableDirWorld, endCablePos);
        }

        if (sampleCb) {
          sampleCb((floatY + 0.085) / 0.17);
        }

        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro.disconnect();
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("pointerleave", onPointerLeave);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (domEl.parentElement === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="pager-webgl-fallback">
        <p className="font-zeyada">
          3D WebGL unavailable — reach me directly below
        </p>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="pager-3d-viewport"
      aria-label="Interactive 3D orange handheld pager model with USB-C cable — drag pager or knobs to rotate and click buttons"
    />
  );
}
