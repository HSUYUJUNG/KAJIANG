import { createRoot } from "react-dom/client";
import { startAnalytics } from "./net/analytics";
import { App } from "./App";
import "./styles.css";

startAnalytics();
createRoot(document.getElementById("root")!).render(<App />);
