import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Layout from './components/Layout';
import Toast from './components/Toast';
import { parseM3U, getUniqueGroups } from './data/parseM3U';
import { getSaveToUrl, setSaveToUrl as persistSaveToUrl } from './data/downloader';
import './styles/main.css';

const M3U_FILE_PATH = '/playlist.m3u';

function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [contentType, setContentType] = useState('all');
  const [search, setSearch] = useState('');
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);

  // Icon cache
  const [iconMap, setIconMap] = useState({});
  const [syncStatus, setSyncStatus] = useState(null);
  const syncTimer = useRef(null);

  // Playlist source + SaveTo URL
  const [playlistStatus, setPlaylistStatus] = useState({ source: 'none', size: 0 });
  const [saveToUrl, setSaveToUrl] = useState(getSaveToUrl());

  const notify = useCallback((message, type = 'info') => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const loadM3U = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${M3U_FILE_PATH}?t=${Date.now()}`);
      if (!res.ok) {
        throw new Error(
          'No playlist loaded yet. Open Settings to upload a playlist or enter a URL.'
        );
      }
      const text = await res.text();
      const parsed = parseM3U(text);
      setData(parsed);
      setSelectedCategory('All');
    } catch (err) {
      setError(err.message || 'Failed to load playlist');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load on first mount
  useEffect(() => {
    loadM3U();
  }, [loadM3U]);

  // ---- Playlist source ----
  const loadPlaylistStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/playlist/status');
      if (res.ok) setPlaylistStatus(await res.json());
    } catch {
      // backend unavailable (dev without restart)
    }
  }, []);

  useEffect(() => {
    loadPlaylistStatus();
  }, [loadPlaylistStatus]);

  const uploadPlaylist = useCallback(
    async (file) => {
      if (!file) return;
      try {
        const res = await fetch('/api/playlist/upload', { method: 'POST', body: file });
        if (!res.ok) throw new Error('Upload failed');
        notify('Playlist uploaded ✓', 'success');
        await loadPlaylistStatus();
        await loadM3U();
      } catch (e) {
        notify('Playlist upload failed: ' + e.message, 'error');
      }
    },
    [notify, loadPlaylistStatus, loadM3U]
  );

  const setPlaylistUrl = useCallback(
    async (url) => {
      if (!url) return;
      try {
        const res = await fetch('/api/playlist/url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        if (!res.ok) {
          const r = await res.json().catch(() => ({}));
          throw new Error(r.error || 'Failed to save URL');
        }
        notify('Playlist downloaded from URL ✓', 'success');
        await loadPlaylistStatus();
        await loadM3U();
      } catch (e) {
        notify('Failed to load playlist from URL: ' + e.message, 'error');
      }
    },
    [notify, loadPlaylistStatus, loadM3U]
  );

  const refreshPlaylist = useCallback(async () => {
    try {
      const res = await fetch('/api/playlist/refresh', { method: 'POST' });
      if (!res.ok) {
        const r = await res.json().catch(() => ({}));
        throw new Error(r.error || 'Refresh failed');
      }
      notify('Playlist refreshed ✓', 'success');
      await loadPlaylistStatus();
      await loadM3U();
    } catch (e) {
      notify('Refresh failed: ' + e.message, 'error');
    }
  }, [notify, loadPlaylistStatus, loadM3U]);

  const removePlaylistUrl = useCallback(async () => {
    try {
      await fetch('/api/playlist/remove-url', { method: 'POST' });
      notify('URL removed', 'info');
      await loadPlaylistStatus();
    } catch (e) {
      notify('Failed to remove URL: ' + e.message, 'error');
    }
  }, [notify, loadPlaylistStatus]);

  const updateSaveToUrl = useCallback(
    (url) => {
      persistSaveToUrl(url);
      setSaveToUrl(getSaveToUrl());
      notify('SaveTo URL saved ✓', 'success');
    },
    [notify]
  );

  // ---- Icon cache ----
  const loadIconMap = useCallback(async () => {
    try {
      const res = await fetch('/api/icons/map');
      if (res.ok) setIconMap(await res.json());
    } catch {
      // icon server unavailable
    }
  }, []);

  useEffect(() => {
    loadIconMap();
  }, [loadIconMap]);

  const getIcon = useCallback((logo) => (logo && iconMap[logo]) || null, [iconMap]);

  const startIconSync = useCallback(
    async (scope) => {
      if (!data) return;
      const urls = new Set();
      if (scope.channels) data.channels.forEach((c) => c.logo && urls.add(c.logo));
      if (scope.movies) data.movies.forEach((m) => m.logo && urls.add(m.logo));
      if (scope.series) data.series.forEach((s) => s.logo && urls.add(s.logo));

      const list = [...urls];
      if (list.length === 0) {
        notify('Nothing to sync', 'info');
        return;
      }

      try {
        const res = await fetch('/api/icons/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls: list }),
        });
        const r = await res.json();
        if (r.error) {
          notify(r.error, 'error');
          return;
        }
        notify(`Syncing ${r.total.toLocaleString()} icons…`, 'info');
        pollSync();
      } catch {
        notify('Icon sync failed to start', 'error');
      }
    },
    [data, notify]
  );

  const pollSync = useCallback(() => {
    if (syncTimer.current) clearInterval(syncTimer.current);
    syncTimer.current = setInterval(async () => {
      try {
        const res = await fetch('/api/icons/status');
        const s = await res.json();
        setSyncStatus(s);
        await loadIconMap();
        if (!s.running) {
          clearInterval(syncTimer.current);
          syncTimer.current = null;
          setSyncStatus(null);
          if (s.total > 0) {
            notify(`Icon sync finished (${s.done}/${s.total}) ✓`, 'success');
          }
        }
      } catch {
        // keep polling
      }
    }, 1000);
  }, [loadIconMap, notify]);

  useEffect(() => {
    return () => {
      if (syncTimer.current) clearInterval(syncTimer.current);
    };
  }, []);

  const clearIcons = useCallback(async () => {
    try {
      await fetch('/api/icons/clear', { method: 'POST' });
      setIconMap({});
      notify('Cached icons cleared', 'info');
    } catch {
      notify('Failed to clear icons', 'error');
    }
  }, [notify]);

  const categories = useMemo(() => {
    if (!data) return ['All'];
    return ['All', ...getUniqueGroups(data, contentType)];
  }, [data, contentType]);

  const handleContentTypeChange = (type) => {
    setContentType(type);
    setSelectedCategory('All');
  };

  const filteredData = useMemo(() => {
    if (!data) return null;
    const q = search.trim().toLowerCase();

    const matches = (item) => {
      if (selectedCategory !== 'All' && item.group !== selectedCategory) return false;
      if (!q) return true;
      return (
        (item.name || '').toLowerCase().includes(q) ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.group || '').toLowerCase().includes(q)
      );
    };

    return {
      channels: data.channels.filter(matches),
      movies: data.movies.filter(matches),
      series: data.series.filter(matches),
    };
  }, [data, selectedCategory, search]);

  return (
    <>
      <Layout
        data={filteredData}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        contentType={contentType}
        onContentTypeChange={handleContentTypeChange}
        onRefresh={loadM3U}
        loading={loading}
        error={error}
        search={search}
        onSearchChange={setSearch}
        notify={notify}
        getIcon={getIcon}
        iconCount={Object.keys(iconMap).length}
        syncStatus={syncStatus}
        onSyncIcons={startIconSync}
        onClearIcons={clearIcons}
        playlistStatus={playlistStatus}
        onUploadPlaylist={uploadPlaylist}
        onSetPlaylistUrl={setPlaylistUrl}
        onRefreshPlaylist={refreshPlaylist}
        onRemovePlaylistUrl={removePlaylistUrl}
        saveToUrl={saveToUrl}
        onSaveToUrlChange={updateSaveToUrl}
      />
      <Toast toasts={toasts} />
    </>
  );
}

export default App;
