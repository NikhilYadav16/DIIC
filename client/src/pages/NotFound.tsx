import { PageHero } from "../components/ui";
import { usePage } from "../lib/usePage";

export default function NotFound() {
  usePage("Page not found");
  return (
    <div className="tall-hero">
      <PageHero title="This page does not exist" shape="target" intro="The address may be mistyped, or the page may have moved."
        actions={[{ label: "Back to Home", to: "/" }, { label: "Contact Us", to: "/contact" }]} />
    </div>
  );
}
