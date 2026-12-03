import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import ShaderMetal from "./ui/shader-metal";

export default function GlobalShaderBackground() {
  const { pathname } = useLocation();
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  // Crisp solid canvas on CustomerHome (/home), operational portals, billing, and access control
  // so typography, unit cards, and interactive controls remain razor-sharp with zero GPU noise.
  // Subtle chrome metal shader stays reserved strictly for Auth (/login, /register) when motion is allowed.
  const showAuthShader =
    !prefersReducedMotion && (pathname === "/login" || pathname === "/register");

  if (!showAuthShader) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none bg-[#F2F3F5] dark:bg-[#09090B] transition-colors duration-200"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#F2F3F5] dark:bg-[#09090B] transition-colors duration-300"
    >
      <ShaderMetal
        className="w-full h-full opacity-55 dark:opacity-20 transition-opacity duration-300"
        settings={{
          metal: "chrome",
          color: "#E4E4E7",
          ribbons: 3,
          speed: 0.25,
          iridescence: 0.2,
          interactive: false,
        }}
      />
    </div>
  );
}
