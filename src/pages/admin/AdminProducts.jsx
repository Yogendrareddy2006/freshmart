import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase.js';
import toast from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext.jsx';

const AdminProducts = () => {
  const { language, setLanguage, translations } = useLanguage();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [translating, setTranslating] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  
  // Search and Category Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');

  // Memoized product counts per category
  const categoryCounts = useMemo(() => {
    const counts = {};
    products.forEach((product) => {
      if (product.category_id) {
        counts[product.category_id] = (counts[product.category_id] || 0) + 1;
      }
    });
    return counts;
  }, [products]);

  // Combined search and category filtering
  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      // 1. Category Filter
      if (selectedCategoryId !== 'all' && product.category_id !== selectedCategoryId) {
        return false;
      }

      // 2. Search Query Filter
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase().trim();
        const matchEn = product.name_en?.toLowerCase().includes(q);
        const matchTe = product.name_te?.toLowerCase().includes(q);
        const matchTeScript = product.name_te_script?.toLowerCase().includes(q);
        const matchHi = product.name_hi?.toLowerCase().includes(q);

        if (!matchEn && !matchTe && !matchTeScript && !matchHi) {
          return false;
        }
      }

      return true;
    });
  }, [products, selectedCategoryId, searchQuery]);
  
  // Product Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    name_en: '',
    name_te: '',
    name_te_script: '',
    name_hi: '',
    category_id: '',
    type: 'packaged',
    status: 'in_stock',
    image_url: ''
  });

  const compressImage = (file) => {
    return new Promise((resolve) => {
      if (file.size <= 500 * 1024) {
        resolve(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          const maxDimension = 1200;
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (blob) {
                const compressedFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".jpg", {
                  type: 'image/jpeg',
                  lastModified: Date.now()
                });
                resolve(compressedFile);
              } else {
                resolve(file);
              }
            },
            'image/jpeg',
            0.8
          );
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const processedFile = await compressImage(file);
      
      const { data, error } = await supabase.storage
        .from('store-assets')
        .upload(`products/${Date.now()}-${processedFile.name}`, processedFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from('store-assets')
        .getPublicUrl(data.path);

      setFormData(prev => ({ ...prev, image_url: urlData.publicUrl }));
      toast.success(language === 'te' ? 'చిత్రం విజయవంతంగా అప్‌లోడ్ చేయబడింది!' : language === 'hi' ? 'छवि सफलतापूर्वक अपलोड की गई!' : 'Image uploaded and applied successfully!');
    } catch (err) {
      console.error('Image upload failed:', err);
      toast.error('Failed to upload image: ' + err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  // Variant Form State (per product inline)
  const [addingVariantProductId, setAddingVariantProductId] = useState(null);
  const [variantFormData, setVariantFormData] = useState({
    label: '',
    price: '',
    unit: '',
    min_qty: 1,
    step_size: 1
  });

  const navigate = useNavigate();


  const fetchData = async () => {
    // 1. Verify session
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      navigate('/admin');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetch categories
      const { data: catData, error: catError } = await supabase
        .from('categories')
        .select('*')
        .order('name_en');
      if (catError) throw catError;
      setCategories(catData || []);

      // Fetch products and their variants
      const { data: prodData, error: prodError } = await supabase
        .from('products')
        .select(`
          *,
          variants (*)
        `)
        .order('created_at', { ascending: false });
      if (prodError) throw prodError;
      setProducts(prodData || []);

    } catch (err) {
      console.error('Fetch products error:', err);
      setError(err.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  };

  /* eslint-disable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */
  useEffect(() => {
    fetchData();
  }, []);
  /* eslint-enable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */

  const handleAutoTranslate = async () => {
    const productName = formData.name_en.trim();
    if (!productName) return;

    setTranslating(true);
    try {
      // Translate to Telugu
      const teResponse = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(productName)}&langpair=en|te`)
      const teData = await teResponse.json()
      const teluguText = teData.responseData.translatedText

      // Translate to Hindi  
      const hiResponse = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(productName)}&langpair=en|hi`)
      const hiData = await hiResponse.json()
      const hindiText = hiData.responseData.translatedText

      setFormData(prev => ({
        ...prev,
        name_te_script: teluguText || '',
        name_hi: hindiText || ''
      }));
      toast.success(translations.admin_prod_modal_toast_translate_success || 'Auto-translated successfully!');
    } catch (err) {
      console.error('Translation error:', err);
      toast.error((translations.admin_prod_modal_toast_translate_failed || 'Translation failed: ') + err.message);
    } finally {
      setTranslating(false);
    }
  };

  // Open modal to add product
  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setFormData({
      name_en: '',
      name_te: '',
      name_te_script: '',
      name_hi: '',
      category_id: categories[0]?.id || '',
      type: 'packaged',
      status: 'in_stock',
      image_url: ''
    });
    setIsModalOpen(true);
  };

  // Open modal to edit product
  const handleOpenEditModal = (product) => {
    setEditingProduct(product);
    setFormData({
      name_en: product.name_en || '',
      name_te: product.name_te || '',
      name_te_script: product.name_te_script || '',
      name_hi: product.name_hi || '',
      category_id: product.category_id || '',
      type: product.type || 'packaged',
      status: product.status || 'in_stock',
      image_url: product.image_url || ''
    });
    setIsModalOpen(true);
  };

  // Save or update product
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      const payload = {
        name_en: formData.name_en,
        name_te: formData.name_te || null,
        name_te_script: formData.name_te_script || null,
        name_hi: formData.name_hi || null,
        category_id: formData.category_id || null,
        type: formData.type,
        status: formData.status,
        image_url: formData.image_url || null
      };

      if (editingProduct) {
        // Update product
        const { error: updateError } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id);
        if (updateError) throw updateError;
        toast.success(translations.admin_prod_modal_toast_update_success || 'Product updated successfully!');
      } else {
        // Insert product
        const { error: insertError } = await supabase
          .from('products')
          .insert(payload);
        if (insertError) throw insertError;
        toast.success(translations.admin_prod_modal_toast_save_success || 'Product created successfully!');
      }

      setIsModalOpen(false);
      fetchData(); // Refresh list
    } catch (err) {
      console.error('Failed to save product:', err);
      toast.error('Failed to save product: ' + err.message);
    }
  };

  const executeDeleteProduct = async (productId) => {
    try {
      setError(null);
      
      // Delete variants first to satisfy relational constraint
      const { error: varError } = await supabase
        .from('variants')
        .delete()
        .eq('product_id', productId);
      if (varError) throw varError;

      // Delete product
      const { error: prodError } = await supabase
        .from('products')
        .delete()
        .eq('id', productId);
      if (prodError) throw prodError;

      toast.success(translations.admin_prod_modal_toast_delete_success || 'Product and all its variants deleted successfully!');
      fetchData(); // Refresh list
    } catch (err) {
      console.error('Failed to delete product:', err);
      toast.error('Failed to delete product: ' + err.message);
    }
  };

  // Delete product and all its variants
  const handleDeleteProduct = (productId) => {
    toast((t) => (
      <div className="flex flex-col gap-2 p-1">
        <p className="font-semibold text-slate-800 text-sm">{translations.admin_prod_confirm_delete || 'Are you sure you want to delete this product and all its variants?'}</p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={async () => {
              toast.dismiss(t.id);
              await executeDeleteProduct(productId);
            }}
            className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700 transition"
          >
            {translations.admin_prod_delete_yes || 'Yes, Delete'}
          </button>
          <button
            onClick={() => toast.dismiss(t.id)}
            className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"
          >
            {translations.admin_prod_delete_cancel || 'Cancel'}
          </button>
        </div>
      </div>
    ), { duration: 5000 });
  };

  // Save new variant
  const handleSaveVariant = async (e, productId) => {
    e.preventDefault();
    try {
      const priceVal = parseFloat(variantFormData.price);
      if (isNaN(priceVal) || priceVal < 0) {
        toast.error(translations.admin_variant_toast_price_error || 'Please enter a valid price');
        return;
      }

      const payload = {
        product_id: productId,
        label: variantFormData.label,
        price: priceVal,
        unit: variantFormData.unit || null,
        min_qty: Number(variantFormData.min_qty || 1),
        step_size: Number(variantFormData.step_size || 1)
      };

      const { error: varError } = await supabase
        .from('variants')
        .insert(payload);
      if (varError) throw varError;

      // Reset variant form
      setAddingVariantProductId(null);
      setVariantFormData({
        label: '',
        price: '',
        unit: '',
        min_qty: 1,
        step_size: 1
      });

      toast.success(translations.admin_variant_toast_added || 'Variant added successfully!');
      fetchData(); // Refresh list
    } catch (err) {
      console.error('Failed to add variant:', err);
      toast.error('Failed to add variant: ' + err.message);
    }
  };

  const executeDeleteVariant = async (variantId) => {
    try {
      const { error: deleteError } = await supabase
        .from('variants')
        .delete()
        .eq('id', variantId);
      if (deleteError) throw deleteError;

      toast.success(translations.admin_variant_toast_deleted || 'Variant deleted successfully!');
      fetchData(); // Refresh list
    } catch (err) {
      console.error('Failed to delete variant:', err);
      toast.error('Failed to delete variant: ' + err.message);
    }
  };

  // Delete variant
  const handleDeleteVariant = (variantId) => {
    toast((t) => (
      <div className="flex flex-col gap-2 p-1">
        <p className="font-semibold text-slate-800 text-sm">{translations.admin_variant_confirm_delete || 'Delete this variant?'}</p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={async () => {
              toast.dismiss(t.id);
              await executeDeleteVariant(variantId);
            }}
            className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700 transition"
          >
            {translations.admin_variant_delete_yes || 'Delete'}
          </button>
          <button
            onClick={() => toast.dismiss(t.id)}
            className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    ), { duration: 5000 });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/admin');
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'in_stock':
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case 'out_of_stock':
        return 'bg-rose-50 text-rose-700 ring-rose-600/20';
      case 'hidden':
        return 'bg-slate-100 text-slate-600 ring-slate-500/20';
      default:
        return 'bg-slate-50 text-slate-500 ring-slate-400/10';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* Top Navbar */}
      <nav className="bg-slate-900 text-white shadow-md sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-8">
              <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-sky-400 to-emerald-400 bg-clip-text text-transparent">
                {translations.admin_title || 'FreshMart Admin'}
              </span>
              <div className="hidden md:flex gap-4">
                <Link to="/admin/dashboard" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition">{translations.admin_nav_dashboard || 'Dashboard'}
                </Link>
                <Link to="/admin/dashboard?tab=categories" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition">{translations.admin_nav_categories || 'Categories'}
                </Link>
                <Link to="/admin/orders" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition">{translations.admin_nav_orders || 'Orders'}
                </Link>
                <Link to="/admin/products" className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white transition">{translations.admin_nav_products || 'Products'}
                </Link>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Language Switcher */}
              <div className="flex gap-1 items-center shrink-0">
                {['en', 'te', 'hi'].map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition cursor-pointer flex items-center justify-center ${
                      language === lang
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                    style={{ minHeight: '32px' }}
                  >
                    <span>{lang === 'en' ? '🇺🇸 EN' : lang === 'te' ? '🇮🇳 తె' : '🇮🇳 హి'}</span>
                  </button>
                ))}
              </div>

              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-rose-900/40 border border-slate-700 hover:border-rose-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:text-rose-200 transition duration-200"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                </svg>
                {translations.admin_nav_sign_out || 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{translations.admin_prod_title || 'Products Management'}</h1>
            <p className="text-xs text-slate-500 mt-0.5">{translations.admin_prod_subtitle}</p>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="self-start sm:self-center inline-flex items-center gap-1.5 bg-slate-900 hover:bg-sky-600 text-white font-semibold py-2 px-4 rounded-xl shadow hover:shadow-md transition duration-200 text-xs active:scale-[0.98]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            {translations.admin_prod_btn_add || 'Add New Product'}
          </button>
        </div>

        {error && (
          <div className="mb-8 rounded-2xl bg-rose-50 border border-rose-200 p-4 text-rose-700 flex items-start gap-3 shadow-sm">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5 flex-shrink-0 mt-0.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <div>
              <h3 className="font-semibold text-rose-800">{translations.admin_error_loading || 'Error Loading Data'}</h3>
              <p className="text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center p-24 bg-white rounded-3xl border border-slate-200 shadow-sm">
            <div className="relative w-12 h-12">
              <div className="w-12 h-12 rounded-full border-4 border-sky-200 animate-pulse"></div>
              <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-4 border-t-sky-600 animate-spin"></div>
            </div>
            <p className="text-slate-500 font-medium mt-4">{translations.admin_prod_loading_catalog || 'Loading products and categories...'}</p>
          </div>
        ) : (
          <>
            {/* Search and Filters Section */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm space-y-4">
              {/* Search Bar */}
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4 text-slate-400">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.602 10.602z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:bg-white text-sm transition"
                  placeholder={translations.search || 'Search products by name...'}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Category Filter Tabs (Horizontally Scrollable Chips) */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">
                  {translations.categories || 'Categories'}
                </span>
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
                  {/* All Chip */}
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId('all')}
                    className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer select-none border ${
                      selectedCategoryId === 'all'
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-slate-100 text-slate-600 border-transparent hover:bg-slate-200'
                    }`}
                  >
                    {language === 'te' ? 'అన్ని ఉత్పత్తులు' : language === 'hi' ? 'सभी उत्पाद' : 'All Products'} — {products.length}
                  </button>
                  
                  {/* Dynamic Category Chips */}
                  {categories.map((cat) => {
                    const count = categoryCounts[cat.id] || 0;
                    const localizedName = language === 'te' ? cat.name_te || cat.name_en : language === 'hi' ? cat.name_hi || cat.name_en : cat.name_en;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer select-none border ${
                          selectedCategoryId === cat.id
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-slate-100 text-slate-600 border-transparent hover:bg-slate-200'
                        }`}
                      >
                        {localizedName} — {count}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredProducts.length === 0 ? (
                <div className="col-span-full bg-white rounded-3xl border border-slate-200 p-16 text-center shadow-sm">
                  <span className="text-4xl">{products.length === 0 ? '🍎' : '🔍'}</span>
                  <h3 className="font-bold text-slate-800 mt-4 text-base">
                    {products.length === 0 
                      ? (translations.admin_prod_empty_catalog || 'Catalog is empty')
                      : (translations.noProductsFound || 'No products found')}
                  </h3>
                  <p className="text-slate-500 text-sm mt-1">
                    {products.length === 0 
                      ? (translations.admin_prod_empty_catalog_sub || 'Add products to get started showing items in the store.')
                      : (translations.admin_prod_no_match_sub || 'Try adjusting your search keywords or choosing another category.')}
                  </p>
                </div>
              ) : (
                filteredProducts.map((product) => {
              const matchedCategory = categories.find(c => c.id === product.category_id);
              
              return (
                <div key={product.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition duration-200 flex flex-col">
                  {/* Product Header / Image Placeholder */}
                  <div className="h-22 bg-slate-100 flex items-center justify-between px-4 border-b border-slate-100 relative">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name_en} className="absolute inset-0 w-full h-full object-cover opacity-20" />
                    ) : null}
                    <div className="z-10 min-w-0">
                      <span className="inline-flex items-center rounded px-1.5 py-0 text-[10px] font-semibold ring-1 ring-inset capitalize bg-slate-200/80 text-slate-800 ring-slate-500/20 mb-1">
                        {product.type}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 truncate" title={product.name_en}>{product.name_en}</h3>
                      <p className="text-[10px] text-slate-500 font-semibold truncate">{matchedCategory?.name_en || translations.admin_prod_no_category || 'No Category'}</p>
                    </div>
                    
                    <span className={`z-10 inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset capitalize shadow-sm ${getStatusBadgeClass(product.status)}`}>
                      {product.status.replace('_', ' ')}
                    </span>
                  </div>

                  {/* Body Content / Translations */}
                  <div className="p-3 flex-1 flex flex-col gap-3">
                    {/* Language Translations info */}
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] border-b border-slate-100 pb-2">
                      <div>
                        <span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_telugu_translit || 'Telugu Translit.'}</span>
                        <span className="text-slate-700 font-semibold truncate block" title={product.name_te || '—'}>{product.name_te || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_telugu_script || 'Telugu Script'}</span>
                        <span className="text-slate-700 font-semibold truncate block" title={product.name_te_script || '—'}>{product.name_te_script || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_hindi || 'Hindi'}</span>
                        <span className="text-slate-700 font-semibold truncate block" title={product.name_hi || '—'}>{product.name_hi || '—'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_image_url || 'Image URL'}</span>
                        <span className="text-slate-700 font-semibold truncate block" title={product.image_url || 'None'}>
                          {product.image_url ? (translations.admin_prod_val_yes || 'Yes') : (translations.admin_prod_val_none || 'None')}
                        </span>
                      </div>
                    </div>

                    {/* Variants Section */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">{translations.admin_variant_title || 'Variants'}</h4>
                        <button
                          onClick={() => setAddingVariantProductId(product.id)}
                          className="text-[11px] font-bold text-sky-600 hover:text-sky-700 transition"
                        >
                          {translations.admin_variant_btn_add || '+ Add Variant'}
                        </button>
                      </div>

                      {/* Add Variant Form (inline popup) */}
                      {addingVariantProductId === product.id && (
                        <form
                          onSubmit={(e) => handleSaveVariant(e, product.id)}
                          className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 mb-2 space-y-1.5 text-[10px]"
                        >
                          <div className="font-semibold text-slate-800">{translations.admin_variant_form_title || 'New Variant details:'}</div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <div>
                              <label className="block text-slate-400 mb-0.5">{translations.admin_variant_lbl_label || 'Label'}</label>
                              <input
                                type="text"
                                required
                                value={variantFormData.label}
                                onChange={(e) => setVariantFormData({ ...variantFormData, label: e.target.value })}
                                className="w-full rounded-md border border-slate-200 bg-white p-1 text-slate-900 focus:outline-none"
                                placeholder={translations.admin_variant_lbl_label_placeholder || '1kg'}
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 mb-0.5">{translations.admin_variant_lbl_price || 'Price (₹)'}</label>
                              <input
                                type="number"
                                step="0.01"
                                required
                                value={variantFormData.price}
                                onChange={(e) => setVariantFormData({ ...variantFormData, price: e.target.value })}
                                className="w-full rounded-md border border-slate-200 bg-white p-1 text-slate-900 focus:outline-none"
                                placeholder={translations.admin_variant_lbl_price_placeholder || '150'}
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 mb-0.5">{translations.admin_variant_lbl_unit || 'Unit'}</label>
                              <input
                                type="text"
                                value={variantFormData.unit}
                                onChange={(e) => setVariantFormData({ ...variantFormData, unit: e.target.value })}
                                className="w-full rounded-md border border-slate-200 bg-white p-1 text-slate-900 focus:outline-none"
                                placeholder={translations.admin_variant_lbl_unit_placeholder || 'kg'}
                              />
                            </div>
                          </div>
                          
                          <div className="flex justify-end gap-1.5 pt-1 border-t border-slate-200">
                            <button
                              type="button"
                              onClick={() => setAddingVariantProductId(null)}
                              className="px-2 py-0.5 rounded bg-slate-200 text-slate-600 hover:bg-slate-300 font-medium"
                            >
                              {translations.admin_variant_btn_cancel || 'Cancel'}
                            </button>
                            <button
                              type="submit"
                              className="px-2 py-0.5 rounded bg-slate-900 text-white hover:bg-sky-600 font-medium"
                            >
                              {translations.admin_variant_btn_save || 'Save'}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Variants list */}
                      {product.variants && product.variants.length > 0 ? (
                        <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                          {product.variants.map((v) => (
                            <div key={v.id} className="flex items-center justify-between bg-slate-50 border border-slate-100 rounded-lg px-2 py-1 text-[11px]">
                              <div>
                                <span className="font-semibold text-slate-800">{v.label}</span>
                                {v.unit ? <span className="text-slate-400 ml-0.5">({v.unit})</span> : null}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-900">₹{v.price}</span>
                                <button
                                  onClick={() => handleDeleteVariant(v.id)}
                                  className="text-slate-400 hover:text-rose-600 transition"
                                  title="Delete variant"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-3 h-3">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic bg-slate-50 rounded-lg p-2.5 text-center border border-slate-100">
                          {translations.admin_variant_no_variants || 'No variants defined yet. Add one.'}
                        </div>
                      )}
                    </div>

                    {/* Footer / Product Actions */}
                    <div className="flex gap-1.5 pt-2 border-t border-slate-100 mt-auto">
                      <button
                        onClick={() => handleOpenEditModal(product)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 transition duration-150"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-3 h-3">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                        </svg>
                        {translations.admin_prod_btn_edit_info || 'Edit Info'}
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(product.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-100 bg-rose-50/50 hover:bg-rose-50 py-1.5 px-2 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:border-rose-200 transition duration-150"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-3 h-3">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                        </svg>
                        {translations.admin_prod_btn_delete || 'Delete'}
                      </button>
                    </div>
                  </div>
                </div>
              );
              })
            )}
          </div>
        </>
      )}
      </main>

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[92vh] shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col">
            {/* Modal Header */}
            <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between flex-shrink-0">
              <h2 className="text-sm font-bold">
                {editingProduct ? (translations.admin_prod_modal_title_edit || 'Edit Product Details') : (translations.admin_prod_modal_title_add || 'Add New Product')}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white transition"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveProduct} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
                <div className="grid grid-cols-2 gap-3">
                  {/* English name */}
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_en || 'Product Name (English) *'}</label>
                    <input
                      type="text"
                      required
                      value={formData.name_en}
                      onChange={(e) => setFormData({ ...formData, name_en: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                      placeholder={translations.admin_prod_modal_name_en_placeholder || 'e.g. Red Apple'}
                    />
                  </div>

                  {formData.name_en.trim() && (
                    <div className="col-span-2 flex justify-end">
                      <button
                        type="button"
                        onClick={handleAutoTranslate}
                        disabled={translating}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-sky-700 transition duration-150 active:scale-[0.98] disabled:opacity-50 animate-in fade-in slide-in-from-top-1 duration-200 shadow-sm hover:shadow"
                      >
                        {translating ? (
                          <>
                            <svg className="animate-spin h-3.5 w-3.5 text-sky-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <span>{translations.admin_prod_modal_translating || 'Translating...'}</span>
                          </>
                        ) : (
                          <>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-3.5 h-3.5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 006-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138A14.25 14.25 0 0010.5 9.75M3 11.25a22.378 22.378 0 015.65-1.898" />
                            </svg>
                            <span>{translations.admin_prod_modal_auto_translate || 'Auto Translate'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Telugu transliteration */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_te_translit || 'Telugu Transliteration'}</label>
                    <input
                      type="text"
                      value={formData.name_te}
                      onChange={(e) => setFormData({ ...formData, name_te: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                      placeholder={translations.admin_prod_modal_name_te_translit_placeholder || 'Ex: Pallilu, Kandi Pappu'}
                    />
                  </div>

                  {/* Telugu script */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_te_script || 'Telugu Script'}</label>
                    <input
                      type="text"
                      value={formData.name_te_script}
                      onChange={(e) => setFormData({ ...formData, name_te_script: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                      placeholder={translations.admin_prod_modal_name_te_script_placeholder || 'e.g. ఆపిల్'}
                    />
                  </div>

                  {/* Hindi translation */}
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_hi || 'Hindi Name'}</label>
                    <input
                      type="text"
                      value={formData.name_hi}
                      onChange={(e) => setFormData({ ...formData, name_hi: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                      placeholder={translations.admin_prod_modal_name_hi_placeholder || 'e.g. सेब'}
                    />
                  </div>

                  {/* Category Selection */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_category || 'Category *'}</label>
                    <select
                      required
                      value={formData.category_id}
                      onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700 focus:bg-white transition"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name_en}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Product Type (packaged/loose) */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_type || 'Type *'}</label>
                    <select
                      required
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-700 focus:bg-white transition"
                    >
                      <option value="packaged">{translations.admin_prod_modal_type_packaged || 'Packaged'}</option>
                      <option value="loose">{translations.admin_prod_modal_type_loose || 'Loose'}</option>
                    </select>
                  </div>

                  {/* Product Image */}
                  <div className="col-span-2 space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">{translations.admin_prod_modal_image || 'Product Image'}</label>
                    
                    {/* Preview container */}
                    {formData.image_url && (
                      <div className="relative w-full h-28 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center group shadow-inner">
                        <img 
                          src={formData.image_url} 
                          alt="Product Preview" 
                          className="w-full h-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, image_url: '' }))}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-rose-500 text-white opacity-0 group-hover:opacity-100 transition shadow hover:bg-rose-600 active:scale-95"
                          title="Remove Image"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    )}

                    {/* Upload Button */}
                    <div className="flex items-center gap-3">
                      <label className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-3 cursor-pointer transition ${
                        uploadingImage ? 'border-sky-300 bg-sky-50/50' : 'border-slate-300 hover:border-sky-500 hover:bg-slate-50'
                      }`}>
                        {uploadingImage ? (
                          <div className="flex flex-col items-center gap-1.5 py-1">
                            <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky-600 border-t-transparent"></span>
                            <span className="text-[10px] font-semibold text-sky-700">{translations.admin_prod_modal_uploading_compressing || 'Uploading and compressing...'}</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center text-center">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-6 h-6 text-slate-400 mb-0.5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
                            </svg>
                            <span className="text-xs font-semibold text-slate-700">{translations.admin_prod_modal_click_upload || 'Click to upload image'}</span>
                            <span className="text-[10px] text-slate-500">{translations.admin_prod_modal_upload_formats || 'PNG, JPG, GIF (Compressed if > 500KB)'}</span>
                          </div>
                        )}
                        <input 
                          type="file" 
                          accept="image/*" 
                          className="sr-only" 
                          onChange={handleImageFileChange}
                          disabled={uploadingImage}
                        />
                      </label>
                    </div>

                    {/* Or Paste URL Option */}
                    <div className="pt-0.5">
                      <details className="group">
                        <summary className="text-[10px] font-semibold text-sky-600 hover:text-sky-700 cursor-pointer list-none flex items-center gap-1 select-none">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-2.5 h-2.5 transition-transform group-open:rotate-90">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                          </svg>
                          {translations.admin_prod_modal_or_paste_url || 'Or paste URL instead'}
                        </summary>
                        <div className="mt-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                          <input
                            type="text"
                            value={formData.image_url || ''}
                            onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                            placeholder={translations.admin_prod_modal_paste_url_placeholder || 'Paste external image URL here (e.g. https://example.com/image.jpg)'}
                          />
                        </div>
                      </details>
                    </div>
                  </div>

                  {/* Product Status (in_stock/out_of_stock/hidden) */}
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_status || 'Status *'}</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {['in_stock', 'out_of_stock', 'hidden'].map((statusOption) => (
                        <label
                          key={statusOption}
                          className={`flex items-center justify-center gap-1.5 cursor-pointer rounded-lg border p-1.5 text-[10px] font-semibold capitalize transition ${
                            formData.status === statusOption
                              ? 'border-sky-500 bg-sky-50 text-sky-700'
                              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                          }`}
                        >
                          <input
                            type="radio"
                            name="product_status"
                            value={statusOption}
                            checked={formData.status === statusOption}
                            onChange={() => setFormData({ ...formData, status: statusOption })}
                            className="sr-only"
                          />
                          {statusOption === 'in_stock'
                            ? (translations.admin_prod_modal_status_in_stock || 'In Stock')
                            : statusOption === 'out_of_stock'
                            ? (translations.admin_prod_modal_status_out_of_stock || 'Out of Stock')
                            : (translations.admin_prod_modal_status_hidden || 'Hidden')}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex gap-2 px-4 py-3 border-t border-slate-100 justify-end bg-white flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white py-1.5 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  {translations.admin_prod_modal_btn_cancel || 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 hover:bg-sky-600 py-1.5 px-4 text-xs font-semibold text-white transition shadow-sm hover:shadow"
                >
                  {translations.admin_prod_modal_btn_save || 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminProducts;
