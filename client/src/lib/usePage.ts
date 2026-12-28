import { useEffect } from "react";
import { site } from "../content/site";

const defaultDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? "";

/** Title and description for the current page. */
export function usePage(title?: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${site.short}` : `${site.name} (${site.short})`;
    document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = description ?? defaultDescription;
  }, [title, description]);
}
