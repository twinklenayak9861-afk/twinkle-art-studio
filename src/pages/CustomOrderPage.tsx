import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, ImagePlus, MessageCircle, Palette, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl } from '../data/studioDefaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadStudioImage } from '../lib/imageUtils';

export const CustomOrderPage: React.FC = () => {
  const { firebaseUser, userProfile, signInCustomerWithGoogle, settings, navigate } = useStudio();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [artworkType, setArtworkType] = useState('Jagannath Dot Mandala');
  const [desiredSize, setDesiredSize] = useState('14 Inches');
  const [preferredColors, setPreferredColors] = useState('');
  const [budget, setBudget] = useState('');
  const [designDescription, setDesignDescription] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referencePreview, setReferencePreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setCustomerName((p) => p || userProfile.displayName || '');
      setCustomerEmail((p) => p || userProfile.email || '');
      setWhatsappNumber((p) => p || userProfile.phone || '');
    } else if (firebaseUser) {
      setCustomerName((p) => p || firebaseUser.displayName || '');
      setCustomerEmail((p) => p || firebaseUser.email || '');
    }
  }, [firebaseUser, userProfile]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (JPG, PNG, or WebP).');
      return;
    }
    setReferenceFile(file);
    const previewUrl = URL.createObjectURL(file);
    setReferencePreview(previewUrl);
    setErrorMsg(null);
  };

  const whatsappCustomMessage = [
    `Hello ${settings.ownerName} (${settings.businessName}),`,
    `I would like to request a customised artwork:`,
    customerName ? `• Name: ${customerName}` : '',
    whatsappNumber ? `• WhatsApp: ${whatsappNumber}` : '',
    `• Artwork Type: ${artworkType}`,
    `• Desired Size: ${desiredSize}`,
    preferredColors ? `• Preferred Colours: ${preferredColors}` : '',
    budget ? `• Budget: ${budget}` : '',
    designDescription ? `• Design Idea: ${designDescription}` : '',
    additionalInstructions ? `• Instructions: ${additionalInstructions}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!customerName.trim() || !whatsappNumber.trim() || designDescription.trim().length < 5) {
      setErrorMsg('Please fill in your name, WhatsApp number, and design description.');
      return;
    }

    let activeUser = firebaseUser;
    if (!activeUser) {
      try {
        activeUser = await signInCustomerWithGoogle();
      } catch {
        setErrorMsg(
          'Please sign in with Google to save your custom request in the database, or send it directly on WhatsApp below.',
        );
        return;
      }
    }

    setSubmitting(true);
    const requestId = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const requestNumber = `DES-${String(Date.now()).slice(-6)}`;

    try {
      let referenceImageUrl = '';
      if (referenceFile) {
        const uploaded = await uploadStudioImage(referenceFile, 'custom_order');
        referenceImageUrl = uploaded.url;
      }

      await setDoc(doc(db, 'customOrders', requestId), {
        id: requestId,
        requestNumber,
        customerId: activeUser.uid,
        customerName: customerName.trim().slice(0, 120),
        customerEmail: (customerEmail || activeUser.email || 'customer@twinkleartstudio.in')
          .trim()
          .slice(0, 160),
        whatsappNumber: whatsappNumber.trim().slice(0, 24),
        artworkType: artworkType.trim().slice(0, 100),
        desiredSize: desiredSize.trim().slice(0, 80),
        preferredColors: preferredColors.trim().slice(0, 200),
        budget: budget.trim().slice(0, 80),
        designDescription: designDescription.trim().slice(0, 2500),
        referenceImageUrl,
        additionalInstructions: additionalInstructions.trim().slice(0, 1000),
        status: 'Pending',
        internalNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setSubmittedRef(requestNumber);
      setDesignDescription('');
      setAdditionalInstructions('');
      setReferenceFile(null);
      setReferencePreview('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `customOrders/${requestId}`);
      } catch {
        setErrorMsg('Could not submit your custom order right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
          Bespoke Commissions
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#214B38]">
          Design Your Own Creation
        </h1>
        <p className="text-sm sm:text-base text-[#4A5D52] max-w-2xl mx-auto">
          Share your idea, colours, size, and an optional reference photo. I will review your
          request personally and confirm preparation time (minimum {settings.preparationDays}{' '}
          days) with you.
        </p>
      </div>

      {submittedRef ? (
        <div className="bg-white border-2 border-[#B99A54]/60 rounded-2xl p-8 text-center space-y-4">
          <CheckCircle2 className="h-12 w-12 text-[#214B38] mx-auto" />
          <h2 className="font-display text-3xl font-bold text-[#214B38]">
            Custom Request Saved
          </h2>
          <p className="text-sm text-[#4A5D52]">
            Your custom artwork reference number is{' '}
            <strong className="text-[#743638] tabular-nums">{submittedRef}</strong>. You can track
            its progress anytime in My Orders.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/my-orders')}
              className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold"
            >
              View in My Orders
            </button>
            <a
              href={buildWhatsAppUrl(
                `Hello ${settings.ownerName}, I just submitted custom artwork request ${submittedRef} on TWINKLE ART STUDIO.`,
                settings.whatsappNumber,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-semibold inline-flex items-center gap-2"
            >
              <MessageCircle className="h-4 w-4" />
              Follow Up on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setSubmittedRef(null)}
              className="px-5 py-2.5 bg-[#F7F2E8] border border-[#B99A54] text-[#214B38] rounded-lg text-sm font-medium"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-[#E9E0D0]">
            <Palette className="h-5 w-5 text-[#743638]" />
            <h2 className="font-display text-2xl font-bold text-[#214B38]">
              Custom Artwork Specification
            </h2>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-[#743638]/10 border border-[#743638]/30 text-sm text-[#743638]">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                WhatsApp Number *
              </label>
              <input
                type="tel"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                Select Artwork Type *
              </label>
              <select
                value={artworkType}
                onChange={(e) => setArtworkType(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              >
                <option value="Jagannath Art">Jagannath Art (Only Jagannath Art)</option>
                <option value="Mandala Art">Mandala Art (Handmade Mandala Designs)</option>
                <option value="Wall Hanging & Wall Decor">Wall Hanging &amp; Wall Decor (Jagannath / Mandala)</option>
                <option value="Puja Backdrop">Puja Backdrop (Jagannath / Navdurga Art)</option>
                <option value="Handmade Puja Decor">Handmade Puja Decor (Jagannath / Navdurga Art)</option>
                <option value="Wooden Pidha">Wooden Pidha (Hand-Painted Wooden Pidha)</option>
                <option value="Diya Stand">Diya Stand (Hand-Painted Wooden Diya Stand)</option>
                <option value="Handmade Wooden Decor">Handmade Wooden Decor</option>
                <option value="Customised Gifts">Customised Gifts (Photo Mandala / Personalised)</option>
                <option value="Other Handmade Art & Crafts">Other Handmade Art &amp; Crafts</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                Desired Size *
              </label>
              <input
                type="text"
                required
                value={desiredSize}
                onChange={(e) => setDesiredSize(e.target.value)}
                placeholder="e.g. 12 Inches, 16 Inches, 18 Inches"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                Preferred Colours
              </label>
              <input
                type="text"
                value={preferredColors}
                onChange={(e) => setPreferredColors(e.target.value)}
                placeholder="e.g. Deep Forest Green, Antique Gold, Maroon"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
                Estimated Budget (Optional)
              </label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. ₹2,000 – ₹3,500"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
              Describe Your Design *
            </label>
            <textarea
              required
              rows={4}
              value={designDescription}
              onChange={(e) => setDesignDescription(e.target.value)}
              placeholder="Tell me about the occasion, names/dates to include, motif ideas, or wall space..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
              Upload Reference Image (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F7F2E8] border border-dashed border-[#B99A54] rounded-lg text-sm font-medium text-[#214B38] cursor-pointer hover:bg-[#E9E0D0]/60 transition-colors">
                <ImagePlus className="h-4 w-4 text-[#743638]" />
                <span>{referenceFile ? 'Change Photo' : 'Choose Photo from Phone / PC'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              {referencePreview && (
                <div className="relative inline-block">
                  <img
                    src={referencePreview}
                    alt="Reference preview"
                    className="h-20 w-20 rounded-lg object-cover border border-[#B99A54]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setReferenceFile(null);
                      setReferencePreview('');
                    }}
                    aria-label="Remove reference image"
                    className="absolute -top-2 -right-2 bg-[#743638] text-white rounded-full p-1"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#214B38] mb-1.5">
              Additional Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={additionalInstructions}
              onChange={(e) => setAdditionalInstructions(e.target.value)}
              placeholder="Target gift date, special framing or gift wrapping note..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 px-6 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Saving Custom Request...'
                : firebaseUser
                  ? 'Submit Custom Order Request'
                  : 'Sign In with Google & Submit Request'}
            </button>

            <a
              href={buildWhatsAppUrl(whatsappCustomMessage, settings.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3 px-6 bg-[#743638] text-[#F7F2E8] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#5E2A2C] transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Send Idea on WhatsApp
            </a>
          </div>
        </form>
      )}
    </div>
  );
};
