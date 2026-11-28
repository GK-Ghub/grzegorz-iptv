import React, { useState } from 'react';
import { FaPlay, FaDownload } from 'react-icons/fa';

function MovieCard({ movie, onWatch, onDownload, getIcon }) {
  const [imgError, setImgError] = useState(false);
  if (!movie) return null;
  const iconSrc = getIcon ? getIcon(movie.logo) : null;

  return (
    <div className="movie-card" onClick={() => onWatch(movie)}>
      <div className="movie-poster">
        {iconSrc && !imgError ? (
          <img
            src={iconSrc}
            alt={movie.title}
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="no-image">🎬</div>
        )}
        {movie.year && <span className="movie-year">{movie.year}</span>}
        <div className="movie-overlay">
          <FaPlay className="play-icon" />
        </div>
      </div>
      <div className="movie-info">
        <h3 title={movie.title}>{movie.title}</h3>
        <div className="movie-actions">
          <button
            className="btn btn-watch"
            onClick={(e) => {
              e.stopPropagation();
              onWatch(movie);
            }}
          >
            <FaPlay /> Watch
          </button>
          <button
            className="btn btn-download"
            onClick={(e) => {
              e.stopPropagation();
              onDownload && onDownload(movie);
            }}
            title="Send to SaveTo downloader"
          >
            <FaDownload /> Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default MovieCard;
