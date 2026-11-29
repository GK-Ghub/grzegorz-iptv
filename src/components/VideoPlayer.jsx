import React, { useEffect, useRef, useState } from 'react';
import { FaTimes, FaExternalLinkAlt, FaCopy, FaCheck, FaPlay } from 'react-icons/fa';
import Hls from 'hls.js';
import mpegts from 'mpegts.js';

function VideoPlayer({ item, onClose }) {
  const videoRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [playError, setPlayError] = useState(false);
  const url = item?.url || '';
  // iPadOS 13+ reports as Macintosh, so also detect via touch points
  const isIOS =
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const vlcUrl = `vlc-x-callback://x-callback-url/stream?url=${encodeURIComponent(url)}`;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    let hls = null;
    let ts = null;
    let cancelled = false;
    let step = 0; // current engine attempt
    setPlayError(false);

    const isLive = item?.type === 'channel';
    const isHlsUrl = /\.m3u8?($|\?)/i.test(url);

    // Ordered list of engines to try
    const engines = isHlsUrl
      ? ['hls', 'native']
      : isLive
        ? ['mpegts', 'hls', 'native']
        : ['native', 'hls', 'mpegts'];

    const cleanupEngines = () => {
      if (hls) {
        try {
          hls.destroy();
        } catch {}
        hls = null;
      }
      if (ts) {
        try {
          ts.pause();
          ts.unload();
          ts.detachMediaElement();
          ts.destroy();
        } catch {}
        ts = null;
      }
    };

    const tryNative = () => {
      cleanupEngines();
      video.removeAttribute('src');
      video.src = url;
      video.play().catch(() => {});
    };

    const tryHls = () => {
      cleanupEngines();
      if (!Hls.isSupported()) return fail();
      hls = new Hls({ enableWorker: true });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (evt, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          fail();
        }
      });
      video.play().catch(() => {});
    };

    const tryMpegts = () => {
      cleanupEngines();
      if (!mpegts.isSupported()) return fail();
      try {
        ts = mpegts.createPlayer({ type: 'mpegts', isLive, url });
        ts.attachMediaElement(video);
        ts.on(mpegts.Events.ERROR, () => fail());
        ts.load();
        ts.play();
      } catch (err) {
        fail();
      }
    };

    const startEngine = (name) => {
      if (name === 'hls') tryHls();
      else if (name === 'mpegts') tryMpegts();
      else tryNative();
    };

    const fail = () => {
      if (cancelled) return;
      step++;
      if (step < engines.length) {
        startEngine(engines[step]);
      } else {
        setPlayError(true);
      }
    };

    // Attach native error handler for fallback
    const onNativeError = () => {
      if (cancelled) return;
      // Only advance if we're currently on the native engine
      if (engines[step] === 'native') fail();
    };
    video.addEventListener('error', onNativeError);

    startEngine(engines[0]);

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    return () => {
      cancelled = true;
      video.removeEventListener('error', onNativeError);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      cleanupEngines();
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [url, item, onClose]);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const title = item?.seriesName || item?.title || item?.name || 'Now Playing';

  return (
    <div className="video-overlay" onClick={onClose}>
      <div className="video-container" onClick={(e) => e.stopPropagation()}>
        <div className="video-header">
          <div className="video-title">
            <h2>{title}</h2>
            {item?.episodeLabel && <span className="video-sub">{item.episodeLabel}</span>}
          </div>
          <div className="video-actions">
            <button className="btn-icon" onClick={copyUrl} title="Copy stream URL">
              {copied ? <FaCheck /> : <FaCopy />}
              {copied ? 'Copied' : 'Copy URL'}
            </button>
            {isIOS && (
              <a className="btn-icon" href={vlcUrl} title="Play in VLC">
                <FaPlay /> VLC
              </a>
            )}
            <a
              className="btn-icon"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open in external player"
            >
              <FaExternalLinkAlt /> Open
            </a>
            <button className="btn-icon btn-close" onClick={onClose} title="Close (Esc)">
              <FaTimes />
            </button>
          </div>
        </div>

        <div className="player-wrapper">
          <video
            ref={videoRef}
            controls
            autoPlay
            playsInline
            className="video-player"
          />
        </div>
        {playError && (
          <div className="player-error">
            <span>Playback failed — your browser may not support this stream format.</span>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              Open in External Player
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export default VideoPlayer;
