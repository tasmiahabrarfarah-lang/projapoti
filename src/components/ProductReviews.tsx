import React, { useState } from 'react';
import { Camera, Info, Star } from 'lucide-react';
import { Product, ProductReview } from '../types/catalog';
import { Button } from './Button';
import './ProductReviews.css';

interface ProductReviewsProps {
  product: Product;
}

export const ProductReviews: React.FC<ProductReviewsProps> = ({ product }) => {
  const sampleReviews: ProductReview[] = product.sampleReviews ?? [];
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [rating, setRating] = useState(5);
  const [authorName, setAuthorName] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const averageRating =
    sampleReviews.length > 0
      ? (
          sampleReviews.reduce((sum, r) => sum + r.rating, 0) / sampleReviews.length
        ).toFixed(1)
      : null;

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || comment.trim().length < 8) {
      setError('Please enter your name and a short review (at least 8 characters).');
      return;
    }
    setError(null);
    setDemoSubmitted(true);
    setAuthorName('');
    setComment('');
  };

  return (
    <section className="reviews-section" aria-labelledby="reviews-heading">
      <div className="reviews-header">
        <div>
          <span className="reviews-demo-badge">
            <Info size={13} aria-hidden="true" /> Sample Demonstration Reviews UI
          </span>
          <h2 id="reviews-heading" className="reviews-title">
            Customer Reviews &amp; Experiences
          </h2>
        </div>

        {averageRating && (
          <div className="reviews-rating-summary">
            <div className="reviews-stars" aria-label={`Sample average rating ${averageRating} out of 5`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={16} fill="#D8BC7C" color="#C2A058" aria-hidden="true" />
              ))}
            </div>
            <span>
              <strong>{averageRating}</strong> / 5 ({sampleReviews.length} sample{' '}
              {sampleReviews.length === 1 ? 'review' : 'reviews'})
            </span>
          </div>
        )}
      </div>

      <div className="reviews-layout">
        <div className="reviews-list">
          {sampleReviews.length === 0 ? (
            <div className="reviews-empty-card">
              <h3>No sample reviews added for this item yet</h3>
              <p>
                Verified customer ratings, written experiences, and review photos will appear here
                once the backend review system is connected in a future milestone.
              </p>
            </div>
          ) : (
            sampleReviews.map((rev) => (
              <article key={rev.id} className="review-card">
                <div className="review-card__top">
                  <div>
                    <strong className="review-card__author">{rev.author}</strong>
                    {rev.variantLabel && (
                      <span className="review-card__variant">{rev.variantLabel}</span>
                    )}
                  </div>
                  <div className="review-card__meta">
                    <div className="reviews-stars" aria-label={`${rev.rating} out of 5 stars`}>
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} size={13} fill="#D8BC7C" color="#C2A058" aria-hidden="true" />
                      ))}
                    </div>
                    <time dateTime={rev.date}>{rev.date}</time>
                  </div>
                </div>
                <p className="review-card__comment">{rev.comment}</p>
              </article>
            ))
          )}
        </div>

        {/* Clearly labeled frontend demo review form */}
        <div className="review-form-card">
          <h3>Write a Review (Demo Preview)</h3>
          <p className="review-form-card__note">
            Frontend UI preview only — submissions are not saved or published without a backend
            service.
          </p>

          {demoSubmitted ? (
            <div className="review-demo-success" role="status">
              <p>
                <strong>Preview validated!</strong> Your review interface check passed. Real review
                publishing &amp; photo uploads will be enabled in a future milestone.
              </p>
              <Button variant="secondary" size="sm" onClick={() => setDemoSubmitted(false)}>
                Reset Demo Form
              </Button>
            </div>
          ) : (
            <form className="review-form" onSubmit={handleDemoSubmit} noValidate>
              <div className="review-form__rating">
                <span>Rating:</span>
                <div className="review-form__star-btns" role="radiogroup" aria-label="Select rating">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`review-star-btn ${num <= rating ? 'is-active' : ''}`}
                      onClick={() => setRating(num)}
                      aria-label={`${num} star${num > 1 ? 's' : ''}`}
                      aria-checked={rating === num}
                      role="radio"
                    >
                      <Star
                        size={18}
                        fill={num <= rating ? '#D8BC7C' : 'none'}
                        color={num <= rating ? '#C2A058' : '#7E90A2'}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <label className="review-field">
                <span>Your Name</span>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name..."
                />
              </label>

              <label className="review-field">
                <span>Your Experience</span>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share how this stationery or keepsake looks on your desk..."
                />
              </label>

              <div className="review-photo-placeholder">
                <Camera size={15} aria-hidden="true" />
                <span>Photo upload slot prepared for backend integration</span>
              </div>

              {error && (
                <p className="review-form__error" role="alert">
                  {error}
                </p>
              )}

              <Button type="submit" variant="outline" size="sm">
                Preview Review Submission
              </Button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
