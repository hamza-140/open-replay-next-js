type TrackerModule = typeof import('@openreplay/tracker');
type OpenReplayTracker = InstanceType<TrackerModule['default']>;
type IdentifyPayload = {
  id: string;
  name?: string;
  email?: string;
  metadata?: Record<string, string | number | boolean | null | undefined>;
};

let trackerPromise: Promise<OpenReplayTracker | null> | null = null;

const debugLog = (...args: unknown[]) => {
  if (process.env.NODE_ENV !== 'production') {
    console.info('[OpenReplay]', ...args);
  }
};

const isDoNotTrackEnabled = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const dnt =
    navigator.doNotTrack ??
    ((window as Window & { doNotTrack?: string }).doNotTrack ?? null) ??
    ((navigator as Navigator & { msDoNotTrack?: string }).msDoNotTrack ?? null);

  return dnt === '1' || dnt === 'yes';
};

export const initTracker = async (): Promise<OpenReplayTracker | null> => {
  if (typeof window === 'undefined') {
    debugLog('init skipped: running on server');
    return null;
  }

  // Respect browser privacy preferences and avoid noisy SDK rejections.
  if (isDoNotTrackEnabled()) {
    debugLog('init skipped: browser Do Not Track is enabled');
    return null;
  }

  const projectKey =
    process.env.NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY;
  const ingestPoint = process.env.NEXT_PUBLIC_OPENREPLAY_INGEST_POINT;
  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '::1';
  const resourceBaseHref = window.location.origin;

  if (!trackerPromise) {
    debugLog('initializing tracker', {
      host: window.location.host,
      secureModeDisabled: isLocalhost,
      projectKeyPresent: Boolean(projectKey),
      ingestPoint: ingestPoint ?? 'default',
      cssMode: isLocalhost ? 'PlainFetched(3)' : 'Disabled(0)',
    });

    trackerPromise = import('@openreplay/tracker')
      .then(({ default: Tracker }) => {
        const tracker = new Tracker({
          projectKey,
          ...(ingestPoint ? { ingestPoint } : {}),
          ...(isLocalhost ? { __DISABLE_SECURE_MODE: true } : {}),
          resourceBaseHref,
          // In local dev, force css content capture instead of relying on remote stylesheet fetch.
          inlineCss: isLocalhost ? 3 : 0,
          css: {
            scanInMemoryCSS: true,
            checkCssInterval: 500,
            checkLimit: 60,
          },
        });

        return Promise.resolve(tracker.start())
          .then((result) => {
            if (!result?.success) {
              debugLog('tracker start unsuccessful', result);
              trackerPromise = null;
              return null;
            }

            const sessionToken = tracker.getSessionToken?.();
            const sessionURL = tracker.getSessionURL?.();
            debugLog('tracker started', {
              sessionID: result.sessionID,
              sessionToken,
              sessionURL,
            });
            return tracker;
          })
          .catch((error) => {
            if (process.env.NODE_ENV !== 'production') {
              console.warn('OpenReplay start skipped:', error);
            }
            return null;
          });
      })
      .catch((error) => {
        trackerPromise = null;
        if (process.env.NODE_ENV !== 'production') {
          console.error('OpenReplay initialization failed:', error);
        }
        return null;
      });
  }

  return trackerPromise;
};

export const identifyUser = async (payload: IdentifyPayload): Promise<void> => {
  const tracker = await initTracker();
  if (!tracker) {
    debugLog('identify skipped: tracker unavailable', { id: payload.id });
    return;
  }

  const userId = payload.id.trim();
  if (!userId) {
    debugLog('identify skipped: empty user id');
    return;
  }

  tracker.setUserID(userId);
  debugLog('user identified', { id: userId });

  if (payload.email) {
    tracker.setMetadata('email', payload.email);
  }
  if (payload.name) {
    tracker.setMetadata('name', payload.name);
  }

  if (payload.metadata) {
    Object.entries(payload.metadata).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        tracker.setMetadata(key, String(value));
      }
    });
  }
};