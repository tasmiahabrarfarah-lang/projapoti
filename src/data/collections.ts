import { CuratedCollection } from '../types/catalog';

export type { CuratedCollection };

export const CURATED_COLLECTIONS: CuratedCollection[] = [
  {
    id: 'col-1',
    slug: 'japanese-stationery-heaven',
    title: 'Japanese Stationery Heaven',
    subtitle: 'Crafted for quiet mornings & thoughtful pages',
    description:
      'Thread-bound notebooks, velvety gel pens, and gold-foiled washi tapes curated for journal lovers.',
    image: '/images/cat-stationery.jpg',
    tag: 'Signature Edit',
    targetUrl: '/collections/japanese-stationery-heaven',
    theme: 'sky',
  },
  {
    id: 'col-2',
    slug: 'blue-dreams',
    title: 'Blue Dreams',
    subtitle: 'Powder sky hues & champagne gold accents',
    description:
      'Our namesake palette brought to life through pastel desk treasures, porcelain teaware, and celestial keepsakes.',
    image: '/images/col-blue-dreams.svg',
    tag: 'Projapoti Edit',
    targetUrl: '/collections/blue-dreams',
    theme: 'sky',
  },
  {
    id: 'col-3',
    slug: 'pink-paradise',
    title: 'Pink Paradise',
    subtitle: 'Soft sakura whispers & delicate pearl details',
    description:
      'Light blush notebooks, blossom pens, and rose-tinted self-care pieces for gentle everyday joy.',
    image: '/images/col-pink-paradise.jpg',
    tag: 'Limited Aesthetic',
    targetUrl: '/collections/pink-paradise',
    theme: 'blush',
  },
  {
    id: 'col-4',
    slug: 'manga-lovers-corner',
    title: "Manga Lovers' Corner",
    subtitle: 'Stories, collectibles & cozy reading nooks',
    description:
      'Beloved manga editions, anime acrylic standees, and pressed-flower bookmarks made for late-night reading.',
    image: '/images/cat-books.svg',
    tag: 'Reader Favorites',
    targetUrl: '/collections/manga-lovers-corner',
    theme: 'gold',
  },
  {
    id: 'col-5',
    slug: 'cute-little-things',
    title: 'Cute Little Things',
    subtitle: 'Mofusand, Snoopy & cloud-soft plush companions',
    description:
      'Adorable character mugs, shark-hooded kitten plushies, and charm trinkets guaranteed to spark a smile.',
    image: '/images/cat-cute-merch.jpg',
    tag: 'Most Loved',
    targetUrl: '/collections/cute-little-things',
    theme: 'sky',
  },
  {
    id: 'col-6',
    slug: 'gifts-under-500',
    title: 'Gifts Under ৳500',
    subtitle: 'Sweet tokens of affection without stretching your budget',
    description:
      'Stickers, washi tape sets, bookmarks, and fragrant tea tins that make effortless little surprises.',
    image: '/images/cat-gifts.svg',
    tag: 'Under ৳500',
    targetUrl: '/collections/gifts-under-500',
    theme: 'gold',
  },
];

export function getCollectionBySlug(slug: string): CuratedCollection | undefined {
  return CURATED_COLLECTIONS.find((collection) => collection.slug === slug);
}
