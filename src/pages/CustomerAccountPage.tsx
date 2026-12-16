import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  MessageCircle,
  Package,
  Palette,
  ShoppingBag,
  User as UserIcon,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl, formatInr } from '../data/studioDefaults';
import {
  db,
  formatFirebaseAuthError,
  handleFirestoreError,
  OperationType,
  signInWithGoogleRedirect,
} from '../lib/firebase';
import type { CustomOrder, Order } from '../types/studio';

interface CustomerAccountPageProps {
  defaultTab?: 'profile' | 'orders';
}

const STATUS_STYLE: Record<string, string> = {
  Pending: 'text-[#9A6B16] border-[#B99A54]/60 bg-[#F7F2E8]',
  Confirmed: 'text-[#214B38] border-[#214B38]/40 bg-[#E9E0D0]/60',
  Processing: 'text-[#214B38] border-[#214B38]/50 bg-[#E9E0D0]',
  Shipped: 'text-[#1D4ED8] border-[#1D4ED8]/30 bg-blue-50',
  Delivered: 'text-[#15803D] border-[#15803D]/30 bg-emerald-50',
  Cancelled: 'text-[#743638] border-[#743638]/40 bg-red-50',
};

export const CustomerAccountPage: React.FC<CustomerAccountPageProps> = ({
  defaultTab = 'profile',
}) => {
  const {
    authReady,
    firebaseUser,
    userProfile,
    isOwner,
    signInCustomerWithGoogle,
    signOut,
    navigate,
    settings,
  } = useStudio();

  const [activeTab, setActiveTab] = useState<'profile' | 'orders'>(defaultTab);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultAddress, setDefaultAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [customRefPreviews, setCustomRefPreviews] = useState<Record<string, string>>({});
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setDefaultAddress(userProfile.defaultAddress || '');
    } else if (firebaseUser) {
      setDisplayName(firebaseUser.displayName || '');
    }
  }, [firebaseUser, userProfile]);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setOrders([]);
      setCustomOrders([]);
      return;
    }

    const fetchCustomerActivity = async () => {
      setLoadingOrders(true);
      try {
        const [ordSnap, custSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'orders'),
              where('customerId', '==', firebaseUser.uid),
              limit(50),
            ),
          ),
          getDocs(
            query(
              collection(db, 'customOrders'),
              where('customerId', '==', firebaseUser.uid),
              limit(50),
            ),
          ),
        ]);
        const ordList = ordSnap.docs.map((d) => d.data() as Order);
        const custList = custSnap.docs.map((d) => d.data() as CustomOrder);
        setOrders(ordList);
        setCustomOrders(custList);

        // Fetch private reference images securely via Firestore SDK
        for (const req of custList) {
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
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      } finally {
        setLoadingOrders(false);
      }
    };

    void fetchCustomerActivity();
  }, [authReady, firebaseUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 24),
        defaultAddress: defaultAddress.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      setProfileSaved(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#4A5D52]">
        Checking your account...
      </div>
    );
  }

  const handleCustomerGoogleLogin = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInCustomerWithGoogle();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleCustomerRedirectLogin = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      setSigningIn(false);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-[#B99A54]/50 rounded-2xl p-8 text-center space-y-5 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#F7F2E8] border border-[#B99A54] flex items-center justify-center mx-auto text-[#214B38]">
            <UserIcon className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">Customer Account</h1>
            <p className="text-sm text-[#4A5D52]">
              Sign in with Google to view your saved orders, track custom design requests, and
              submit verified artwork reviews.
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-[#743638]/10 border border-[#743638]/35 text-xs text-[#743638] text-left flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleCustomerGoogleLogin()}
              className="w-full py-3 px-4 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60 transition-colors"
            >
              {signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}
            </button>

            {authError && authError.toLowerCase().includes('popup') && (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleCustomerRedirectLogin()}
                className="w-full py-2.5 px-4 bg-[#F7F2E8] border border-[#B99A54]/60 text-[#214B38] rounded-xl text-xs font-semibold hover:bg-[#E9E0D0] disabled:opacity-60 transition-colors"
              >
                Try Full-Page Redirect Sign-In
              </button>
            )}
          </div>

          <p className="text-xs text-[#4A5D52]">
            Browsing the shop never requires an account.
          </p>

          <div className="pt-2 border-t border-[#E9E0D0]">
            <button
              type="button"
              onClick={() => navigate('/owner-login')}
              className="text-xs font-semibold text-[#743638] hover:underline"
            >
              Studio Owner? Go to Owner Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
            {isOwner ? 'Studio Account' : 'Customer Account'}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#214B38]">
            {displayName || firebaseUser.displayName || 'Welcome'}
          </h1>
          <p className="text-sm text-[#4A5D52]">{firebaseUser.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isOwner && (
            <button
              type="button"
              onClick={() => navigate('/owner')}
              className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold"
            >
              Open Owner Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#B99A54] text-[#743638] rounded-lg text-xs font-semibold hover:bg-[#F7F2E8]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 bg-[#E9E0D0] rounded-lg border border-[#B99A54]/40">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            activeTab === 'orders' ? 'bg-[#214B38] text-[#F7F2E8]' : 'text-[#214B38]'
          }`}
        >
          My Orders &amp; Custom Requests ({orders.length + customOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            activeTab === 'profile' ? 'bg-[#214B38] text-[#F7F2E8]' : 'text-[#214B38]'
          }`}
        >
          Profile &amp; Address
        </button>
      </div>

      {activeTab === 'profile' ? (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-4 max-w-2xl"
        >
          <h2 className="font-display text-2xl font-bold text-[#214B38]">
            Saved Contact &amp; Delivery Details
          </h2>
          {profileSaved && (
            <p className="text-xs font-medium text-[#214B38] bg-[#F7F2E8] border border-[#B99A54] rounded-lg p-3 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Profile updated successfully.
            </p>
          )}
          <div>
            <label className="block text-xs font-semibold text-[#214B38] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#214B38] mb-1">
              WhatsApp / Mobile Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#214B38] mb-1">
              Default Delivery Address
            </label>
            <textarea
              rows={3}
              value={defaultAddress}
              onChange={(e) => setDefaultAddress(e.target.value)}
              placeholder="House/Flat No, Street, City, State, PIN Code"
              className="w-full px-3.5 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      ) : (
        <div className="space-y-8">
          {/* Standard Orders */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#214B38] flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-[#743638]" />
              Product Orders
            </h2>

            {loadingOrders ? (
              <p className="text-sm text-[#4A5D52]">Loading your orders...</p>
            ) : orders.length === 0 ? (
              <div className="bg-white border border-[#B99A54]/40 rounded-xl p-6 text-sm text-[#4A5D52] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <span>You have not submitted any basket orders yet.</span>
                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold self-start"
                >
                  Browse Products
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E9E0D0]">
                      <div>
                        <span className="font-bold text-[#214B38] tabular-nums">
                          {ord.orderNumber}
                        </span>
                        <span className="text-xs text-[#4A5D52] ml-3">
                          Total: {formatInr(ord.totalAmount)}
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-1 text-xs font-semibold rounded border ${
                          STATUS_STYLE[ord.status] || STATUS_STYLE.Pending
                        }`}
                      >
                        {ord.status}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-sm">
                      {ord.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-[#36493E] tabular-nums">
                          <span>
                            {item.productName} ({item.size}) × {item.quantity}
                          </span>
                          <span className="font-medium">
                            {formatInr(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5D52]">
                      <span>Delivery to: {ord.shippingAddress}</span>
                      <a
                        href={buildWhatsAppUrl(
                          `Hello ${settings.ownerName}, checking status of my order ${ord.orderNumber}.`,
                          settings.whatsappNumber,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#743638] font-semibold hover:underline"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Ask on WhatsApp
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Custom Design Orders */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#214B38] flex items-center gap-2">
              <Palette className="h-5 w-5 text-[#743638]" />
              Custom Design Requests
            </h2>

            {customOrders.length === 0 ? (
              <div className="bg-white border border-[#B99A54]/40 rounded-xl p-6 text-sm text-[#4A5D52] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <span>No custom artwork requests submitted yet.</span>
                <button
                  type="button"
                  onClick={() => navigate('/design-your-own')}
                  className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold self-start"
                >
                  Design Your Own
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {customOrders.map((req) => (
                  <div
                    key={req.id}
                    className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E9E0D0]">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-[#743638]" />
                        <span className="font-bold text-[#214B38] tabular-nums">
                          {req.requestNumber}
                        </span>
                        <span className="text-xs text-[#4A5D52]">· {req.artworkType}</span>
                      </div>
                      <span
                        className={`px-2.5 py-1 text-xs font-semibold rounded border ${
                          STATUS_STYLE[req.status] || STATUS_STYLE.Pending
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <p className="text-sm text-[#36493E]">{req.designDescription}</p>
                    <div className="flex flex-wrap gap-4 text-xs text-[#4A5D52]">
                      <span>Size: {req.desiredSize}</span>
                      {req.preferredColors && <span>Colours: {req.preferredColors}</span>}
                      {req.budget && <span>Budget: {req.budget}</span>}
                    </div>
                    {customRefPreviews[req.id] && (
                      <img
                        src={customRefPreviews[req.id]}
                        alt="Reference preview"
                        className="h-20 w-20 rounded-lg object-cover border border-[#B99A54]/50"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
