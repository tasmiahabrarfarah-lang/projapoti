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
    bengaliName: 'Butterfly Boutique',
    meaning: 'Butterfly',
    tagline: 'Magical to explore. Effortless to shop.',
    subtitle: 'Stationery · Books · Gifts',
    shortIntro:
      'A Washington, D.C. lifestyle boutique curating Japanese stationery, beloved reads, cute keepsakes, and little everyday treasures.',
    copyrightYear: 2026,
  },
  currency: {
    code: 'USD',
    symbol: '$',
  },
  delivery: {
    summary: 'Shipping available across Washington, D.C. and all 50 US states.',
    dhakaNote: 'Local DMV metro delivery and nationwide USPS/UPS shipping options available.',
    feeNotice: 'Shipping charges are calculated by zone during checkout.',
    wrappingNote: 'Complimentary protective boutique packaging for delicate stationery & gifts.',
  },
  announcements: [
    'Discover our latest arrivals — Japanese stationery, plushies & keepsakes',
    'Little treasures, waiting to be discovered.',
    'Nationwide shipping from Washington, D.C. across the United States.',
  ],
  contact: {
    email: 'hello@projapoti.example.com',
    whatsapp: '+1 (202) 555-0148',
    whatsappNote: 'Update store contact details in Admin Settings or src/config/site.ts',
    city: 'Washington, D.C., USA',
    studioHours: 'Monday – Friday, 9:00 AM – 6:00 PM (EST)',
  },
  social: {
    instagram: {
      handle: '@projapoti.dc',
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
