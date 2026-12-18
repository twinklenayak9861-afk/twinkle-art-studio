export type AvailabilityStatus = 'in_stock' | 'made_to_order' | 'sold_out';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'hidden';

export interface ProductVariant {
  size: string;
  price: number;
  discountedPrice?: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  categoryName: string;
  additionalCategoryIds?: string[];
  subCategory?: string;
  images: string[];
  videos?: string[];
  variants: ProductVariant[];
  colorOptions?: string[];
  basePrice: number;
  availability: AvailabilityStatus;
  isPublished: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  displayOrder: number;
  preparationDays: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  subCategories?: string[];
  displayOrder: number;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  productName: string;
  size: string;
  color?: string;
  customNote?: string;
  price: number;
  quantity: number;
  image: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  orderChannel: 'website_enquiry' | 'whatsapp';
  customerNotes?: string;
  internalNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomOrder {
  id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  whatsappNumber: string;
  artworkType: string;
  desiredSize: string;
  preferredColors?: string;
  budget?: string;
  designDescription: string;
  referenceImageUrl?: string;
  additionalInstructions?: string;
  status: OrderStatus;
  internalNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  userId: string;
  customerName: string;
  rating: number;
  comment: string;
  productId?: string;
  productName?: string;
  status: ReviewStatus;
  isFeatured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContactMessage {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'New' | 'Replied';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  displayOrder: number;
  isActive: boolean;
  updatedAt?: unknown;
}

export interface SiteSettings {
  businessName: string;
  ownerName: string;
  location: string;
  tagline: string;
  announcementText: string;
  heroHeading: string;
  heroDescription: string;
  heroImageUrl: string;
  logoUrl: string;
  aboutHeading: string;
  aboutContent: string;
  featuredHeading: string;
  bestSellerHeading: string;
  newArrivalHeading: string;
  whatsappNumber: string;
  businessEmail: string;
  instagramHandle: string;
  youtubeHandle: string;
  facebookName: string;
  footerNote: string;
  preparationDays: number;
  packagingNote: string;
  shippingNote: string;
  showReviewsPublicly: boolean;
  seoTitle: string;
  seoDescription: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  defaultAddress?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  size: string;
  color?: string;
  customNote?: string;
  price: number;
  quantity: number;
}

export interface ServerSession {
  authenticated: boolean;
  uid: string | null;
  email: string | null;
  emailVerified: boolean;
  phoneNumber: string | null;
  isOwner: boolean;
  studioOwnerId: string | null;
  role: 'owner' | 'customer' | 'guest';
  authCapabilities?: {
    googleSignIn: boolean;
    emailOtpAndPasswordNote: string;
    phoneOtpSupportedOnFreeTier: boolean;
    phoneOtpLimitationReason: string;
  };
}
