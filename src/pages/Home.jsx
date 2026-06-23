import { useEffect, useMemo, useState, useRef } from 'react';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { supabase } from '../supabase.js';

const Home = () => {
  const { cartItems, addToCart, removeFromCart, updateQuantity, totalPrice } = useCart();
  const { language, setLanguage, translations } = useLanguage();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchValue, setSearchValue] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedVariants, setSelectedVariants] = useState({});

  const manualScrollTimeoutRef = useRef(null);

  const generateSlug = (name) => {
    return name
      .toLowerCase()
      .replace(/&/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/(^-|-$)+/g, '');
  };

  // Debounced search and homepage data loading logic
  useEffect(() => {
    const loadHomepageData = async () => {
      setLoading(true);
      try {
        // 1. Fetch categories
        const { data: categoriesData, error: categoriesError } = await supabase
          .from('categories')
          .select('*');

        if (categoriesError) throw categoriesError;
        const validCategories = Array.isArray(categoriesData) ? categoriesData : [];
        setCategories(validCategories);

        // 2. Fetch first 10 products per category
        const productsPromises = validCategories.map(async (cat) => {
          const { data: catProds } = await supabase
            .from('products')
            .select('*')
            .eq('category_id', cat.id)
            .eq('status', 'in_stock')
            .limit(10);
          return { catId: cat.id, products: catProds || [] };
        });

        const productsResults = await Promise.all(productsPromises);
        const allProducts = productsResults.flatMap((r) => r.products);
        const productIds = allProducts.map((p) => p.id).filter(Boolean);

        // 3. Fetch variants for these products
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
          allProducts.map((p) => ({
            ...p,
            variants: variantsMap[String(p.id)] || [],
          }))
        );
      } catch (err) {
        console.error('Failed to load homepage data', err);
      } finally {
        setLoading(false);
      }
    };

    if (searchValue.trim()) {
      const fetchSearch = async () => {
        setLoading(true);
        try {
          const query = searchValue.trim().toLowerCase();
          const { data: searchProds } = await supabase
            .from('products')
            .select('*')
            .eq('status', 'in_stock')
            .or(`name_en.ilike.%${query}%,name_te.ilike.%${query}%,name_hi.ilike.%${query}%`)
            .limit(50);

          const prods = searchProds || [];
          const ids = prods.map((p) => p.id).filter(Boolean);
          let variantsMap = {};
          if (ids.length > 0) {
            const { data: vData } = await supabase
              .from('variants')
              .select('*')
              .in('product_id', ids);
            variantsMap = (vData || []).reduce((acc, v) => {
              acc[v.product_id] = [...(acc[v.product_id] || []), v];
              return acc;
            }, {});
          }
          setProducts(
            prods.map((p) => ({
              ...p,
              variants: variantsMap[p.id] || [],
            }))
          );
        } catch (err) {
          console.error('Search query failed', err);
        } finally {
          setLoading(false);
        }
      };

      const delayDebounce = setTimeout(() => {
        fetchSearch();
      }, 300);

      return () => clearTimeout(delayDebounce);
    } else {
      loadHomepageData();
    }
  }, [searchValue]);

  const cartCount = useMemo(
    () => cartItems.reduce((total, item) => total + Number(item.quantity ?? 0), 0),
    [cartItems]
  );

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

  const getProductName = (product) => {
    if (language === 'te') return capitalizeName(product.name_te_script || product.name_te || product.name_en);
    if (language === 'hi') return capitalizeName(product.name_hi || product.name_en);
    return capitalizeName(product.name_en);
  };

  const filteredProducts = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    return products.filter((product) => {
      const names = [product.name_en, product.name_te, product.name_te_script, product.name_hi]
        .filter(Boolean).map((v) => v.toString().toLowerCase());
      return !query || names.some((n) => n.includes(query));
    });
  }, [products, searchValue]);

  const groupedProducts = useMemo(() => {
    const groups = {};
    filteredProducts.forEach((p) => {
      const catId = p.category_id || 'uncategorized';
      if (!groups[catId]) groups[catId] = [];
      groups[catId].push(p);
    });
    return groups;
  }, [filteredProducts]);

  const activeCategories = useMemo(() => {
    if (searchValue.trim()) {
      const activeIds = new Set();
      filteredProducts.forEach((p) => {
        if (p.category_id) activeIds.add(String(p.category_id));
      });
      return categories.filter((cat) => activeIds.has(String(cat.id)));
    }
    return categories;
  }, [categories, filteredProducts, searchValue]);

  useEffect(() => {
    const handleScroll = () => {
      if (window.isManualScrolling) return;

      const sections = activeCategories
        .map((cat) => document.getElementById(`category-section-${cat.id}`))
        .filter(Boolean);

      let activeId = 'all';
      const offsetThreshold = window.innerWidth >= 768 ? 100 : 160;
      const scrollPosition = window.scrollY + offsetThreshold;

      if (window.scrollY < 50) {
        activeId = 'all';
      } else {
        for (const section of sections) {
          if (scrollPosition >= section.offsetTop) {
            activeId = section.id.replace('category-section-', '');
          }
        }
      }

      setSelectedCategory(activeId);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activeCategories]);

  const scrollToCategory = (categoryId) => {
    setSelectedCategory(categoryId);

    if (manualScrollTimeoutRef.current) {
      clearTimeout(manualScrollTimeoutRef.current);
    }

    window.isManualScrolling = true;

    if (categoryId === 'all') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const element = document.getElementById(`category-section-${categoryId}`);
      if (element) {
        const offset = window.innerWidth >= 768 ? 90 : 145;
        const bodyRect = document.body.getBoundingClientRect().top;
        const elementRect = element.getBoundingClientRect().top;
        const elementPosition = elementRect - bodyRect;
        const offsetPosition = elementPosition - offset;

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth',
        });
      }
    }

    manualScrollTimeoutRef.current = setTimeout(() => {
      window.isManualScrolling = false;
    }, 800);
  };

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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden scroll-smooth">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-white shadow-sm border-b border-slate-100 shrink-0">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-2.5 gap-2">
            {/* Logo */}
            <div className="flex items-center gap-1 shrink-0">
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 flex items-center gap-0.5 select-none">
                <span className="text-xl">🛒</span>
                <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">FreshMart</span>
              </h1>
              <span className="hidden sm:inline-block bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5 rounded">Store</span>
            </div>

            {/* Expanding Search Bar (Center) */}
            <div className="flex-1 max-w-xs sm:max-w-md focus-within:max-w-md sm:focus-within:max-w-xl transition-all duration-300 relative mx-2">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4 text-slate-400">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.602 10.602z" />
                </svg>
              </div>
              <input
                type="text"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder={translations.search + '...'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                style={{ minHeight: '44px' }}
              />
            </div>

            {/* Language switch & Cart actions */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Language toggle flag buttons */}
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

              {/* My Orders link */}
              <a
                href="/orders"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2.5 text-xs font-bold transition shrink-0 cursor-pointer shadow-sm hover:shadow"
                style={{ minHeight: '44px' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="h-4.5 w-4.5 text-slate-500">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>{translations.myOrders}</span>
              </a>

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

        {/* Category Pills (Mobile only, horizontal scrollable) */}
        {!searchValue.trim() && (
          <div className="md:hidden flex overflow-x-auto gap-2 py-2 px-3 bg-white border-t border-slate-100 scrollbar-none">
            <button
              onClick={() => scrollToCategory('all')}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                selectedCategory === 'all'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-600 ring-1 ring-slate-200/80 hover:bg-slate-100'
              }`}
              style={{ minHeight: '44px' }}
            >
              {translations.all}
            </button>
            {activeCategories.map((cat) => {
              const name = language === 'te' ? cat.name_te || cat.name_en : language === 'hi' ? cat.name_hi || cat.name_en : cat.name_en;
              return (
                <button
                  key={cat.id}
                  onClick={() => scrollToCategory(cat.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                    String(selectedCategory) === String(cat.id)
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-50 text-slate-600 ring-1 ring-slate-200/80 hover:bg-slate-100'
                  }`}
                  style={{ minHeight: '44px' }}
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 lg:px-8 flex-grow w-full">
        <div className="flex gap-6 items-start">
          {/* Left Sidebar (Desktop only, hidden in search) */}
          {!searchValue.trim() && (
            <aside className="hidden md:block w-60 shrink-0 sticky top-24 h-[calc(100vh-120px)] overflow-y-auto pr-2 scrollbar-none">
              <div className="flex flex-col gap-1.5">
                <button
                  onClick={() => scrollToCategory('all')}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                    selectedCategory === 'all'
                      ? 'bg-emerald-50 text-emerald-700 font-extrabold shadow-sm border-l-4 border-emerald-500 pl-3'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  style={{ minHeight: '44px' }}
                >
                  <span>{translations.allCategories}</span>
                </button>
                {activeCategories.map((cat) => {
                  const name = language === 'te' ? cat.name_te || cat.name_en : language === 'hi' ? cat.name_hi || cat.name_en : cat.name_en;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => scrollToCategory(cat.id)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                        String(selectedCategory) === String(cat.id)
                          ? 'bg-emerald-50 text-emerald-700 font-extrabold shadow-sm border-l-4 border-emerald-500 pl-3'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                      style={{ minHeight: '44px' }}
                    >
                      <span className="truncate pr-1">{name}</span>
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          {/* Product Listing Area */}
          <div className="flex-grow min-w-0 space-y-8 pb-24 md:pb-6">
            {loading ? (
              <div className="rounded-2xl bg-white p-16 text-center text-slate-400 text-xs font-semibold shadow-sm border border-slate-100 flex flex-col items-center justify-center gap-3">
                <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></span>
                <span>{translations.loadingProducts}</span>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-2xl bg-white p-16 text-center text-slate-400 text-xs font-semibold shadow-sm border border-slate-100">
                <span className="text-3xl block mb-2">🛍️</span>
                <span>{translations.noProductsFound}</span>
              </div>
            ) : searchValue.trim() ? (
              // Search Results flat Grid View
              <section>
                <h2 className="text-base font-bold text-slate-800 mb-3 px-1 border-l-4 border-emerald-500 pl-2">
                  {translations.searchResults} ({filteredProducts.length})
                </h2>
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {filteredProducts.map((product) => {
                    const productName = getProductName(product);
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

                          {/* Price and Add action */}
                          <div className="flex items-center justify-between pt-1 mt-auto gap-1">
                            <div>
                              <div className="text-xs sm:text-sm font-bold text-blue-600">
                                ₹{price}
                              </div>
                            </div>

                            {/* Quick Add button or picker */}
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
              </section>
            ) : (
              // Normal Category horizontal Carousels list
              activeCategories.map((category) => {
                const categoryProducts = groupedProducts[category.id] || [];
                if (categoryProducts.length === 0) return null;
                const name = language === 'te' ? category.name_te || category.name_en : language === 'hi' ? category.name_hi || category.name_en : category.name_en;

                return (
                  <section
                    key={category.id}
                    id={`category-section-${category.id}`}
                    className="scroll-mt-36"
                  >
                    {/* Row Header with More > button */}
                    <div className="flex items-center justify-between mb-2.5 px-1 border-l-4 border-emerald-500 pl-2">
                      <h2 className="text-base font-extrabold text-slate-800">
                        {name}
                      </h2>
                      <a
                        href={`/category/${generateSlug(category.name_en)}`}
                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
                      >
                        <span>{translations.more}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3 h-3 mt-0.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                        </svg>
                      </a>
                    </div>

                    {/* Horizontal scroll carousel */}
                    <div className="flex overflow-x-auto gap-3 py-2 px-1 scrollbar-none snap-x snap-mandatory">
                      {categoryProducts.map((product) => {
                        const productName = getProductName(product);
                        const variants = product.variants || [];
                        const selectedId = selectedVariants[product.id] ?? variants[0]?.id;
                        const selectedVariant = variants.find((v) => String(v.id) === String(selectedId)) || variants[0];
                        const price = Number(selectedVariant?.price ?? 0).toFixed(2);
                        const cartItem = cartItems.find((item) => String(item.id) === String(selectedVariant?.id));
                        const quantityInCart = cartItem ? cartItem.quantity : 0;

                        return (
                          <div
                            key={product.id}
                            className="w-[145px] sm:w-[170px] shrink-0 snap-start overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200/60 flex flex-col hover:shadow transition-all duration-300"
                          >
                            {/* Product Image */}
                            <div className="h-[120px] bg-slate-100 flex items-center justify-center relative overflow-hidden shrink-0 select-none">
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
                            <div className="flex flex-col p-2.5 flex-grow justify-between gap-1">
                              <div>
                                {/* Product Name */}
                                <div
                                  className="text-xs font-bold text-slate-900 leading-tight"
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
                                <div className="text-[10px] text-slate-400 font-semibold truncate mt-0.5 h-4">
                                  {product.name_te && product.name_te.trim() ? capitalizeName(product.name_te.trim()) : ' '}
                                </div>
                              </div>

                              {/* Price and Add action */}
                              <div className="flex items-center justify-between pt-1 mt-auto gap-1">
                                <div>
                                  <div className="text-[11px] sm:text-xs font-bold text-blue-600">
                                    ₹{price}
                                  </div>
                                </div>

                                {/* Quick Add button or picker */}
                                <div className="relative flex items-center justify-end h-[44px]">
                                  {quantityInCart > 0 ? (
                                    <div className="flex items-center bg-emerald-600 text-white rounded-lg p-0.5 shadow-sm transition-all duration-300 transform scale-100 h-[44px] justify-between w-[92px]">
                                      <button
                                        onClick={() => handleDecrement(selectedVariant.id, quantityInCart)}
                                        className="w-9 h-9 flex items-center justify-center font-extrabold text-white hover:bg-emerald-700 rounded-md transition active:scale-90 cursor-pointer"
                                        style={{ minWidth: '28px', minHeight: '28px' }}
                                      >
                                        −
                                      </button>
                                      <span className="px-1 text-xs font-bold min-w-[12px] text-center select-none">{quantityInCart}</span>
                                      <button
                                        onClick={() => handleIncrement(selectedVariant.id, quantityInCart)}
                                        className="w-9 h-9 flex items-center justify-center font-extrabold text-white hover:bg-emerald-700 rounded-md transition active:scale-90 cursor-pointer"
                                        style={{ minWidth: '28px', minHeight: '28px' }}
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
                                    className="w-full rounded-md border border-slate-200 bg-white px-1 py-0.5 text-[9px] focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium text-slate-700 cursor-pointer"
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
                  </section>
                );
              })
            )}
          </div>
        </div>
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
              <span>{translations.viewCart}</span>
              <span className="text-emerald-200 opacity-60">•</span>
              <span>
                {cartCount} {cartCount === 1 ? translations.itemCountSingular : translations.itemsCount}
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

export default Home;