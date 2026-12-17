import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { getCategoryCoverImage, getCategoryProductCount } from '../data/studioDefaults';
import { ProductCard } from '../components/ProductCard';

interface CatalogPageProps {
  categorySlug?: string;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({ categorySlug }) => {
  const { products, categories, navigate, searchQuery, setSearchQuery } = useStudio();
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'in_stock' | 'made_to_order'>('all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'order' | 'price_asc' | 'price_desc'>('order');

  const activeCategory = useMemo(() => {
    if (!categorySlug || categorySlug === 'all-products') return null;
    return categories.find((c) => c.slug === categorySlug || c.id === categorySlug) || null;
  }, [categorySlug, categories]);

  const availableSubCategories = useMemo(() => {
    return activeCategory?.subCategories || [];
  }, [activeCategory]);

  React.useEffect(() => {
    setSubCategoryFilter('all');
  }, [categorySlug]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      if (
        activeCategory &&
        p.categoryId !== activeCategory.id &&
        p.categoryName !== activeCategory.name &&
        !(p.additionalCategoryIds || []).includes(activeCategory.id)
      ) {
        return false;
      }
      if (
        subCategoryFilter !== 'all' &&
        (p.subCategory || '').toLowerCase() !== subCategoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (availabilityFilter !== 'all' && p.availability !== availabilityFilter) {
        return false;
      }
      if (q) {
        const matchText = `${p.name} ${p.description} ${p.categoryName} ${p.subCategory || ''}`.toLowerCase();
        if (!matchText.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.basePrice - b.basePrice);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.basePrice - a.basePrice);
    } else {
      list = [...list].sort((a, b) => a.displayOrder - b.displayOrder);
    }

    return list;
  }, [products, activeCategory, subCategoryFilter, availabilityFilter, searchQuery, sortBy]);

  const headerCategory =
    activeCategory || categories.find((c) => c.slug === 'all-products') || null;
  const headerCover = headerCategory ? getCategoryCoverImage(headerCategory, products) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="bg-white border-2 border-[#B99A54]/50 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        {headerCover && (
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden border-2 border-[#B99A54] bg-[#E9E0D0] shrink-0">
            <img
              src={headerCover}
              alt={activeCategory ? activeCategory.name : 'All Handmade Creations'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#743638]">
            Handcrafted Royal Gallery · {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'Creation' : 'Creations'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#214B38]">
            {activeCategory ? activeCategory.name : 'All Handmade Creations'}
          </h1>
          {activeCategory?.description ? (
            <p className="text-sm sm:text-base text-[#4A5D52] max-w-2xl">
              {activeCategory.description}
            </p>
          ) : (
            <p className="text-sm sm:text-base text-[#4A5D52] max-w-2xl">
              Select any royal category below to explore handcrafted creations inside it.
            </p>
          )}
        </div>
      </div>

      {/* Visual Category Filter Strip */}
      <div className="space-y-3">
        <div className="flex gap-2.5 overflow-x-auto pb-2">
          {categories
            .filter((c) => c.isActive)
            .map((cat) => {
              const isSelected =
                (!activeCategory && cat.slug === 'all-products') ||
                activeCategory?.id === cat.id;
              const thumb = getCategoryCoverImage(cat, products);
              const count = getCategoryProductCount(cat, products);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    navigate(cat.slug === 'all-products' ? '/products' : `/category/${cat.slug}`)
                  }
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border transition-all shrink-0 text-left ${
                    isSelected
                      ? 'bg-[#214B38] text-[#F7F2E8] border-[#214B38] shadow-sm'
                      : 'bg-white text-[#214B38] border-[#B99A54]/50 hover:border-[#214B38]'
                  }`}
                >
                  <img
                    src={thumb}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-cover border border-[#B99A54]/60 shrink-0"
                  />
                  <div>
                    <p className="text-xs sm:text-sm font-semibold whitespace-nowrap leading-tight">
                      {cat.name}
                    </p>
                    <p
                      className={`text-[10px] tabular-nums ${
                        isSelected ? 'text-[#E9E0D0]' : 'text-[#743638]'
                      }`}
                    >
                      {count} {count === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                </button>
              );
            })}
        </div>

        {/* Sub-category filter chips */}
        {availableSubCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#743638]">
              Style:
            </span>
            {availableSubCategories.length > 1 && (
              <button
                type="button"
                onClick={() => setSubCategoryFilter('all')}
                className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${
                  subCategoryFilter === 'all'
                    ? 'bg-[#743638] text-[#F7F2E8] border-[#743638]'
                    : 'bg-[#F7F2E8] text-[#214B38] border-[#B99A54]/45 hover:border-[#743638]'
                }`}
              >
                All {activeCategory?.name}
              </button>
            )}
            {availableSubCategories.map((sub) => {
              const active =
                availableSubCategories.length === 1 || subCategoryFilter === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() =>
                    setSubCategoryFilter(
                      availableSubCategories.length === 1 ? 'all' : sub,
                    )
                  }
                  className={`px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#743638] text-[#F7F2E8] border-[#743638]'
                      : 'bg-[#F7F2E8] text-[#214B38] border-[#B99A54]/45 hover:border-[#743638]'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Search, Availability & Sort Bar */}
      <div className="bg-white border border-[#B99A54]/40 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by artwork name, motif, or category..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-[#F7F2E8] border border-[#B99A54]/45 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#214B38]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-[#4A5D52]">
            <SlidersHorizontal className="h-4 w-4 text-[#214B38]" />
            <select
              value={availabilityFilter}
              onChange={(e) =>
                setAvailabilityFilter(e.target.value as 'all' | 'in_stock' | 'made_to_order')
              }
              aria-label="Filter by availability"
              className="px-3 py-2 bg-[#F7F2E8] border border-[#B99A54]/45 rounded-lg text-sm text-[#214B38]"
            >
              <option value="all">All Availability</option>
              <option value="in_stock">Ready to Dispatch</option>
              <option value="made_to_order">Made to Order</option>
            </select>
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'order' | 'price_asc' | 'price_desc')}
            aria-label="Sort products"
            className="px-3 py-2 bg-[#F7F2E8] border border-[#B99A54]/45 rounded-lg text-sm text-[#214B38]"
          >
            <option value="order">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#B99A54]/40 rounded-2xl p-12 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#214B38]">
            No artworks matched your filter
          </h2>
          <p className="text-sm text-[#4A5D52]">
            Try clearing your search or request a personalised piece through Design Your Own.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setAvailabilityFilter('all');
                navigate('/products');
              }}
              className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-medium"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => navigate('/design-your-own')}
              className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-medium"
            >
              Design Your Own
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
