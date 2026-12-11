import manifest from "./manifest.json";

export interface MascotDefinition {
  slug: string;
  title: string;
  alt: string;
  assetSrc: string;
  sourceSrc: string;
  seed: number;
  sourceFile: string;
  sourceWidth: number;
  sourceHeight: number;
  sourceSha256: string;
  cutoutFile: string;
  cutoutWidth: number;
  cutoutHeight: number;
  cutoutSha256: string;
  aspectRatio: number;
}

const META_BY_FILE: Record<
  string,
  { slug: string; title: string; alt: string; seed: number }
> = {
  "chai-lover.png": {
    slug: "chai-lover",
    title: "Chai Lover",
    alt: "Illustrated mascot in a hoodie sitting on a block and sipping chai",
    seed: 1.7,
  },
  "fast-learner.png": {
    slug: "fast-learner",
    title: "Fast Learner",
    alt: "Illustrated mascot in a hoodie sitting on a block and reading an open book",
    seed: 2.9,
  },
  "jake-of-all-trades.png": {
    slug: "jake-of-all-trades",
    title: "Jack of All Trades",
    alt: "Illustrated mascot holding a Jack of Hearts playing card and a deck",
    seed: 4.3,
  },
  "portfolio.png": {
    slug: "portfolio",
    title: "Portfolio",
    alt: "Illustrated mascot resting chin on hand while seated on a block",
    seed: 5.8,
  },
  "problem-solver.png": {
    slug: "problem-solver",
    title: "Problem Solver",
    alt: "Illustrated mascot solving a Rubik's cube while seated on a block",
    seed: 7.1,
  },
  "programmer.png": {
    slug: "programmer",
    title: "Programmer",
    alt: "Illustrated mascot coding on a laptop while seated on a block",
    seed: 8.6,
  },
  "thinker-designer.png": {
    slug: "thinker-designer",
    title: "Thinker & Designer",
    alt: "Illustrated mascot holding a pencil and spiral sketchbook while brainstorming",
    seed: 10.2,
  },
};

export const MASCOTS: MascotDefinition[] = manifest.map((entry) => {
  const meta = META_BY_FILE[entry.sourceFile];
  if (!meta) {
    throw new Error(`Missing metadata mapping for ${entry.sourceFile}`);
  }
  return {
    slug: meta.slug,
    title: meta.title,
    alt: meta.alt,
    assetSrc: `/mascots/${entry.cutoutFile}`,
    sourceSrc: `/mascots-source/${entry.sourceFile}`,
    seed: meta.seed,
    sourceFile: entry.sourceFile,
    sourceWidth: entry.sourceWidth,
    sourceHeight: entry.sourceHeight,
    sourceSha256: entry.sourceSha256,
    cutoutFile: entry.cutoutFile,
    cutoutWidth: entry.cutoutWidth,
    cutoutHeight: entry.cutoutHeight,
    cutoutSha256: entry.cutoutSha256,
    aspectRatio: entry.aspectRatio,
  };
});

export const MASCOT_BY_SLUG: Record<string, MascotDefinition> = Object.fromEntries(
  MASCOTS.map((m) => [m.slug, m])
);

export { ChaiLoverMascot } from "./ChaiLoverMascot";
export { FastLearnerMascot } from "./FastLearnerMascot";
export { JakeOfAllTradesMascot } from "./JakeOfAllTradesMascot";
export { PortfolioMascot } from "./PortfolioMascot";
export { ProblemSolverMascot } from "./ProblemSolverMascot";
export { ProgrammerMascot } from "./ProgrammerMascot";
export { ThinkerDesignerMascot } from "./ThinkerDesignerMascot";
