import React, { useState } from 'react';
import { FaPlay, FaDownload } from 'react-icons/fa';

function ChannelCard(props) {
  const item = props.item || props.channel || null;
  const [imgError, setImgError] = useState(false);
  if (!item) return null;

  const isEpisode = props.type === 'episode';
  const logo = props.getIcon ? props.getIcon(item.logo) : null;
  const name = item.name || '';
  const episodeLabel = item.episodeLabel || '';
  const group = item.group || '';

  return (
    <div
      className={`channel-card ${isEpisode ? 'episode-card' : ''}`}
      onClick={() => props.onWatch(item)}
    >
      <div className="channel-logo">
        {logo && !imgError ? (
          <img src={logo} alt={name} loading="lazy" onError={() => setImgError(true)} />
        ) : (
          <div className="no-image small">{isEpisode ? '🎬' : '📡'}</div>
        )}
      </div>
      <div className="channel-info">
        <h3 title={episodeLabel || name}>{episodeLabel || name}</h3>
        {!isEpisode && <span className="channel-group">{group}</span>}
      </div>
      {isEpisode && props.onDownload && (
        <button
          className="btn-icon episode-download"
          title="Send to SaveTo downloader"
          onClick={(e) => {
            e.stopPropagation();
            props.onDownload(item);
          }}
        >
          <FaDownload />
        </button>
      )}
      <FaPlay className="channel-play" />
    </div>
  );
}

export default ChannelCard;
