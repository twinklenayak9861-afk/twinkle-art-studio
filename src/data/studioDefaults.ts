import type { Category, FaqItem, Product, SiteSettings } from '../types/studio';

export const STUDIO_WHATSAPP_DIGITS = '918480339675';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  businessName: 'TWINKLE ART STUDIO',
  ownerName: 'Twinkle Nayak',
  location: 'Cuttack, Odisha, India',
  tagline: 'Create • Decorate • Treasure Forever.',
  announcementText:
    'Handmade with love in Cuttack, Odisha — Minimum 10 days preparation for bespoke & heritage artworks | Pan-India shipping',
  heroHeading: 'Art That Tells a Story, Handmade with Love.',
  heroDescription:
    "Discover unique handmade creations inspired by Odisha's culture, traditions and devotion.",
  heroImageUrl: '/src/assets/images/hero_jagannath_mandala_1797433691895.jpg',
  logoUrl: '',
  aboutHeading: 'About My Creative Journey',
  aboutContent:
    "Hello! I'm Twinkle Nayak, the creative mind behind Twinkle Art Studio, based in Cuttack, Odisha.\n\nI create unique handmade decorative artwork inspired by Odisha's culture, traditional art, devotion and creativity.\n\nEvery creation is personally handmade with care, patience and attention to detail.\n\nMy aim is to turn creative ideas into beautiful handmade treasures.",
  featuredHeading: 'Featured & Signature Creations',
  bestSellerHeading: 'Best Selling Products',
  newArrivalHeading: 'New Arrivals',
  whatsappNumber: '+91 8480339675',
  businessEmail: 'twinkle.art.studio.78@gmail.com',
  instagramHandle: '@twinkle.art.studio.78',
  youtubeHandle: '@TwinkleArtStudio78',
  facebookName: 'T Nayak',
  footerNote: 'Thank you for supporting my small handmade art business!',
  preparationDays: 10,
  packagingNote: 'Every artwork is carefully bubble-wrapped and boxed in protective packaging.',
  shippingNote: 'Shipping across India — delivery details are personally confirmed with you.',
  showReviewsPublicly: true,
  seoTitle: 'TWINKLE ART STUDIO | Handmade Odisha & Jagannath Art — Cuttack',
  seoDescription:
    'Shop handmade Jagannath dot mandala art, Navadurga collections, puja decor, wooden art, and customised gifts by Twinkle Nayak in Cuttack, Odisha.',
};

export const INITIAL_CATEGORIES: Category[] = [
  { id: 'all-products', name: 'All Products', slug: 'all-products', description: 'Complete collection of handmade creations from Twinkle Art Studio.', displayOrder: 1, isActive: true },
  { id: 'jagannath-art', name: 'Jagannath Art', slug: 'jagannath-art', description: 'Sacred Lord Jagannath dot mandala, Lipan, and traditional Odisha wall pieces.', displayOrder: 2, isActive: true },
  { id: 'navadurga-collection', name: 'Navadurga Collection', slug: 'navadurga-collection', description: 'Devotional Navadurga round wall plates and festive Goddess artworks.', displayOrder: 3, isActive: true },
  { id: 'puja-decor', name: 'Puja Decor', slug: 'puja-decor', description: 'Hand-painted terracotta kalash stands, mandir accents, and festive decor.', displayOrder: 4, isActive: true },
  { id: 'handmade-home-decor', name: 'Handmade Home Decor', slug: 'handmade-home-decor', description: 'Mirror mandalas, entryway accents, and soulful living room pieces.', displayOrder: 5, isActive: true },
  { id: 'wooden-art', name: 'Wooden Art', slug: 'wooden-art', description: 'Hand-painted wooden plaques, carved frames, and Pattachitra-inspired keepsakes.', displayOrder: 6, isActive: true },
  { id: 'customised-gifts', name: 'Customised Gifts', slug: 'customised-gifts', description: 'Bespoke portrait mandalas, personalised nameplates, and milestone gifts.', displayOrder: 7, isActive: true },
  { id: 'mandala-art', name: 'Mandala Art', slug: 'mandala-art', description: 'Intricate hand-dotted geometric and floral mandala wall art.', displayOrder: 8, isActive: true },
  { id: 'wall-hanging', name: 'Wall Hanging', slug: 'wall-hanging', description: 'Ready-to-hang decorative plates and festive doorway pieces.', displayOrder: 9, isActive: true },
  { id: 'traditional-odisha-art', name: 'Traditional Odisha Art', slug: 'traditional-odisha-art', description: 'Heritage Odisha motifs, Ikat borders, and devotional folk art.', displayOrder: 10, isActive: true },
  { id: 'handmade-gifts', name: 'Handmade Gifts', slug: 'handmade-gifts', description: 'Thoughtful artisan keepsakes for housewarmings, weddings, and festivals.', displayOrder: 11, isActive: true },
  { id: 'other-collections', name: 'Other Collections', slug: 'other-collections', description: 'Seasonal editions and unique studio experiments.', displayOrder: 12, isActive: true },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-jagannath-dot-mandala',
    name: 'Lord Jagannath Heritage Dot Mandala',
    slug: 'lord-jagannath-heritage-dot-mandala',
    description:
      'Hand-painted on seasoned circular board with fine acrylic dots in sacred crimson, turquoise, pearl white, and antique gold. Sealed with protective matte varnish and fitted with a sturdy brass hook for your home mandir or living room.',
    categoryId: 'jagannath-art',
    categoryName: 'Jagannath Art',
    images: ['/src/assets/images/hero_jagannath_mandala_1797433691895.jpg'],
    variants: [
      { size: '10 Inches', price: 1450 },
      { size: '12 Inches', price: 1850, discountedPrice: 1650 },
      { size: '16 Inches', price: 2450 },
    ],
    basePrice: 1450,
    availability: 'made_to_order',
    isPublished: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    displayOrder: 1,
    preparationDays: 10,
  },
  {
    id: 'prod-navadurga-round-setup',
    name: 'Handmade Navadurga Round Setup',
    slug: 'handmade-navadurga-round-setup',
    description:
      'Sacred circular devotional wall artwork depicting Maa Durga in the center encircled by the nine divine Navadurga forms. Framed with traditional Odisha maroon and antique gold bead-work.',
    categoryId: 'navadurga-collection',
    categoryName: 'Navadurga Collection',
    images: ['/src/assets/images/product_navadurga_round_1797433692923.jpg'],
    variants: [
      { size: '14 Inches', price: 2100 },
      { size: '18 Inches', price: 2750, discountedPrice: 2500 },
    ],
    basePrice: 2100,
    availability: 'made_to_order',
    isPublished: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
    displayOrder: 2,
    preparationDays: 12,
  },
  {
    id: 'prod-mandala-mirror-decor',
    name: 'Mandala Mirror Dot Wall Decor',
    slug: 'mandala-mirror-dot-wall-decor',
    description:
      'A handcrafted circular wall mirror surrounded by concentric peacock-teal, royal indigo, silver, and pearl dot mandala petals. Ideal for hallways, dressing corners, and serene living spaces.',
    categoryId: 'handmade-home-decor',
    categoryName: 'Handmade Home Decor',
    images: ['/src/assets/images/product_mandala_mirror_1797433691898.jpg'],
    variants: [
      { size: '12 Inches', price: 1800 },
      { size: '16 Inches', price: 2400 },
    ],
    basePrice: 1800,
    availability: 'in_stock',
    isPublished: true,
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
    displayOrder: 3,
    preparationDays: 10,
  },
  {
    id: 'prod-terracotta-puja-kalash',
    name: 'Traditional Terracotta Puja Stand & Kalash',
    slug: 'traditional-terracotta-puja-stand-kalash',
    description:
      'Hand-painted deep crimson terracotta kalash and pedestal stand adorned with crisp white, emerald, and gold mandala motifs and tiny mirror work for festivals, griha pravesh, and daily puja.',
    categoryId: 'puja-decor',
    categoryName: 'Puja Decor',
    images: ['/src/assets/images/product_terracotta_puja_1797433693509.jpg'],
    variants: [
      { size: 'Standard Set', price: 1650, discountedPrice: 1450 },
      { size: 'Large Festive Set', price: 2150 },
    ],
    basePrice: 1450,
    availability: 'made_to_order',
    isPublished: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    displayOrder: 4,
    preparationDays: 10,
  },
  {
    id: 'prod-lipan-jagannath-art',
    name: 'Embossed Lipan Jagannath Wall Art',
    slug: 'embossed-lipan-jagannath-wall-art',
    description:
      'Raised handmade clay Lipan relief art on warm turmeric-gold circular wood with sparkling hand-cut mirrors encircling Lord Jagannath. Brings warm traditional Odisha heritage to any wall.',
    categoryId: 'traditional-odisha-art',
    categoryName: 'Traditional Odisha Art',
    images: ['/src/assets/images/product_lipan_jagannath_1797433693853.jpg'],
    variants: [
      { size: '12 Inches', price: 1950 },
      { size: '14 Inches', price: 2200 },
      { size: '18 Inches', price: 2950 },
    ],
    basePrice: 1950,
    availability: 'made_to_order',
    isPublished: true,
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
    displayOrder: 5,
    preparationDays: 12,
  },
  {
    id: 'prod-wooden-pattachitra-keepsake',
    name: 'Handcrafted Wooden Mandala & Keepsake Frame',
    slug: 'handcrafted-wooden-mandala-keepsake-frame',
    description:
      'Artisanal walnut-toned wooden wall plaque and companion keepsake frame featuring intricate hand-painted Odisha Pattachitra floral borders. Available as a wall piece or customised gift set.',
    categoryId: 'wooden-art',
    categoryName: 'Wooden Art',
    images: ['/src/assets/images/product_wooden_mandala_1797433694200.jpg'],
    variants: [
      { size: '12 Inches Plaque', price: 1900 },
      { size: 'Frame + Plaque Duo', price: 3200, discountedPrice: 2850 },
    ],
    basePrice: 1900,
    availability: 'made_to_order',
    isPublished: true,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
    displayOrder: 6,
    preparationDays: 14,
  },
];

export const INITIAL_FAQS: FaqItem[] = [
  {
    id: 'faq-prep-time',
    question: 'How long does it take to prepare a handmade or custom artwork?',
    answer:
      'Every piece is personally handcrafted from scratch. Minimum preparation time is 10 days before dispatch, and intricate custom portraits or large Navadurga sets may take 12–14 days.',
    displayOrder: 1,
    isActive: true,
  },
  {
    id: 'faq-shipping',
    question: 'Do you ship across India, and how is the artwork packed?',
    answer:
      'Yes, I ship safely across India from Cuttack, Odisha. Each creation is multi-layered with protective bubble wrap and packed in a sturdy box. Shipping details and tracking are confirmed directly with you on WhatsApp.',
    displayOrder: 2,
    isActive: true,
  },
  {
    id: 'faq-custom-orders',
    question: 'Can I customise sizes, colours, or add a family portrait or name?',
    answer:
      'Yes! Use the Design Your Own page to share your preferred size, colours, budget, and reference image, or message me directly on WhatsApp (+91 8480339675) to plan your bespoke piece.',
    displayOrder: 3,
    isActive: true,
  },
  {
    id: 'faq-how-to-order',
    question: 'How do I place an order on the website?',
    answer:
      'Choose your favourite artwork and select your desired size, then either add items to your Enquiry Basket to submit an order in your account or click Order on WhatsApp to send the pre-filled details straight to me.',
    displayOrder: 4,
    isActive: true,
  },
  {
    id: 'faq-care',
    question: 'How should I care for my handmade mandala or Lipan artwork?',
    answer:
      'All artworks are sealed for durability. Dust gently with a soft dry brush or microfiber cloth, and avoid direct water exposure or harsh chemical cleaners.',
    displayOrder: 5,
    isActive: true,
  },
];

export function buildWhatsAppUrl(message: string, rawPhone = STUDIO_WHATSAPP_DIGITS): string {
  const digits = rawPhone.replace(/\D/g, '') || STUDIO_WHATSAPP_DIGITS;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
