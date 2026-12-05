import { createBrowserRouter } from "react-router-dom";

import { TryOnPage } from "../features/tryon/TryOnPage";

export const router = createBrowserRouter([
  { path: "/", element: <TryOnPage /> },
  { path: "*", element: <main className="page"><h1>Page not found</h1></main> },
]);
