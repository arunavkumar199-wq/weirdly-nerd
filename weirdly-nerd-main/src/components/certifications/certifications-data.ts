export interface CertificateItem {
  id: string;
  tabLabel: string;
  title: string;
  issuer: string;
  date: string;
  category: string;
  credentialId?: string;
  imageSrc: string;
  pdfSrc?: string;
  /** Horizontal left offset percentage for staggered file tabs */
  tabLeftPct: number;
  /** Tactile cardstock paper color + legible ink color */
  bg: string;
  ink: string;
  mutedInk: string;
  isDark?: boolean;
}

const FOLDER_PALETTES = [
  { bg: "#f7baa3", ink: "#3d251e", mutedInk: "rgba(61, 37, 30, 0.72)", isDark: false },
  { bg: "#e8b3a6", ink: "#3a221d", mutedInk: "rgba(58, 34, 29, 0.72)", isDark: false },
  { bg: "#e7e1d6", ink: "#14223b", mutedInk: "rgba(20, 34, 59, 0.68)", isDark: false },
  { bg: "#dfb28b", ink: "#342214", mutedInk: "rgba(52, 34, 20, 0.72)", isDark: false },
  { bg: "#f19b7a", ink: "#2f1912", mutedInk: "rgba(47, 25, 18, 0.74)", isDark: false },
];

const FRONT_DARK_PALETTE = {
  bg: "#14223b",
  ink: "#f8f5ee",
  mutedInk: "rgba(248, 245, 238, 0.74)",
  isDark: true,
};

// Staggered horizontal lanes so adjacent folder tabs never collide cleanly
const TAB_LANES = [5, 52, 24, 67, 11, 45, 70, 16, 56, 30, 64, 8, 46, 36];

function makeFolderStyle(index: number, total: number) {
  const palette =
    index === total - 1
      ? FRONT_DARK_PALETTE
      : FOLDER_PALETTES[index % FOLDER_PALETTES.length];
  return {
    tabLeftPct: TAB_LANES[index % TAB_LANES.length],
    ...palette,
  };
}

const RAW_CERTIFICATES: Omit<
  CertificateItem,
  "tabLeftPct" | "bg" | "ink" | "mutedInk" | "isDark"
>[] = [
  {
    id: "cert-01-claude-code",
    tabLabel: "Claude Code",
    title: "Claude Code in Action",
    issuer: "Anthropic",
    date: "Feb 2, 2026",
    category: "Agentic AI",
    credentialId: "vzkoqh4nbqjj",
    imageSrc: "/certifications/1.jpeg",
  },
  {
    id: "cert-02-osc-global",
    tabLabel: "Open Source Global",
    title: "Open Source Connect Global — Contributor",
    issuer: "NexFellow",
    date: "2026",
    category: "Open Source",
    imageSrc: "/certifications/2.jpeg",
  },
  {
    id: "cert-03-mcp-intro",
    tabLabel: "Model Context Protocol",
    title: "Introduction to Model Context Protocol",
    issuer: "Anthropic",
    date: "Feb 5, 2026",
    category: "AI Architecture",
    credentialId: "iik7i5ib47xi",
    imageSrc: "/certifications/3.jpeg",
  },
  {
    id: "cert-04-kaggle-prog",
    tabLabel: "Intro to Programming",
    title: "Intro to Programming",
    issuer: "Kaggle",
    date: "Feb 8, 2026",
    category: "Foundations",
    imageSrc: "/certifications/4.jpeg",
  },
  {
    id: "cert-05-gtf-markets",
    tabLabel: "Trading In The Zone",
    title: "Trading In The Zone — Elementary",
    issuer: "GTF · ISO 21001:2018",
    date: "Certified",
    category: "Markets",
    imageSrc: "/certifications/5.jpeg",
  },
  {
    id: "cert-06-ips-science",
    tabLabel: "Science Exhibition",
    title: "Inter-College Science Exhibition (Software & Apps)",
    issuer: "IPS Academy, Indore",
    date: "Mar 14, 2026",
    category: "Exhibition",
    imageSrc: "/certifications/6.jpeg",
  },
  {
    id: "cert-07-kaggle-python",
    tabLabel: "Python · Kaggle",
    title: "Python",
    issuer: "Kaggle",
    date: "Mar 27, 2026",
    category: "Programming",
    imageSrc: "/certifications/7.jpeg",
  },
  {
    id: "cert-08-sgsits-winner",
    tabLabel: "Winner · Robotics Sprint",
    title: "Winner — Obstacle Avoiding Sprint (AAROHAN)",
    issuer: "AICTE IDEA Lab · SGSITS Indore",
    date: "Oct 11–12, 2025",
    category: "1st Place",
    imageSrc: "/certifications/8.jpeg",
  },
  {
    id: "cert-09-masai-creator",
    tabLabel: "Creator-in-Residence",
    title: "Creator-in-Residence Program",
    issuer: "Masai",
    date: "Certified",
    category: "Leadership",
    imageSrc: "/certifications/9.jpeg",
  },
  {
    id: "cert-10-hackarena",
    tabLabel: "HackArena 2.0",
    title: "HackArena 2.0",
    issuer: "MasaiVERSE & Platform Commons",
    date: "Nov 29–30, 2025",
    category: "Hackathon",
    imageSrc: "/certifications/10.jpeg",
  },
  {
    id: "cert-11-feature-eng",
    tabLabel: "Feature Engineering",
    title: "Feature Engineering",
    issuer: "Kaggle",
    date: "Mar 28, 2026",
    category: "Machine Learning",
    imageSrc: "/certifications/11.jpeg",
  },
  {
    id: "cert-12-pandas",
    tabLabel: "Pandas · Kaggle",
    title: "Pandas",
    issuer: "Kaggle",
    date: "Mar 29, 2026",
    category: "Data Science",
    imageSrc: "/certifications/12.jpeg",
  },
  {
    id: "cert-13-iit-patna-pm",
    tabLabel: "IIT Patna · Agentic AI",
    title: "Product Management & Agentic AI",
    issuer: "Vishlesan i-Hub IIT Patna & Masai",
    date: "Mar 30, 2026",
    category: "PM & AI",
    credentialId: "iitp_pm_2504377",
    imageSrc: "/certifications/13.jpeg",
  },
  {
    id: "cert-14-isro-hackathon",
    tabLabel: "ISRO Antariksh '26",
    title: "Bharatiya Antariksh Hackathon 2026",
    issuer: "ISRO · Powered by Hack2skill",
    date: "2026",
    category: "National Hackathon",
    credentialId: "2026H2S06BAH-P07424",
    imageSrc: "/certifications/14.jpeg",
    pdfSrc: "/certifications/14.pdf",
  },
];

export const CERTIFICATIONS: CertificateItem[] = RAW_CERTIFICATES.map(
  (item, idx, arr) => ({
    ...item,
    ...makeFolderStyle(idx, arr.length),
  })
);
