import React from 'react';
import { useCatalog } from '../context/CatalogContext';
import { Product } from '../types/catalog';
import { getComplementaryProducts, getRelatedProducts } from '../utils/recommendations';
import { ProductCard } from './ProductCard';
import { SectionHeading } from './SectionHeading';
import './ProductRecommendations.css';

interface ProductRecommendationsProps {
  currentProduct: Product;
}

export const ProductRecommendations: React.FC<ProductRecommendationsProps> = ({
  currentProduct,
}) => {
  const { products } = useCatalog();
  const related = getRelatedProducts(currentProduct, products, 4);
  const complementary = getComplementaryProducts(
    currentProduct,
    products,
    related.map((p) => p.id),
    4
  );

  return (
    <div className="recommendations-stack">
      {related.length > 0 && (
        <section className="recommendations-block" aria-labelledby="you-might-like-heading">
          <SectionHeading
            align="left"
            eyebrow="Similar Treasures"
            title="You Might Also Like"
            subtitle="Thoughtfully matched items from the same aisle and aesthetic."
            showMotif={false}
          />
          <div className="recommendations-grid" id="you-might-like-heading">
            {related.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {complementary.length > 0 && (
        <section className="recommendations-block" aria-labelledby="complete-collection-heading">
          <SectionHeading
            align="left"
            eyebrow="Curated Pairings"
            title="Complete the Little Collection"
            subtitle="Delightful companions that pair wonderfully together on a desk or in a gift box."
            showMotif={false}
          />
          <div className="recommendations-grid" id="complete-collection-heading">
            {complementary.map((product) => (
              <ProductCard key={product.id} product={product} variant="editorial" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
