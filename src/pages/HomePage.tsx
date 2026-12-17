import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  MessageCircle,
  Package,
  Palette,
  Star,
  Truck,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  buildWhatsAppUrl,
  getCategoryCoverImage,
  getCategoryProductCount,
} from '../data/studioDefaults';
import { ProductCard } from '../components/ProductCard';

export const HomePage: React.FC = () => {
  const {
    settings,
    categories,
    products,
    reviews,
    faqs,
    navigate,
  } = useStudio();

  const [showcaseTab, setShowcaseTab] = useState<'best' | 'new'>('best');
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id || null);

  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 8);
  const displayFeatured = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 8);

  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const activeTabProducts =
    showcaseTab === 'best'
      ? bestSellers.length > 0
        ? bestSellers
        : products.slice(0, 4)
      : newArrivals.length > 0
        ? newArrivals
        : products.slice(0, 4);

  const approvedReviews = reviews.filter((r) => r.status === 'approved');
  const featuredReviews = approvedReviews.filter((r) => r.isFeatured);
  const visibleReviews = (featuredReviews.length > 0 ? featuredReviews : approvedReviews).slice(0, 3);

  const heroWhatsappUrl = buildWhatsAppUrl(
    `Hello ${settings.ownerName}, I visited ${settings.businessName} and would love to order or customise an artwork.`,
    settings.whatsappNumber,
  );

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Split Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="bg-[#F7F2E8] border-2 border-[#B99A54]/60 rounded-2xl p-4 sm:p-6 lg:p-8 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5 py-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
                {settings.tagline} · {settings.location}
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold text-[#214B38] leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                {settings.heroHeading}
              </h1>
              <p className="text-base sm:text-lg text-[#36493E] leading-relaxed max-w-xl">
                {settings.heroDescription}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/products')}
                  className="px-5 py-3 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] transition-colors whitespace-nowrap"
                >
                  Explore My Creations
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/design-your-own')}
                  className="px-5 py-3 bg-white border border-[#B99A54] text-[#214B38] rounded-lg text-sm font-semibold hover:bg-[#E9E0D0]/60 transition-colors whitespace-nowrap"
                >
                  Customise Your Design
                </button>
                <a
                  href={heroWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#5E2A2C] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="h-4 w-4" />
                  Order on WhatsApp
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-[#B99A54]/50 bg-[#E9E0D0]">
                <img
                  src={settings.heroImageUrl}
                  alt="Handmade Lord Jagannath Dot Mandala Artwork by Twinkle Art Studio"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Explore Categories Royal Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
              Curated Collections
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#214B38] mt-1">
              Explore by Category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="text-sm font-semibold text-[#743638] inline-flex items-center gap-1 hover:underline whitespace-nowrap"
          >
            View All Creations <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {categories
            .filter((c) => c.isActive && c.slug !== 'all-products')
            .map((cat) => {
              const coverImg = getCategoryCoverImage(cat, products);
              const itemCount = getCategoryProductCount(cat, products);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/category/${cat.slug}`)}
                  className="group text-left bg-white border-2 border-[#B99A54]/55 hover:border-[#214B38] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col"
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-[#E9E0D0]">
                    <img
                      src={coverImg}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1A3B2C]/65 via-transparent to-transparent pointer-events-none" />
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-0.5 rounded-md bg-[#F7F2E8]/95 border border-[#B99A54] text-[11px] font-semibold text-[#214B38] tabular-nums">
                      {itemCount} {itemCount === 1 ? 'Piece' : 'Pieces'}
                    </span>
                  </div>
                  <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-1 bg-gradient-to-b from-white to-[#F7F2E8]/60">
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#214B38] leading-snug group-hover:text-[#743638] transition-colors">
                      {cat.name}
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#743638]">
                      Explore <ArrowRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </button>
              );
            })}
        </div>
      </section>

      {/* Featured & Signature Creations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#214B38]">
            {settings.featuredHeading}
          </h2>
          <p className="mt-2 text-sm text-[#4A5D52]">
            Each creation is personally handcrafted in Kataka with heritage motifs and lasting
            protective finishes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayFeatured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Best Selling & New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#214B38]">
              {showcaseTab === 'best' ? settings.bestSellerHeading : settings.newArrivalHeading}
            </h2>
          </div>

          <div className="inline-flex p-1 bg-[#E9E0D0] rounded-lg border border-[#B99A54]/40 self-start">
            <button
              type="button"
              onClick={() => setShowcaseTab('best')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                showcaseTab === 'best'
                  ? 'bg-[#214B38] text-[#F7F2E8]'
                  : 'text-[#214B38] hover:bg-white/60'
              }`}
            >
              Best Selling
            </button>
            <button
              type="button"
              onClick={() => setShowcaseTab('new')}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                showcaseTab === 'new'
                  ? 'bg-[#214B38] text-[#F7F2E8]'
                  : 'text-[#214B38] hover:bg-white/60'
              }`}
            >
              New Arrivals
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {activeTabProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* How to Order + Delivery Promise */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="text-center max-w-xl mx-auto">
            <h2 className="font-display text-3xl font-bold text-[#214B38]">
              How to Order — 4 Simple Steps
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01.',
                title: 'Explore Creations',
                desc: 'Browse Jagannath dot mandalas, Navadurga setups, puja decor, or wooden art.',
              },
              {
                step: '02.',
                title: 'Choose Your Size',
                desc: 'Pick your preferred size to see exact pricing, or request custom colours.',
              },
              {
                step: '03.',
                title: 'Order via Basket or WhatsApp',
                desc: 'Submit your order enquiry online or send pre-filled details to +91 8480339675.',
              },
              {
                step: '04.',
                title: 'Handcrafted & Delivered',
                desc: 'Carefully handmade in Kataka and safely bubble-wrapped for pan-India shipping.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-[#F7F2E8] border border-[#B99A54]/35 rounded-xl p-5 space-y-2"
              >
                <span className="font-display text-2xl font-bold text-[#743638]">
                  {item.step}
                </span>
                <h3 className="font-display text-xl font-bold text-[#214B38]">{item.title}</h3>
                <p className="text-sm text-[#4A5D52] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#E9E0D0] text-sm text-[#214B38]">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-[#743638] shrink-0 mt-0.5" />
              <p>
                <strong>Minimum {settings.preparationDays} days</strong> handmade preparation time
                before dispatch.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Package className="h-5 w-5 text-[#214B38] shrink-0 mt-0.5" />
              <p>{settings.packagingNote}</p>
            </div>
            <div className="flex items-start gap-3">
              <Truck className="h-5 w-5 text-[#214B38] shrink-0 mt-0.5" />
              <p>{settings.shippingNote}</p>
            </div>
          </div>
        </div>
      </section>

      {/* About My Creative Journey & Design Your Own Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#B99A54]/45 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
              {settings.ownerName} · {settings.location}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#214B38]">
              {settings.aboutHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#36493E] leading-relaxed whitespace-pre-line">
              {settings.aboutContent}
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#743638] hover:underline"
            >
              Read My Full Story <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#214B38] text-[#F7F2E8] border border-[#B99A54] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <Palette className="h-8 w-8 text-[#B99A54]" />
            <h2 className="font-display text-3xl font-bold">Design Your Own Artwork</h2>
            <p className="text-sm text-[#E9E0D0] leading-relaxed">
              Have a special wall space, wedding gift, family portrait mandala, or temple motif in
              mind? Share your preferred size, colours, and reference photo, and I will craft it
              specially for you.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/design-your-own')}
              className="px-5 py-2.5 bg-[#B99A54] text-[#1A3B2C] rounded-lg text-sm font-bold hover:bg-[#C8AA66] transition-colors"
            >
              Start Custom Request
            </button>
            <a
              href={heroWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 border border-[#E9E0D0]/50 text-[#F7F2E8] rounded-lg text-sm font-medium hover:bg-white/10 transition-colors"
            >
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Customer Reviews Preview */}
      {settings.showReviewsPublicly && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-3xl font-bold text-[#214B38]">
                Customer Reviews &amp; Feedback
              </h2>
              <p className="text-sm text-[#4A5D52] mt-1">
                Verified feedback approved for display from collectors across India.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/reviews')}
              className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-medium hover:bg-[#193A2B] transition-colors self-start"
            >
              View &amp; Submit Review
            </button>
          </div>

          {visibleReviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {visibleReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white border border-[#B99A54]/40 rounded-xl p-6 space-y-3"
                >
                  <div className="flex items-center gap-1 text-[#B99A54]">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-[#36493E] leading-relaxed">{rev.comment}</p>
                  <div className="pt-2 border-t border-[#E9E0D0] text-xs">
                    <p className="font-semibold text-[#214B38]">{rev.customerName}</p>
                    {rev.productName && (
                      <p className="text-[#743638] mt-0.5">{rev.productName}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white border border-[#B99A54]/35 rounded-xl p-8 text-center">
              <p className="font-display text-2xl font-semibold text-[#214B38]">
                Be the first to share your experience
              </p>
              <p className="text-sm text-[#4A5D52] mt-1 mb-4">
                Have you received a handmade creation from Twinkle Art Studio? Your feedback helps
                my small studio grow.
              </p>
              <button
                type="button"
                onClick={() => navigate('/reviews')}
                className="px-5 py-2.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-semibold"
              >
                Write a Review
              </button>
            </div>
          )}
        </section>
      )}

      {/* FAQ Accordion Preview */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-6">
          <h2 className="font-display text-3xl font-bold text-[#214B38]">
            Frequently Asked Questions
          </h2>
        </div>
        <div className="space-y-3">
          {faqs.slice(0, 5).map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white border border-[#B99A54]/40 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-[#214B38]"
                >
                  <span className="text-sm sm:text-base font-semibold">{item.question}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-[#4A5D52] leading-relaxed border-t border-[#E9E0D0]/60 pt-3">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
