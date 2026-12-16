import React, { useState } from 'react';
import {
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl } from '../data/studioDefaults';
import { BrandLogo } from './BrandLogo';

export const Navbar: React.FC = () => {
  const {
    currentPath,
    navigate,
    settings,
    cartCount,
    setIsCartOpen,
    firebaseUser,
    isOwner,
    searchQuery,
    setSearchQuery,
  } = useStudio();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const navItems = [
    { label: 'Home', path: '/' },
    { label: 'All Products', path: '/products' },
    { label: 'Design Your Own', path: '/design-your-own' },
    { label: 'About Me', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    setMobileOpen(false);
    if (!currentPath.startsWith('/products') && !currentPath.startsWith('/category')) {
      navigate('/products');
    }
  };

  const whatsappDirectUrl = buildWhatsAppUrl(
    `Hello ${settings.ownerName}, I would like to enquire about handmade creations at ${settings.businessName}.`,
    settings.whatsappNumber,
  );

  return (
    <div className="sticky top-0 z-40">
      {!bannerDismissed && settings.announcementText && (
        <div className="bg-[#214B38] text-[#F7F2E8] text-xs py-2 px-4 flex items-center justify-center relative">
          <p className="text-center truncate max-w-[90%] font-medium tracking-wide">
            {settings.announcementText}
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#E9E0D0] hover:text-white transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#F7F2E8]/95 backdrop-blur-md border-b border-[#B99A54]/35">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Title */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#214B38] hover:bg-[#E9E0D0]/60 rounded-lg transition-colors"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#214B38] rounded-md"
            >
              <BrandLogo
                variant="header"
                customLogoUrl={settings.logoUrl}
                businessName={settings.businessName}
              />
            </a>
          </div>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#214B38]"
          >
            {navItems.map((item) => {
              const active =
                item.path === '/'
                  ? currentPath === '/'
                  : currentPath.startsWith(item.path);
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.path);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'border-[#743638] text-[#743638] font-semibold'
                      : 'border-transparent hover:border-[#B99A54] hover:text-[#743638]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Actions (Search, Basket, Account, WhatsApp) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search artworks"
              className="p-2 text-[#214B38] hover:bg-[#E9E0D0]/70 rounded-lg transition-colors"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Open enquiry basket"
              className="relative p-2 text-[#214B38] hover:bg-[#E9E0D0]/70 rounded-lg transition-colors"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#743638] text-[#F7F2E8] text-[11px] font-semibold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            {isOwner ? (
              <button
                type="button"
                onClick={() => navigate('/owner')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#214B38] text-[#F7F2E8] rounded-lg hover:bg-[#193A2B] transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#B99A54]" />
                Owner Studio
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/account')}
                aria-label="Customer account"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#214B38] border border-[#B99A54]/60 rounded-lg hover:bg-[#E9E0D0]/60 transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {firebaseUser ? 'Account' : 'Sign In'}
                </span>
              </button>
            )}

            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#214B38] text-[#F7F2E8] rounded-lg hover:bg-[#193A2B] transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-4 w-4 text-[#B99A54]" />
              WhatsApp
            </a>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#B99A54]/30 bg-[#F7F2E8] px-4 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-3xl mx-auto flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#214B38]/60 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Jagannath art, Navadurga, mandala mirror, terracotta..."
                  autoFocus
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#214B38]"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium bg-[#214B38] text-[#F7F2E8] rounded-lg hover:bg-[#193A2B] transition-colors whitespace-nowrap"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-2 text-[#214B38] hover:bg-[#E9E0D0] rounded-lg"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#B99A54]/30 bg-[#F7F2E8] px-4 py-4 space-y-3 max-h-[80vh] overflow-y-auto">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search artworks..."
                className="flex-1 px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
              />
              <button
                type="submit"
                className="px-3 py-2 text-sm bg-[#214B38] text-[#F7F2E8] rounded-lg"
              >
                Go
              </button>
            </form>

            <div className="grid grid-cols-1 gap-1 text-sm font-medium">
              {[
                { label: 'Home', path: '/' },
                { label: 'All Products', path: '/products' },
                { label: 'Jagannath Art', path: '/category/jagannath-art' },
                { label: 'Mandala Art', path: '/category/mandala-art' },
                { label: 'Wall Hanging & Wall Decor', path: '/category/wall-hanging-wall-decor' },
                { label: 'Puja Backdrop', path: '/category/puja-backdrop' },
                { label: 'Handmade Puja Decor', path: '/category/handmade-puja-decor' },
                { label: 'Wooden Pidha', path: '/category/wooden-pidha' },
                { label: 'Diya Stand', path: '/category/diya-stand' },
                { label: 'Handmade Wooden Decor', path: '/category/handmade-wooden-decor' },
                { label: 'Customised Gifts', path: '/category/customised-gifts' },
                { label: 'Other Handmade Art & Crafts', path: '/category/other-handmade-art-crafts' },
                { label: 'Design Your Own', path: '/design-your-own' },
                { label: 'Customer Reviews', path: '/reviews' },
                { label: 'About Me', path: '/about' },
                { label: 'FAQ', path: '/faq' },
                { label: 'Contact', path: '/contact' },
                { label: 'My Orders', path: '/my-orders' },
                { label: 'Customer Account', path: '/account' },
              ].map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileOpen(false);
                    navigate(link.path);
                  }}
                  className={`px-3 py-2.5 rounded-lg transition-colors ${
                    currentPath === link.path
                      ? 'bg-[#214B38] text-[#F7F2E8]'
                      : 'text-[#214B38] hover:bg-[#E9E0D0]/70'
                  }`}
                >
                  {link.label}
                </a>
              ))}

              {isOwner && (
                <a
                  href="/owner"
                  onClick={(e) => {
                    e.preventDefault();
                    setMobileOpen(false);
                    navigate('/owner');
                  }}
                  className="px-3 py-2.5 rounded-lg bg-[#743638] text-[#F7F2E8] font-semibold flex items-center gap-2"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Owner Dashboard
                </a>
              )}
            </div>

            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold"
            >
              <MessageCircle className="h-4 w-4 text-[#B99A54]" />
              Order on WhatsApp ({settings.whatsappNumber})
            </a>
          </div>
        )}
      </header>
    </div>
  );
};
