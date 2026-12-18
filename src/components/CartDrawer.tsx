import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl, formatInr } from '../data/studioDefaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartTotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    clearCart,
    firebaseUser,
    userProfile,
    signInCustomerWithGoogle,
    settings,
    navigate,
  } = useStudio();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrderNo, setSubmittedOrderNo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((prev) => prev || userProfile.displayName || '');
      setCustomerPhone((prev) => prev || userProfile.phone || '');
      setShippingAddress((prev) => prev || userProfile.defaultAddress || '');
    } else if (firebaseUser) {
      setCustomerName((prev) => prev || firebaseUser.displayName || '');
    }
  }, [firebaseUser, userProfile]);

  if (!isCartOpen) return null;

  const whatsappBasketMessage = [
    `Hello ${settings.ownerName} (${settings.businessName}),`,
    customerName ? `Name: ${customerName}` : '',
    `I would like to order these handmade items:`,
    ...cart.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.size}${item.color ? `, Colour: ${item.color}` : ''}${item.customNote ? `, Custom Name/Date: ${item.customNote}` : ''}) × ${item.quantity} = ${formatInr(
          item.price * item.quantity,
        )}`,
    ),
    `Total: ${formatInr(cartTotal)}`,
    shippingAddress ? `Delivery Address: ${shippingAddress}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (cart.length === 0) return;

    let activeUser = firebaseUser;
    if (!activeUser) {
      try {
        activeUser = await signInCustomerWithGoogle();
      } catch {
        setErrorMsg('Please sign in with Google to save your order in My Orders, or order directly on WhatsApp.');
        return;
      }
    }

    if (!customerName.trim() || !customerPhone.trim() || shippingAddress.trim().length < 5) {
      setErrorMsg('Please enter your full name, WhatsApp/phone number, and complete delivery address.');
      return;
    }

    setSubmitting(true);
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const orderNumber = `TAS-${String(Date.now()).slice(-6)}`;

    try {
      await setDoc(doc(db, 'orders', orderId), {
        id: orderId,
        orderNumber,
        customerId: activeUser.uid,
        customerName: customerName.trim().slice(0, 120),
        customerEmail: activeUser.email || 'customer@twinkleartstudio.in',
        customerPhone: customerPhone.trim().slice(0, 24),
        shippingAddress: shippingAddress.trim().slice(0, 600),
        items: cart.map((c) => ({
          productId: c.productId,
          productName: c.name,
          size: c.size,
          ...(c.color ? { color: c.color } : {}),
          ...(c.customNote ? { customNote: c.customNote } : {}),
          price: c.price,
          quantity: c.quantity,
          image: c.image,
        })),
        totalAmount: cartTotal,
        status: 'Pending',
        orderChannel: 'website_enquiry',
        customerNotes: customerNotes.trim().slice(0, 1000),
        internalNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedOrderNo(orderNumber);
      clearCart();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      } catch (wrapped) {
        setErrorMsg(
          wrapped instanceof Error ? 'Unable to submit order right now. Please try again.' : 'Order failed.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-md bg-[#F7F2E8] h-full flex flex-col border-l border-[#B99A54]/50 shadow-2xl">
        <div className="px-5 py-4 bg-[#214B38] text-[#F7F2E8] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#B99A54]" />
            <h2 className="font-display text-xl font-bold">Enquiry Basket</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedOrderNo(null);
              setIsCartOpen(false);
            }}
            aria-label="Close basket"
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {submittedOrderNo ? (
            <div className="bg-white border border-[#B99A54]/50 rounded-xl p-6 text-center space-y-4">
              <CheckCircle2 className="h-12 w-12 text-[#214B38] mx-auto" />
              <h3 className="font-display text-2xl font-bold text-[#214B38]">
                Order Enquiry Received
              </h3>
              <p className="text-sm text-[#4A5D52]">
                Your order reference is{' '}
                <strong className="text-[#743638] tabular-nums">{submittedOrderNo}</strong>. I will
                confirm delivery &amp; handmade timeline with you shortly.
              </p>
              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedOrderNo(null);
                    setIsCartOpen(false);
                    navigate('/my-orders');
                  }}
                  className="w-full py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold"
                >
                  Track in My Orders
                </button>
                <a
                  href={buildWhatsAppUrl(
                    `Hello ${settings.ownerName}, I just submitted order ${submittedOrderNo} on TWINKLE ART STUDIO. Please confirm my order details.`,
                    settings.whatsappNumber,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  Confirm on WhatsApp
                </a>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="text-center py-12 space-y-4">
              <ShoppingBag className="h-10 w-10 text-[#B99A54] mx-auto" />
              <p className="font-display text-2xl font-semibold text-[#214B38]">
                Your basket is empty
              </p>
              <p className="text-sm text-[#4A5D52]">
                Explore handmade Jagannath artworks, Navadurga plates, and customised gifts.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/products');
                }}
                className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-medium"
              >
                Explore Creations
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}-${item.color || ''}-${item.customNote || ''}`}
                    className="bg-white border border-[#B99A54]/35 rounded-xl p-3 flex gap-3"
                  >
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-lg object-cover shrink-0 bg-[#E9E0D0]"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-base font-bold text-[#214B38] truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-[#743638]">
                        Size: {item.size}
                        {item.color ? ` · Colour: ${item.color}` : ''}
                      </p>
                      {item.customNote && (
                        <p className="text-xs text-[#214B38] font-medium mt-0.5 break-words">
                          Custom Name / Note: {item.customNote}
                        </p>
                      )}
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#B99A54]/50 rounded-md">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                item.productId,
                                item.size,
                                item.color,
                                item.quantity - 1,
                                item.customNote,
                              )
                            }
                            className="p-1 text-[#214B38] hover:bg-[#E9E0D0]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                item.productId,
                                item.size,
                                item.color,
                                item.quantity + 1,
                                item.customNote,
                              )
                            }
                            className="p-1 text-[#214B38] hover:bg-[#E9E0D0]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#214B38] tabular-nums">
                            {formatInr(item.price * item.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              removeFromCart(item.productId, item.size, item.color, item.customNote)
                            }
                            aria-label="Remove item"
                            className="text-[#743638] hover:opacity-75 p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-[#B99A54]/40 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between text-base font-bold text-[#214B38] tabular-nums">
                  <span>Estimated Total</span>
                  <span>{formatInr(cartTotal)}</span>
                </div>
                <p className="text-xs text-[#4A5D52]">
                  Minimum {settings.preparationDays} days handmade preparation · Bubble-wrapped
                  &amp; boxed shipping across India.
                </p>
              </div>

              <form onSubmit={handlePlaceOrder} className="space-y-3">
                <h3 className="font-display text-lg font-bold text-[#214B38]">
                  Delivery &amp; Order Details
                </h3>
                {errorMsg && (
                  <p className="text-xs text-[#743638] bg-[#743638]/10 border border-[#743638]/30 rounded-lg p-2.5">
                    {errorMsg}
                  </p>
                )}
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name *"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="WhatsApp / Mobile number *"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                />
                <textarea
                  required
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Full delivery address with PIN code *"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                />
                <input
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Optional gift note or customisation request"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60 transition-colors"
                >
                  {submitting
                    ? 'Saving Order...'
                    : firebaseUser
                      ? 'Submit Order to Studio'
                      : 'Sign In with Google & Submit Order'}
                </button>

                <a
                  href={buildWhatsAppUrl(whatsappBasketMessage, settings.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#5E2A2C] transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  Order Directly on WhatsApp
                </a>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
