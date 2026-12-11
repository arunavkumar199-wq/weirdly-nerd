export interface Project {
  id: string;
  title: string;
  category: string;
  description: string;
  image: string;
  technologies?: string[];
  href?: string;
}

export type DepthTier = "foreground" | "midground" | "background";

export interface ShowcaseSlotConfig {
  /** Base horizontal center inside panel (percentage of panel width, 0-100). */
  baseX: number;
  /** Base vertical center inside panel (percentage of panel height, 0-100). */
  baseY: number;
  /** Responsive card width as percentage of panel width on desktop / tablet / mobile. */
  widthPct: {
    desktop: number;
    tablet: number;
    mobile: number;
  };
  /** Card aspect ratio (width / height) for varied editorial framing. */
  aspectRatio: number;
  /** Elliptical horizontal orbit radius in % of panel width. */
  orbitRx: number;
  /** Elliptical vertical orbit radius in % of panel height. */
  orbitRy: number;
  /** Starting phase angle in radians (deterministic per slot). */
  phase: number;
  /** Independent orbital period in seconds (10s - 18s). */
  duration: number;
  /** Staggered start offset in seconds. */
  delay: number;
  /** Resting tilt in degrees. */
  baseRotate: number;
  /** Peak rotational sway amplitude in degrees. */
  rotAmp: number;
  /** Minimum / maximum depth scale across the orbit. */
  scaleRange: [number, number];
  /** Default depth tier used in reduced-motion / static mode. */
  tier: DepthTier;
  showOnTablet: boolean;
  showOnMobile: boolean;
}

export const PORTFOLIO_PROJECTS: Project[] = [
  {
    id: "solarch",
    title: "Solarch — TypeScript Backend-as-a-Service",
    category: "Developer Platform",
    description:
      "Developer-focused TypeScript platform and cloud console scaled past 40,000+ downloads.",
    image: "/projects/solarch.webp",
    technologies: ["TypeScript", "React", "Node.js", "PostgreSQL"],
  },
  {
    id: "thryvane",
    title: "Thryvane — Design Intelligence Engine",
    category: "Design Systems",
    description:
      "Deterministic design token compiler, component state matrix, and WCAG contrast auditor.",
    image: "/projects/thryvane.webp",
    technologies: ["TypeScript", "W3C DTCG", "Playwright"],
  },
  {
    id: "agent-telemetry",
    title: "Agentic Runtime Pipeline",
    category: "AI & Systems",
    description:
      "Execution traces, eval metrics, and routing latency dashboard for autonomous workflows.",
    image: "/projects/telemetry-dash.webp",
    technologies: ["Python", "Agentic AI", "React"],
  },
  {
    id: "mobile-workspace",
    title: "Client Workspace Mobile",
    category: "Mobile Application",
    description:
      "Compact sprint telemetry and client delivery interface engineered for mobile workflows.",
    image: "/projects/mobile-app.webp",
    technologies: ["React", "TypeScript", "UI/UX"],
  },
  {
    id: "atelier-apparel",
    title: "Apparel Brand Identity & Packaging",
    category: "Branding & Commerce",
    description:
      "Physical packaging direction and visual identity scaled from scratch with my brother.",
    image: "/projects/packaging-brand.webp",
    technologies: ["Branding", "Art Direction", "Operations"],
  },
  {
    id: "kinetic-identity",
    title: "Kinetic Wave Visual Study",
    category: "Motion & Shaders",
    description:
      "Procedural light refraction and rhythmic surface study for digital product launches.",
    image: "/projects/kinetic-turbine.webp",
    technologies: ["Three.js", "WebGL", "GLSL"],
  },
  {
    id: "orbital-interface",
    title: "Orbital Mechanics Showcase",
    category: "3D Web Experience",
    description:
      "Metallic concentric ring visual built for interactive hardware and audio showcases.",
    image: "/projects/orbital-core.webp",
    technologies: ["WebGL", "GSAP", "Motion"],
  },
  {
    id: "spatial-pavilion",
    title: "Architectural Grid Study",
    category: "Visual Direction",
    description:
      "Clean geometric daylight study exploring structural minimalism and shadow pacing.",
    image: "/projects/arch-pavilion.webp",
    technologies: ["Direction", "Spatial UI"],
  },
  {
    id: "spectrum-flow",
    title: "Gradient Surface System",
    category: "Product Visual",
    description:
      "Soft chromatic gradient material exploration for SaaS landing surfaces.",
    image: "/projects/gradient-wave.webp",
    technologies: ["Design", "Color Systems"],
  },
  {
    id: "monolith-contrast",
    title: "Monolith Editorial Contrast",
    category: "Brand Architecture",
    description:
      "High-contrast monochrome spatial composition balancing stark mass and negative space.",
    image: "/projects/mono-forms.webp",
    technologies: ["Typography", "Identity"],
  },
  {
    id: "modular-hardware",
    title: "Modular Prototype Assemblies",
    category: "Hardware & CAD",
    description:
      "Tactile material and modular component experiments bridging hardware and industrial form.",
    image: "/projects/industrial-modular.webp",
    technologies: ["CAD", "Prototyping", "IoT"],
  },
  {
    id: "paper-craft",
    title: "Tactile Paper & Form Study",
    category: "Editorial Craft",
    description:
      "Layered paper relief and light-grazed texture system translated onto digital canvases.",
    image: "/projects/sculpted-paper.webp",
    technologies: ["Paper Physics", "Illustration"],
  },
];

/**
 * Spatial & orbital configurations for 12 floating cards surrounding the center headline.
 * Kept strictly separate from Project metadata so projects can be reordered or swapped freely.
 */
export const SHOWCASE_SLOTS: ShowcaseSlotConfig[] = [
  // Slot 0 — Upper-left / Featured candidate (Solarch)
  {
    baseX: 25,
    baseY: 34,
    widthPct: { desktop: 16.5, tablet: 21, mobile: 31 },
    aspectRatio: 1.48,
    orbitRx: 14,
    orbitRy: 11,
    phase: 0.45,
    duration: 12,
    delay: 0,
    baseRotate: -1.2,
    rotAmp: 2.2,
    scaleRange: [0.78, 1.06],
    tier: "foreground",
    showOnTablet: true,
    showOnMobile: true,
  },
  // Slot 1 — Upper-centre (Thryvane)
  {
    baseX: 51,
    baseY: 22,
    widthPct: { desktop: 14.5, tablet: 19, mobile: 28 },
    aspectRatio: 1.4,
    orbitRx: 19,
    orbitRy: 8,
    phase: 1.35,
    duration: 15,
    delay: -2.1,
    baseRotate: 1.4,
    rotAmp: 1.8,
    scaleRange: [0.75, 1.02],
    tier: "midground",
    showOnTablet: true,
    showOnMobile: true,
  },
  // Slot 2 — Upper-right (Telemetry Dashboard)
  {
    baseX: 74,
    baseY: 31,
    widthPct: { desktop: 15.5, tablet: 20, mobile: 29 },
    aspectRatio: 1.56,
    orbitRx: 15,
    orbitRy: 10,
    phase: 2.25,
    duration: 10,
    delay: -1.4,
    baseRotate: 2.1,
    rotAmp: 2.4,
    scaleRange: [0.76, 1.05],
    tier: "foreground",
    showOnTablet: true,
    showOnMobile: true,
  },
  // Slot 3 — Middle-left tall portrait (Mobile App)
  {
    baseX: 19,
    baseY: 60,
    widthPct: { desktop: 11.2, tablet: 15, mobile: 24 },
    aspectRatio: 0.72,
    orbitRx: 12,
    orbitRy: 12,
    phase: 3.15,
    duration: 18,
    delay: -4.2,
    baseRotate: -2.4,
    rotAmp: 2.6,
    scaleRange: [0.74, 1.04],
    tier: "foreground",
    showOnTablet: true,
    showOnMobile: true,
  },
  // Slot 4 — Middle-right (Packaging / Brand)
  {
    baseX: 79,
    baseY: 57,
    widthPct: { desktop: 14, tablet: 18.5, mobile: 28 },
    aspectRatio: 1.45,
    orbitRx: 13,
    orbitRy: 11,
    phase: 4.1,
    duration: 13,
    delay: -3.0,
    baseRotate: -1.6,
    rotAmp: 2.0,
    scaleRange: [0.76, 1.04],
    tier: "foreground",
    showOnTablet: true,
    showOnMobile: true,
  },
  // Slot 5 — Lower-left (Kinetic Wave)
  {
    baseX: 31,
    baseY: 73,
    widthPct: { desktop: 14.5, tablet: 19, mobile: 28 },
    aspectRatio: 1.42,
    orbitRx: 16,
    orbitRy: 9,
    phase: 5.05,
    duration: 16,
    delay: -5.4,
    baseRotate: 1.8,
    rotAmp: 2.3,
    scaleRange: [0.72, 1.0],
    tier: "midground",
    showOnTablet: true,
    showOnMobile: true,
  },
  // Slot 6 — Lower-centre square (Orbital Core)
  {
    baseX: 53,
    baseY: 76,
    widthPct: { desktop: 13.2, tablet: 17, mobile: 25 },
    aspectRatio: 1.08,
    orbitRx: 18,
    orbitRy: 8,
    phase: 5.85,
    duration: 11,
    delay: -1.8,
    baseRotate: -1.0,
    rotAmp: 2.1,
    scaleRange: [0.78, 1.05],
    tier: "foreground",
    showOnTablet: true,
    showOnMobile: false,
  },
  // Slot 7 — Lower-right (Architectural Pavilion)
  {
    baseX: 72,
    baseY: 74,
    widthPct: { desktop: 12.6, tablet: 17, mobile: 24 },
    aspectRatio: 1.0,
    orbitRx: 15,
    orbitRy: 10,
    phase: 0.95,
    duration: 14,
    delay: -6.1,
    baseRotate: 2.3,
    rotAmp: 2.0,
    scaleRange: [0.73, 0.98],
    tier: "midground",
    showOnTablet: true,
    showOnMobile: false,
  },
  // Slot 8 — Behind-left background gap (Gradient Wave)
  {
    baseX: 36,
    baseY: 45,
    widthPct: { desktop: 12.8, tablet: 16, mobile: 23 },
    aspectRatio: 1.65,
    orbitRx: 17,
    orbitRy: 11,
    phase: 2.75,
    duration: 17,
    delay: -2.9,
    baseRotate: -2.0,
    rotAmp: 1.6,
    scaleRange: [0.68, 0.94],
    tier: "background",
    showOnTablet: false,
    showOnMobile: false,
  },
  // Slot 9 — Behind-right background gap (Monolith)
  {
    baseX: 63,
    baseY: 44,
    widthPct: { desktop: 13.2, tablet: 16, mobile: 24 },
    aspectRatio: 1.44,
    orbitRx: 16,
    orbitRy: 12,
    phase: 3.7,
    duration: 13.5,
    delay: -4.6,
    baseRotate: 1.5,
    rotAmp: 1.9,
    scaleRange: [0.7, 0.96],
    tier: "background",
    showOnTablet: false,
    showOnMobile: false,
  },
  // Slot 10 — Upper-center-left bridge (Modular Hardware)
  {
    baseX: 40,
    baseY: 26,
    widthPct: { desktop: 11.8, tablet: 15, mobile: 23 },
    aspectRatio: 1.0,
    orbitRx: 14,
    orbitRy: 9,
    phase: 4.65,
    duration: 14.5,
    delay: -1.1,
    baseRotate: -1.8,
    rotAmp: 2.2,
    scaleRange: [0.72, 0.98],
    tier: "background",
    showOnTablet: false,
    showOnMobile: false,
  },
  // Slot 11 — Lower-center-left portrait (Sculpted Paper)
  {
    baseX: 43,
    baseY: 66,
    widthPct: { desktop: 10.6, tablet: 14, mobile: 22 },
    aspectRatio: 0.76,
    orbitRx: 16,
    orbitRy: 9,
    phase: 1.9,
    duration: 15.5,
    delay: -3.7,
    baseRotate: 1.9,
    rotAmp: 2.1,
    scaleRange: [0.71, 0.97],
    tier: "background",
    showOnTablet: false,
    showOnMobile: false,
  },
];
