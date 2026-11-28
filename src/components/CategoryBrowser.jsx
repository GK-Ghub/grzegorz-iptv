import React, { useState, useEffect } from 'react';

const PAGE_SIZE = 60;

/**
 * Renders a titled section of items in a grid with pagination
 * ("Load more") so very large lists don't freeze the browser.
 */
function CategoryBrowser({ title, items, renderCard, variant = 'grid' }) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const gridClass =
    variant === 'channels' ? 'channel-grid' : variant === 'list' ? 'list-grid' : 'items-grid';

  // Reset pagination when the item list identity changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [items]);

  if (!items || items.length === 0) return null;

  const visibleItems = items.slice(0, visibleCount);
  const hasMore = visibleCount < items.length;
  const remaining = items.length - visibleCount;

  return (
    <section className="category-section">
      <div className="category-heading">
        <h2>{title}</h2>
        <span className="category-count">{items.length.toLocaleString()}</span>
      </div>
      <div className={gridClass}>
        {visibleItems.map((item) => renderCard(item))}
      </div>
      {hasMore && (
        <div className="load-more-wrap">
          <button
            className="btn btn-load-more"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
          >
            Load more · {remaining.toLocaleString()} remaining
          </button>
        </div>
      )}
    </section>
  );
}

export default CategoryBrowser;
