import React, { useState } from 'react';

function SeriesCard({ series, onSeriesClick, getIcon }) {
  const [imgError, setImgError] = useState(false);
  if (!series) return null;
  const iconSrc = getIcon ? getIcon(series.logo) : null;

  return (
    <div className="series-card" onClick={() => onSeriesClick(series)}>
      <div className="series-poster">
        {iconSrc && !imgError ? (
          <img
            src={iconSrc}
            alt={series.name}
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="no-image">📺</div>
        )}
        <span className="series-episodes-count">
          {series.totalEpisodes.toLocaleString()} eps
        </span>
      </div>
      <div className="series-info">
        <h3 title={series.name}>{series.name}</h3>
        <span className="series-group">{series.group}</span>
      </div>
    </div>
  );
}

export default SeriesCard;
