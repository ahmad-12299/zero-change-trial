import { createRoot } from "react-dom/client";

import { AppProviders } from "./app/providers";
import "./app/styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root not found");
createRoot(root).render(<AppProviders />);
