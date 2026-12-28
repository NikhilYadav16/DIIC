export const partners = {
  tag: "Our Partners",
  title: "Together for Innovation",
  intro: "Building a robust startup ecosystem requires collaboration. DIIC partners with industry, government, and academia to create an environment where entrepreneurs can thrive.",
  stats: [
    { value: "Growing", label: "Partner Network" },
    { value: "Strong", label: "Academic Ties" },
    { value: "Open", label: "to Collaboration" },
    { value: "Committed", label: "Supporters" },
  ],
  network: {
    title: "The DIIC Network",
    intro: "We leverage our extensive network to provide startups with the specialized support they need.",
    items: [
      { title: "Industry Partners", text: "Corporate leaders providing market access, pilot opportunities, and technical expertise." },
      { title: "Government Bodies", text: "Associations with state and central agencies to navigate policy and leverage public infrastructure." },
      { title: "Academic Institutions", text: "Collaborations with universities for research, talent scouting, and knowledge exchange." },
      { title: "Ecosystem Builders", text: "Incubators, accelerators, and non-profits strengthening the overall startup landscape." },
    ],
  },
  directory: {
    title: "Partner Directory",
    text: (year: number) => `We are currently updating our official partner and mentor directory for ${year}. Check back soon for the full list of organizations and institutions supporting our mission.`,
  },
  cta: { title: "Interested in Collaborating?", text: "Whether you are from a corporation, a government body, or an academic institution, we have multiple ways to engage with our startups and programs." },
};
