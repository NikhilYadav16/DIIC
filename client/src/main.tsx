import "@fontsource-variable/anek-latin/wdth.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { RequestError } from "./lib/api";
import { createRouter } from "./router";
import "./styles/base.css";
import "./styles/sections.css";
import "./styles/forms.css";

// links shared from the previous site looked like /#incubation
const old = /^#([a-z-]+)$/.exec(location.hash)?.[1];
if (location.pathname === "/" && old) history.replaceState(null, "", old === "home" ? "/" : `/${old}`);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: (n, e) => n < 3 && !(e instanceof RequestError && e.status >= 400 && e.status < 500),
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createRouter()} />
    </QueryClientProvider>
  </StrictMode>,
);
