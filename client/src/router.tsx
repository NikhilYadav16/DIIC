import type { ComponentType } from "react";
import { createBrowserRouter, useRouteError } from "react-router";
import { Layout } from "./components/Layout";
import { comingSoon } from "./content/comingSoon";
import Home from "./pages/Home";

const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default });

function Broken() {
  const err = useRouteError();
  console.error(err);
  return (
    <main className="broken">
      <h1>This page could not be loaded</h1>
      <p>The site may have just been updated, or your connection dropped.</p>
      <button className="button solid" onClick={() => location.reload()}>Reload</button>
    </main>
  );
}

export const createRouter = () => createBrowserRouter([
  { path: "/admin/*", lazy: page(() => import("./admin/Admin")), errorElement: <Broken />, HydrateFallback: () => null },
  {
    element: <Layout />,
    errorElement: <Broken />,
    HydrateFallback: () => null,
    children: [
      { index: true, element: <Home /> },
      { path: "about", lazy: page(() => import("./pages/About")) },
      { path: "programs", lazy: page(() => import("./pages/Programs")) },
      { path: "incubation", lazy: page(() => import("./pages/Incubation")) },
      { path: "capacity-building", lazy: page(() => import("./pages/CapacityBuilding")) },
      { path: "social-entrepreneurship", lazy: page(() => import("./pages/SocialEntrepreneurship")) },
      { path: "events", lazy: page(() => import("./pages/Events")) },
      { path: "news", lazy: page(() => import("./pages/News")) },
      { path: "partners", lazy: page(() => import("./pages/Partners")) },
      { path: "join", lazy: page(() => import("./pages/Join")) },
      { path: "contact", lazy: page(() => import("./pages/Contact")) },
      { path: "apply", lazy: page(() => import("./pages/Apply")) },
      ...Object.keys(comingSoon).map((path) => ({ path, lazy: page(() => import("./pages/ComingSoon")) })),
      { path: "*", lazy: page(() => import("./pages/NotFound")) },
    ],
  },
]);
