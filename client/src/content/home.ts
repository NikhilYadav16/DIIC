import type { FormationName } from "../stage/formations";

export interface Action { label: string; to: string }

export const slides: { tag: string; title: string; text: string; shape: FormationName; actions: Action[] }[] = [
  {
    tag: "Innovation Hub",
    title: "Transforming Ideas into Thriving Startups",
    text: "DIIC is building a world-class ecosystem to nurture early-stage startups — providing infrastructure, mentorship, and the network to help your idea take flight.",
    shape: "emblem",
    actions: [{ label: "Explore Incubation", to: "/incubation" }, { label: "Learn More", to: "/about" }],
  },
  {
    tag: "Startup Support",
    title: "Your Journey from Idea to Market",
    text: "From ideation to market — DIIC walks alongside you every step of the way with co-working spaces, expert guidance, and a strong community of like-minded changemakers.",
    shape: "rocket",
    actions: [{ label: "Apply for Incubation", to: "/apply" }],
  },
  {
    tag: "Innovation Programs",
    title: "Building Tomorrow's Innovation Leaders",
    text: "Our workshops, bootcamps, and capacity-building programs are crafted to sharpen entrepreneurial skills and prepare founders for real-world challenges.",
    shape: "cap",
    actions: [{ label: "View Programs", to: "/programs" }, { label: "Register Now", to: "/join" }],
  },
  {
    tag: "Events & Workshops",
    title: "Connect, Collaborate & Create Impact",
    text: "Join our growing community of entrepreneurs, innovators, and industry experts. Engage in events, workshops, and collaborative sessions that inspire real impact.",
    shape: "network",
    actions: [{ label: "Upcoming Events", to: "/events" }, { label: "Join Community", to: "/join" }],
  },
];

export const quickLinks: { label: string; to: string; shape: FormationName }[] = [
  { label: "Gallery", to: "/gallery", shape: "camera" },
  { label: "Careers", to: "/careers", shape: "trophy" },
  { label: "Partners", to: "/partners", shape: "gears" },
  { label: "Join Our Network", to: "/join", shape: "network" },
  { label: "Resources", to: "/resources", shape: "book" },
];
