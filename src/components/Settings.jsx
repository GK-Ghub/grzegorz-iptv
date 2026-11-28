import React, { useRef, useState } from 'react';
import {
  FaSync,
  FaTrash,
  FaArrowLeft,
  FaFolderOpen,
  FaUpload,
  FaLink,
  FaRedo,
  FaTimes,
  FaSave,
} from 'react-icons/fa';

function formatBytes(n) {
  if (n == null || isNaN(n) || n === 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(n) / Math.log(1024));
  return (n / Math.pow(1024, i)).toFixed(i ? 1 : 0) + ' ' + units[i];
}

function Settings({
  iconCount,
  syncStatus,
  onSync,
  onClear,
  onBack,
  playlistStatus,
  onUploadPlaylist,
  onSetPlaylistUrl,
  onRefreshPlaylist,
  onRemovePlaylistUrl,
  saveToUrl,
  onSaveToUrlChange,
}) {
  const [scope, setScope] = useState({ channels: true, movies: false, series: false });
  const [urlInput, setUrlInput] = useState(playlistStatus?.url || '');
  const [savetoInput, setSavetoInput] = useState(saveToUrl || '');
  const fileRef = useRef(null);

  const running = syncStatus?.running;
  const total = syncStatus?.total || 0;
  const done = syncStatus?.done || 0;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const toggle = (key) => setScope((s) => ({ ...s, [key]: !s[key] }));

  const sourceLabel =
    playlistStatus?.source === 'url'
      ? 'URL'
      : playlistStatus?.source === 'uploaded'
        ? 'Uploaded file'
        : 'None';

  return (
    <div className="settings-page">
      <div className="settings-header">
        <button className="btn btn-back" onClick={onBack}>
          <FaArrowLeft /> Back
        </button>
        <h2>Settings</h2>
      </div>

      {/* ---- Playlist source ---- */}
      <div className="settings-section">
        <h3>Playlist Source</h3>
        <p className="settings-desc">
          Load your IPTV playlist by uploading a file or entering a URL. The playlist
          is stored on the device — the app never bundles or hardcodes any content.
        </p>

        <div className="settings-info">
          <FaFolderOpen /> Source: <b>{sourceLabel}</b>
          {playlistStatus?.size ? ` · ${formatBytes(playlistStatus.size)}` : ''}
          {playlistStatus?.url ? (
            <span className="settings-url" title={playlistStatus.url}>
              · {playlistStatus.url}
            </span>
          ) : null}
        </div>

        <div className="playlist-actions">
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <FaUpload /> Upload file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".m3u,.m3u8,audio/x-mpegurl,application/x-mpegurl"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadPlaylist(f);
              e.target.value = '';
            }}
          />

          <div className="url-row">
            <FaLink className="url-icon" />
            <input
              type="text"
              placeholder="https://example.com/playlist.m3u"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <button
              className="btn btn-primary"
              onClick={() => onSetPlaylistUrl(urlInput)}
              disabled={!urlInput.trim()}
            >
              <FaSave /> Save URL
            </button>
          </div>

          {playlistStatus?.source === 'url' && (
            <div className="url-actions">
              <button className="btn" onClick={onRefreshPlaylist}>
                <FaRedo /> Refresh
              </button>
              <button className="btn btn-danger" onClick={onRemovePlaylistUrl}>
                <FaTimes /> Remove URL
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---- SaveTo URL ---- */}
      <div className="settings-section">
        <h3>Downloader (SaveTo)</h3>
        <p className="settings-desc">
          Set the address of your SaveTo download manager. The Save button sends
          download requests to this service.
        </p>
        <div className="url-row">
          <FaLink className="url-icon" />
          <input
            type="text"
            placeholder="http://localhost:8787"
            value={savetoInput}
            onChange={(e) => setSavetoInput(e.target.value)}
          />
          <button
            className="btn btn-primary"
            onClick={() => onSaveToUrlChange(savetoInput)}
            disabled={!savetoInput.trim()}
          >
            <FaSave /> Save
          </button>
        </div>
      </div>

      {/* ---- Icons ---- */}
      <div className="settings-section">
        <h3>Channel & Poster Icons</h3>
        <p className="settings-desc">
          Download logos/posters to a local folder so the app serves them from disk
          instead of loading them from the internet.
        </p>

        <div className="settings-info">
          <FaFolderOpen /> {iconCount.toLocaleString()} icons cached locally
        </div>

        <div className="settings-scope">
          <span className="settings-label">What to sync:</span>
          <label>
            <input
              type="checkbox"
              checked={scope.channels}
              onChange={() => toggle('channels')}
            />
            Channels
          </label>
          <label>
            <input
              type="checkbox"
              checked={scope.movies}
              onChange={() => toggle('movies')}
            />
            Movies
          </label>
          <label>
            <input
              type="checkbox"
              checked={scope.series}
              onChange={() => toggle('series')}
            />
            Series
          </label>
        </div>

        <button className="btn btn-primary" onClick={() => onSync(scope)} disabled={running}>
          <FaSync className={running ? 'spin' : ''} />
          {running ? 'Syncing…' : 'Sync Icons'}
        </button>

        {running && (
          <div className="sync-progress">
            <div className="sync-progress-bar">
              <div className="sync-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <span>
              {done.toLocaleString()} / {total.toLocaleString()} ({pct}%)
            </span>
          </div>
        )}

        <button className="btn btn-danger" onClick={onClear}>
          <FaTrash /> Clear cached icons
        </button>
      </div>
    </div>
  );
}

export default Settings;
