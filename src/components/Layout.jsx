import React, { useState, useMemo } from 'react';
import {
  FaTv,
  FaFilm,
  FaPlayCircle,
  FaBars,
  FaTimes,
  FaSync,
  FaSearch,
  FaCog,
} from 'react-icons/fa';
import CategoryBrowser from './CategoryBrowser';
import MovieCard from './MovieCard';
import SeriesCard from './SeriesCard';
import ChannelCard from './ChannelCard';
import VideoPlayer from './VideoPlayer';
import Settings from './Settings';
import { formatGroup } from '../data/parseM3U';
import { sendDownload } from '../data/downloader';

function Layout({
  data,
  categories,
  selectedCategory,
  onSelectCategory,
  contentType,
  onContentTypeChange,
  onRefresh,
  loading,
  error,
  search,
  onSearchChange,
  notify,
  getIcon,
  iconCount,
  syncStatus,
  onSyncIcons,
  onClearIcons,
  playlistStatus,
  onUploadPlaylist,
  onSetPlaylistUrl,
  onRefreshPlaylist,
  onRemovePlaylistUrl,
  saveToUrl,
  onSaveToUrlChange,
}) {
  const [selectedItem, setSelectedItem] = useState(null);
  const [seriesView, setSeriesView] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const stats = useMemo(() => {
    if (!data) return null;
    return {
      movies: data.movies.length,
      series: data.series.length,
      channels: data.channels.length,
    };
  }, [data]);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Parsing playlist…</p>
        <p className="loading-sub">This may take a moment for large lists</p>
      </div>
    );
  }

  const handleWatch = (item) => {
    if (!item) return;
    setSelectedItem({ ...item });
  };

  const handleDownload = async (item) => {
    if (!item) return;
    const filename = item.title || item.name || item.episodeLabel || undefined;
    try {
      await sendDownload(item.url, filename);
      notify('Download request sent to SaveTo ✓', 'success');
    } catch (err) {
      notify('SaveTo is not reachable. Check its URL in Settings.', 'error');
    }
  };

  const handleEpisodeClick = (episode) => {
    if (!episode) return;
    setSelectedItem({
      ...episode,
      seriesName: seriesView ? seriesView.name : '',
    });
  };

  const closePlayer = () => setSelectedItem(null);
  const openSeries = (series) => setSeriesView(series);
  const closeSeries = () => {
    setSeriesView(null);
    setSelectedItem(null);
  };

  const showSection = (type) => contentType === 'all' || contentType === type;
  const totalItems = data ? data.movies.length + data.series.length + data.channels.length : 0;

  return (
    <div className="app-layout">
      {/* Backdrop for mobile sidebar */}
      {sidebarOpen && window.innerWidth <= 768 && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <div className="brand">
            <FaPlayCircle className="brand-icon" />
            <h2>IPTV Player</h2>
          </div>
          <div className="sidebar-header-actions">
            <button onClick={onRefresh} className="btn-icon" title="Reload playlist">
              <FaSync />
            </button>
            <button
              onClick={() => setSettingsOpen(true)}
              className="btn-icon"
              title="Settings"
            >
              <FaCog />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="search-box">
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Search movies, shows, channels…"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {search && (
            <button className="search-clear" onClick={() => onSearchChange('')}>
              <FaTimes />
            </button>
          )}
        </div>

        {/* Content type tabs */}
        <div className="content-tabs">
          <button
            className={`tab-btn ${contentType === 'all' ? 'active' : ''}`}
            onClick={() => onContentTypeChange('all')}
          >
            <FaPlayCircle /> All
          </button>
          <button
            className={`tab-btn ${contentType === 'movies' ? 'active' : ''}`}
            onClick={() => onContentTypeChange('movies')}
          >
            <FaFilm /> Movies
          </button>
          <button
            className={`tab-btn ${contentType === 'series' ? 'active' : ''}`}
            onClick={() => onContentTypeChange('series')}
          >
            <FaPlayCircle /> Series
          </button>
          <button
            className={`tab-btn ${contentType === 'channels' ? 'active' : ''}`}
            onClick={() => onContentTypeChange('channels')}
          >
            <FaTv /> TV
          </button>
        </div>

        {/* Categories */}
        <div className="categories">
          {categories.map((cat) => (
            <button
              key={cat}
              className={`category-btn ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => onSelectCategory(cat)}
            >
              {cat === 'All' ? 'All Categories' : formatGroup(cat)}
            </button>
          ))}
        </div>
      </aside>

      {/* Main content */}
      <main className={`main-content ${sidebarOpen ? '' : 'sidebar-hidden'}`}>
        <header className="main-header">
          <button className="menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <FaTimes /> : <FaBars />}
          </button>
          <h1>
            {settingsOpen ? 'Settings' : seriesView ? seriesView.name : formatGroup(selectedCategory)}
          </h1>
          {stats && !seriesView && !settingsOpen && (
            <div className="stats">
              <span className="stat">
                <FaFilm /> {stats.movies.toLocaleString()} movies
              </span>
              <span className="stat">
                <FaPlayCircle /> {stats.series.toLocaleString()} shows
              </span>
              <span className="stat">
                <FaTv /> {stats.channels.toLocaleString()} channels
              </span>
            </div>
          )}
        </header>

        <div className="content-area">
          {settingsOpen ? (
            <Settings
              iconCount={iconCount}
              syncStatus={syncStatus}
              onSync={onSyncIcons}
              onClear={onClearIcons}
              onBack={() => setSettingsOpen(false)}
              playlistStatus={playlistStatus}
              onUploadPlaylist={onUploadPlaylist}
              onSetPlaylistUrl={onSetPlaylistUrl}
              onRefreshPlaylist={onRefreshPlaylist}
              onRemovePlaylistUrl={onRemovePlaylistUrl}
              saveToUrl={saveToUrl}
              onSaveToUrlChange={onSaveToUrlChange}
            />
          ) : error ? (
            <div className="empty-state">
              <p>📺 No playlist loaded</p>
              <p>{error}</p>
              <button className="btn btn-primary" onClick={() => setSettingsOpen(true)}>
                <FaCog /> Open Settings to upload a playlist
              </button>
            </div>
          ) : !data || totalItems === 0 ? (
            <div className="empty-state">
              <p>🔍 No results found</p>
              <p>Try a different search or category.</p>
            </div>
          ) : seriesView ? (
            /* ---- Series episodes view ---- */
            <div className="series-view">
              <div className="series-view-header">
                <button className="btn btn-back" onClick={closeSeries}>
                  ← Back
                </button>
                <div className="series-view-title">
                  {getIcon(seriesView.logo) ? (
                    <img src={getIcon(seriesView.logo)} alt={seriesView.name} />
                  ) : (
                    <div className="no-image series-thumb">📺</div>
                  )}
                  <div>
                    <h2>{seriesView.name}</h2>
                    <p>
                      {seriesView.totalEpisodes.toLocaleString()} episodes ·{' '}
                      {formatGroup(seriesView.group)}
                    </p>
                  </div>
                </div>
              </div>
              <CategoryBrowser
                title="Episodes"
                items={seriesView.episodes}
                variant="list"
                renderCard={(ep) => (
                  <ChannelCard
                    key={ep.id}
                    item={ep}
                    onWatch={() => handleEpisodeClick(ep)}
                    onDownload={handleDownload}
                    getIcon={getIcon}
                    type="episode"
                  />
                )}
              />
            </div>
          ) : (
            /* ---- Browse view ---- */
            <>
              {showSection('series') && (
                <CategoryBrowser
                  title="TV Series"
                  items={data.series}
                  renderCard={(series) => (
                    <SeriesCard
                      key={series.name}
                      series={series}
                      onSeriesClick={openSeries}
                      getIcon={getIcon}
                    />
                  )}
                />
              )}

              {showSection('movies') && (
                <CategoryBrowser
                  title="Movies"
                  items={data.movies}
                  renderCard={(movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      onWatch={handleWatch}
                      onDownload={handleDownload}
                      getIcon={getIcon}
                    />
                  )}
                />
              )}

              {showSection('channels') && (
                <CategoryBrowser
                  title="Live TV"
                  items={data.channels}
                  variant="channels"
                  renderCard={(channel) => (
                    <ChannelCard
                      key={channel.id}
                      item={channel}
                      onWatch={handleWatch}
                      getIcon={getIcon}
                      type="channel"
                    />
                  )}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Video player overlay */}
      {selectedItem && <VideoPlayer item={selectedItem} onClose={closePlayer} />}
    </div>
  );
}

export default Layout;
