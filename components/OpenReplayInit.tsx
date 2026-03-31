"use client";

import { useEffect } from "react";
import { initTracker } from "@/lib/openReplay";

export default function OpenReplayInit() {
  useEffect(() => {
    void initTracker();
  }, []);

  return null;
}
