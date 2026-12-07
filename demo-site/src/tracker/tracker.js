const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;
const TIMEOUT_MINUTES = Number(import.meta.env.VITE_SESSION_TIMEOUT_MINUTES) || 30;
const TIMEOUT_MS = TIMEOUT_MINUTES * 60 * 1000;

const ANON_KEY = 'novaerp_anon_id';
const SESSION_KEY = 'novaerp_session_id';
const LAST_ACTIVE_KEY = 'novaerp_last_activity_at';
const SESSION_PAGES_KEY = 'novaerp_session_pages';
const CAMPAIGN_KEY = 'novaerp_campaign_tag';
const IDENTITY_KEY = 'novaerp_identity';

const PAGE_VISIT_TYPES = new Set(['homepage_visit', 'product_visit', 'pricing_visit']);

const listeners = new Set();
const recentAutoEvents = new Map();
let lastEvents = [];

const notify = () => {
  const snapshot = getTrackerDebugState();
  listeners.forEach((fn) => fn(snapshot));
};

export const subscribeTracker = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const getAnonymousVisitorId = () => {
  let id = localStorage.getItem(ANON_KEY);
  if (!id) {
    id = `anon_${crypto.randomUUID()}`;
    localStorage.setItem(ANON_KEY, id);
  }
  return id;
};

export const getSessionId = () => {
  const now = Date.now();
  const existing = localStorage.getItem(SESSION_KEY);
  const lastActive = Number(localStorage.getItem(LAST_ACTIVE_KEY) || 0);

  if (!existing || !lastActive || now - lastActive > TIMEOUT_MS) {
    const nextSession = `sess_${crypto.randomUUID()}`;
    localStorage.setItem(SESSION_KEY, nextSession);
    localStorage.setItem(LAST_ACTIVE_KEY, String(now));
    localStorage.removeItem(SESSION_PAGES_KEY);
    return nextSession;
  }

  localStorage.setItem(LAST_ACTIVE_KEY, String(now));
  return existing;
};

export const captureCampaignFromSearch = (search = window.location.search) => {
  const params = new URLSearchParams(search);
  const tag = params.get('campaign')?.trim();
  if (tag) {
    sessionStorage.setItem(CAMPAIGN_KEY, tag);
  }
  return sessionStorage.getItem(CAMPAIGN_KEY) || null;
};

const getStoredIdentity = () => {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const getTrackerDebugState = () => ({
  anonymousVisitorId: getAnonymousVisitorId(),
  sessionId: localStorage.getItem(SESSION_KEY) || '',
  campaignTag: sessionStorage.getItem(CAMPAIGN_KEY) || null,
  identity: getStoredIdentity(),
  lastEvents,
});

const getSessionVisitedPages = (sessionId) => {
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_PAGES_KEY) || 'null');
    if (raw && raw.sessionId === sessionId && Array.isArray(raw.types)) {
      return raw.types;
    }
  } catch {
    // ignore invalid JSON
  }
  return [];
};

const markSessionPageVisited = (sessionId, type) => {
  const existing = getSessionVisitedPages(sessionId);
  if (!existing.includes(type)) {
    localStorage.setItem(
      SESSION_PAGES_KEY,
      JSON.stringify({ sessionId, types: [...existing, type] })
    );
  }
};

const parseResponseJson = async (res) => {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return json;
};

export const trackEvent = (
  type,
  { pageUrl = window.location.pathname, email, metadata = {}, throwOnError = false } = {}
) => {
  const sessionId = getSessionId();
  const isPageVisit = PAGE_VISIT_TYPES.has(type);

  if (isPageVisit) {
    const dedupKey = `${type}:${pageUrl}`;
    const prev = recentAutoEvents.get(dedupKey) || 0;
    if (Date.now() - prev < 500 || getSessionVisitedPages(sessionId).includes(type)) {
      return Promise.resolve(null);
    }
    recentAutoEvents.set(dedupKey, Date.now());
  }

  const campaignTag = captureCampaignFromSearch();
  const identity = getStoredIdentity();
  const payload = {
    activityId: crypto.randomUUID(),
    type,
    sessionId,
    anonymousVisitorId: getAnonymousVisitorId(),
    email: email || identity?.email || undefined,
    campaignTag: campaignTag || undefined,
    pageUrl,
    metadata,
  };

  lastEvents = [{ type, pageUrl, at: new Date().toISOString() }, ...lastEvents].slice(0, 5);
  notify();

  return fetch(`${API_URL}/activities/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
    .then(parseResponseJson)
    .then((json) => {
      if (isPageVisit) {
        markSessionPageVisited(sessionId, type);
      }
      if (json?.data?.identified && payload.email && !identity?.identified) {
        localStorage.setItem(
          IDENTITY_KEY,
          JSON.stringify({ email: payload.email, identified: true })
        );
        notify();
      }
      return json;
    })
    .catch((err) => {
      if (throwOnError) throw err;
      return null;
    });
};

export const identifyVisitor = async (email) => {
  const trimmed = String(email || '')
    .trim()
    .toLowerCase();
  if (!trimmed) return { identified: false };

  const res = await fetch(`${API_URL}/activities/identify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: trimmed,
      sessionId: getSessionId(),
      anonymousVisitorId: getAnonymousVisitorId(),
    }),
  });
  const json = await parseResponseJson(res);
  const data = json?.data || { identified: false };

  localStorage.setItem(
    IDENTITY_KEY,
    JSON.stringify({
      email: trimmed,
      identified: Boolean(data.identified),
      contactName: data.contactName || null,
      companyName: data.companyName || null,
    })
  );
  notify();
  return data;
};
