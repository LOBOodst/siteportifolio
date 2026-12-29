import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { ThemeProvider } from "./context/ThemeContext";
import "./index.css";

// For the people who open DevTools on a portfolio (hi, fellow programmers).
console.info(
  "%cHosch Alef%c A crooked house, room by room. Touch everything, and tip the hat.\nSource: https://github.com/LOBOodst/siteportifolio\nTry ↑ ↑ ↓ ↓ ← → ← → B A on the page.",
  "background:#9c262a;color:#f7f7f7;font-weight:700;padding:2px 6px",
  "color:inherit",
);

// Publishing a new version removes the files of the old one. A page that was
// open across that can't fetch the rest of itself: get the new one, once.
window.addEventListener("vite:preloadError", () => {
  // Without a connection there is nothing to get, and this page would be lost.
  if (!navigator.onLine) return;
  try {
    if (sessionStorage.getItem("hosch_reloaded")) return;
    sessionStorage.setItem("hosch_reloaded", "1");
  } catch {
    return; // Without a note of it, this could go round for ever.
  }
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>,
);
