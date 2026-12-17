"use client";

import { useState } from "react";
import { hasOptedOut, setOptedOut } from "@/lib/analytics";
import { useHydrated } from "@/lib/useHydrated";

export default function AnalyticsPreference() {
  // The saved preference is in localStorage, so it is unknown until hydration.
  const ready = useHydrated();
  const [choice, setChoice] = useState<boolean | null>(null);
  const optedOut = choice ?? (ready && hasOptedOut());

  const toggle = () => {
    const next = !optedOut;
    setOptedOut(next);
    setChoice(next);
  };

  return (
    <div className="card p-4 mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
      <p className="flex-1 text-sm text-text-secondary font-sans">
        {!ready
          ? "Checking your analytics preference..."
          : optedOut
            ? "You are opted out. No analytics events are being sent from this browser."
            : "Anonymous analytics are on. No account and no cookies. The only thing kept beyond this tab is a visit count with no identifier. PostHog receives your IP address as part of each event."}
      </p>
      <button
        onClick={toggle}
        className={
          optedOut ? "btn-primary text-sm shrink-0" : "btn-secondary text-sm shrink-0"
        }
        disabled={!ready}
      >
        {optedOut ? "Turn analytics on" : "Opt out of analytics"}
      </button>
    </div>
  );
}
