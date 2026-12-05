import { StrictMode } from "react";
import { RouterProvider } from "react-router-dom";

import { ErrorBoundary } from "../shared/ui/ErrorBoundary";
import { router } from "./router";

export function AppProviders() {
  return (
    <StrictMode>
      <ErrorBoundary>
        <RouterProvider router={router} />
      </ErrorBoundary>
    </StrictMode>
  );
}
