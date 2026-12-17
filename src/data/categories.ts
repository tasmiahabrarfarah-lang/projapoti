import { Category, Subcategory } from '../types/catalog';

export type { Category, Subcategory };

export const CATEGORIES: Category[] = [
  {
    id: 'cat-1',
    slug: 'stationery',
    name: 'Stationery',
    bengaliTag: 'Paper & Pens',
    description:
      'Japanese linen-bound notebooks, buttery gel pens, gold-foiled stickers, memo pads, and dreamy washi tapes for daily journaling.',
    image: '/images/cat-stationery.jpg',
    accentTint: 'sky',
    itemCountLabel: 'Notebooks, pens & washi',
    subcategories: [
      { id: 'sub-1-1', slug: 'notebooks-journals', name: 'Notebooks & Journals' },
      { id: 'sub-1-2', slug: 'pens-pencils', name: 'Pens & Pencils' },
      { id: 'sub-1-3', slug: 'stickers', name: 'Stickers' },
      { id: 'sub-1-4', slug: 'washi-tapes', name: 'Washi Tapes' },
      { id: 'sub-1-5', slug: 'sticky-notes', name: 'Sticky Notes' },
      { id: 'sub-1-6', slug: 'memo-pads', name: 'Memo Pads' },
      { id: 'sub-1-7', slug: 'bookmarks', name: 'Bookmarks' },
      { id: 'sub-1-8', slug: 'prints-posters', name: 'Prints & Posters' },
      { id: 'sub-1-9', slug: 'pencil-cases', name: 'Pencil Cases' },
      { id: 'sub-1-10', slug: 'desk-accessories', name: 'Desk Accessories' },
      { id: 'sub-1-11', slug: 'scrapbooking', name: 'Scrapbooking' },
      { id: 'sub-1-12', slug: 'letter-writing', name: 'Letter Writing' },
    ],
  },
  {
    id: 'cat-2',
    slug: 'books-manga',
    name: 'Books & Manga',
    bengaliTag: 'Reads & Manga',
    description:
      'Heartwarming Japanese manga, fiction novels, Bangla literature, Islamic reads, and botanical reading accessories.',
    image: '/images/cat-books.svg',
    accentTint: 'gold',
    itemCountLabel: 'Manga, Bangla & Islamic reads',
    subcategories: [
      { id: 'sub-2-1', slug: 'japanese-manga', name: 'Japanese Manga' },
      { id: 'sub-2-2', slug: 'fiction-novels', name: 'Fiction & Novels' },
      { id: 'sub-2-3', slug: 'japanese-books', name: 'Japanese Books' },
      { id: 'sub-2-4', slug: 'bangla-books', name: 'Bangla Books' },
      { id: 'sub-2-5', slug: 'islamic-books', name: 'Islamic Books' },
      { id: 'sub-2-6', slug: 'reading-accessories', name: 'Reading Accessories' },
    ],
  },
  {
    id: 'cat-3',
    slug: 'cute-merchandise',
    name: 'Cute Merchandise',
    bengaliTag: 'Cute Collectibles',
    description:
      'Beloved Mofusand & Snoopy-inspired plushies, cozy character mugs, soft socks, canvas totes, and whimsical room keepsakes.',
    image: '/images/cat-cute-merch.jpg',
    accentTint: 'sky',
    itemCountLabel: 'Plushies, mugs & tote bags',
    subcategories: [
      { id: 'sub-3-1', slug: 'plushies', name: 'Plushies' },
      { id: 'sub-3-2', slug: 'mugs', name: 'Mugs' },
      { id: 'sub-3-3', slug: 'socks', name: 'Socks' },
      { id: 'sub-3-4', slug: 'tote-bags', name: 'Tote Bags' },
      { id: 'sub-3-5', slug: 'towels-handkerchiefs', name: 'Towels & Handkerchiefs' },
      { id: 'sub-3-6', slug: 'keychains', name: 'Keychains' },
      { id: 'sub-3-7', slug: 'pouches', name: 'Pouches' },
      { id: 'sub-3-8', slug: 'collectibles', name: 'Collectibles' },
    ],
  },
  {
    id: 'cat-4',
    slug: 'anime-kpop',
    name: 'Anime & K-pop',
    bengaliTag: 'Fandom Studio',
    description:
      'Iridescent photocard holders, pastel acrylic standees, enamel pins, posters, and collector desk treasures.',
    image: '/images/cat-anime-kpop.jpg',
    accentTint: 'lavender',
    itemCountLabel: 'Standees, pins & holders',
    subcategories: [
      { id: 'sub-4-1', slug: 'anime-merchandise', name: 'Anime Merchandise' },
      { id: 'sub-4-2', slug: 'manga-merchandise', name: 'Manga Merchandise' },
      { id: 'sub-4-3', slug: 'kpop-merchandise', name: 'K-pop Merchandise' },
      { id: 'sub-4-4', slug: 'character-collectibles', name: 'Character Collectibles' },
      { id: 'sub-4-5', slug: 'posters-prints', name: 'Posters & Prints' },
      { id: 'sub-4-6', slug: 'anime-accessories', name: 'Accessories' },
    ],
  },
  {
    id: 'cat-5',
    slug: 'accessories-jewellery',
    name: 'Jewellery & Accessories',
    bengaliTag: 'Fine Accents',
    description:
      'Dainty sky-blue crystal bracelets, champagne-gold butterfly hairpins, necklaces, rings, and South Asian artisanal jewellery.',
    image: '/images/cat-accessories.svg',
    accentTint: 'gold',
    itemCountLabel: 'Bracelets, clips & jewellery',
    subcategories: [
      { id: 'sub-5-1', slug: 'bracelets', name: 'Bracelets' },
      { id: 'sub-5-2', slug: 'necklaces', name: 'Necklaces' },
      { id: 'sub-5-3', slug: 'earrings', name: 'Earrings' },
      { id: 'sub-5-4', slug: 'rings', name: 'Rings' },
      { id: 'sub-5-5', slug: 'hair-accessories', name: 'Hair Accessories' },
      { id: 'sub-5-6', slug: 'jewellery-boxes', name: 'Jewellery Boxes' },
      { id: 'sub-5-7', slug: 'south-asian-jewellery', name: 'South Asian Jewellery' },
    ],
  },
  {
    id: 'cat-6',
    slug: 'beauty-selfcare',
    name: 'Beauty & Self-care',
    bengaliTag: 'Botanical Care',
    description:
      'Gentle Korean and Japanese skincare essentials, soothing floral hand creams, makeup, and pastel beauty accessories.',
    image: '/images/cat-beauty.svg',
    accentTint: 'blush',
    itemCountLabel: 'K-beauty & J-beauty care',
    subcategories: [
      { id: 'sub-6-1', slug: 'korean-beauty', name: 'Korean Beauty' },
      { id: 'sub-6-2', slug: 'japanese-beauty', name: 'Japanese Beauty' },
      { id: 'sub-6-3', slug: 'makeup', name: 'Makeup' },
      { id: 'sub-6-4', slug: 'beauty-accessories', name: 'Beauty Accessories' },
    ],
  },
  {
    id: 'cat-7',
    slug: 'tea-lifestyle',
    name: 'Tea & Lifestyle',
    bengaliTag: 'Matcha & Blends',
    description:
      'Fragrant Japanese matcha, Korean blossom blends, specialty loose-leaf teas, and serene teaware companions.',
    image: '/images/cat-tea.svg',
    accentTint: 'sky',
    itemCountLabel: 'Artisan teas & teaware',
    subcategories: [
      { id: 'sub-7-1', slug: 'japanese-tea', name: 'Japanese Tea' },
      { id: 'sub-7-2', slug: 'korean-tea', name: 'Korean Tea' },
      { id: 'sub-7-3', slug: 'specialty-tea', name: 'Specialty Tea' },
      { id: 'sub-7-4', slug: 'tea-accessories', name: 'Tea Accessories' },
      { id: 'sub-7-5', slug: 'lifestyle-products', name: 'Lifestyle Products' },
    ],
  },
  {
    id: 'cat-8',
    slug: 'gifts-collections',
    name: 'Gifts & Collections',
    bengaliTag: 'Ribboned Boxes',
    description:
      'Ribbon-tied keepsake gift sets, curated stationery bundles, reading gifts, and seasonal collections.',
    image: '/images/cat-gifts.svg',
    accentTint: 'gold',
    itemCountLabel: 'Curated gift sets',
    subcategories: [
      { id: 'sub-8-1', slug: 'gift-sets', name: 'Gift Sets' },
      { id: 'sub-8-2', slug: 'stationery-bundles', name: 'Stationery Bundles' },
      { id: 'sub-8-3', slug: 'reading-gifts', name: 'Reading Gifts' },
      { id: 'sub-8-4', slug: 'cute-gift-items', name: 'Cute Gift Items' },
      { id: 'sub-8-5', slug: 'seasonal-collections', name: 'Seasonal Collections' },
    ],
  },
];

export function getCategoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find((category) => category.slug === slug);
}

export function getSubcategoryBySlug(
  categorySlug: string,
  subcategorySlug: string
): Subcategory | undefined {
  const category = getCategoryBySlug(categorySlug);
  return category?.subcategories.find((sub) => sub.slug === subcategorySlug);
}
