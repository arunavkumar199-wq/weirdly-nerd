export type PagerState =
  | "idle"
  | "floating"
  | "particles"
  | "cable-entering"
  | "connecting"
  | "screen-startup"
  | "contact-ready";

export type ScreenPhase =
  | "blank"
  | "particles"
  | "scanline"
  | "orb"
  | "logo"
  | "contact";

export const PAGER_CONTACT_CONFIG = {
  name: "Jay Suryawanshi",
  phone: "7024501967",
  phoneDisplay: "7024501967",
  email: "jaysuryawanshi200716@gmail.com",
  emailSubject: "Portfolio Inquiry — Let's Connect",
  emailBody: "Hi Jay, I explored your portfolio and would love to connect.",
  socials: {
    instagram: "https://www.instagram.com/weirdly_nerd/",
    linkedin: "https://www.linkedin.com/in/weirdly-nerd",
    github: "https://github.com/weirdly-nerd",
  },
} as const;
