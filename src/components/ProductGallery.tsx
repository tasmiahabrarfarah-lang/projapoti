import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import './ProductGallery.css';

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({ images, productName }) => {
  const safeImages = images.length > 0 ? images : ['/images/cat-stationery.jpg'];
  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const touchStartX = useRef<number | null>(null);

  const safeIndex = activeIndex < safeImages.length ? activeIndex : 0;
  const activeSrc = safeImages[safeIndex];

  const handlePrev = () => {
    setIsZoomed(false);
    setActiveIndex((prev) => (prev - 1 + safeImages.length) % safeImages.length);
  };

  const handleNext = () => {
    setIsZoomed(false);
    setActiveIndex((prev) => (prev + 1) % safeImages.length);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || safeImages.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    touchStartX.current = null;

    if (Math.abs(delta) > 40) {
      if (delta > 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <div className="product-gallery">
      <div
        className={`product-gallery__stage ${isZoomed ? 'is-zoomed' : ''}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setIsZoomed(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <img
          src={activeSrc}
          alt={`${productName} — view ${safeIndex + 1}`}
          fetchPriority="high"
          decoding="async"
          className="product-gallery__main-img"
          style={
            isZoomed
              ? {
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  transform: 'scale(1.65)',
                }
              : undefined
          }
          onClick={() => setIsZoomed((prev) => !prev)}
        />

        <button
          type="button"
          className="product-gallery__zoom-btn"
          onClick={() => setIsZoomed((prev) => !prev)}
          aria-label={isZoomed ? 'Zoom out image' : 'Zoom in image'}
          aria-pressed={isZoomed}
        >
          {isZoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
          <span>{isZoomed ? 'Reset' : 'Zoom'}</span>
        </button>

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              className="product-gallery__arrow product-gallery__arrow--prev"
              onClick={handlePrev}
              aria-label="Previous image"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="product-gallery__arrow product-gallery__arrow--next"
              onClick={handleNext}
              aria-label="Next image"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {safeImages.length > 1 ? (
        <div className="product-gallery__thumbs" role="list" aria-label="Product image thumbnails">
          {safeImages.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              className={`product-gallery__thumb-btn ${idx === safeIndex ? 'is-active' : ''}`}
              onClick={() => {
                setIsZoomed(false);
                setActiveIndex(idx);
              }}
              aria-label={`View image ${idx + 1} of ${safeImages.length}`}
              aria-current={idx === safeIndex}
            >
              <img src={src} alt="" className="product-gallery__thumb-img" />
            </button>
          ))}
        </div>
      ) : (
        <div className="product-gallery__single-caption">
          <span>Click image to zoom · High-resolution studio preview</span>
        </div>
      )}
    </div>
  );
};
