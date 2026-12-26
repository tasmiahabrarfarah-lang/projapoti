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
    bengaliName: 'Cambridge, MA',
    meaning: 'Butterfly',
    tagline: 'Magical to explore. Effortless to shop.',
    subtitle: 'Stationery · Books · Gifts',
    shortIntro:
      'A US-based stationery, book, and gift boutique processing orders from Cambridge, Massachusetts.',
    copyrightYear: 2026,
  },
  currency: {
    code: 'USD',
    symbol: '$',
  },
  delivery: {
    summary: 'Orders are processed from Cambridge, Massachusetts, USA.',
    localNote: 'Local pickup and US shipping details are managed in Admin Settings.',
    feeNotice: 'Shipping options and charges are calculated at checkout.',
    wrappingNote: 'Protective boutique packaging details are managed in Admin Settings.',
  },
  announcements: [
    'Orders processed from Cambridge, Massachusetts · All prices in USD ($).',
    'Explore Japanese stationery, books, manga & curated gift edits.',
  ],
  contact: {
    email: '[Confirm store email]',
    whatsapp: '',
    whatsappNote: 'Update store contact details in Admin Settings.',
    city: 'Cambridge, Massachusetts, USA',
    studioHours: '',
  },
  social: {
    instagram: {
      handle: '@projapoti',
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
    { label: 'Stationery', to: '/category/stationery' },
    { label: 'Books & Manga', to: '/category/books-manga' },
    { label: 'Collectibles', to: '/category/cute-merchandise' },
    { label: 'About Us', to: '/about' },
  ] as NavItem[],
  footerShopLinks: [
    { label: 'All Products', to: '/shop' },
    { label: 'New Arrivals', to: '/new-arrivals' },
    { label: 'Featured Finds', to: '/featured' },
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
