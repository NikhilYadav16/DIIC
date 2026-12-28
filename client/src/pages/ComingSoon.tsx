import { useLocation } from "react-router";
import { PageHero } from "../components/ui";
import { comingSoon } from "../content/comingSoon";
import { usePage } from "../lib/usePage";

export default function ComingSoon() {
  const c = comingSoon[useLocation().pathname.replace(/^\/|\/$/g, "")]!;
  usePage(c.title, c.text);
  return <div className="tall-hero"><PageHero tag="Coming Soon" title={c.title} intro={c.text} shape={c.shape} actions={[{ label: "Back to Home", to: "/" }]} /></div>;
}
