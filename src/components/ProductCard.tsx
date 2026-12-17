import React, { useState } from 'react';
import { MessageCircle, Palette, ShoppingBag } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { buildWhatsAppUrl, formatInr, getColorSwatchHex } from '../data/studioDefaults';
import type { Product } from '../types/studio';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { navigate, settings, firebaseUser, addToCart } = useStudio();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  const variant = product.variants[selectedIdx] || product.variants[0] || {
    size: 'Standard',
    price: product.basePrice,
  };
  const colors = product.colorOptions || [];
  const selectedColor = colors[selectedColorIdx] || colors[0] || '';
  const activePrice =
    variant.discountedPrice && variant.discountedPrice > 0
      ? variant.discountedPrice
      : variant.price;
  const hasDiscount = Boolean(
    variant.discountedPrice && variant.discountedPrice > 0 && variant.discountedPrice < variant.price,
  );

  const productUrl = `${window.location.origin}/product/${product.slug}`;
  const customerName = firebaseUser?.displayName || '';
  const whatsappText = [
    `Hello ${settings.ownerName} (${settings.businessName}),`,
    customerName ? `My name is ${customerName}.` : '',
    `I would like to order:`,
    `• Product: ${product.name}`,
    `• Size: ${variant.size}`,
    selectedColor ? `• Colour: ${selectedColor}` : '',
    `• Price: ${formatInr(activePrice)}`,
    `• Quantity: 1`,
    `• Link: ${productUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const availabilityLabel =
    product.availability === 'sold_out'
      ? 'Sold Out'
      : product.availability === 'made_to_order'
        ? `Made to Order (${product.preparationDays || 10}d)`
        : 'Ready to Dispatch';

  return (
    <article className="group bg-white border border-[#B99A54]/35 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <a
        href={`/product/${product.slug}`}
        onClick={(e) => {
          e.preventDefault();
          navigate(`/product/${product.slug}`);
        }}
        className="relative aspect-square bg-[#E9E0D0]/50 overflow-hidden block"
      >
        {!imgError && product.images[0] ? (
          <img
            src={product.images[0]}
            alt={`${product.name} — ${product.categoryName} by Twinkle Art Studio`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#F7F2E8] to-[#E9E0D0] text-[#214B38] text-center">
            <Palette className="h-8 w-8 text-[#B99A54] mb-2" />
            <span className="font-display text-base font-semibold">{product.name}</span>
          </div>
        )}
      </a>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#743638] font-medium mb-1">
          <span className="truncate">{product.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 text-[#4A5D52]">{availabilityLabel}</span>
        </div>

        <a
          href={`/product/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/product/${product.slug}`);
          }}
          className="font-display text-lg font-bold text-[#214B38] leading-snug hover:text-[#743638] transition-colors line-clamp-2"
        >
          {product.name}
        </a>

        {/* Size selector when multiple sizes exist */}
        {product.variants.length > 1 ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {product.variants.map((v, idx) => (
              <button
                key={v.size}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`px-2 py-1 text-[11px] rounded border transition-colors whitespace-nowrap ${
                  selectedIdx === idx
                    ? 'bg-[#214B38] text-[#F7F2E8] border-[#214B38] font-medium'
                    : 'bg-[#F7F2E8] text-[#214B38] border-[#B99A54]/45 hover:border-[#214B38]'
                }`}
              >
                {v.size}
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#4A5D52]">{variant.size}</p>
        )}

        {/* Colour selector when colour options exist */}
        {colors.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {colors.slice(0, 6).map((c, idx) => {
              const swatch = getColorSwatchHex(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedColorIdx(idx)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded border transition-colors whitespace-nowrap ${
                    selectedColorIdx === idx
                      ? 'bg-[#743638] text-[#F7F2E8] border-[#743638] font-medium'
                      : 'bg-white text-[#214B38] border-[#B99A54]/45 hover:border-[#743638]'
                  }`}
                >
                  {swatch && (
                    <span
                      className="w-2 h-2 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: swatch }}
                    />
                  )}
                  {c}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-[#E9E0D0] flex items-baseline gap-2 tabular-nums">
          <span className="text-lg font-bold text-[#214B38]">{formatInr(activePrice)}</span>
          {hasDiscount && (
            <span className="text-xs text-[#4A5D52] line-through">
              {formatInr(variant.price)}
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2">
          {product.availability !== 'sold_out' ? (
            <div className="flex gap-2">
              <a
                href={buildWhatsAppUrl(whatsappText, settings.whatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#743638] text-[#F7F2E8] text-xs font-semibold rounded-lg hover:bg-[#5E2A2C] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                Order on WhatsApp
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
                    price: activePrice,
                    quantity: 1,
                  })
                }
                aria-label={`Add ${product.name} to basket`}
                className="px-2.5 py-2 bg-[#F7F2E8] border border-[#B99A54]/60 text-[#214B38] rounded-lg hover:bg-[#E9E0D0] transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/design-your-own')}
              className="w-full py-2 bg-[#E9E0D0] text-[#743638] text-xs font-semibold rounded-lg hover:bg-[#DFD2BE] transition-colors"
            >
              Sold Out — Request Custom Piece
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate(`/product/${product.slug}`)}
            className="w-full py-1.5 text-xs font-medium text-[#214B38] border border-[#B99A54]/45 rounded-lg hover:bg-[#F7F2E8] transition-colors"
          >
            View Details
          </button>
        </div>
      </div>
    </article>
  );
};
