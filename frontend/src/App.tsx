import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { AppShell } from "./components/AppShell";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { OrganizationsPage } from "./pages/organizations/OrganizationsPage";
import { OrganizationPage } from "./pages/organizations/OrganizationPage";
import { ContactsPage } from "./pages/contacts/ContactsPage";
import { ContactPage } from "./pages/contacts/ContactPage";
import { DealsPage } from "./pages/deals/DealsPage";
import { DealPage } from "./pages/deals/DealPage";
import { PipelinePage } from "./pages/pipeline/PipelinePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ApiError } from "./api/client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      // A refusal such as "not found" won't change on a retry; a network failure might
      retry: (count, error) => !(error instanceof ApiError && !error.network) && count < 1,
    },
  },
});

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/organizations", element: <OrganizationsPage /> },
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/contacts", element: <ContactsPage /> },
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/deals", element: <DealsPage /> },
      { path: "/deals/:id", element: <DealPage /> },
      { path: "/pipeline", element: <PipelinePage /> },
      { path: "*", element: <NotFoundPage /> },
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
