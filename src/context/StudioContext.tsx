import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  completeGoogleRedirectSignIn,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  signOutUser,
  verifyServerSession,
} from '../lib/firebase';
import {
  DEFAULT_SITE_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_FAQS,
  INITIAL_PRODUCTS,
  LEGACY_CATEGORY_IDS,
  LEGACY_PRODUCT_IDS,
} from '../data/studioDefaults';
import type {
  CartItem,
  Category,
  FaqItem,
  Product,
  Review,
  ServerSession,
  SiteSettings,
  UserProfile,
} from '../types/studio';

const CART_STORAGE_KEY = 'twinkle_art_basket_v1';
export const CANONICAL_SITE_URL = 'https://twinkleartstudio78.onrender.com';

interface StudioContextValue {
  currentPath: string;
  navigate: (path: string) => void;
  authReady: boolean;
  firebaseUser: User | null;
  serverSession: ServerSession;
  isOwner: boolean;
  userProfile: UserProfile | null;
  signInCustomerWithGoogle: () => Promise<User>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<ServerSession>;
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  allProductsForOwner: Product[];
  reviews: Review[];
  faqs: FaqItem[];
  catalogLoading: boolean;
  hasFirestoreCatalog: boolean;
  publishStarterCatalog: () => Promise<void>;
  syncBrandingAndCategories: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (item: CartItem) => void;
  updateCartQty: (
    productId: string,
    size: string,
    color: string | undefined,
    quantity: number,
    customNote?: string,
  ) => void;
  removeFromCart: (productId: string, size: string, color?: string, customNote?: string) => void;
  clearCart: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const GUEST_SESSION: ServerSession = {
  authenticated: false,
  uid: null,
  email: null,
  emailVerified: false,
  phoneNumber: null,
  isOwner: false,
  studioOwnerId: null,
  role: 'guest',
};

function replaceCuttackWithKataka(text: string): string {
  return text.replace(/\bcuttack\b/gi, 'Kataka');
}

function hydrateSiteSettings(raw: Partial<SiteSettings>): SiteSettings {
  const merged = { ...DEFAULT_SITE_SETTINGS, ...raw };
  const resolvedLogoUrl =
    !merged.logoUrl ||
    merged.logoUrl === '/assets/twinkle-logo.png' ||
    merged.logoUrl === '/assets/aistudio/WhatsApp_Image_2026-12-17_at_00.53.27_cbd0333b.jpeg'
      ? DEFAULT_SITE_SETTINGS.logoUrl
      : merged.logoUrl;
  return {
    ...merged,
    logoUrl: resolvedLogoUrl,
    location: replaceCuttackWithKataka(merged.location),
    announcementText: replaceCuttackWithKataka(merged.announcementText),
    aboutContent: replaceCuttackWithKataka(merged.aboutContent),
    seoTitle: replaceCuttackWithKataka(merged.seoTitle),
    seoDescription: replaceCuttackWithKataka(merged.seoDescription),
  };
}

function hydrateFaqItem(raw: FaqItem): FaqItem {
  return {
    ...raw,
    question: replaceCuttackWithKataka(raw.question),
    answer: replaceCuttackWithKataka(raw.answer),
  };
}

function hydrateProduct(raw: Product): Product {
  const starter = INITIAL_PRODUCTS.find((p) => p.id === raw.id);
  if (!starter) return raw;

  const hasUserUploadedImage =
    Array.isArray(raw.images) &&
    raw.images.some((img) => img.startsWith('/api/media/') || img.startsWith('data:'));
  const hasRealAssetImage =
    Array.isArray(raw.images) && raw.images.some((img) => img.startsWith('/assets/aistudio/'));
  const hasOutdatedManabasaImg =
    Array.isArray(raw.images) &&
    raw.images.some((img) => img.includes('cat_manabasa_khatuli_1797525351952'));

  const resolvedImages =
    hasUserUploadedImage || hasRealAssetImage
      ? raw.images
      : !raw.images || raw.images.length === 0 || hasOutdatedManabasaImg
        ? starter.images
        : raw.images;

  const resolvedExtras = Array.isArray(raw.additionalCategoryIds)
    ? raw.additionalCategoryIds.filter((cid) => cid !== raw.categoryId)
    : (starter.additionalCategoryIds || []).filter((cid) => cid !== raw.categoryId);

  const shouldUseStarterPricing =
    raw.id === 'prod-handmade-crochet-key-ring' && raw.basePrice === 199;

  return {
    ...raw,
    images: resolvedImages,
    additionalCategoryIds: resolvedExtras,
    ...(shouldUseStarterPricing
      ? {
          variants: starter.variants,
          basePrice: starter.basePrice,
          colorOptions: starter.colorOptions,
          name: starter.name,
        }
      : {}),
  };
}

function hydrateProductList(dbList: Product[]): Product[] {
  const byId = new Map(dbList.map((p) => [p.id, hydrateProduct(p)]));
  for (const starterProd of INITIAL_PRODUCTS) {
    if (!byId.has(starterProd.id)) {
      byId.set(starterProd.id, starterProd);
    }
  }
  const merged = Array.from(byId.values());
  merged.sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
  return merged;
}

function hydrateCategories(dbList: Category[]): Category[] {
  const byId = new Map<string, Category>();
  for (const c of dbList) {
    const starterCat = INITIAL_CATEGORIES.find((sc) => sc.id === c.id);
    if (
      starterCat?.imageUrl &&
      (!c.imageUrl ||
        c.imageUrl.includes('cat_manabasa_khatuli_1797525351952') ||
        (c.id === 'other-handmade-art-crafts' &&
          c.imageUrl.includes('WhatsApp_Image_2026-12-17_at_21.48.01_05a859d4')))
    ) {
      byId.set(c.id, { ...c, imageUrl: starterCat.imageUrl });
    } else {
      byId.set(c.id, c);
    }
  }
  for (const starterCat of INITIAL_CATEGORIES) {
    if (!byId.has(starterCat.id)) {
      byId.set(starterCat.id, starterCat);
    }
  }
  const merged = Array.from(byId.values());
  merged.sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
  return merged;
}

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [serverSession, setServerSession] = useState<ServerSession>(GUEST_SESSION);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [publishedProducts, setPublishedProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [ownerProducts, setOwnerProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>(INITIAL_FAQS);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [hasFirestoreCatalog, setHasFirestoreCatalog] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as CartItem[];
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const navigate = useCallback((path: string) => {
    const clean = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname !== clean) {
      window.history.pushState({}, '', clean);
    }
    setCurrentPath(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep page robots & canonical SEO tags synced with current route
  useEffect(() => {
    const lower = currentPath.toLowerCase();
    const isPrivateRoute =
      lower.startsWith('/owner') ||
      lower.startsWith('/account') ||
      lower.startsWith('/my-orders');

    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = isPrivateRoute ? 'noindex, nofollow' : 'index, follow';

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${CANONICAL_SITE_URL}${currentPath === '/' ? '/' : currentPath}`;
  }, [currentPath]);

  const syncUserProfile = useCallback(async (user: User) => {
    if (!user.emailVerified && !user.phoneNumber) return;
    const ref = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setUserProfile(snap.data() as UserProfile);
      } else {
        const newProfile: UserProfile = {
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Valued Patron',
          email: user.email || '',
          phone: user.phoneNumber || '',
          defaultAddress: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(ref, newProfile);
        setUserProfile(newProfile);
      }
    } catch (error) {
      // Do not crash app on initial profile read/create
      console.warn('Profile sync note:', error);
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<ServerSession> => {
    const current = auth.currentUser;
    if (!current) {
      setServerSession(GUEST_SESSION);
      return GUEST_SESSION;
    }
    try {
      const verified = await verifyServerSession(current);
      setServerSession(verified);
      return verified;
    } catch {
      setServerSession(GUEST_SESSION);
      return GUEST_SESSION;
    }
  }, []);

  useEffect(() => {
    void completeGoogleRedirectSignIn();
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const verified = await verifyServerSession(user);
          setServerSession(verified);
        } catch {
          setServerSession(GUEST_SESSION);
        }
        void syncUserProfile(user);
      } else {
        setServerSession(GUEST_SESSION);
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const isOwner = Boolean(serverSession.authenticated && serverSession.isOwner);

  const loadPublicCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [settingsRes, catRes, prodRes, revRes, faqRes] = await Promise.allSettled([
        getDoc(doc(db, 'siteSettings', 'studio')),
        getDocs(query(collection(db, 'categories'), limit(50))),
        getDocs(query(collection(db, 'products'), where('isPublished', '==', true), limit(150))),
        getDocs(query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(80))),
        getDocs(query(collection(db, 'faqs'), where('isActive', '==', true), limit(50))),
      ]);

      const settingsSnap = settingsRes.status === 'fulfilled' ? settingsRes.value : null;
      const catSnap = catRes.status === 'fulfilled' ? catRes.value : null;
      const prodSnap = prodRes.status === 'fulfilled' ? prodRes.value : null;
      const revSnap = revRes.status === 'fulfilled' ? revRes.value : null;
      const faqSnap = faqRes.status === 'fulfilled' ? faqRes.value : null;

      const hasDbCatalog = Boolean((prodSnap && !prodSnap.empty) || (catSnap && !catSnap.empty));
      setHasFirestoreCatalog(hasDbCatalog);

      if (settingsSnap?.exists()) {
        setSettings(hydrateSiteSettings(settingsSnap.data() as Partial<SiteSettings>));
      }
      if (catSnap && !catSnap.empty) {
        const list = catSnap.docs.map((d) => d.data() as Category);
        setCategories(hydrateCategories(list));
      }
      if (prodSnap && !prodSnap.empty) {
        const prodList = prodSnap.docs.map((d) => d.data() as Product);
        setPublishedProducts(hydrateProductList(prodList));
      } else if (!hasDbCatalog) {
        setPublishedProducts(INITIAL_PRODUCTS);
      } else {
        setPublishedProducts([]);
      }

      if (revSnap) {
        const revList = revSnap.docs.map((d) => d.data() as Review);
        setReviews(revList);
      }

      if (faqSnap && !faqSnap.empty) {
        const faqList = faqSnap.docs.map((d) => hydrateFaqItem(d.data() as FaqItem));
        faqList.sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
        setFaqs(faqList);
      }
    } catch (error) {
      console.warn('Catalog load fallback note:', error);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  // Real-time catalog sync: owner receives full catalog (incl. drafts), public receives live published updates
  useEffect(() => {
    if (!authReady) return;

    if (!isOwner) {
      const unsubPubProds = onSnapshot(
        query(collection(db, 'products'), where('isPublished', '==', true), limit(150)),
        (snap) => {
          if (!snap.empty) {
            setHasFirestoreCatalog(true);
            const list = snap.docs.map((d) => d.data() as Product);
            setPublishedProducts(hydrateProductList(list));
          }
        },
        (err) => console.warn('Public products live sync note:', err),
      );

      const unsubPubCats = onSnapshot(
        query(collection(db, 'categories'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            setHasFirestoreCatalog(true);
            const list = snap.docs.map((d) => d.data() as Category);
            setCategories(hydrateCategories(list));
          }
        },
        (err) => console.warn('Public categories live sync note:', err),
      );

      const unsubPubSettings = onSnapshot(
        doc(db, 'siteSettings', 'studio'),
        (snap) => {
          if (snap.exists()) {
            setSettings(hydrateSiteSettings(snap.data() as Partial<SiteSettings>));
          }
        },
        (err) => console.warn('Public settings live sync note:', err),
      );

      const unsubPubFaqs = onSnapshot(
        query(collection(db, 'faqs'), where('isActive', '==', true), limit(50)),
        (snap) => {
          if (!snap.empty) {
            const list = snap.docs.map((d) => hydrateFaqItem(d.data() as FaqItem));
            list.sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
            setFaqs(list);
          }
        },
        (err) => console.warn('Public FAQs live sync note:', err),
      );

      const unsubPubReviews = onSnapshot(
        query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(80)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Review);
          setReviews(list);
        },
        (err) => console.warn('Public reviews live sync note:', err),
      );

      return () => {
        unsubPubProds();
        unsubPubCats();
        unsubPubSettings();
        unsubPubFaqs();
        unsubPubReviews();
      };
    }

    const unsubProds = onSnapshot(
      query(collection(db, 'products'), limit(150)),
      (snap) => {
        const rawList = snap.docs.map((d) => d.data() as Product);
        const list = hydrateProductList(rawList);
        setOwnerProducts(list);
        if (!snap.empty) {
          setHasFirestoreCatalog(true);
          setPublishedProducts(list.filter((p) => p.isPublished));
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products'),
    );

    const unsubCats = onSnapshot(
      query(collection(db, 'categories'), limit(50)),
      (snap) => {
        if (!snap.empty) {
          setHasFirestoreCatalog(true);
          const list = snap.docs.map((d) => d.data() as Category);
          setCategories(hydrateCategories(list));
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories'),
    );

    const unsubSettings = onSnapshot(
      doc(db, 'siteSettings', 'studio'),
      (snap) => {
        if (snap.exists()) {
          setSettings(hydrateSiteSettings(snap.data() as Partial<SiteSettings>));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'siteSettings/studio'),
    );

    const unsubFaqs = onSnapshot(
      query(collection(db, 'faqs'), limit(50)),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => hydrateFaqItem(d.data() as FaqItem));
          list.sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
          setFaqs(list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'faqs'),
    );

    const unsubPubReviews = onSnapshot(
      query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(80)),
      (snap) => {
        setReviews(snap.docs.map((d) => d.data() as Review));
      },
      (err) => console.warn('Reviews live sync note:', err),
    );

    return () => {
      unsubProds();
      unsubCats();
      unsubSettings();
      unsubFaqs();
      unsubPubReviews();
    };
  }, [authReady, isOwner]);

  // Update browser document title & meta description from live site settings
  useEffect(() => {
    if (settings.seoTitle) {
      document.title = settings.seoTitle;
    }
    const descMeta = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (descMeta && settings.seoDescription) {
      descMeta.content = settings.seoDescription;
    }
  }, [settings.seoTitle, settings.seoDescription]);

  const publishStarterCatalog = useCallback(async () => {
    if (!isOwner) throw new Error('Owner authentication required.');
    const batch = writeBatch(db);

    batch.set(doc(db, 'siteSettings', 'studio'), {
      ...DEFAULT_SITE_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    for (const oldCatId of LEGACY_CATEGORY_IDS) {
      batch.delete(doc(db, 'categories', oldCatId));
    }

    for (const oldProdId of LEGACY_PRODUCT_IDS) {
      batch.delete(doc(db, 'products', oldProdId));
    }

    for (const cat of INITIAL_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        updatedAt: serverTimestamp(),
      });
    }

    for (const prod of INITIAL_PRODUCTS) {
      batch.set(doc(db, 'products', prod.id), {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const faq of INITIAL_FAQS) {
      batch.set(doc(db, 'faqs', faq.id), {
        ...faq,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      setHasFirestoreCatalog(true);
      await loadPublicCatalog();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'starter-catalog-batch');
    }
  }, [isOwner, loadPublicCatalog]);

  const syncBrandingAndCategories = useCallback(async () => {
    if (!isOwner) throw new Error('Owner authentication required.');
    const batch = writeBatch(db);

    batch.set(
      doc(db, 'siteSettings', 'studio'),
      {
        logoUrl: DEFAULT_SITE_SETTINGS.logoUrl,
        location: DEFAULT_SITE_SETTINGS.location,
        announcementText: DEFAULT_SITE_SETTINGS.announcementText,
        aboutContent: DEFAULT_SITE_SETTINGS.aboutContent,
        seoTitle: DEFAULT_SITE_SETTINGS.seoTitle,
        seoDescription: DEFAULT_SITE_SETTINGS.seoDescription,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    for (const oldCatId of LEGACY_CATEGORY_IDS) {
      batch.delete(doc(db, 'categories', oldCatId));
    }

    for (const cat of INITIAL_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        updatedAt: serverTimestamp(),
      });
    }

    for (const faq of INITIAL_FAQS) {
      batch.set(doc(db, 'faqs', faq.id), {
        ...faq,
        updatedAt: serverTimestamp(),
      });
    }

    const existingSnap = await getDocs(query(collection(db, 'products'), limit(150)));
    const existingById = new Map(existingSnap.docs.map((d) => [d.id, d.data() as Product]));

    for (const prod of INITIAL_PRODUCTS) {
      const current = existingById.get(prod.id);
      if (current) {
        const keepCustomImages =
          current.images?.some((img) => img.startsWith('/api/media/') || img.startsWith('data:'));
        batch.update(doc(db, 'products', prod.id), {
          name: prod.name,
          slug: prod.slug,
          description: prod.description,
          images: keepCustomImages ? current.images : prod.images,
          videos: Array.isArray(current.videos) ? current.videos : prod.videos || [],
          additionalCategoryIds: prod.additionalCategoryIds || [],
          subCategory: prod.subCategory || '',
          variants: prod.variants,
          colorOptions: prod.colorOptions || [],
          basePrice: prod.basePrice,
          categoryId: prod.categoryId,
          categoryName: prod.categoryName,
          displayOrder: prod.displayOrder,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'products', prod.id), {
          ...prod,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
      await loadPublicCatalog();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'sync-branding-categories');
    }
  }, [isOwner, loadPublicCatalog]);

  const signInCustomerWithGoogle = useCallback(async () => {
    const user = await signInWithGooglePopup();
    await refreshSession();
    await syncUserProfile(user);
    return user;
  }, [refreshSession, syncUserProfile]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setServerSession(GUEST_SESSION);
    setUserProfile(null);
  }, []);

  const addToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) =>
          i.productId === item.productId &&
          i.size === item.size &&
          (i.color || '') === (item.color || '') &&
          (i.customNote || '') === (item.customNote || ''),
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
        return next;
      }
      return [...prev, item];
    });
    setIsCartOpen(true);
  }, []);

  const updateCartQty = useCallback(
    (
      productId: string,
      size: string,
      color: string | undefined,
      quantity: number,
      customNote?: string,
    ) => {
      setCart((prev) =>
        quantity <= 0
          ? prev.filter(
              (i) =>
                !(
                  i.productId === productId &&
                  i.size === size &&
                  (i.color || '') === (color || '') &&
                  (i.customNote || '') === (customNote || '')
                ),
            )
          : prev.map((i) =>
              i.productId === productId &&
              i.size === size &&
              (i.color || '') === (color || '') &&
              (i.customNote || '') === (customNote || '')
                ? { ...i, quantity }
                : i,
            ),
      );
    },
    [],
  );

  const removeFromCart = useCallback(
    (productId: string, size: string, color?: string, customNote?: string) => {
      setCart((prev) =>
        prev.filter(
          (i) =>
            !(
              i.productId === productId &&
              i.size === size &&
              (i.color || '') === (color || '') &&
              (i.customNote || '') === (customNote || '')
            ),
        ),
      );
    },
    [],
  );

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(() => cart.reduce((acc, i) => acc + i.quantity, 0), [cart]);
  const cartTotal = useMemo(
    () => cart.reduce((acc, i) => acc + i.price * i.quantity, 0),
    [cart],
  );

  const value: StudioContextValue = {
    currentPath,
    navigate,
    authReady,
    firebaseUser,
    serverSession,
    isOwner,
    userProfile,
    signInCustomerWithGoogle,
    signOut,
    refreshSession,
    settings,
    categories,
    products: publishedProducts,
    allProductsForOwner: ownerProducts,
    reviews,
    faqs,
    catalogLoading,
    hasFirestoreCatalog,
    publishStarterCatalog,
    syncBrandingAndCategories,
    refreshCatalog: loadPublicCatalog,
    cart,
    cartCount,
    cartTotal,
    isCartOpen,
    setIsCartOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    searchQuery,
    setSearchQuery,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
