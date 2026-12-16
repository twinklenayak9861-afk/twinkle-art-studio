import React from 'react';
import { Instagram, Mail, MapPin, MessageCircle, Youtube, Facebook } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl } from '../data/studioDefaults';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC = () => {
  const { navigate, settings, isOwner } = useStudio();

  const whatsappUrl = buildWhatsAppUrl(
    `Hello ${settings.ownerName}, I visited ${settings.businessName} and would love to enquire about your handmade artworks.`,
    settings.whatsappNumber,
  );

  const instaClean = settings.instagramHandle.replace(/^@/, '');
  const youtubeClean = settings.youtubeHandle.startsWith('@')
    ? settings.youtubeHandle
    : `@${settings.youtubeHandle}`;

  return (
    <footer className="bg-[#214B38] text-[#F7F2E8] border-t-2 border-[#B99A54]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand & Seal */}
        <div className="space-y-4">
          <BrandLogo
            variant="seal"
            tone="dark"
            customLogoUrl={settings.logoUrl}
            businessName={settings.businessName}
            tagline={settings.tagline}
          />
          <p className="text-sm text-[#E9E0D0] leading-relaxed max-w-xs">
            {settings.footerNote}
          </p>
          <p className="text-xs text-[#B99A54] flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            Handmade by {settings.ownerName} in {settings.location}
          </p>
        </div>

        {/* Collections & Studio Links */}
        <div>
          <h3 className="font-display text-lg font-semibold text-[#B99A54] mb-4">
            Collections &amp; Studio
          </h3>
          <ul className="space-y-2.5 text-sm text-[#E9E0D0]">
            {[
              { label: 'All Products', path: '/products' },
              { label: 'Jagannath Art', path: '/category/jagannath-art' },
              { label: 'Mandala Art', path: '/category/mandala-art' },
              { label: 'Wall Hanging & Wall Decor', path: '/category/wall-hanging-wall-decor' },
              { label: 'Puja Backdrop', path: '/category/puja-backdrop' },
              { label: 'Handmade Puja Decor', path: '/category/handmade-puja-decor' },
              { label: 'Wooden Pidha & Diya Stand', path: '/category/wooden-pidha' },
              { label: 'Customised Gifts', path: '/category/customised-gifts' },
              { label: 'Design Your Own', path: '/design-your-own' },
              { label: 'About Me', path: '/about' },
              { label: 'Customer Reviews', path: '/reviews' },
            ].map((item) => (
              <li key={item.path}>
                <a
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.path);
                  }}
                  className="hover:text-[#B99A54] transition-colors"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact, Policies & Account */}
        <div>
          <h3 className="font-display text-lg font-semibold text-[#B99A54] mb-4">
            Connect &amp; Care
          </h3>
          <ul className="space-y-2.5 text-sm text-[#E9E0D0]">
            <li>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-[#B99A54] transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-[#B99A54]" />
                WhatsApp: {settings.whatsappNumber}
              </a>
            </li>
            <li>
              <a
                href={`mailto:${settings.businessEmail}`}
                className="inline-flex items-center gap-2 hover:text-[#B99A54] transition-colors break-all"
              >
                <Mail className="h-4 w-4 text-[#B99A54] shrink-0" />
                {settings.businessEmail}
              </a>
            </li>
            <li>
              <a
                href={`https://www.instagram.com/${instaClean}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-[#B99A54] transition-colors"
              >
                <Instagram className="h-4 w-4 text-[#B99A54]" />
                Instagram: {settings.instagramHandle}
              </a>
            </li>
            <li>
              <a
                href={`https://www.youtube.com/${youtubeClean}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-[#B99A54] transition-colors"
              >
                <Youtube className="h-4 w-4 text-[#B99A54]" />
                YouTube: {settings.youtubeHandle}
              </a>
            </li>
            <li>
              <span className="inline-flex items-center gap-2 text-[#E9E0D0]">
                <Facebook className="h-4 w-4 text-[#B99A54]" />
                Facebook: {settings.facebookName}
              </span>
            </li>
          </ul>

          <div className="mt-5 pt-4 border-t border-[#F7F2E8]/15 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#E9E0D0]/85">
            {[
              { label: 'FAQ', path: '/faq' },
              { label: 'Contact', path: '/contact' },
              { label: 'My Orders', path: '/my-orders' },
              { label: 'Shipping & Returns', path: '/shipping-returns' },
              { label: 'Privacy Policy', path: '/privacy-policy' },
              { label: 'Terms & Conditions', path: '/terms-and-conditions' },
            ].map((p) => (
              <a
                key={p.path}
                href={p.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(p.path);
                }}
                className="hover:text-[#B99A54] transition-colors"
              >
                {p.label}
              </a>
            ))}
          </div>
        </div>

        {/* Public Website QR Code */}
        <div className="flex flex-col items-start lg:items-end">
          <div className="bg-[#F7F2E8] text-[#214B38] p-4 rounded-xl border border-[#B99A54] max-w-[210px] text-center">
            <img
              src="/api/qr"
              alt="Scan QR code to open TWINKLE ART STUDIO website"
              className="w-36 h-36 mx-auto rounded-md"
              loading="lazy"
            />
            <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#214B38]">
              Scan to Explore Creations
            </p>
            <p className="text-[11px] text-[#743638] mt-0.5">
              Opens public store directly
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#F7F2E8]/15 bg-[#193A2B] py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#E9E0D0]/85">
          <p>
            © {new Date().getFullYear()} {settings.businessName} · Handcrafted by{' '}
            {settings.ownerName}
          </p>
          <a
            href={isOwner ? '/owner' : '/owner-login'}
            onClick={(e) => {
              e.preventDefault();
              navigate(isOwner ? '/owner' : '/owner-login');
            }}
            className="text-[#E9E0D0]/70 hover:text-[#B99A54] transition-colors"
          >
            {isOwner ? 'Open Owner Dashboard' : 'Studio Owner Login'}
          </a>
        </div>
      </div>
    </footer>
  );
};
