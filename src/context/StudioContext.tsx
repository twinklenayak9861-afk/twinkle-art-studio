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
  updateCartQty: (productId: string, size: string, quantity: number) => void;
  removeFromCart: (productId: string, size: string) => void;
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
    canonical.href = `${window.location.origin}${currentPath}`;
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
      const [settingsSnap, catSnap, prodSnap, revSnap, faqSnap] = await Promise.all([
        getDoc(doc(db, 'siteSettings', 'studio')),
        getDocs(query(collection(db, 'categories'), limit(50))),
        getDocs(query(collection(db, 'products'), where('isPublished', '==', true), limit(120))),
        getDocs(query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(80))),
        getDocs(query(collection(db, 'faqs'), where('isActive', '==', true), limit(50))),
      ]);

      const dbInitialized = settingsSnap.exists() || !prodSnap.empty;
      setHasFirestoreCatalog(dbInitialized);

      if (settingsSnap.exists()) {
        setSettings({ ...DEFAULT_SITE_SETTINGS, ...(settingsSnap.data() as Partial<SiteSettings>) });
      }
      if (!catSnap.empty) {
        const list = catSnap.docs.map((d) => d.data() as Category);
        list.sort((a, b) => a.displayOrder - b.displayOrder);
        setCategories(list);
      }
      if (dbInitialized) {
        const prodList = prodSnap.docs.map((d) => d.data() as Product);
        prodList.sort((a, b) => a.displayOrder - b.displayOrder);
        setPublishedProducts(prodList);
      } else {
        setPublishedProducts(INITIAL_PRODUCTS);
      }

      const revList = revSnap.docs.map((d) => d.data() as Review);
      setReviews(revList);

      if (!faqSnap.empty) {
        const faqList = faqSnap.docs.map((d) => d.data() as FaqItem);
        faqList.sort((a, b) => a.displayOrder - b.displayOrder);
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

  // Real-time catalog sync when owner is active
  useEffect(() => {
    if (!authReady || !isOwner) {
      setOwnerProducts([]);
      return;
    }

    const unsubProds = onSnapshot(
      query(collection(db, 'products'), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Product);
        list.sort((a, b) => a.displayOrder - b.displayOrder);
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
          const list = snap.docs.map((d) => d.data() as Category);
          list.sort((a, b) => a.displayOrder - b.displayOrder);
          setCategories(list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'categories'),
    );

    const unsubSettings = onSnapshot(
      doc(db, 'siteSettings', 'studio'),
      (snap) => {
        if (snap.exists()) {
          setHasFirestoreCatalog(true);
          setSettings({ ...DEFAULT_SITE_SETTINGS, ...(snap.data() as Partial<SiteSettings>) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'siteSettings/studio'),
    );

    const unsubFaqs = onSnapshot(
      query(collection(db, 'faqs'), limit(50)),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as FaqItem);
          list.sort((a, b) => a.displayOrder - b.displayOrder);
          setFaqs(list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'faqs'),
    );

    return () => {
      unsubProds();
      unsubCats();
      unsubSettings();
      unsubFaqs();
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
      const idx = prev.findIndex((i) => i.productId === item.productId && i.size === item.size);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
        return next;
      }
      return [...prev, item];
    });
    setIsCartOpen(true);
  }, []);

  const updateCartQty = useCallback((productId: string, size: string, quantity: number) => {
    setCart((prev) =>
      quantity <= 0
        ? prev.filter((i) => !(i.productId === productId && i.size === size))
        : prev.map((i) =>
            i.productId === productId && i.size === size ? { ...i, quantity } : i,
          ),
    );
  }, []);

  const removeFromCart = useCallback((productId: string, size: string) => {
    setCart((prev) => prev.filter((i) => !(i.productId === productId && i.size === size)));
  }, []);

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
