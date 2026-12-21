import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createHashRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Layout } from "./components/Layout.tsx";
import { RouteError } from "./components/RouteError.tsx";
import { Dashboard } from "./pages/Dashboard.tsx";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
});

// Hash routing works on GitHub Pages without a 404.html redirect hack.
const router = createHashRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Dashboard /> },
      {
        path: "journal",
        lazy: async () => ({ Component: (await import("./pages/Journal.tsx")).Journal }),
      },
      {
        path: "about",
        lazy: async () => ({ Component: (await import("./pages/About.tsx")).About }),
      },
      {
        path: "*",
        lazy: async () => ({ Component: (await import("./pages/NotFound.tsx")).NotFound }),
      },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
