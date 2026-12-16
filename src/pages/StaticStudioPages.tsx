import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Truck,
  Youtube,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl } from '../data/studioDefaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { BrandLogo } from '../components/BrandLogo';

export const AboutPage: React.FC = () => {
  const { settings, navigate } = useStudio();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 flex flex-col items-center text-center space-y-4">
          <BrandLogo
            variant="seal"
            customLogoUrl={settings.logoUrl}
            businessName={settings.businessName}
            tagline={settings.tagline}
          />
          <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
            {settings.ownerName} · {settings.location}
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h1 className="font-display text-4xl font-bold text-[#214B38]">
            {settings.aboutHeading}
          </h1>
          <p className="text-base text-[#36493E] leading-relaxed whitespace-pre-line">
            {settings.aboutContent}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold"
            >
              Explore My Creations
            </button>
            <button
              type="button"
              onClick={() => navigate('/design-your-own')}
              className="px-5 py-2.5 bg-[#F7F2E8] border border-[#B99A54] text-[#214B38] rounded-lg text-sm font-semibold"
            >
              Customise Your Design
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#B99A54]/40 rounded-xl p-6 space-y-2">
          <Clock className="h-6 w-6 text-[#743638]" />
          <h2 className="font-display text-xl font-bold text-[#214B38]">Handmade Timeline</h2>
          <p className="text-sm text-[#4A5D52]">
            Minimum {settings.preparationDays} days preparation time so every dot, layer, and
            sealant dries properly.
          </p>
        </div>
        <div className="bg-white border border-[#B99A54]/40 rounded-xl p-6 space-y-2">
          <Package className="h-6 w-6 text-[#214B38]" />
          <h2 className="font-display text-xl font-bold text-[#214B38]">Protective Packaging</h2>
          <p className="text-sm text-[#4A5D52]">{settings.packagingNote}</p>
        </div>
        <div className="bg-white border border-[#B99A54]/40 rounded-xl p-6 space-y-2">
          <Truck className="h-6 w-6 text-[#214B38]" />
          <h2 className="font-display text-xl font-bold text-[#214B38]">Pan-India Shipping</h2>
          <p className="text-sm text-[#4A5D52]">{settings.shippingNote}</p>
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { settings, firebaseUser, signInCustomerWithGoogle } = useStudio();
  const [name, setName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const instaClean = settings.instagramHandle.replace(/^@/, '');
  const ytClean = settings.youtubeHandle.startsWith('@')
    ? settings.youtubeHandle
    : `@${settings.youtubeHandle}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim() || !subject.trim() || message.trim().length < 5) {
      setErrorMsg('Please fill in your name, subject, and message.');
      return;
    }

    let activeUser = firebaseUser;
    if (!activeUser) {
      try {
        activeUser = await signInCustomerWithGoogle();
      } catch {
        setErrorMsg('Please sign in with Google to send a private studio enquiry, or message me on WhatsApp.');
        return;
      }
    }

    setSubmitting(true);
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'contactMessages', msgId), {
        id: msgId,
        userId: activeUser.uid,
        name: name.trim().slice(0, 120),
        email: (email || activeUser.email || '').trim().slice(0, 160),
        phone: phone.trim().slice(0, 24),
        subject: subject.trim().slice(0, 160),
        message: message.trim().slice(0, 2000),
        status: 'New',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSent(true);
      setSubject('');
      setMessage('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `contactMessages/${msgId}`);
      } catch {
        setErrorMsg('Unable to send message right now. Please try WhatsApp instead.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
          Get in Touch
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#214B38]">
          Contact {settings.businessName}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-[#214B38] text-[#F7F2E8] rounded-2xl p-6 sm:p-8 space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#B99A54]">
            Direct Studio Channels
          </h2>
          <div className="space-y-4 text-sm">
            <p className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#B99A54] shrink-0" />
              <span>
                {settings.ownerName} · {settings.location}
              </span>
            </p>
            <a
              href={buildWhatsAppUrl(`Hello ${settings.ownerName}!`, settings.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 hover:text-[#B99A54] transition-colors"
            >
              <MessageCircle className="h-5 w-5 text-[#B99A54] shrink-0" />
              <span>WhatsApp: {settings.whatsappNumber}</span>
            </a>
            <a
              href={`mailto:${settings.businessEmail}`}
              className="flex items-center gap-3 hover:text-[#B99A54] transition-colors break-all"
            >
              <Mail className="h-5 w-5 text-[#B99A54] shrink-0" />
              <span>{settings.businessEmail}</span>
            </a>
            <a
              href={`https://www.instagram.com/${instaClean}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 hover:text-[#B99A54] transition-colors"
            >
              <Instagram className="h-5 w-5 text-[#B99A54] shrink-0" />
              <span>Instagram: {settings.instagramHandle}</span>
            </a>
            <a
              href={`https://www.youtube.com/${ytClean}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 hover:text-[#B99A54] transition-colors"
            >
              <Youtube className="h-5 w-5 text-[#B99A54] shrink-0" />
              <span>YouTube: {settings.youtubeHandle}</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#B99A54]/45 rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[#214B38] mb-4">
            Send a Message
          </h2>
          {sent ? (
            <div className="p-6 bg-[#F7F2E8] border border-[#B99A54] rounded-xl space-y-2 text-[#214B38]">
              <p className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Message received!
              </p>
              <p className="text-sm text-[#4A5D52]">
                Thank you for reaching out. I will respond shortly via email or WhatsApp.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="text-xs font-semibold text-[#743638] hover:underline pt-2"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <p className="text-xs text-[#743638] bg-[#743638]/10 border border-[#743638]/30 rounded-lg p-3">
                  {errorMsg}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name *"
                  className="px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="WhatsApp / Phone (Optional)"
                  className="px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject *"
                  className="px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your question or gift enquiry..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Sending...'
                  : firebaseUser
                    ? 'Send Enquiry'
                    : 'Sign In with Google & Send'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const { faqs, navigate } = useStudio();
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id || null);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
          Studio Guide
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#214B38]">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="space-y-3">
        {faqs.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div
              key={item.id}
              className="bg-white border border-[#B99A54]/40 rounded-xl overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-[#214B38]"
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-4 pt-3 text-sm text-[#4A5D52] leading-relaxed border-t border-[#E9E0D0]">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="text-center pt-4">
        <button
          type="button"
          onClick={() => navigate('/contact')}
          className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold"
        >
          Still Have a Question? Contact Me
        </button>
      </div>
    </div>
  );
};

export const PolicyPage: React.FC<{
  type: 'privacy' | 'terms' | 'shipping';
}> = ({ type }) => {
  const { settings } = useStudio();

  const title =
    type === 'privacy'
      ? 'Privacy Policy'
      : type === 'terms'
        ? 'Terms and Conditions'
        : 'Shipping and Returns Policy';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 sm:p-10 space-y-5 text-sm sm:text-base text-[#36493E] leading-relaxed">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#214B38]">{title}</h1>

        {type === 'privacy' && (
          <>
            <p>
              At {settings.businessName} (operated by {settings.ownerName} in {settings.location}),
              I respect your privacy. Information you share when signing in, submitting an order
              enquiry, or requesting a customised artwork—such as your name, email address,
              WhatsApp number, and delivery address—is used strictly to craft and deliver your
              order.
            </p>
            <p>
              Private customer orders, custom design reference photos, and contact messages are
              stored securely and are accessible only to you and the studio owner. Your private
              details are never sold or displayed publicly.
            </p>
          </>
        )}

        {type === 'terms' && (
          <>
            <p>
              Every creation at {settings.businessName} is personally handmade with natural
              artisanal variations in brushstroke, dot placement, and wood grain—making each piece
              one of a kind.
            </p>
            <p>
              Because artworks are crafted to order, please allow a minimum preparation period of{' '}
              {settings.preparationDays} days before dispatch. Custom design specifications, sizes,
              and final confirmation are agreed upon directly with the customer prior to crafting.
            </p>
          </>
        )}

        {type === 'shipping' && (
          <>
            <p>
              <strong>Preparation Time:</strong> Minimum {settings.preparationDays} days for
              handmade artworks.
            </p>
            <p>
              <strong>Packaging:</strong> {settings.packagingNote}
            </p>
            <p>
              <strong>Delivery Across India:</strong> {settings.shippingNote}
            </p>
            <p>
              <strong>Returns &amp; Care:</strong> Since each creation is handmade or personalised,
              orders cannot be returned once crafted unless damaged in transit. In the rare case
              of transit damage, please share an unboxing photo or video within 24 hours on
              WhatsApp ({settings.whatsappNumber}) so I can assist immediately.
            </p>
          </>
        )}
      </div>
    </div>
  );
};
