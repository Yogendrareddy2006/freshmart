import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { supabase } from '../supabase.js';

const generateSlug = (name) => {
  return name
    .toLowerCase()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)+/g, '');
};

const capitalizeName = (str) => {
  if (!str) return '';
  return str
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const getVariantDisplay = (v) => {
  if (!v) return '';
  const label = (v.label || '').trim();
  const unit = (v.unit || '').trim();
  if (!unit) return label;
  if (label.toLowerCase().endsWith(unit.toLowerCase())) return label;
  const noSpaceUnits = ['g', 'kg', 'ml', 'l', 'oz', 'lb'];
  const isNoSpace = noSpaceUnits.includes(unit.toLowerCase());
  return isNoSpace ? `${label}${unit}` : `${label} ${unit}`;
};

const getProductName = (product, language) => {
  if (language === 'te') return capitalizeName(product.name_te_script || product.name_te || product.name_en);
  if (language === 'hi') return capitalizeName(product.name_hi || product.name_en);
  return capitalizeName(product.name_en);
};

const CategoryPage = () => {
  const { categorySlug } = useParams();
  const navigate = useNavigate();

  const { cartItems, addToCart, removeFromCart, updateQuantity, totalPrice } = useCart();
  const { language, setLanguage, translations } = useLanguage();

  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('none');
  const [selectedVariants, setSelectedVariants] = useState({});

  const cartCount = useMemo(
    () => cartItems.reduce((total, item) => total + Number(item.quantity ?? 0), 0),
    [cartItems]
  );


  useEffect(() => {
    const fetchCategoryProducts = async () => {
      setLoading(true);
      try {
        // 1. Fetch categories to resolve the category by slug
        const { data: categoriesData, error: catError } = await supabase
          .from('categories')
          .select('*');

        if (catError) throw catError;

        const matchedCat = (categoriesData || []).find(
          (cat) => generateSlug(cat.name_en) === categorySlug
        );

        if (!matchedCat) {
          console.error(`Category slug "${categorySlug}" not resolved.`);
          setCategory(null);
          setLoading(false);
          return;
        }

        setCategory(matchedCat);

        // 2. Fetch all products belonging to this category
        const { data: productsData, error: prodError } = await supabase
          .from('products')
          .select('*')
          .eq('category_id', matchedCat.id)
          .eq('status', 'in_stock');

        if (prodError) throw prodError;

        const validProducts = Array.isArray(productsData) ? productsData : [];
        const productIds = validProducts.map((p) => p.id).filter(Boolean);

        // 3. Fetch variants for all products in this category
        let variantsMap = {};
        if (productIds.length > 0) {
          const { data: variantsData } = await supabase
            .from('variants')
            .select('*')
            .in('product_id', productIds);

          variantsMap = (variantsData || []).reduce((acc, v) => {
            const key = String(v.product_id);
            acc[key] = [...(acc[key] || []), v];
            return acc;
          }, {});
        }

        setProducts(
          validProducts.map((p) => ({
            ...p,
            variants: variantsMap[String(p.id)] || [],
          }))
        );
      } catch (err) {
        console.error('Failed to load category products', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryProducts();
  }, [categorySlug]);

  const handleVariantChange = (productId, variantId) => {
    setSelectedVariants((cur) => ({ ...cur, [productId]: variantId }));
  };

  const handleQuickAdd = (product, variant) => {
    const v = variant || product.variants[0];
    addToCart({
      id: v?.id || product.id,
      product_id: product.id,
      name_en: product.name_en,
      name_te: product.name_te_script || product.name_te,
      name_hi: product.name_hi,
      price: Number(v?.price ?? 0),
      quantity: 1,
      variantLabel: v?.label || '',
      image: product.image_url || '',
    });
  };

  const handleIncrement = (variantId, currentQty) => {
    updateQuantity(variantId, currentQty + 1);
  };

  const handleDecrement = (variantId, currentQty) => {
    if (currentQty <= 1) {
      removeFromCart(variantId);
    } else {
      updateQuantity(variantId, currentQty - 1);
    }
  };

  const sortedAndFilteredProducts = useMemo(() => {
    let list = [...products];

    // Filter by category-specific search query
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      list = list.filter((p) => {
        const names = [p.name_en, p.name_te, p.name_te_script, p.name_hi]
          .filter(Boolean)
          .map((v) => v.toString().toLowerCase());
        const matchesName = names.some((n) => n.includes(query));
        const matchesTranslated = getProductName(p, language).toLowerCase().includes(query);
        return matchesName || matchesTranslated;
      });
    }

    // Sort products
    if (sortBy === 'price_asc' || sortBy === 'price_desc') {
      const getActivePrice = (p) => {
        const variants = p.variants || [];
        if (variants.length === 0) return 0;
        const selectedId = selectedVariants[p.id];
        const selectedVariant = selectedId
          ? variants.find((v) => String(v.id) === String(selectedId))
          : variants[0];
        const activeVariant = selectedVariant || variants[0];
        return Number(activeVariant?.price ?? 0);
      };

      list.sort((a, b) => {
        const priceA = getActivePrice(a);
        const priceB = getActivePrice(b);
        return sortBy === 'price_asc' ? priceA - priceB : priceB - priceA;
      });
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => getProductName(a, language).localeCompare(getProductName(b, language)));
    }

    return list;
  }, [products, searchQuery, sortBy, language, selectedVariants]);

  const categoryName = useMemo(() => {
    if (!category) return 'Category';
    if (language === 'te') return category.name_te || category.name_en;
    if (language === 'hi') return category.name_hi || category.name_en;
    return category.name_en;
  }, [category, language]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-white shadow-sm border-b border-slate-100 shrink-0">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-2.5 gap-2">
            {/* Back Button & Logo */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => navigate('/')}
                className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-700 transition cursor-pointer"
                title="Go back to Home"
                style={{ minWidth: '40px', minHeight: '40px' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>
              <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 select-none">
                <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">FreshMart</span>
              </h1>
            </div>

            {/* In-category Search Input */}
            <div className="flex-grow max-w-xs sm:max-w-md relative mx-2">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4 text-slate-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.602 10.602z" />
                </svg>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`${translations.search || 'Search'} in ${categoryName}...`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                style={{ minHeight: '44px' }}
              />
            </div>

            {/* Language switch & Cart status */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Language buttons */}
              <div className="flex gap-1 items-center shrink-0">
                {['en', 'te', 'hi'].map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg px-2 py-1 text-[10px] sm:text-xs font-bold transition cursor-pointer flex items-center gap-0.5 ${
                      language === lang
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                    }`}
                    style={{ minHeight: '44px' }}
                  >
                    <span>{lang === 'en' ? '🇺🇸 EN' : lang === 'te' ? '🇮🇳 తె' : '🇮🇳 హి'}</span>
                  </button>
                ))}
              </div>

              {/* Cart status display */}
              <a
                href="/cart"
                className="relative inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-white hover:bg-emerald-600 transition text-xs shrink-0 cursor-pointer"
                style={{ minHeight: '44px' }}
              >
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 01-8 0" />
                </svg>
                <span className="hidden md:inline font-bold">{translations.cart}</span>
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white shadow animate-bounce">
                    {cartCount}
                  </span>
                )}
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main Section */}
      <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6 lg:px-8 flex-grow w-full pb-24 md:pb-8">
        {loading ? (
          <div className="rounded-2xl bg-white p-16 text-center text-slate-400 text-xs font-semibold shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-3">
            <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></span>
            <span>Loading category catalog...</span>
          </div>
        ) : !category ? (
          <div className="rounded-2xl bg-white p-16 text-center text-slate-400 text-xs font-semibold shadow-sm border border-slate-100">
            <span className="text-3xl block mb-2">⚠️</span>
            <span>Category not found.</span>
            <button
              onClick={() => navigate('/')}
              className="mt-4 inline-flex items-center gap-1 bg-emerald-600 text-white font-bold py-2 px-4 rounded-xl text-xs hover:bg-emerald-700 transition cursor-pointer"
            >
              Go back home
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Header controls (sorting, count) */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{categoryName}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {sortedAndFilteredProducts.length} {sortedAndFilteredProducts.length === 1 ? 'product' : 'products'} found
                </p>
              </div>

              {/* Sorting Filter Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-semibold shrink-0">Sort by:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer font-medium shrink-0"
                  style={{ minHeight: '40px' }}
                >
                  <option value="none">Default</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="name_asc">Name: A-Z</option>
                </select>
              </div>
            </div>

            {/* Grid display */}
            {sortedAndFilteredProducts.length === 0 ? (
              <div className="rounded-2xl bg-white p-12 text-center text-slate-400 text-xs font-semibold shadow-sm border border-slate-100">
                <span className="text-2xl block mb-2">🛍️</span>
                <span>No products found matching your search.</span>
              </div>
            ) : (
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {sortedAndFilteredProducts.map((product) => {
                  const productName = getProductName(product, language);
                  const variants = product.variants || [];
                  const selectedId = selectedVariants[product.id] ?? variants[0]?.id;
                  const selectedVariant = variants.find((v) => String(v.id) === String(selectedId)) || variants[0];
                  const price = Number(selectedVariant?.price ?? 0).toFixed(2);
                  const cartItem = cartItems.find((item) => String(item.id) === String(selectedVariant?.id));
                  const quantityInCart = cartItem ? cartItem.quantity : 0;

                  return (
                    <div
                      key={product.id}
                      className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200/60 flex flex-col hover:shadow transition-all duration-300"
                    >
                      {/* Product Image */}
                      <div className="h-[120px] md:h-[150px] bg-slate-100 flex items-center justify-center relative overflow-hidden shrink-0 select-none">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={productName}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="text-3xl">🛍️</span>
                        )}
                      </div>

                      {/* Card Body */}
                      <div className="flex flex-col p-3 flex-grow justify-between gap-1.5">
                        <div>
                          {/* Product Name */}
                          <div
                            className="text-xs sm:text-sm font-bold text-slate-900 leading-tight"
                            style={{
                              display: '-webkit-box',
                              WebkitLineClamp: '2',
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              height: '32px',
                            }}
                            title={productName}
                          >
                            {productName}
                          </div>

                          {/* Telugu transliteration below name */}
                          <div className="text-[10px] sm:text-[11px] text-slate-400 font-semibold truncate mt-0.5 h-4">
                            {product.name_te && product.name_te.trim() ? capitalizeName(product.name_te.trim()) : ' '}
                          </div>
                        </div>

                        {/* Price and Add buttons */}
                        <div className="flex items-center justify-between pt-1 mt-auto gap-1">
                          <div>
                            <div className="text-xs sm:text-sm font-bold text-blue-600">
                              ₹{price}
                            </div>
                          </div>

                          {/* Quick Add Button or quantity picker */}
                          <div className="relative flex items-center justify-end h-[44px]">
                            {quantityInCart > 0 ? (
                              <div className="flex items-center bg-emerald-600 text-white rounded-lg p-0.5 shadow-sm transition-all duration-300 transform scale-100 h-[44px] justify-between w-[100px]">
                                <button
                                  onClick={() => handleDecrement(selectedVariant.id, quantityInCart)}
                                  className="w-10 h-10 flex items-center justify-center font-extrabold text-white hover:bg-emerald-700 rounded-md transition active:scale-90 cursor-pointer"
                                  style={{ minWidth: '40px', minHeight: '40px' }}
                                >
                                  −
                                </button>
                                <span className="px-1.5 text-xs font-bold min-w-[16px] text-center select-none">{quantityInCart}</span>
                                <button
                                  onClick={() => handleIncrement(selectedVariant.id, quantityInCart)}
                                  className="w-10 h-10 flex items-center justify-center font-extrabold text-white hover:bg-emerald-700 rounded-md transition active:scale-90 cursor-pointer"
                                  style={{ minWidth: '40px', minHeight: '40px' }}
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleQuickAdd(product, selectedVariant)}
                                className="w-11 h-11 rounded-lg bg-white text-emerald-600 border border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300 flex items-center justify-center font-extrabold text-lg transition-all active:scale-95 shadow-sm cursor-pointer hover:shadow"
                                style={{ minWidth: '44px', minHeight: '44px' }}
                              >
                                +
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Variant Selector below price */}
                        <div className="mt-1 shrink-0">
                          {variants.length > 1 ? (
                            <select
                              value={selectedId}
                              onChange={(e) => handleVariantChange(product.id, e.target.value)}
                              className="w-full rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium text-slate-700 cursor-pointer"
                              style={{ minHeight: '24px' }}
                            >
                              {variants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {getVariantDisplay(v)}
                                </option>
                              ))}
                            </select>
                          ) : variants.length === 1 ? (
                            <div className="text-[9px] text-slate-400 font-bold px-0.5 truncate">
                              {getVariantDisplay(variants[0])}
                            </div>
                          ) : (
                            <div className="text-[9px] text-slate-300 font-bold px-0.5 select-none">
                              Standard
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Sticky Bottom Cart Preview for Mobile */}
      {cartCount > 0 && (
        <div
          className="md:hidden fixed bottom-0 left-0 right-0 p-3 bg-white border-t border-slate-100 shadow-[0_-4px_12px_rgba(0,0,0,0.05)] z-40"
          style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}
        >
          <a
            href="/cart"
            className="flex items-center justify-between bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl text-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 01-8 0" />
              </svg>
              <span>View Cart</span>
              <span className="text-emerald-200 opacity-60">•</span>
              <span>
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span>₹{totalPrice.toFixed(2)}</span>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </div>
          </a>
        </div>
      )}
    </div>
  );
};

export default CategoryPage;
