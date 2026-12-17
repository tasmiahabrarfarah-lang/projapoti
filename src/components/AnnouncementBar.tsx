import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { useCatalog } from '../context/CatalogContext';
import { GoldSparkle } from './BrandLogo';
import './AnnouncementBar.css';

export const AnnouncementBar: React.FC = () => {
  const { storefront } = useCatalog();
  const cmsAnnouncements = storefront?.announcements ?? [];

  const items =
    cmsAnnouncements.length > 0
      ? cmsAnnouncements.map((a) => ({ text: a.text, linkUrl: a.linkUrl }))
      : SITE_CONFIG.announcements.map((text) => ({ text, linkUrl: '' }));

  const [index, setIndex] = useState(0);
  const safeIndex = index % items.length;

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [items.length]);

  if (storefront && cmsAnnouncements.length === 0) {
    return null;
  }

  const handlePrev = () => setIndex((prev) => (prev - 1 + items.length) % items.length);
  const handleNext = () => setIndex((prev) => (prev + 1) % items.length);
  const current = items[safeIndex];

  return (
    <div className="announcement-bar" role="region" aria-label="Store announcements">
      <div className="container announcement-bar__inner">
        <button
          type="button"
          className="announcement-bar__nav"
          onClick={handlePrev}
          aria-label="Previous announcement"
        >
          <ChevronLeft size={14} />
        </button>
        <p className="announcement-bar__message" key={safeIndex}>
          <GoldSparkle size={11} className="announcement-bar__sparkle" />
          {current.linkUrl ? (
            <Link to={current.linkUrl} style={{ textDecoration: 'underline' }}>
              {current.text}
            </Link>
          ) : (
            <span>{current.text}</span>
          )}
          <GoldSparkle size={11} className="announcement-bar__sparkle" />
        </p>
        <button
          type="button"
          className="announcement-bar__nav"
          onClick={handleNext}
          aria-label="Next announcement"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};
