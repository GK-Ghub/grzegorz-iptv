// Sends download requests to SaveTo through the IPTV server proxy.
// This avoids browser CORS and cross-app networking issues on Umbrel —
// the server resolves the correct SaveTo address (via env vars or default).

export async function sendDownload(url, filename) {
  const res = await fetch('/api/saveto/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, filename }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `SaveTo responded with ${res.status}`);
  }
  return data;
}
