import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  HelpCircle,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  buildWhatsAppUrl,
  DEFAULT_SITE_SETTINGS,
  formatInr,
  LEGACY_CATEGORY_IDS,
} from '../data/studioDefaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadStudioImage } from '../lib/imageUtils';
import type {
  AvailabilityStatus,
  Category,
  ContactMessage,
  CustomOrder,
  FaqItem,
  Order,
  OrderStatus,
  Product,
  ProductVariant,
  Review,
  SiteSettings,
} from '../types/studio';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'reviews'
  | 'content'
  | 'qr';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export const OwnerDashboardPage: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    isOwner,
    navigate,
    signOut,
    settings,
    categories,
    allProductsForOwner,
    faqs,
    hasFirestoreCatalog,
    publishStarterCatalog,
    syncBrandingAndCategories,
  } = useStudio();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [customRefPreviews, setCustomRefPreviews] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Security Gate: Never allow customers or guests into owner dashboard
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      navigate('/owner-login');
    } else if (!isOwner) {
      navigate('/account');
    }
  }, [authReady, firebaseUser, isOwner, navigate]);

  // Live Owner Subscriptions
  useEffect(() => {
    if (!authReady || !isOwner) return;

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), limit(150)),
      (snap) => setOrders(snap.docs.map((d) => d.data() as Order)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const unsubCustom = onSnapshot(
      query(collection(db, 'customOrders'), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CustomOrder);
        setCustomOrders(list);
        for (const req of list) {
          if (req.referenceImageUrl?.startsWith('/api/media/')) {
            const mediaId = req.referenceImageUrl.replace('/api/media/', '');
            getDoc(doc(db, 'mediaAssets', mediaId))
              .then((mSnap) => {
                if (mSnap.exists()) {
                  const dataUrl = (mSnap.data() as { dataUrl?: string }).dataUrl;
                  if (dataUrl) {
                    setCustomRefPreviews((prev) => ({ ...prev, [req.id]: dataUrl }));
                  }
                }
              })
              .catch(() => {});
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'customOrders'),
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), limit(150)),
      (snap) => setAllReviews(snap.docs.map((d) => d.data() as Review)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews'),
    );

    const unsubMsgs = onSnapshot(
      query(collection(db, 'contactMessages'), limit(150)),
      (snap) => setContactMessages(snap.docs.map((d) => d.data() as ContactMessage)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'contactMessages'),
    );

    return () => {
      unsubOrders();
      unsubCustom();
      unsubReviews();
      unsubMsgs();
    };
  }, [authReady, isOwner]);

  // Product Form State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('jagannath-art');
  const [prodSubCategory, setProdSubCategory] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [prodVariants, setProdVariants] = useState<ProductVariant[]>([
    { size: '12 Inches', price: 1800 },
  ]);
  const [prodAvailability, setProdAvailability] = useState<AvailabilityStatus>('made_to_order');
  const [prodPublished, setProdPublished] = useState(true);
  const [prodFeatured, setProdFeatured] = useState(true);
  const [prodBestSeller, setProdBestSeller] = useState(false);
  const [prodNewArrival, setProdNewArrival] = useState(true);
  const [prodOrder, setProdOrder] = useState(1);
  const [prodPrepDays, setProdPrepDays] = useState(10);
  const [prodSearch, setProdSearch] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  // Orders Filter State
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | OrderStatus>('All');
  const [orderSubTab, setOrderSubTab] = useState<'standard' | 'custom'>('standard');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Content & SEO Form State
  const [contentDraft, setContentDraft] = useState<SiteSettings>(settings);
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');

  useEffect(() => {
    setContentDraft(settings);
  }, [settings]);

  const notify = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => setStatusBanner(null), 4000);
  };

  const openNewProductForm = () => {
    setEditingProduct(null);
    setProdName('');
    setProdDesc('');
    const firstValidCat = categories.find((c) => c.slug !== 'all-products');
    setProdCategoryId(firstValidCat?.id || 'jagannath-art');
    setProdSubCategory(firstValidCat?.subCategories?.[0] || '');
    setProdImages([]);
    setProdVariants([{ size: '12 Inches', price: 639 }]);
    setProdAvailability('made_to_order');
    setProdPublished(true);
    setProdFeatured(false);
    setProdBestSeller(false);
    setProdNewArrival(true);
    setProdOrder(allProductsForOwner.length + 1);
    setProdPrepDays(settings.preparationDays || 10);
    setShowProductForm(true);
  };

  const openEditProductForm = (p: Product) => {
    setEditingProduct(p);
    setProdName(p.name);
    setProdDesc(p.description);
    setProdCategoryId(p.categoryId);
    const matched = categories.find((c) => c.id === p.categoryId);
    setProdSubCategory(p.subCategory || matched?.subCategories?.[0] || '');
    setProdImages(p.images || []);
    setProdVariants(p.variants?.length ? p.variants : [{ size: 'Standard', price: p.basePrice }]);
    setProdAvailability(p.availability);
    setProdPublished(p.isPublished);
    setProdFeatured(p.isFeatured);
    setProdBestSeller(p.isBestSeller);
    setProdNewArrival(p.isNewArrival);
    setProdOrder(p.displayOrder);
    setProdPrepDays(p.preparationDays || 10);
    setShowProductForm(true);
  };

  const handleProductPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    try {
      const urls: string[] = [];
      for (const file of files.slice(0, 8 - prodImages.length)) {
        const res = await uploadStudioImage(file, 'product');
        urls.push(res.url);
      }
      setProdImages((prev) => [...prev, ...urls].slice(0, 8));
      notify('Photo optimized and uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleReplacePhoto = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadStudioImage(file, 'product');
      setProdImages((prev) => prev.map((img, i) => (i === index ? res.url : img)));
      notify('Photo replaced.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Photo replacement failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || prodDesc.trim().length < 5 || prodImages.length === 0) {
      notify('Please enter product name, description, and upload at least 1 photo.');
      return;
    }

    const validVariants = prodVariants
      .filter((v) => v.size.trim() && Number(v.price) >= 0)
      .map((v) => {
        const clean: ProductVariant = {
          size: v.size.trim(),
          price: Number(v.price),
        };
        if (v.discountedPrice && Number(v.discountedPrice) > 0) {
          clean.discountedPrice = Number(v.discountedPrice);
        }
        return clean;
      });

    if (validVariants.length === 0) {
      notify('Add at least one size and price.');
      return;
    }

    const matchedCat = categories.find((c) => c.id === prodCategoryId);
    const id = editingProduct?.id || `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const slug = slugify(prodName) || id;
    const minPrice = Math.min(
      ...validVariants.map((v) =>
        v.discountedPrice && v.discountedPrice > 0 ? v.discountedPrice : v.price,
      ),
    );

    setBusyAction('save-product');
    try {
      if (editingProduct) {
        await updateDoc(doc(db, 'products', id), {
          name: prodName.trim().slice(0, 140),
          slug,
          description: prodDesc.trim().slice(0, 4000),
          categoryId: prodCategoryId,
          categoryName: matchedCat?.name || 'Handmade Art',
          subCategory: prodSubCategory.trim(),
          images: prodImages,
          variants: validVariants,
          basePrice: minPrice,
          availability: prodAvailability,
          isPublished: prodPublished,
          isFeatured: prodFeatured,
          isBestSeller: prodBestSeller,
          isNewArrival: prodNewArrival,
          displayOrder: Number(prodOrder) || 1,
          preparationDays: Number(prodPrepDays) || 10,
          updatedAt: serverTimestamp(),
        });
        notify('Product updated on the live store.');
      } else {
        await setDoc(doc(db, 'products', id), {
          id,
          name: prodName.trim().slice(0, 140),
          slug,
          description: prodDesc.trim().slice(0, 4000),
          categoryId: prodCategoryId,
          categoryName: matchedCat?.name || 'Handmade Art',
          subCategory: prodSubCategory.trim(),
          images: prodImages,
          variants: validVariants,
          basePrice: minPrice,
          availability: prodAvailability,
          isPublished: prodPublished,
          isFeatured: prodFeatured,
          isBestSeller: prodBestSeller,
          isNewArrival: prodNewArrival,
          displayOrder: Number(prodOrder) || 1,
          preparationDays: Number(prodPrepDays) || 10,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('New product published to store.');
      }
      setShowProductForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setBusyAction(product.id);
    try {
      await deleteDoc(doc(db, 'products', product.id));
      notify(`Deleted "${product.name}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleProductField = async (
    product: Product,
    field: 'isPublished' | 'isFeatured' | 'availability',
    value: boolean | AvailabilityStatus,
  ) => {
    try {
      await updateDoc(doc(db, 'products', product.id), {
        [field]: value,
        updatedAt: serverTimestamp(),
      });
      notify('Product status updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleMoveProductOrder = async (product: Product, delta: number) => {
    const newOrder = Math.max(1, product.displayOrder + delta);
    try {
      await updateDoc(doc(db, 'products', product.id), {
        displayOrder: newOrder,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const id = editingCatId || slugify(catName) || `cat_${Date.now()}`;
    const slug = slugify(catName) || id;
    const existingCat = categories.find((c) => c.id === id);

    try {
      await setDoc(doc(db, 'categories', id), {
        id,
        name: catName.trim().slice(0, 80),
        slug,
        description: catDesc.trim().slice(0, 500),
        ...(existingCat?.subCategories ? { subCategories: existingCat.subCategories } : {}),
        displayOrder: existingCat?.displayOrder || categories.length + 1,
        isActive: existingCat ? existingCat.isActive : true,
        updatedAt: serverTimestamp(),
      });
      setCatName('');
      setCatDesc('');
      setEditingCatId(null);
      notify('Category saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
    }
  };

  const handleUpdateOrderStatus = async (
    colName: 'orders' | 'customOrders',
    id: string,
    status: OrderStatus,
  ) => {
    try {
      await updateDoc(doc(db, colName, id), {
        status,
        updatedAt: serverTimestamp(),
      });
      notify(`Status updated to ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${id}`);
    }
  };

  const handleSaveOrderNote = async (colName: 'orders' | 'customOrders', id: string) => {
    const note = (noteDrafts[id] ?? '').slice(0, 1000);
    try {
      await updateDoc(doc(db, colName, id), {
        internalNotes: note,
        updatedAt: serverTimestamp(),
      });
      notify('Internal note saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${id}`);
    }
  };

  const handleReviewAction = async (
    rev: Review,
    status: Review['status'],
    isFeatured = rev.isFeatured,
  ) => {
    try {
      await updateDoc(doc(db, 'reviews', rev.id), {
        status,
        isFeatured,
        updatedAt: serverTimestamp(),
      });
      notify(`Review marked ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${rev.id}`);
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('save-settings');
    try {
      await setDoc(doc(db, 'siteSettings', 'studio'), {
        ...contentDraft,
        preparationDays: Number(contentDraft.preparationDays) || 10,
        updatedAt: serverTimestamp(),
      });
      notify('Website content & SEO saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteSettings/studio');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadBrandingImage = async (
    field: 'heroImageUrl' | 'logoUrl',
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadStudioImage(file, 'branding');
      setContentDraft((prev) => ({ ...prev, [field]: res.url }));
      notify('Image uploaded! Click Save All Website Changes to publish.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqQ.trim() || !faqA.trim()) return;
    const id = `faq_${Date.now()}`;
    try {
      await setDoc(doc(db, 'faqs', id), {
        id,
        question: faqQ.trim().slice(0, 300),
        answer: faqA.trim().slice(0, 2000),
        displayOrder: faqs.length + 1,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
      setFaqQ('');
      setFaqA('');
      notify('FAQ added.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `faqs/${id}`);
    }
  };

  const handleExportBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      studio: settings.businessName,
      settings,
      categories,
      products: allProductsForOwner,
      orders,
      customOrders,
      reviews: allReviews,
      faqs,
      contactMessages,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `twinkle-art-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredOwnerProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return allProductsForOwner.filter((p) =>
      !q ? true : `${p.name} ${p.categoryName}`.toLowerCase().includes(q),
    );
  }, [allProductsForOwner, prodSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (q) {
        return `${o.orderNumber} ${o.customerName} ${o.customerPhone}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredCustomOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return customOrders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (q) {
        return `${o.requestNumber} ${o.customerName} ${o.whatsappNumber} ${o.artworkType}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [customOrders, orderSearch, orderStatusFilter]);

  if (!authReady || !isOwner) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6 text-sm text-[#4A5D52]">
        Verifying private owner permissions...
      </div>
    );
  }

  const pendingOrdersCount = orders.filter((o) => o.status === 'Pending').length;
  const completedOrdersCount = orders.filter((o) => o.status === 'Delivered').length;
  const pendingReviewsCount = allReviews.filter((r) => r.status === 'pending').length;

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="h-4 w-4" /> },
    { id: 'categories', label: 'Categories', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'orders', label: 'Orders & Custom', icon: <FileText className="h-4 w-4" /> },
    { id: 'reviews', label: 'Reviews & Inbox', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'content', label: 'Content & SEO', icon: <Settings className="h-4 w-4" /> },
    { id: 'qr', label: 'QR & Google', icon: <QrCode className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F7F2E8] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#214B38] text-[#F7F2E8] border-r border-[#B99A54]/50 shrink-0">
        <div className="p-5 border-b border-[#F7F2E8]/15 space-y-1">
          <div className="flex items-center gap-2 text-[#B99A54] text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" />
            Owner Dashboard
          </div>
          <p className="font-display text-2xl font-bold">{settings.businessName}</p>
          <p className="text-xs text-[#E9E0D0]/80 truncate">{firebaseUser?.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#B99A54] text-[#1A3B2C] font-semibold'
                  : 'text-[#E9E0D0] hover:bg-white/10'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-[#F7F2E8]/15 space-y-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full py-2 px-3 bg-white/10 hover:bg-white/15 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Public Storefront
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full py-2 px-3 border border-[#E9E0D0]/30 hover:bg-[#743638] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar + Tab Strip */}
      <div className="lg:hidden bg-[#214B38] text-[#F7F2E8] p-3 space-y-3 sticky top-0 z-30">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-display text-lg font-bold leading-none">Owner Studio</p>
            <p className="text-[11px] text-[#E9E0D0]/80 truncate">{firebaseUser?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-2.5 py-1.5 bg-white/10 rounded text-xs"
            >
              Store
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="px-2.5 py-1.5 bg-[#743638] rounded text-xs"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === tab.id ? 'bg-[#B99A54] text-[#1A3B2C] font-semibold' : 'bg-white/10'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl space-y-6">
        {statusBanner && (
          <div className="p-3.5 rounded-xl bg-[#214B38] text-[#F7F2E8] text-sm font-medium flex items-center justify-between">
            <span>{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {(!hasFirestoreCatalog ||
          allProductsForOwner.length === 0 ||
          categories.some((c) => LEGACY_CATEGORY_IDS.includes(c.id)) ||
          settings.logoUrl !== DEFAULT_SITE_SETTINGS.logoUrl) && (
          <div className="bg-white border-2 border-[#B99A54] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#214B38] flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#B99A54]" />
                {allProductsForOwner.length === 0
                  ? 'Initialise Your Live Database Catalog'
                  : 'Sync Updated Logo & 10 Categories'}
              </h2>
              <p className="text-sm text-[#4A5D52]">
                {allProductsForOwner.length === 0
                  ? 'Publish all 14 analysed creations with poster sizes & prices, your new circular studio logo, and the exact 10 categories to Firestore in one tap.'
                  : 'Update your live store with the new circular Twinkle Art Studio logo and exact 10 categories (keeping your existing products intact).'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              {allProductsForOwner.length === 0 ? (
                <button
                  type="button"
                  disabled={busyAction === 'seed'}
                  onClick={async () => {
                    setBusyAction('seed');
                    try {
                      await publishStarterCatalog();
                      notify('New logo, 10 categories, and all 14 artworks published!');
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold whitespace-nowrap hover:bg-[#193A2B]"
                >
                  {busyAction === 'seed' ? 'Publishing...' : 'Publish Starter Catalog'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction === 'sync-cats'}
                  onClick={async () => {
                    setBusyAction('sync-cats');
                    try {
                      await syncBrandingAndCategories();
                      notify('Updated circular logo and 10 categories synced to live store!');
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold whitespace-nowrap hover:bg-[#193A2B]"
                >
                  {busyAction === 'sync-cats' ? 'Syncing...' : 'Sync Logo & 10 Categories'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-bold text-[#214B38]">
                  Studio Overview
                </h1>
                <p className="text-sm text-[#4A5D52]">
                  Hello {settings.ownerName} — manage all creations, orders, reviews, and website
                  settings here.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#B99A54] text-[#214B38] rounded-lg text-xs font-semibold hover:bg-[#E9E0D0]/60"
              >
                <Download className="h-4 w-4" />
                Export JSON Backup
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
              {[
                { label: 'Total Products', value: allProductsForOwner.length, tab: 'products' as AdminTab },
                { label: 'Categories', value: categories.length, tab: 'categories' as AdminTab },
                { label: 'Total Orders', value: orders.length, tab: 'orders' as AdminTab },
                { label: 'Pending Orders', value: pendingOrdersCount, tab: 'orders' as AdminTab },
                { label: 'Delivered Orders', value: completedOrdersCount, tab: 'orders' as AdminTab },
                { label: 'Custom Orders', value: customOrders.length, tab: 'orders' as AdminTab },
                { label: 'Enquiries', value: contactMessages.length, tab: 'reviews' as AdminTab },
                {
                  label: 'Reviews (Pending)',
                  value: `${allReviews.length} (${pendingReviewsCount})`,
                  tab: 'reviews' as AdminTab,
                },
              ].map((stat) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setActiveTab(stat.tab)}
                  className="bg-white border border-[#B99A54]/45 rounded-xl p-4 text-left hover:border-[#214B38] transition-colors"
                >
                  <p className="text-xs text-[#4A5D52]">{stat.label}</p>
                  <p className="font-display text-3xl font-bold text-[#214B38] mt-1">
                    {stat.value}
                  </p>
                </button>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-xl font-bold text-[#214B38]">Quick Actions</h2>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('products');
                    openNewProductForm();
                  }}
                  className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add New Artwork
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold"
                >
                  Manage Orders ({pendingOrdersCount} pending)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="px-4 py-2 bg-[#F7F2E8] border border-[#B99A54] text-[#214B38] rounded-lg text-xs font-semibold"
                >
                  Moderate Reviews ({pendingReviewsCount} pending)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('content')}
                  className="px-4 py-2 bg-[#F7F2E8] border border-[#B99A54] text-[#214B38] rounded-lg text-xs font-semibold"
                >
                  Edit Banner &amp; About Me
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS TAB */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="font-display text-3xl font-bold text-[#214B38]">
                Product Management
              </h1>
              <button
                type="button"
                onClick={openNewProductForm}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold self-start"
              >
                <Plus className="h-4 w-4" />
                Add New Product
              </button>
            </div>

            {showProductForm && (
              <form
                onSubmit={handleSaveProduct}
                className="bg-white border-2 border-[#B99A54] rounded-2xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-[#E9E0D0] pb-3">
                  <h2 className="font-display text-2xl font-bold text-[#214B38]">
                    {editingProduct ? `Edit: ${editingProduct.name}` : 'Add New Handmade Product'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowProductForm(false)}
                    className="p-1 text-[#743638]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="e.g. Jagannath Dot Mandala Wall Plate"
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Category *
                    </label>
                    <select
                      value={prodCategoryId}
                      onChange={(e) => {
                        const nextCatId = e.target.value;
                        setProdCategoryId(nextCatId);
                        const nextCat = categories.find((c) => c.id === nextCatId);
                        setProdSubCategory(nextCat?.subCategories?.[0] || '');
                      }}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    >
                      {categories
                        .filter((c) => c.slug !== 'all-products')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  {(categories.find((c) => c.id === prodCategoryId)?.subCategories?.length || 0) >
                    0 && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#214B38] mb-1">
                        Sub-Category / Style
                      </label>
                      <select
                        value={prodSubCategory}
                        onChange={(e) => setProdSubCategory(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                      >
                        {(categories.find((c) => c.id === prodCategoryId)?.subCategories || []).map(
                          (sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Description *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Materials, colours, craftsmanship, hanging hook details..."
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>

                {/* Multiple Photos Upload / Replace / Delete */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#214B38]">
                    Product Photos * (Upload directly from Phone or Computer)
                  </label>
                  <div className="flex flex-wrap gap-3 items-center">
                    {prodImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative w-24 h-24 rounded-lg overflow-hidden border border-[#B99A54]"
                      >
                        <img
                          src={imgUrl}
                          alt={`Product ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-black/65 text-white text-[10px] flex justify-around py-1">
                          <label className="cursor-pointer hover:text-[#B99A54]">
                            Replace
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleReplacePhoto(idx, e)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setProdImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-red-300"
                          >
                            Del
                          </button>
                        </div>
                      </div>
                    ))}

                    {prodImages.length < 8 && (
                      <label className="w-24 h-24 rounded-lg border-2 border-dashed border-[#B99A54] bg-[#F7F2E8] flex flex-col items-center justify-center text-xs text-[#214B38] cursor-pointer hover:bg-[#E9E0D0]">
                        <ImagePlus className="h-5 w-5 text-[#743638] mb-1" />
                        <span>{uploadingPhoto ? 'Saving...' : 'Add Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploadingPhoto}
                          onChange={(e) => void handleProductPhotoUpload(e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Sizes & Prices */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#214B38]">
                      Sizes &amp; Prices (INR) *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setProdVariants((prev) => [...prev, { size: '', price: 1500 }])
                      }
                      className="text-xs font-semibold text-[#743638] hover:underline"
                    >
                      + Add Size Variant
                    </button>
                  </div>
                  <div className="space-y-2">
                    {prodVariants.map((v, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          required
                          value={v.size}
                          onChange={(e) =>
                            setProdVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, size: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Size (e.g. 12 Inches)"
                          className="col-span-5 px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                        />
                        <input
                          type="number"
                          required
                          min={0}
                          value={v.price}
                          onChange={(e) =>
                            setProdVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, price: Number(e.target.value) } : item,
                              ),
                            )
                          }
                          placeholder="Price ₹"
                          className="col-span-3 px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                        />
                        <input
                          type="number"
                          min={0}
                          value={v.discountedPrice || ''}
                          onChange={(e) =>
                            setProdVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      discountedPrice: e.target.value
                                        ? Number(e.target.value)
                                        : undefined,
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Sale ₹ (opt)"
                          className="col-span-3 px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                        />
                        {prodVariants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setProdVariants((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="col-span-1 text-[#743638] p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Availability
                    </label>
                    <select
                      value={prodAvailability}
                      onChange={(e) => setProdAvailability(e.target.value as AvailabilityStatus)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    >
                      <option value="in_stock">Ready to Dispatch</option>
                      <option value="made_to_order">Made to Order</option>
                      <option value="sold_out">Sold Out</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Prep Time (Days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={prodPrepDays}
                      onChange={(e) => setProdPrepDays(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Display Order
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={prodOrder}
                      onChange={(e) => setProdOrder(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-5 text-sm text-[#214B38]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodPublished}
                      onChange={(e) => setProdPublished(e.target.checked)}
                    />
                    Published (Visible on Store)
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodFeatured}
                      onChange={(e) => setProdFeatured(e.target.checked)}
                    />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodBestSeller}
                      onChange={(e) => setProdBestSeller(e.target.checked)}
                    />
                    Best Seller
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodNewArrival}
                      onChange={(e) => setProdNewArrival(e.target.checked)}
                    />
                    New Arrival
                  </label>
                </div>

                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={busyAction === 'save-product' || uploadingPhoto}
                    className="px-6 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60"
                  >
                    {busyAction === 'save-product' ? 'Saving...' : 'Save Product'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowProductForm(false)}
                    className="px-4 py-2.5 border border-[#B99A54] text-[#214B38] rounded-lg text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="relative max-w-md">
              <Search className="h-4 w-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Filter your products..."
                className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
              />
            </div>

            <div className="space-y-3">
              {filteredOwnerProducts.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-[#B99A54]/45 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    {p.images[0] ? (
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        className="w-16 h-16 rounded-lg object-cover border border-[#E9E0D0] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-[#F7F2E8] border border-dashed border-[#B99A54] flex items-center justify-center text-[10px] text-center text-[#743638] font-semibold px-1 shrink-0">
                        No Photo
                      </div>
                    )}
                    <div>
                      <p className="font-display text-lg font-bold text-[#214B38]">{p.name}</p>
                      <p className="text-xs text-[#4A5D52] tabular-nums">
                        {p.categoryName}
                        {p.subCategory ? ` (${p.subCategory})` : ''} · From {formatInr(p.basePrice)} · Order #{p.displayOrder}
                      </p>
                      <p className="text-xs text-[#743638] mt-0.5">
                        {p.isPublished ? 'Active' : 'Hidden Draft'} ·{' '}
                        {p.availability === 'sold_out'
                          ? 'Sold Out'
                          : p.availability === 'made_to_order'
                            ? 'Made to Order'
                            : 'In Stock'}
                        {p.images.length === 0 ? ' · Tap Edit to add real photo' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleMoveProductOrder(p, -1)}
                      aria-label="Move up"
                      className="p-1.5 border border-[#B99A54]/45 rounded hover:bg-[#F7F2E8]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMoveProductOrder(p, 1)}
                      aria-label="Move down"
                      className="p-1.5 border border-[#B99A54]/45 rounded hover:bg-[#F7F2E8]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleProductField(p, 'isPublished', !p.isPublished)
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#B99A54]/50 rounded hover:bg-[#F7F2E8] inline-flex items-center gap-1"
                    >
                      {p.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {p.isPublished ? 'Hide' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleProductField(
                          p,
                          'availability',
                          p.availability === 'sold_out' ? 'made_to_order' : 'sold_out',
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#B99A54]/50 rounded hover:bg-[#F7F2E8]"
                    >
                      {p.availability === 'sold_out' ? 'Mark Available' : 'Mark Sold Out'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditProductForm(p)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#214B38] text-[#F7F2E8] rounded"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProduct(p)}
                      className="p-1.5 text-[#743638] border border-[#743638]/30 rounded hover:bg-[#743638]/10"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CATEGORIES TAB */}
        {activeTab === 'categories' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Category Management
            </h1>

            <form
              onSubmit={handleSaveCategory}
              className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3 max-w-xl"
            >
              <h2 className="font-display text-xl font-bold text-[#214B38]">
                {editingCatId ? 'Edit Category' : 'Add New Category'}
              </h2>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category Name (e.g. Pattachitra Art)"
                className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short category description (optional)"
                className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold"
                >
                  {editingCatId ? 'Update Category' : 'Save Category'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName('');
                      setCatDesc('');
                    }}
                    className="px-4 py-2 border border-[#B99A54] text-xs rounded-lg"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white border border-[#B99A54]/40 rounded-xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-[#214B38]">{cat.name}</p>
                    <p className="text-xs text-[#4A5D52] tabular-nums">
                      Order #{cat.displayOrder} · {cat.isActive ? 'Active' : 'Hidden'}
                    </p>
                    {cat.subCategories && cat.subCategories.length > 0 && (
                      <p className="text-[11px] text-[#743638] mt-0.5">
                        Sub-categories: {cat.subCategories.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void updateDoc(doc(db, 'categories', cat.id), {
                          displayOrder: Math.max(1, cat.displayOrder - 1),
                          updatedAt: serverTimestamp(),
                        })
                      }
                      className="p-1.5 border border-[#B99A54]/40 rounded"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setCatName(cat.name);
                        setCatDesc(cat.description || '');
                      }}
                      className="px-2.5 py-1 text-xs bg-[#F7F2E8] border border-[#B99A54]/50 rounded font-medium"
                    >
                      Edit
                    </button>
                    {cat.slug !== 'all-products' && (
                      <button
                        type="button"
                        onClick={() => void deleteDoc(doc(db, 'categories', cat.id))}
                        className="p-1.5 text-[#743638]"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ORDERS & CUSTOM ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Order &amp; Custom Request Management
            </h1>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-[#E9E0D0] rounded-lg border border-[#B99A54]/40">
                <button
                  type="button"
                  onClick={() => setOrderSubTab('standard')}
                  className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md ${
                    orderSubTab === 'standard' ? 'bg-[#214B38] text-[#F7F2E8]' : 'text-[#214B38]'
                  }`}
                >
                  Product Orders ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrderSubTab('custom')}
                  className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md ${
                    orderSubTab === 'custom' ? 'bg-[#214B38] text-[#F7F2E8]' : 'text-[#214B38]'
                  }`}
                >
                  Custom Designs ({customOrders.length})
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search name, order #, phone..."
                  className="px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'All' | OrderStatus)}
                  className="px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                >
                  <option value="All">All Statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {orderSubTab === 'standard' ? (
              <div className="space-y-4">
                {filteredOrders.length === 0 ? (
                  <p className="bg-white border border-[#B99A54]/40 rounded-xl p-8 text-center text-sm text-[#4A5D52]">
                    No product orders found.
                  </p>
                ) : (
                  filteredOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E0D0] pb-3">
                        <div>
                          <p className="font-bold text-[#214B38] tabular-nums">
                            {ord.orderNumber} · {ord.customerName}
                          </p>
                          <p className="text-xs text-[#4A5D52]">
                            {ord.customerPhone} · {ord.customerEmail}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              void handleUpdateOrderStatus(
                                'orders',
                                ord.id,
                                e.target.value as OrderStatus,
                              )
                            }
                            className="px-3 py-1.5 text-xs font-semibold bg-[#F7F2E8] border border-[#B99A54] rounded-lg"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <a
                            href={buildWhatsAppUrl(
                              `Hello ${ord.customerName}, regarding your TWINKLE ART STUDIO order ${ord.orderNumber} (Status: ${ord.status}).`,
                              ord.customerPhone,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      </div>

                      <div className="space-y-1 text-sm tabular-nums">
                        {ord.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span>
                              {it.productName} ({it.size}) × {it.quantity}
                            </span>
                            <span className="font-semibold">
                              {formatInr(it.price * it.quantity)}
                            </span>
                          </div>
                        ))}
                        <div className="flex justify-between font-bold text-[#214B38] pt-1 border-t border-[#E9E0D0]">
                          <span>Total</span>
                          <span>{formatInr(ord.totalAmount)}</span>
                        </div>
                      </div>

                      <p className="text-xs text-[#4A5D52]">
                        <strong>Address:</strong> {ord.shippingAddress}
                        {ord.customerNotes ? ` · Note: ${ord.customerNotes}` : ''}
                      </p>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteDrafts[ord.id] ?? ord.internalNotes ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder="Internal studio note (e.g. courier tracking, dispatch date)..."
                          className="flex-1 px-3 py-1.5 text-xs bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveOrderNote('orders', ord.id)}
                          className="px-3 py-1.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-medium"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredCustomOrders.length === 0 ? (
                  <p className="bg-white border border-[#B99A54]/40 rounded-xl p-8 text-center text-sm text-[#4A5D52]">
                    No custom design requests found.
                  </p>
                ) : (
                  filteredCustomOrders.map((req) => (
                    <div
                      key={req.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E0D0] pb-3">
                        <div>
                          <p className="font-bold text-[#214B38] tabular-nums">
                            {req.requestNumber} · {req.customerName}
                          </p>
                          <p className="text-xs text-[#4A5D52]">
                            {req.artworkType} ({req.desiredSize}) · WhatsApp: {req.whatsappNumber}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={req.status}
                            onChange={(e) =>
                              void handleUpdateOrderStatus(
                                'customOrders',
                                req.id,
                                e.target.value as OrderStatus,
                              )
                            }
                            className="px-3 py-1.5 text-xs font-semibold bg-[#F7F2E8] border border-[#B99A54] rounded-lg"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <a
                            href={buildWhatsAppUrl(
                              `Hello ${req.customerName}, regarding your custom artwork request ${req.requestNumber} (${req.artworkType}) at TWINKLE ART STUDIO.`,
                              req.whatsappNumber,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      </div>

                      <p className="text-sm text-[#36493E]">{req.designDescription}</p>
                      <div className="flex flex-wrap gap-4 text-xs text-[#4A5D52]">
                        {req.preferredColors && <span>Colours: {req.preferredColors}</span>}
                        {req.budget && <span>Budget: {req.budget}</span>}
                        {req.additionalInstructions && (
                          <span>Instructions: {req.additionalInstructions}</span>
                        )}
                      </div>

                      {customRefPreviews[req.id] && (
                        <img
                          src={customRefPreviews[req.id]}
                          alt="Customer reference"
                          className="h-28 w-28 rounded-lg object-cover border border-[#B99A54]"
                        />
                      )}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteDrafts[req.id] ?? req.internalNotes ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Internal quote or progress note..."
                          className="flex-1 px-3 py-1.5 text-xs bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveOrderNote('customOrders', req.id)}
                          className="px-3 py-1.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-medium"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* REVIEWS & CONTACT INBOX TAB */}
        {activeTab === 'reviews' && (
          <div className="space-y-8">
            <section className="space-y-4">
              <h1 className="font-display text-3xl font-bold text-[#214B38]">
                Review Moderation
              </h1>
              {allReviews.length === 0 ? (
                <p className="bg-white border border-[#B99A54]/40 rounded-xl p-6 text-sm text-[#4A5D52]">
                  No customer reviews submitted yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {allReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#214B38]">{rev.customerName}</span>
                          <span className="text-xs text-[#B99A54] flex items-center">
                            {Array.from({ length: rev.rating }).map((_, i) => (
                              <Star key={i} className="h-3.5 w-3.5 fill-current" />
                            ))}
                          </span>
                          <span className="text-xs text-[#743638] font-semibold">
                            · {rev.status.toUpperCase()}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleReviewAction(rev, 'approved')}
                            className="px-2.5 py-1 bg-[#214B38] text-[#F7F2E8] rounded text-xs font-medium inline-flex items-center gap-1"
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewAction(rev, 'hidden')}
                            className="px-2.5 py-1 border border-[#B99A54] text-[#214B38] rounded text-xs font-medium"
                          >
                            Hide
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewAction(rev, 'rejected')}
                            className="px-2.5 py-1 border border-[#743638]/40 text-[#743638] rounded text-xs font-medium"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleReviewAction(rev, 'approved', !rev.isFeatured)
                            }
                            className={`px-2.5 py-1 rounded text-xs font-medium border ${
                              rev.isFeatured
                                ? 'bg-[#B99A54] text-[#1A3B2C] border-[#B99A54]'
                                : 'border-[#B99A54] text-[#214B38]'
                            }`}
                          >
                            {rev.isFeatured ? 'Featured' : 'Feature'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteDoc(doc(db, 'reviews', rev.id))}
                            className="p-1 text-[#743638]"
                            aria-label="Delete review"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-[#36493E]">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#214B38]">
                Customer Contact Enquiries
              </h2>
              {contactMessages.length === 0 ? (
                <p className="bg-white border border-[#B99A54]/40 rounded-xl p-6 text-sm text-[#4A5D52]">
                  No contact messages yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {contactMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#214B38]">
                            {msg.subject} — {msg.name}
                          </p>
                          <p className="text-xs text-[#4A5D52]">
                            {msg.email} {msg.phone ? `· ${msg.phone}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void updateDoc(doc(db, 'contactMessages', msg.id), {
                              status: msg.status === 'New' ? 'Replied' : 'New',
                              updatedAt: serverTimestamp(),
                            })
                          }
                          className={`px-3 py-1 rounded text-xs font-semibold ${
                            msg.status === 'Replied'
                              ? 'bg-[#E9E0D0] text-[#214B38]'
                              : 'bg-[#743638] text-[#F7F2E8]'
                          }`}
                        >
                          {msg.status === 'New' ? 'Mark Replied' : 'Replied'}
                        </button>
                      </div>
                      <p className="text-sm text-[#36493E]">{msg.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* CONTENT, FAQS & SEO TAB */}
        {activeTab === 'content' && (
          <div className="space-y-8">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Website Content, Branding &amp; SEO
            </h1>

            <form
              onSubmit={handleSaveSiteSettings}
              className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Business Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.businessName}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, businessName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Brand Tagline
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.tagline}
                    onChange={(e) => setContentDraft((p) => ({ ...p, tagline: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1">
                  Top Announcement Banner Text
                </label>
                <input
                  type="text"
                  value={contentDraft.announcementText}
                  onChange={(e) =>
                    setContentDraft((p) => ({ ...p, announcementText: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Homepage Hero Heading
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.heroHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, heroHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Homepage Hero Description
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.heroDescription}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, heroDescription: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3 bg-[#F7F2E8]/60 border border-[#B99A54]/40 rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-[#214B38]">Homepage Hero Photo</p>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#B99A54] rounded text-xs font-medium cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Upload New Hero Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadBrandingImage('heroImageUrl', e)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="p-3 bg-[#F7F2E8]/60 border border-[#B99A54]/40 rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-[#214B38]">
                    Studio Logo (Circular TAS Seal by default)
                  </p>
                  <div className="flex gap-2">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#B99A54] rounded text-xs font-medium cursor-pointer">
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleUploadBrandingImage('logoUrl', e)}
                        className="hidden"
                      />
                    </label>
                    {contentDraft.logoUrl !== DEFAULT_SITE_SETTINGS.logoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setContentDraft((p) => ({
                            ...p,
                            logoUrl: DEFAULT_SITE_SETTINGS.logoUrl,
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs text-[#743638] border border-[#743638]/40 rounded"
                      >
                        Use New Studio Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1">
                  About Me Story (First-Person)
                </label>
                <textarea
                  rows={4}
                  value={contentDraft.aboutContent}
                  onChange={(e) =>
                    setContentDraft((p) => ({ ...p, aboutContent: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Featured Heading
                  </label>
                  <input
                    type="text"
                    value={contentDraft.featuredHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, featuredHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Best Selling Heading
                  </label>
                  <input
                    type="text"
                    value={contentDraft.bestSellerHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, bestSellerHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    New Arrivals Heading
                  </label>
                  <input
                    type="text"
                    value={contentDraft.newArrivalHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, newArrivalHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={contentDraft.whatsappNumber}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, whatsappNumber: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Business Email
                  </label>
                  <input
                    type="email"
                    value={contentDraft.businessEmail}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, businessEmail: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Instagram Handle
                  </label>
                  <input
                    type="text"
                    value={contentDraft.instagramHandle}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, instagramHandle: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    YouTube Handle
                  </label>
                  <input
                    type="text"
                    value={contentDraft.youtubeHandle}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, youtubeHandle: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Facebook Name
                  </label>
                  <input
                    type="text"
                    value={contentDraft.facebookName}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, facebookName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Preparation Days (Min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={contentDraft.preparationDays}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, preparationDays: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Packaging Info
                  </label>
                  <input
                    type="text"
                    value={contentDraft.packagingNote}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, packagingNote: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Shipping Info
                  </label>
                  <input
                    type="text"
                    value={contentDraft.shippingNote}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, shippingNote: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    SEO Page Title
                  </label>
                  <input
                    type="text"
                    value={contentDraft.seoTitle}
                    onChange={(e) => setContentDraft((p) => ({ ...p, seoTitle: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    SEO Meta Description
                  </label>
                  <input
                    type="text"
                    value={contentDraft.seoDescription}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, seoDescription: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-[#214B38] cursor-pointer">
                <input
                  type="checkbox"
                  checked={contentDraft.showReviewsPublicly}
                  onChange={(e) =>
                    setContentDraft((p) => ({ ...p, showReviewsPublicly: e.target.checked }))
                  }
                />
                Show Approved Customer Reviews on Public Website
              </label>

              <div>
                <button
                  type="submit"
                  disabled={busyAction === 'save-settings'}
                  className="px-6 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60"
                >
                  {busyAction === 'save-settings' ? 'Saving...' : 'Save All Website Changes'}
                </button>
              </div>
            </form>

            {/* FAQ Manager */}
            <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#214B38] flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-[#743638]" />
                Manage FAQs
              </h2>

              <form onSubmit={handleAddFaq} className="space-y-3">
                <input
                  type="text"
                  required
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                  placeholder="New FAQ Question"
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
                <textarea
                  rows={2}
                  required
                  value={faqA}
                  onChange={(e) => setFaqA(e.target.value)}
                  placeholder="FAQ Answer"
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold"
                >
                  Add FAQ
                </button>
              </form>

              <div className="space-y-2 pt-2">
                {faqs.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 bg-[#F7F2E8]/50 border border-[#B99A54]/30 rounded-lg flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#214B38]">{f.question}</p>
                      <p className="text-xs text-[#4A5D52] mt-0.5">{f.answer}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteDoc(doc(db, 'faqs', f.id))}
                      className="text-[#743638] p-1"
                      aria-label="Delete FAQ"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* QR CODE & GOOGLE SEARCH TAB */}
        {activeTab === 'qr' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Public Store QR Code &amp; Google Search Readiness
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#214B38]">
                  Shareable Public Store QR Code
                </h2>
                <p className="text-xs text-[#4A5D52]">
                  Scanning this QR code opens your public storefront directly (never your private
                  owner dashboard).
                </p>
                <div className="inline-block p-4 bg-[#F7F2E8] border border-[#B99A54] rounded-xl">
                  <img
                    src="/api/qr"
                    alt="Twinkle Art Studio Public Website QR Code"
                    className="w-48 h-48 mx-auto"
                  />
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                  <a
                    href="/api/qr?download=1"
                    download="twinkle-art-studio-qr.png"
                    className="px-4 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="h-4 w-4" />
                    Download PNG QR Code
                  </a>
                </div>
              </div>

              <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#214B38]">
                  Google Search Console Setup
                </h2>
                <p className="text-sm text-[#4A5D52] leading-relaxed">
                  Your public pages include SEO titles, descriptions, Schema.org local business
                  data, <code>robots.txt</code>, and a live <code>sitemap.xml</code>, while keeping{' '}
                  <code>/owner</code> and customer private pages out of Google indexing.
                </p>
                <div className="space-y-2 text-xs text-[#214B38]">
                  <p>
                    1. Publish your app live using the Publish button in AI Studio to get your final
                    public Cloud Run URL.
                  </p>
                  <p>
                    2. Visit <strong>search.google.com/search-console</strong> and add your live
                    public URL property.
                  </p>
                  <p>
                    3. Submit your sitemap URL: <code>{window.location.origin}/sitemap.xml</code>
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2 text-xs">
                  <a
                    href="/sitemap.xml"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-[#F7F2E8] border border-[#B99A54] rounded-lg font-semibold text-[#214B38]"
                  >
                    Open sitemap.xml
                  </a>
                  <a
                    href="/robots.txt"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-[#F7F2E8] border border-[#B99A54] rounded-lg font-semibold text-[#214B38]"
                  >
                    Open robots.txt
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
