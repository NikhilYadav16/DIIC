import type { FormationName } from "../stage/formations";

export const programs = {
  tag: "Our Programs",
  title: "Programs Designed to Accelerate Ambition",
  intro: "From first-time founders to purpose-led change-makers, DIIC runs a portfolio of programs that meet innovators where they are — and take them further.",
  offer: {
    tag: "What We Offer",
    title: "A Program for Every Stage",
    intro: "DIIC's programming spans idea-stage exploration to growth-stage support — with dedicated tracks for social impact, student innovation, and beyond.",
  },
  list: [
    {
      badge: "Flagship", title: "Startup Incubation Program", duration: "6 Months · Cohort-Based", shape: "rocket",
      text: "Our flagship incubation program offers structured end-to-end support — from idea validation and product development to investor readiness and Demo Day. Ideal for early-stage startups looking for a dedicated launchpad.",
      features: ["Dedicated mentor pairing", "Co-working space access", "Weekly milestone reviews", "Demo Day pitching"],
      who: "Early-stage startups with an MVP or validated concept", action: "Learn More", to: "/incubation",
    },
    {
      badge: "Training", title: "Capacity Building Programs", duration: "Workshops · Bootcamps · Masterclasses", shape: "cap",
      text: "A suite of learning programs designed to equip founders, students, and aspiring entrepreneurs with practical skills — from design thinking and lean startup methodology to fundraising and leadership.",
      features: ["Entrepreneurship Bootcamp", "Fundraising Workshops", "Founder Masterclass Series", "Hackathons & Challenges"],
      who: "Students, first-time founders, and corporate innovators", action: "Explore", to: "/capacity-building",
    },
    {
      badge: "Social Impact", title: "Social Entrepreneurship Track", duration: "Integrated · Year-Round", shape: "globe",
      text: "A dedicated track supporting ventures focused on creating measurable social and environmental impact. We help purpose-driven founders build sustainable business models that serve communities alongside markets.",
      features: ["Impact measurement frameworks", "CSR & grant navigation", "Community stakeholder engagement", "Sustainable model design"],
      who: "NGOs, social enterprises, and purpose-led startups", action: "Explore", to: "/social-entrepreneurship",
    },
    {
      badge: "Academic", title: "Student Innovation Program", duration: "Semester-Long · For Students", shape: "book",
      text: "Tailored for university and college students who want to explore entrepreneurship. Working with faculty and industry mentors, students bring classroom ideas into real-world prototypes through DIIC's guided framework.",
      features: ["Faculty mentor pairing", "Ideation workshops", "Prototype development", "Inter-college competitions"],
      who: "Undergraduate and postgraduate students", action: "Join Network", to: "/join",
    },
  ] satisfies { badge: string; title: string; duration: string; shape: FormationName; text: string; features: string[]; who: string; action: string; to: string }[],
  why: {
    tag: "Why DIIC",
    title: "What Makes Our Programs Different",
    intro: "We don't run generic workshops. Every initiative is grounded in real practitioner experience and designed for tangible outcomes.",
    items: [
      { title: "Innovation-First", text: "Every program is designed around real problem-solving, not textbook theory. We challenge participants to think boldly and build with purpose." },
      { title: "Community-Driven", text: "Programs foster peer learning, collaboration, and lasting networks that extend well beyond structured sessions." },
      { title: "Outcome-Oriented", text: "Clear milestones, regular feedback, and structured reviews ensure participants make measurable progress throughout their journey." },
      { title: "Expert Access", text: "Practitioners, founders, investors, and policy advisors contribute as mentors, speakers, and evaluators across all programs." },
      { title: "Platforms to Shine", text: "Demo Days, hackathons, and competitions give participants visibility — with investors, media, and industry stakeholders in the audience." },
      { title: "Recognized Credentials", text: "Certificates and recognitions from DIIC align with national startup ecosystem programs and government schemes where applicable." },
    ],
  },
  eligibility: {
    tag: "Who Can Participate?",
    title: "General Eligibility",
    items: [
      "Open to individuals, student teams, early-stage startups, and registered entities",
      "Applicants must have a clearly defined problem statement or idea",
      "Commitment to active participation throughout the program duration",
      "Programs are intake-specific — applications open per cohort or session",
      "No prior entrepreneurship experience required for foundational tracks",
    ],
  },
  process: {
    tag: "Application Process",
    title: "How to Get Started",
    items: [
      { step: "01", title: "Choose a Program", text: "Explore the programs above and identify the one that fits your stage and goals." },
      { step: "02", title: "Submit Application", text: "Fill out the online application form with your idea, profile, and team details." },
      { step: "03", title: "Screening & Interview", text: "Shortlisted applicants are invited for an evaluation round with our program team." },
      { step: "04", title: "Onboarding", text: "Selected participants receive an onboarding kit and are welcomed into their cohort." },
    ],
  },
  cta: { title: "Ready to Find Your Program?", text: "Reach out to our team to find the right program for you, or apply directly and let us guide you through." },
};
