// Sends download requests to the SaveTo service.
// The SaveTo URL is configurable in Settings (persisted in localStorage).

const SAVE_TO_URL_KEY = 'saveto_url';
const DEFAULT_SAVE_TO_URL = 'http://localhost:8787';

export function getSaveToUrl() {
  try {
    return localStorage.getItem(SAVE_TO_URL_KEY) || DEFAULT_SAVE_TO_URL;
  } catch {
    return DEFAULT_SAVE_TO_URL;
  }
}

export function setSaveToUrl(url) {
  try {
    if (url) localStorage.setItem(SAVE_TO_URL_KEY, url.trim());
    else localStorage.removeItem(SAVE_TO_URL_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function sendDownload(url, filename) {
  const base = getSaveToUrl().replace(/\/+$/, '');
  const res = await fetch(`${base}/api/download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, filename }),
  });

  if (!res.ok) {
    throw new Error(`SaveTo responded with ${res.status}`);
  }
  return res.json();
}
