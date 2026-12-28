import type { FormationName } from "../stage/formations";

export const incubation = {
  tag: "Startup Incubation Program",
  title: "Turn Your Idea Into a Scalable Venture",
  intro: "DIIC's flagship incubation program provides end-to-end support — from validation to investor-ready growth — over a structured 6-month journey.",
  stats: [
    { value: "6 Months", label: "Program Duration" },
    { value: "Structured", label: "Milestone-Driven" },
    { value: "Multi-Domain", label: "Expert Mentors" },
    { value: "Cohort-Based", label: "Learning Model" },
  ],
  about: {
    tag: "About the Program",
    title: "A Structured Path from Idea to Impact",
    paragraphs: [
      "The DIIC Incubation Program is a cohort-based, 6-month intensive designed for early-stage startups ready to move from concept to traction. Each cohort is carefully selected to ensure diversity of thought, sector, and ambition.",
      "You'll work alongside experienced mentors, fellow founders, and industry experts who challenge you to build better, faster. Weekly workshops, 1-on-1 mentoring, and milestone reviews keep you on track.",
      "At the end of the program, top startups present at our Demo Day — an investor-facing event that opens doors to funding, partnerships, and media attention.",
    ],
  },
  benefits: [
    { title: "Funding Support", text: "Grant & Investment Access" },
    { title: "Expert Mentorship", text: "Domain-Expert Mentors" },
    { title: "Co-working Space", text: "Dedicated Workspace" },
    { title: "Industry Connect", text: "Network & Partnerships" },
    { title: "Investor Pitches", text: "Structured Demo Days" },
    { title: "Tech Resources", text: "Tools & Infrastructure" },
  ],
  timelineTitle: "Program Timeline",
  timelineIntro: "A clear, milestone-driven journey from application to graduation.",
  phases: [
    { step: "01", title: "Application & Screening", duration: "2 Weeks", shape: "document", text: "Submit your application online. Our team reviews each submission for innovation, team strength, and market potential." },
    { step: "02", title: "Bootcamp & Validation", duration: "4 Weeks", shape: "target", text: "Selected teams join an intensive bootcamp covering customer discovery, product validation, and lean startup methodology." },
    { step: "03", title: "Incubation Program", duration: "6 Months", shape: "sprout", text: "Deep-dive into product development with dedicated mentors, weekly check-ins, co-working access, and curated workshops." },
    { step: "04", title: "Demo Day & Growth", duration: "Ongoing", shape: "rocket", text: "Pitch to investors and partners at our Demo Day. Top startups gain access to follow-on support and our alumni network." },
  ] satisfies { step: string; title: string; duration: string; shape: FormationName; text: string }[],
  eligibility: {
    tag: "Who Can Apply?",
    title: "Eligibility Criteria",
    items: [
      "Early-stage startup with an MVP or validated idea",
      "At least one technical or domain co-founder",
      "Registered entity or willing to register within 30 days",
      "Committed to full-time engagement during the program",
      "Innovative solution with a clear market opportunity",
      "Team of 2–10 members",
    ],
  },
  sectors: {
    tag: "Priority Sectors",
    title: "Focus Domains",
    items: ["Deep Tech & AI", "HealthTech", "CleanTech", "EdTech", "FinTech", "Social Impact"],
  },
  cta: {
    title: "Ready to Take Your Idea Forward?",
    text: "Applications for our next cohort are open. Join a structured program designed to help early-stage ventures grow with guidance and support.",
    action: "Apply for Incubation",
  },
};
