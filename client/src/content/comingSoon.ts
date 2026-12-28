import type { FormationName } from "../stage/formations";

const soon = "We're working hard to bring this section to life. Check back soon for updates.";

export const comingSoon: Record<string, { title: string; text: string; shape: FormationName }> = {
  gallery: { title: "Gallery", shape: "camera", text: "We're curating highlights from our events, workshops, and startup milestones. Our gallery is coming soon." },
  careers: { title: "Careers", shape: "trophy", text: "We'll be posting fellowship, internship, and full-time opportunities here. Stay tuned and check back soon." },
  resources: { title: "Resources", shape: "book", text: "Handbooks, toolkits, and startup guides are being compiled for you. Coming very soon." },
  mentors: { title: "Our Mentors", shape: "star", text: soon },
  terms: { title: "Terms of Use", shape: "document", text: soon },
  privacy: { title: "Privacy", shape: "shield", text: soon },
};
