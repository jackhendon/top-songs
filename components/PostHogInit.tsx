"use client";

import { useEffect } from "react";
import { initPostHog } from "@/lib/analytics";

export default function PostHogInit() {
  useEffect(() => {
    // initPostHog does nothing if the visitor has opted out.
    initPostHog();
  }, []);

  return null;
}
