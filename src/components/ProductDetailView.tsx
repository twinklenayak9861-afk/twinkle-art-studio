import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MessageCircle,
  Minus,
  Package,
  Palette,
  Plus,
  ShoppingBag,
  Star,
  Truck,
  Video,
} from 'lucide-react';
import { CANONICAL_SITE_URL, useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl, formatInr, getColorSwatchHex } from '../data/studioDefaults';
import { parseYouTubeEmbedUrl } from '../lib/imageUtils';
import type { Product } from '../types/studio';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  slug: string;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({ slug }) => {
  const { products, categories, navigate, settings, firebaseUser, addToCart, reviews } = useStudio();
  const product: Product | undefined = products.find((p) => p.slug === slug || p.id === slug);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [customNote, setCustomNote] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedVariantIdx(0);
    setSelectedColorIdx(0);
    setCustomNote('');
    setQuantity(1);
    setImgError(false);
    if (product) {
      document.title = `${product.name} | ${settings.businessName}`;
    }
  }, [slug, product, settings.businessName]);

  if (!product) {
    return (
      <section className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-[#214B38] mb-3">
          Artwork Not Found
        </h1>
        <p className="text-sm text-[#4A5D52] mb-6">
          This creation may have been moved or is currently unavailable.
        </p>
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-medium"
        >
          Browse All Creations
        </button>
      </section>
    );
  }

  const variant = product.variants[selectedVariantIdx] || product.variants[0];
  const colors = product.colorOptions || [];
  const selectedColor = colors[selectedColorIdx] || colors[0] || '';
  const unitPrice =
    variant.discountedPrice && variant.discountedPrice > 0
      ? variant.discountedPrice
      : variant.price;
  const hasDiscount = Boolean(
    variant.discountedPrice && variant.discountedPrice > 0 && variant.discountedPrice < variant.price,
  );

  const totalLinePrice = unitPrice * quantity;
  const productUrl = `${CANONICAL_SITE_URL}/product/${product.slug}`;
  const customerName = firebaseUser?.displayName || '';
  const supportsCustomText =
    product.categoryId === 'odia-wedding-rituals' ||
    product.categoryId === 'customised-gifts' ||
    (product.additionalCategoryIds || []).includes('odia-wedding-rituals') ||
    (product.additionalCategoryIds || []).includes('customised-gifts') ||
    variant.size.toLowerCase().includes('custom');
  const trimmedCustomNote = customNote.trim();
  const whatsappMessage = [
    `Hello ${settings.ownerName} (${settings.businessName}),`,
    customerName ? `Customer Name: ${customerName}` : '',
    `I would like to order this handmade artwork:`,
    `• Product: ${product.name}`,
    `• Selected Size / Option: ${variant.size}`,
    selectedColor ? `• Selected Colour: ${selectedColor}` : '',
    trimmedCustomNote ? `• Custom Name / Date: ${trimmedCustomNote}` : '',
    `• Unit Price: ${formatInr(unitPrice)}`,
    `• Quantity: ${quantity}`,
    `• Estimated Total: ${formatInr(totalLinePrice)}`,
    `• Product Link: ${productUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const related = products
    .filter(
      (p) =>
        p.id !== product.id &&
        (p.categoryId === product.categoryId ||
          (p.additionalCategoryIds || []).includes(product.categoryId) ||
          (product.additionalCategoryIds || []).includes(p.categoryId)),
    )
    .slice(0, 4);
  const extraCatNames = (product.additionalCategoryIds || [])
    .map((cid) => categories.find((c) => c.id === cid)?.name)
    .filter(Boolean);
  const fallbackRelated =
    related.length > 0 ? related : products.filter((p) => p.id !== product.id).slice(0, 4);

  const productReviews = reviews.filter(
    (r) => r.status === 'approved' && (r.productId === product.id || !r.productId),
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate('/products')}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#214B38] hover:text-[#743638] mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to All Creations
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Multi-Image Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-square rounded-2xl overflow-hidden bg-white border border-[#B99A54]/40">
            {!imgError && (product.images[activeImageIdx] || product.images[0]) ? (
              <img
                src={product.images[activeImageIdx] || product.images[0]}
                alt={`${product.name} — view ${activeImageIdx + 1}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#F7F2E8] to-[#E9E0D0] text-[#214B38] text-center">
                <Palette className="h-12 w-12 text-[#B99A54] mb-3" />
                <p className="font-display text-2xl font-bold">{product.name}</p>
                <p className="text-xs text-[#743638] mt-1">
                  Handcrafted by Twinkle Art Studio
                </p>
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {product.images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square rounded-lg overflow-hidden border-2 transition-colors ${
                    activeImageIdx === idx
                      ? 'border-[#214B38]'
                      : 'border-[#B99A54]/30 hover:border-[#B99A54]'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {product.videos && product.videos.length > 0 && (
            <div className="space-y-3 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#214B38] flex items-center gap-1.5">
                <Video className="h-4 w-4 text-[#743638]" />
                Artwork Video Showcase
              </p>
              <div className="space-y-3">
                {product.videos.map((vidUrl, idx) => {
                  const ytEmbed = parseYouTubeEmbedUrl(vidUrl);
                  return ytEmbed ? (
                    <div
                      key={`${vidUrl}-${idx}`}
                      className="aspect-video rounded-xl overflow-hidden border border-[#B99A54]/40 bg-black"
                    >
                      <iframe
                        src={ytEmbed}
                        title={`${product.name} video ${idx + 1}`}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div
                      key={`${vidUrl}-${idx}`}
                      className="rounded-xl overflow-hidden border border-[#B99A54]/40 bg-black"
                    >
                      <video
                        src={vidUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-h-[360px] object-contain mx-auto"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-6 bg-white border border-[#B99A54]/40 rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#743638] mb-1.5">
              {[product.categoryName, ...extraCatNames].join(' · ')}
              {product.subCategory ? ` · ${product.subCategory}` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#214B38] leading-tight">
              {product.name}
            </h1>
            <div className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl sm:text-3xl font-bold text-[#214B38]">
                {formatInr(unitPrice)}
              </span>
              {hasDiscount && (
                <span className="text-base text-[#4A5D52] line-through">
                  {formatInr(variant.price)}
                </span>
              )}
              <span className="text-xs font-medium text-[#4A5D52]">
                ·{' '}
                {product.availability === 'sold_out'
                  ? 'Currently Sold Out'
                  : product.availability === 'made_to_order'
                    ? 'Handmade on Order'
                    : 'In Stock'}
              </span>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#36493E] leading-relaxed whitespace-pre-line">
            {product.description}
          </p>

          {/* Size & Price Variant Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#214B38] mb-2.5">
              Select Size
            </label>
            <div className="flex flex-wrap gap-2.5">
              {product.variants.map((v, idx) => {
                const vPrice =
                  v.discountedPrice && v.discountedPrice > 0 ? v.discountedPrice : v.price;
                return (
                  <button
                    key={v.size}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors tabular-nums ${
                      selectedVariantIdx === idx
                        ? 'bg-[#214B38] text-[#F7F2E8] border-[#214B38]'
                        : 'bg-[#F7F2E8] text-[#214B38] border-[#B99A54]/50 hover:border-[#214B38]'
                    }`}
                  >
                    {v.size} · {formatInr(vPrice)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Colour Options Selector */}
          {colors.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#214B38] mb-2.5">
                Select Colour
              </label>
              <div className="flex flex-wrap gap-2">
                {colors.map((c, idx) => {
                  const swatch = getColorSwatchHex(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSelectedColorIdx(idx)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors ${
                        selectedColorIdx === idx
                          ? 'bg-[#743638] text-[#F7F2E8] border-[#743638]'
                          : 'bg-[#F7F2E8] text-[#214B38] border-[#B99A54]/50 hover:border-[#743638]'
                      }`}
                    >
                      {swatch && (
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: swatch }}
                        />
                      )}
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Custom Name / Wedding Date Box */}
          {supportsCustomText && (
            <div>
              <label
                htmlFor="custom-name-date-input"
                className="block text-xs font-semibold uppercase tracking-wider text-[#214B38] mb-2"
              >
                Custom Couple Name &amp; Date (Optional)
              </label>
              <input
                id="custom-name-date-input"
                type="text"
                maxLength={120}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g. Mama ❤️ Kahna · 23.03.2026 (Leave blank for Simple Normal design)"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F7F2E8] border border-[#B99A54]/60 rounded-lg text-[#214B38] placeholder:text-[#4A5D52]/70 focus:outline-none focus:border-[#214B38]"
              />
              <p className="mt-1.5 text-[11px] text-[#4A5D52]">
                Choose a Custom Name variant &amp; type Odia/English names here, or keep blank for traditional ready design.
              </p>
            </div>
          )}

          {/* Quantity */}
          <div className="flex items-center gap-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#214B38]">
              Quantity
            </span>
            <div className="inline-flex items-center border border-[#B99A54]/60 rounded-lg bg-[#F7F2E8]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="p-2 text-[#214B38] hover:bg-[#E9E0D0] rounded-l-lg"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-4 text-sm font-semibold tabular-nums text-[#214B38]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
                className="p-2 text-[#214B38] hover:bg-[#E9E0D0] rounded-r-lg"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          {product.availability !== 'sold_out' ? (
            <div className="space-y-3 pt-1">
              <a
                href={buildWhatsAppUrl(whatsappMessage, settings.whatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold hover:bg-[#193A2B] transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-[#B99A54]" />
                Order on WhatsApp · {formatInr(totalLinePrice)}
              </a>

              <button
                type="button"
                onClick={() =>
                  addToCart({
                    productId: product.id,
                    slug: product.slug,
                    name: product.name,
                    image: product.images[0] || '',
                    size: variant.size,
                    ...(selectedColor ? { color: selectedColor } : {}),
                    ...(trimmedCustomNote ? { customNote: trimmedCustomNote } : {}),
                    price: unitPrice,
                    quantity,
                  })
                }
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 bg-[#743638] text-[#F7F2E8] rounded-xl text-sm font-semibold hover:bg-[#5E2A2C] transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to Enquiry Basket
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/design-your-own')}
              className="w-full py-3.5 px-6 bg-[#743638] text-[#F7F2E8] rounded-xl text-sm font-semibold hover:bg-[#5E2A2C] transition-colors"
            >
              Sold Out — Request a Customised Recreation
            </button>
          )}

          {/* Handmade Delivery & Packaging Info */}
          <div className="bg-[#F7F2E8] border border-[#B99A54]/40 rounded-xl p-4 space-y-2.5 text-xs text-[#214B38]">
            <p className="flex items-center gap-2 font-semibold">
              <Clock className="h-4 w-4 text-[#743638] shrink-0" />
              Minimum {product.preparationDays || settings.preparationDays} days required for
              handmade preparation
            </p>
            <p className="flex items-center gap-2 text-[#4A5D52]">
              <Package className="h-4 w-4 text-[#214B38] shrink-0" />
              {settings.packagingNote}
            </p>
            <p className="flex items-center gap-2 text-[#4A5D52]">
              <Truck className="h-4 w-4 text-[#214B38] shrink-0" />
              {settings.shippingNote}
            </p>
          </div>

          {/* Prepared WhatsApp Preview */}
          <div className="border border-[#B99A54]/30 rounded-xl p-3.5 bg-[#F7F2E8]/50 text-xs text-[#4A5D52]">
            <p className="font-semibold text-[#214B38] mb-1 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#214B38]" />
              WhatsApp Order Summary Preview
            </p>
            <p className="whitespace-pre-line leading-relaxed">{whatsappMessage}</p>
          </div>
        </div>
      </div>

      {/* Product Reviews Snapshot */}
      {settings.showReviewsPublicly && productReviews.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[#B99A54]/30">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#214B38]">
              Customer Appreciation
            </h2>
            <button
              type="button"
              onClick={() => navigate('/reviews')}
              className="text-sm font-medium text-[#743638] hover:underline"
            >
              Write a Review
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {productReviews.slice(0, 3).map((rev) => (
              <div
                key={rev.id}
                className="bg-white border border-[#B99A54]/35 rounded-xl p-5 space-y-2"
              >
                <div className="flex items-center gap-1 text-[#B99A54]">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-[#36493E] leading-relaxed">{rev.comment}</p>
                <p className="text-xs font-semibold text-[#214B38] pt-1">— {rev.customerName}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related Artworks */}
      {fallbackRelated.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[#B99A54]/30">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#214B38] mb-6">
            More Handmade Creations
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {fallbackRelated.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
