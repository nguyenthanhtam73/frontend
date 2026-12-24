"use client";

import { useEffect, useState } from "react";

import { BeDaGameWait } from "@/components/mascot/game/be-da-game-gate";

/** Local screenshots of the Bé Da opening screen. Dev layout 404 in production. */
export default function GateWaitShotPage() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("theme") === "dark" ? "dark" : "light";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.style.colorScheme = next;
    document.body.setAttribute("data-gate-wait-shot-ready", "1");
    return () => {
      document.body.removeAttribute("data-gate-wait-shot-ready");
    };
  }, []);
  void theme;
  return <BeDaGameWait initialRetry={false} />;
}