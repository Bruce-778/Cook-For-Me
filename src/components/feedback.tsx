"use client";

import { useEffect, useState } from "react";

export function announce(message: string) {
  window.dispatchEvent(new CustomEvent("cfm:feedback", { detail: message }));
}

export function Feedback() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer: number;
    function onMessage(event: Event) {
      window.clearTimeout(timer);
      setMessage((event as CustomEvent<string>).detail);
      timer = window.setTimeout(() => setMessage(""), 2600);
    }
    window.addEventListener("cfm:feedback", onMessage);
    return () => {
      window.removeEventListener("cfm:feedback", onMessage);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[80] flex justify-center md:bottom-8"
    >
      {message && (
        <span className="rounded-2xl bg-foreground px-5 py-3 text-sm font-bold text-white shadow-xl">{message}</span>
      )}
    </div>
  );
}
