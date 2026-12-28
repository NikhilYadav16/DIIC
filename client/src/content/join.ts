import type { FormationName } from "../stage/formations";
import type { NETWORK_ROLES } from "@diic/shared";

export const join = {
  tag: "Join Our Network",
  title: "Be Part of a Thriving Startup Ecosystem",
  intro: "Whether you're a mentor, investor, corporate partner, or ecosystem builder — DIIC's network is where the brightest connect, collaborate, and create impact.",
  stats: [
    { value: "Expert", label: "Mentorship" },
    { value: "Open", label: "to Partnerships" },
    { value: "Growing", label: "Community" },
    { value: "Dynamic", label: "Ecosystem" },
  ],
  roles: {
    tag: "How You Can Join",
    title: "Choose Your Role",
    intro: "Click the role that best describes you to learn more, then fill in the form below to express your interest.",
    items: [
      { title: "Mentor", shape: "star", text: "Share your expertise with early-stage founders. Guide startups through product, growth, fundraising, and beyond.", perks: ["Monthly 1-on-1 sessions with startups", "Access to DIIC events & Demo Days", "Listed on DIIC Mentor Directory", "Opportunity to co-invest"] },
      { title: "Investor / Angel", shape: "steps", text: "Get early access to DIIC's vetted startup pipeline. Review pitch decks, attend Demo Days, and co-invest with peers.", perks: ["Curated deal flow from DIIC cohorts", "Investor-only Demo Day previews", "Co-investment network access", "Tax benefit guidance on eligible investments"] },
      { title: "Ecosystem Partner", shape: "gears", text: "Connect your organization with DIIC's growing startup ecosystem. Sponsor programs, offer resources, or run joint initiatives.", perks: ["Co-branded events and workshops", "Access to startup talent pipeline", "CSR and branding visibility", "Priority access to DIIC research"] },
      { title: "Corporate Innovator", shape: "target", text: "Leverage DIIC's startup ecosystem for open innovation, pilot programs, and talent scouting within your organization.", perks: ["Startup-corporate matching", "Pilot program facilitation", "Innovation lab collaboration", "DIIC Corporate Summit access"] },
    ] satisfies { title: (typeof NETWORK_ROLES)[number]; shape: FormationName; text: string; perks: string[] }[],
  },
  form: { title: "Express Your Interest", intro: "Fill in your details below and our team will be in touch within 3–5 business days." },
};
