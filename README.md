# OpenReplay Integration Guide for Next.js (App Router)

This document explains how OpenReplay was integrated in this project, including the localhost CSS replay fix.

## 1) What was integrated

- OpenReplay tracker initialization in a client-only bootstrap component.
- Root layout kept as a server component (so metadata export remains valid).
- User identification after form submit.
- Localhost-safe startup behavior.
- CSS capture tuning to avoid blank, unstyled replays.
- Debug logging to verify tracker state and session creation.

## 2) Files involved

- app/layout.tsx
- components/OpenReplayInit.tsx
- lib/openReplay.ts
- app/page.tsx

## 3) Installation

OpenReplay tracker dependency is installed:

~~~bash
npm i @openreplay/tracker
~~~

## 4) Environment variables

Use environment variables instead of hardcoding values.

Example .env:

~~~env
NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY=your_project_key
# Optional: set if you use a custom ingest endpoint or self-hosted/region-specific backend
NEXT_PUBLIC_OPENREPLAY_INGEST_POINT=https://api.openreplay.com/ingest
~~~

Notes:
- NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY is required for tracking.
- If your OpenReplay dashboard is in a different region or self-hosted, set NEXT_PUBLIC_OPENREPLAY_INGEST_POINT to the matching ingest URL.

## 5) Client bootstrap pattern

### Why

In Next.js App Router, layout metadata exports are server-component features. Putting use client in root layout can break metadata usage and architecture.

### How

- app/layout.tsx stays server-side.
- A small client component is rendered inside body and starts OpenReplay.

components/OpenReplayInit.tsx:

~~~tsx
"use client";

import { useEffect } from "react";
import { initTracker } from "@/lib/openReplay";

export default function OpenReplayInit() {
  useEffect(() => {
    void initTracker();
  }, []);

  return null;
}
~~~

app/layout.tsx includes:

~~~tsx
<OpenReplayInit />
~~~

## 6) Tracker initialization details

Implemented in lib/openReplay.ts.

### Behavior

- Runs only in browser.
- Skips startup if Do Not Track is enabled.
- Uses singleton promise to avoid multiple tracker initializations.
- Starts tracker and validates start success.
- Logs session details in development.
- Handles and logs startup failures safely.

### Localhost handling

For local development:

- __DISABLE_SECURE_MODE is enabled so tracker can run on localhost without SSL/public URL requirement.

## 7) CSS replay fix (blank HTML issue)

### Problem observed

Sessions appeared in dashboard but replay looked like plain/blank HTML without styles.

### Root cause

On localhost/dev, replay infrastructure often cannot reliably resolve stylesheet assets via URL, especially with dynamic or dev-generated CSS.

### Fix applied in tracker options

In lib/openReplay.ts tracker config:

- resourceBaseHref is set to window.location.origin.
- inlineCss is forced to PlainFetched mode in localhost (value 3).
- css scanning is enabled/tuned:
  - scanInMemoryCSS: true
  - checkCssInterval: 500
  - checkLimit: 60

This makes tracker capture CSS content more directly instead of relying only on stylesheet URL resolution during replay.

## 8) User identification

A helper was added: identifyUser(payload)

- Sets user id using tracker.setUserID(payload.id)
- Adds metadata such as name/email/formMode

Usage example in app/page.tsx on successful submit:

~~~tsx
void identifyUser({
  id: data.email,
  email: data.email,
  name: data.name,
  metadata: { formMode: user ? "edit" : "create" },
});
~~~

## 9) Debug logs added

Development logs include:

- init skipped reasons (server or Do Not Track)
- initialization parameters (host, ingest mode, css mode)
- tracker started details (session id, token, session URL)
- tracker start unsuccessful details
- identify success/skip reasons

These logs make it easier to debug dashboard ingestion and identity tagging.

## 10) Verification checklist

1. Open browser devtools console.
2. Confirm you see OpenReplay initialization logs.
3. Confirm tracker started log includes sessionID and sessionURL.
4. Perform a user action and confirm user identified log appears.
5. In Network tab, verify ingest requests are sent and successful.
6. Record a fresh session (old sessions will not be retroactively fixed).
7. Open replay and confirm CSS styling is present.

## 11) Troubleshooting

If sessions still appear unstyled or missing:

1. Ensure NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY is valid and from the correct project.
2. Ensure NEXT_PUBLIC_OPENREPLAY_INGEST_POINT matches your OpenReplay region/self-host endpoint.
3. Record a brand-new session after any config changes.
4. Confirm CSS mode is logged as PlainFetched(3) on localhost.
5. Check for blocked requests in Network tab (CORS, adblock, privacy extensions).
6. Test in a clean browser profile without interfering extensions.

## 12) Production note

Localhost tuning helps development debugging. For production, keep secure defaults and verify ingest endpoint, CSP, and asset accessibility for your deployment environment.
