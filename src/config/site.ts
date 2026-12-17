export interface NavItem {
  label: string;
  to: string;
  hasDropdown?: boolean;
}

export interface FooterLink {
  label: string;
  to: string;
}

export const SITE_CONFIG = {
  brand: {
    name: 'Projapoti',
    bengaliName: 'প্রজাপতি',
    meaning: 'Butterfly',
    tagline: 'Magical to explore. Effortless to shop.',
    subtitle: 'Stationery · Books · Gifts',
    shortIntro:
      'A Dhaka-based lifestyle boutique curating Japanese stationery, beloved reads, cute keepsakes, and little everyday treasures.',
    copyrightYear: 2026,
  },
  currency: {
    code: 'BDT',
    symbol: '৳',
  },
  delivery: {
    summary: 'Delivery available across Bangladesh.',
    dhakaNote: 'Inside Dhaka and outside Dhaka delivery options available.',
    feeNotice: 'Delivery charges will be calculated during checkout.',
    wrappingNote: 'Complimentary protective boutique packaging for delicate stationery & gifts.',
  },
  announcements: [
    'Discover our latest arrivals — Japanese stationery, plushies & keepsakes',
    'Little treasures, waiting to be discovered.',
    'Nationwide delivery available across Bangladesh.',
  ],
  contact: {
    // Editable placeholders for Milestone 1 — update with final business details when ready
    email: 'hello@projapoti.example.com',
    whatsapp: '+880 1700-000000',
    whatsappNote: 'Placeholder number — update in src/config/site.ts',
    city: 'Dhaka, Bangladesh',
    studioHours: 'Saturday – Thursday, 10:00 AM – 8:00 PM (BST)',
  },
  social: {
    instagram: {
      handle: '@projapoti.dhaka',
      url: 'https://instagram.com',
    },
    facebook: {
      handle: 'Projapoti Boutique',
      url: 'https://facebook.com',
    },
  },
  navigation: [
    { label: 'Home', to: '/' },
    { label: 'Shop', to: '/shop' },
    { label: 'Categories', to: '/shop', hasDropdown: true },
    { label: 'New Arrivals', to: '/new-arrivals' },
    { label: 'Bestsellers', to: '/bestsellers' },
    { label: 'About Us', to: '/about' },
  ] as NavItem[],
  footerShopLinks: [
    { label: 'All Products', to: '/shop' },
    { label: 'New Arrivals', to: '/new-arrivals' },
    { label: 'Bestsellers', to: '/bestsellers' },
    { label: 'Trending Now', to: '/trending' },
    { label: 'Japanese Stationery', to: '/category/stationery' },
    { label: 'Books & Manga', to: '/category/books-manga' },
    { label: 'Cute Merchandise', to: '/category/cute-merchandise' },
    { label: 'Gifts & Collections', to: '/category/gifts-collections' },
  ] as FooterLink[],
  footerSupportLinks: [
    { label: 'About Us', to: '/about' },
    { label: 'Contact Us', to: '/contact' },
    { label: 'FAQs', to: '/info/faqs' },
    { label: 'Shipping Policy', to: '/info/shipping' },
    { label: 'Return & Refund Policy', to: '/info/returns' },
    { label: 'Privacy Policy', to: '/info/privacy' },
    { label: 'Terms & Conditions', to: '/info/terms' },
  ] as FooterLink[],
} as const;
