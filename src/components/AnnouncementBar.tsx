import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { GoldSparkle } from './BrandLogo';
import './AnnouncementBar.css';

export const AnnouncementBar: React.FC = () => {
  const messages = SITE_CONFIG.announcements;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  const handlePrev = () => setIndex((prev) => (prev - 1 + messages.length) % messages.length);
  const handleNext = () => setIndex((prev) => (prev + 1) % messages.length);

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
        <p className="announcement-bar__message" key={index}>
          <GoldSparkle size={11} className="announcement-bar__sparkle" />
          <span>{messages[index]}</span>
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
