import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { readRoute } from "./domain";
import "./styles.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App route={readRoute(location.pathname)} />
  </React.StrictMode>,
);
