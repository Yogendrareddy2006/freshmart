import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase.js';
import { createClient } from '@supabase/supabase-js';
import toast from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext.jsx';

const supabaseAdmin = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_SERVICE_KEY
);

const AdminDashboard = () => {
  const { language, setLanguage, translations } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [partners, setPartners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryFormData, setCategoryFormData] = useState({
    name_en: '',
    name_te: '',
    name_hi: ''
  });
  const [categoryTranslating, setCategoryTranslating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [partnerFormData, setPartnerFormData] = useState({
    name: '',
    phone: '',
    email: '',
    password: ''
  });
  const [partnerSubmitting, setPartnerSubmitting] = useState(false);
  const [deliveryCharge, setDeliveryCharge] = useState(50);
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [analytics, setAnalytics] = useState({
    todayRevenue: 0,
    monthRevenue: 0,
    todayOrders: 0,
    pendingOrders: 0,
    deliveredOrders: 0
  });
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const navigate = useNavigate();

  const fetchAnalytics = async () => {
    try {
      setAnalyticsLoading(true);
      const now = new Date();
      
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

      const [
        todayRevRes,
        monthRevRes,
        todayOrdersRes,
        pendingOrdersRes,
        deliveredOrdersRes
      ] = await Promise.all([
        supabase
          .from('orders')
          .select('total, total_amount')
          .eq('status', 'delivered')
          .gte('created_at', startOfToday.toISOString())
          .lte('created_at', endOfToday.toISOString()),
        supabase
          .from('orders')
          .select('total, total_amount')
          .eq('status', 'delivered')
          .gte('created_at', startOfMonth.toISOString())
          .lte('created_at', endOfMonth.toISOString()),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', startOfToday.toISOString())
          .lte('created_at', endOfToday.toISOString()),
        supabase
          .from('orders')
          .select('status'),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'delivered')
      ]);

      if (todayRevRes.error) throw todayRevRes.error;
      if (monthRevRes.error) throw monthRevRes.error;
      if (todayOrdersRes.error) throw todayOrdersRes.error;
      if (pendingOrdersRes.error) throw pendingOrdersRes.error;
      if (deliveredOrdersRes.error) throw deliveredOrdersRes.error;

      const getSum = (data) => (data || []).reduce((sum, o) => {
        const amt = o.total !== undefined && o.total !== null && o.total !== 0 ? o.total : (o.total_amount || 0);
        return sum + Number(amt);
      }, 0);

      const pendingStatuses = ['pending', 'placed', 'confirmed', 'packed', 'out_for_delivery'];
      const pendingCount = (pendingOrdersRes.data || []).filter(o => 
        o.status && pendingStatuses.includes(o.status.toLowerCase())
      ).length;

      console.log('Pending orders count matching criteria (case-insensitive):', pendingCount);
      console.log('All orders status list:', pendingOrdersRes.data);

      setAnalytics({
        todayRevenue: getSum(todayRevRes.data),
        monthRevenue: getSum(monthRevRes.data),
        todayOrders: todayOrdersRes.count || 0,
        pendingOrders: pendingCount,
        deliveredOrders: deliveredOrdersRes.count || 0
      });
      setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' ' + new Date().toLocaleDateString());
    } catch (err) {
      console.error('Fetch analytics error:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const fetchDashboardData = async () => {
    // 1. Verify session
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      navigate('/admin');
      return;
    }

    fetchAnalytics();

    try {
      setLoading(true);
      setError(null);

      // 2. Fetch orders, joined with customers and items -> variants -> products
      const { data: ordersData, error: fetchError } = await supabase
        .from('orders')
        .select(`
          *,
          customers (
            id,
            name,
            phone
          ),
          order_items (
            id,
            quantity,
            price,
            variants (
              id,
              label,
              products (
                id,
                name_en,
                name_te,
                name_hi
              )
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setOrders(ordersData || []);

      // 3. Fetch delivery partners
      const { data: partnersData, error: partnersError } = await supabase
        .from('delivery_partners')
        .select('*')
        .order('name');

      if (partnersError) throw partnersError;
      setPartners(partnersData || []);

      // Fetch categories
      const { data: catData, error: catError } = await supabase
        .from('categories')
        .select('*')
        .order('name_en');
      if (catError) throw catError;
      setCategories(catData || []);

      // 4. Fetch store settings
      try {
        const { data: settingsData } = await supabase
          .from('store_settings')
          .select('*')
          .eq('id', '75e8459c-a9d9-4723-bb41-286d8afcd3e7')
          .maybeSingle();

        if (settingsData) {
          setDeliveryCharge(settingsData.delivery_charge);
          setFreeDeliveryAbove(settingsData.free_delivery_above !== null ? settingsData.free_delivery_above : '');
        }
      } catch (e) {
        console.warn('store_settings table might not exist yet:', e);
      }
    } catch (err) {
      console.error('Fetch dashboard data error:', err);
      setError(err.message || 'Failed to fetch dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [window.location.search]);

  /* eslint-disable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */
  useEffect(() => {
    fetchDashboardData();
  }, []);
  /* eslint-enable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const { error: updateError } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);

      if (updateError) throw updateError;

      // Update state locally
      setOrders(prev =>
        prev.map(o => (o.id === orderId ? { ...o, status: newStatus } : o))
      );
      toast.success(`Order status updated to ${newStatus.replace('_', ' ')} successfully!`);
      fetchAnalytics();
    } catch (err) {
      console.error('Failed to update status:', err);
      toast.error('Failed to update order status: ' + err.message);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/admin');
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsSaving(true);
    try {
      const { error: saveError } = await supabase
        .from('store_settings')
        .update({ 
          delivery_charge: Number(deliveryCharge),
          free_delivery_above: freeDeliveryAbove ? Number(freeDeliveryAbove) : null,
          updated_at: new Date().toISOString()
        })
        .eq('id', '75e8459c-a9d9-4723-bb41-286d8afcd3e7');

      if (saveError) throw saveError;
      toast.success(translations.admin_settings_toast_saved || 'Store settings saved successfully!');
    } catch (err) {
      console.error('Save settings error:', err);
      toast.error('Failed to save settings: ' + err.message);
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleAddPartner = async (e) => {
    e.preventDefault();

    const isValidIndianPhone = (phone) => {
      const cleaned = phone.replace(/\D/g, ''); // remove non-digits
      return /^[6-9]\d{9}$/.test(cleaned);
    };

    if (!isValidIndianPhone(partnerFormData.phone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number');
      return;
    }

    setPartnerSubmitting(true);
    setError(null);
    try {
      const { name, phone, email, password } = partnerFormData;
      
      // 1. Create auth user
      const { data: signUpData, error: signUpError } = await supabaseAdmin.auth.admin.createUser({
        email: email,
        password: password,
        email_confirm: true
      });
      if (signUpError) throw signUpError;
      if (!signUpData || !signUpData.user) throw new Error('Failed to create auth user.');

      const userId = signUpData.user.id;

      // 2. Insert into delivery_partners
      const { error: insertError } = await supabase
        .from('delivery_partners')
        .insert({
          id: userId,
          name,
          phone,
          email,
          active: true
        });
      if (insertError) throw insertError;

      // Reset form & close modal
      setPartnerFormData({ name: '', phone: '', email: '', password: '' });
      setIsPartnerModalOpen(false);
      toast.success(translations.admin_partner_toast_created || 'Delivery partner created successfully!');
      
      // Refresh data
      fetchDashboardData();
    } catch (err) {
      console.error('Add partner error:', err);
      toast.error('Failed to add delivery partner: ' + err.message);
    } finally {
      setPartnerSubmitting(false);
    }
  };

  const togglePartnerStatus = async (partnerId, currentActiveStatus) => {
    try {
      setError(null);
      const newActiveStatus = !currentActiveStatus;
      
      const { error: updateError } = await supabase
        .from('delivery_partners')
        .update({ active: newActiveStatus })
        .eq('id', partnerId);

      if (updateError) throw updateError;

      // Update state locally
      setPartners(prev =>
        prev.map(p => (p.id === partnerId ? { ...p, active: newActiveStatus } : p))
      );
      
      toast.success(newActiveStatus ? (translations.admin_partner_toast_activated || 'Partner activated successfully!') : (translations.admin_partner_toast_deactivated || 'Partner deactivated successfully!'));
    } catch (err) {
      console.error('Toggle partner active status error:', err);
      toast.error('Failed to update status: ' + err.message);
    }
  };

  const executeDeletePartner = async (partner) => {
    try {
      setError(null);
      const { error: dbError } = await supabase
        .from('delivery_partners')
        .delete()
        .eq('id', partner.id);

      if (dbError) throw dbError;

      try {
        await supabaseAdmin.auth.admin.deleteUser(partner.id);
      } catch {
        console.log('Auth user deletion failed, but partner removed from table');
      }

      toast.success(translations.admin_partner_toast_removed || 'Delivery partner removed successfully!');
      fetchDashboardData();
    } catch (err) {
      console.error('Delete partner failed:', err);
      toast.error('Failed to delete delivery partner: ' + err.message);
    }
  };

  const handleDeletePartner = (partner) => {
    toast((t) => (
      <div className="flex flex-col gap-2 p-1">
        <p className="font-semibold text-slate-800 text-sm">{translations.admin_partner_confirm_delete || 'Are you sure you want to remove this delivery partner?'}</p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={async () => {
              toast.dismiss(t.id);
              await executeDeletePartner(partner);
            }}
            className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700 transition"
          >
            {translations.admin_partner_confirm_yes || 'Yes, Remove'}
          </button>
          <button
            onClick={() => toast.dismiss(t.id)}
            className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"
          >
            {translations.admin_partner_confirm_cancel || 'Cancel'}
          </button>
        </div>
      </div>
    ), { duration: 5000 });
  };

  const handleCategoryAutoTranslate = async () => {
    const catName = categoryFormData.name_en.trim();
    if (!catName) {
      toast.error(translations.admin_category_modal_toast_translate_error || 'Please enter English Category Name first');
      return;
    }

    setCategoryTranslating(true);
    try {
      // Translate to Telugu
      const teResponse = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(catName)}&langpair=en|te`);
      const teData = await teResponse.json();
      const teluguText = teData.responseData.translatedText;

      // Translate to Hindi
      const hiResponse = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(catName)}&langpair=en|hi`);
      const hiData = await hiResponse.json();
      const hindiText = hiData.responseData.translatedText;

      setCategoryFormData(prev => ({
        ...prev,
        name_te: teluguText || '',
        name_hi: hindiText || ''
      }));
      toast.success(translations.admin_category_modal_toast_translate_success || 'Auto-translated successfully!');
    } catch (err) {
      console.error('Translation error:', err);
      toast.error((translations.admin_category_modal_toast_translate_failed || 'Translation failed: ') + err.message);
    } finally {
      setCategoryTranslating(false);
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      const payload = {
        name_en: categoryFormData.name_en.trim(),
        name_te: categoryFormData.name_te.trim() || null,
        name_hi: categoryFormData.name_hi.trim() || null
      };

      if (editingCategory) {
        const { error: updateError } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', editingCategory.id);
        if (updateError) throw updateError;
        toast.success(translations.admin_categories_toast_updated || 'Category updated successfully!');
      } else {
        const { error: insertError } = await supabase
          .from('categories')
          .insert(payload);
        if (insertError) throw insertError;
        toast.success(translations.admin_categories_toast_saved || 'Category created successfully!');
      }

      setIsCategoryModalOpen(false);
      fetchDashboardData();
    } catch (err) {
      console.error('Failed to save category:', err);
      toast.error('Failed to save category: ' + err.message);
    }
  };

  const handleOpenAddCategoryModal = () => {
    setEditingCategory(null);
    setCategoryFormData({
      name_en: '',
      name_te: '',
      name_hi: ''
    });
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategoryModal = (cat) => {
    setEditingCategory(cat);
    setCategoryFormData({
      name_en: cat.name_en || '',
      name_te: cat.name_te || '',
      name_hi: cat.name_hi || ''
    });
    setIsCategoryModalOpen(true);
  };

  const executeDeleteCategory = async (categoryId) => {
    try {
      const { error: deleteError } = await supabase
        .from('categories')
        .delete()
        .eq('id', categoryId);

      if (deleteError) throw deleteError;
      toast.success(translations.admin_categories_toast_deleted || 'Category deleted successfully!');
      fetchDashboardData();
    } catch (err) {
      console.error('Failed to delete category:', err);
      toast.error('Failed to delete category: ' + err.message);
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    try {
      setError(null);
      const { count, error: countError } = await supabase
        .from('products')
        .select('*', { count: 'exact', head: true })
        .eq('category_id', categoryId);

      if (countError) throw countError;

      if (count && count > 0) {
        toast.error((translations.admin_categories_delete_error_products || 'Cannot delete — {count} products use this category. Reassign them first.').replace('{count}', count));
        return;
      }

      toast((t) => (
        <div className="flex flex-col gap-2 p-1">
          <p className="font-semibold text-slate-800 text-sm">{translations.admin_categories_delete_confirm || 'Are you sure you want to delete this category?'}</p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={async () => {
                toast.dismiss(t.id);
                await executeDeleteCategory(categoryId);
              }}
              className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700 transition"
            >
              {translations.admin_categories_delete_yes || 'Yes, Delete'}
            </button>
            <button
              onClick={() => toast.dismiss(t.id)}
              className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"
            >
              {translations.admin_categories_delete_cancel || 'Cancel'}
            </button>
          </div>
        </div>
      ), { duration: 5000 });

    } catch (err) {
      console.error('Failed to check category products:', err);
      toast.error('Failed to delete category: ' + err.message);
    }
  };

  const getOrderStatusBadgeClass = (status) => {
    switch (status?.toLowerCase()) {
      case 'pending':
      case 'placed':
        return 'bg-amber-50 text-amber-700 ring-amber-600/20';
      case 'processing':
        return 'bg-sky-50 text-sky-700 ring-sky-600/20';
      case 'shipped':
        return 'bg-indigo-50 text-indigo-700 ring-indigo-600/20';
      case 'delivered':
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case 'cancelled':
        return 'bg-rose-50 text-rose-700 ring-rose-600/20';
      default:
        return 'bg-slate-50 text-slate-700 ring-slate-600/10';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* Top Navbar */}
      <nav className="bg-slate-900 text-white shadow-md sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex h-12 items-center justify-between">
            <div className="flex items-center gap-6">
              <span className="text-base font-black tracking-tight bg-gradient-to-r from-sky-400 to-emerald-400 bg-clip-text text-transparent">
                {translations.admin_title || 'FreshMart Admin'}
              </span>
              <div className="hidden md:flex gap-2.5">
                <Link
                  to="/admin/dashboard"
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    activeTab !== 'categories'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >{translations.admin_nav_dashboard || 'Dashboard'}
                </Link>
                <Link
                  to="/admin/dashboard?tab=categories"
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    activeTab === 'categories'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >{translations.admin_nav_categories || 'Categories'}
                </Link>
                <Link to="/admin/orders" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition">{translations.admin_nav_orders || 'Orders'}
                </Link>
                <Link to="/admin/products" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition">{translations.admin_nav_products || 'Products'}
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/40 border border-slate-700 hover:border-rose-900/60 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-rose-200 transition duration-150"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                </svg>
                {translations.admin_nav_sign_out || 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 lg:px-8">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">{translations.admin_header_title || 'Dashboard Overview'}</h1>
            <p className="text-[11px] text-slate-400 font-semibold mt-0.5">{translations.admin_header_subtitle}</p>
          </div>
          <button
            onClick={fetchDashboardData}
            className="self-start sm:self-center inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold py-1.5 px-3 rounded-lg border border-slate-200 shadow-sm hover:shadow transition duration-150 text-xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            {translations.admin_refresh || 'Refresh'}
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-700 flex items-start gap-2.5 shadow-sm text-xs">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4 flex-shrink-0 mt-0.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <div>
              <h3 className="font-bold text-rose-800">{translations.admin_error_loading || 'Error Loading Data'}</h3>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <div className="relative w-8 h-8">
              <div className="w-8 h-8 rounded-full border-3 border-sky-200 animate-pulse"></div>
              <div className="absolute top-0 left-0 w-8 h-8 rounded-full border-3 border-t-sky-600 animate-spin"></div>
            </div>
            <p className="text-slate-400 font-bold text-xs mt-3">{translations.admin_loading_data || 'Loading stats and orders...'}</p>
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex border-b border-slate-200 mb-4 gap-4">
              <button
                onClick={() => {
                  setActiveTab('overview');
                  navigate('/admin/dashboard');
                }}
                className={`pb-2 text-xs font-bold border-b-2 transition duration-150 ${
                  activeTab === 'overview'
                    ? 'border-sky-500 text-sky-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {translations.admin_tab_overview || 'Overview'}
              </button>
              <button
                onClick={() => {
                  setActiveTab('partners');
                  navigate('/admin/dashboard?tab=partners');
                }}
                className={`pb-2 text-xs font-bold border-b-2 transition duration-150 ${
                  activeTab === 'partners'
                    ? 'border-sky-500 text-sky-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {translations.admin_tab_partners || 'Delivery Partners'}
              </button>
              <button
                onClick={() => {
                  setActiveTab('settings');
                  navigate('/admin/dashboard?tab=settings');
                }}
                className={`pb-2 text-xs font-bold border-b-2 transition duration-150 ${
                  activeTab === 'settings'
                    ? 'border-sky-500 text-sky-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {translations.admin_tab_settings || 'Store Settings'}
              </button>
              <button
                onClick={() => {
                  setActiveTab('categories');
                  navigate('/admin/dashboard?tab=categories');
                }}
                className={`pb-2 text-xs font-bold border-b-2 transition duration-150 ${
                  activeTab === 'categories'
                    ? 'border-sky-500 text-sky-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {translations.admin_tab_categories || 'Categories'}
              </button>
            </div>

            {activeTab === 'overview' && (
              <>
                {/* Stats Cards */}
                {/* Analytics Dashboard Cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 mb-4">
                  {/* Card 1: Today's Revenue */}
                  {analyticsLoading ? (
                    <div className="animate-pulse flex flex-col justify-between rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 min-h-[80px]">
                      <div className="h-3 w-2/3 bg-slate-200 rounded"></div>
                      <div className="h-6 w-1/2 bg-slate-200 rounded mt-2"></div>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 transition-all duration-300 hover:shadow group">
                      <div className="absolute top-0 right-0 -mt-2 -mr-2 w-16 h-16 rounded-full bg-green-500 opacity-10 transition-transform duration-500 group-hover:scale-125"></div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_today_revenue || "Today's Revenue"}</span>
                          <span className="mt-1 text-base sm:text-lg font-black tracking-tight block text-green-700">
                            ₹{analytics.todayRevenue.toFixed(2)}
                          </span>
                        </div>
                        <div className="p-1.5 rounded-lg bg-green-50 text-green-600 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5h.007m-.007 3h.007m-.007 3h.007m0 6h.007m-.007-3h.007m-1.5-12h.007m-.007 3h.007m-.007 3h.007m0 6h.007m-.007-3h.007M9 3h.007M9 6h.007M9 9h.007m0 6h.007m-.007-3h.007M12 3v18.75m3.75-18.75v18.75m3.75-18.75v18.75M3.75 12h16.5M3.75 15h16.5M3.75 9h16.5M3.75 6h16.5" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Card 2: This Month Revenue */}
                  {analyticsLoading ? (
                    <div className="animate-pulse flex flex-col justify-between rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 min-h-[80px]">
                      <div className="h-3 w-2/3 bg-slate-200 rounded"></div>
                      <div className="h-6 w-1/2 bg-slate-200 rounded mt-2"></div>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 transition-all duration-300 hover:shadow group">
                      <div className="absolute top-0 right-0 -mt-2 -mr-2 w-16 h-16 rounded-full bg-blue-500 opacity-10 transition-transform duration-500 group-hover:scale-125"></div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_month_revenue || 'Month Revenue'}</span>
                          <span className="mt-1 text-base sm:text-lg font-black tracking-tight block text-blue-700">
                            ₹{analytics.monthRevenue.toFixed(2)}
                          </span>
                        </div>
                        <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Card 3: Orders Today */}
                  {analyticsLoading ? (
                    <div className="animate-pulse flex flex-col justify-between rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 min-h-[80px]">
                      <div className="h-3 w-2/3 bg-slate-200 rounded"></div>
                      <div className="h-6 w-1/2 bg-slate-200 rounded mt-2"></div>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 transition-all duration-300 hover:shadow group">
                      <div className="absolute top-0 right-0 -mt-2 -mr-2 w-16 h-16 rounded-full bg-purple-500 opacity-10 transition-transform duration-500 group-hover:scale-125"></div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_today_orders || 'Orders Today'}</span>
                          <span className="mt-1 text-base sm:text-lg font-black tracking-tight block text-purple-700">
                            {analytics.todayOrders}
                          </span>
                        </div>
                        <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Card 4: Pending Orders */}
                  {analyticsLoading ? (
                    <div className="animate-pulse flex flex-col justify-between rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 min-h-[80px]">
                      <div className="h-3 w-2/3 bg-slate-200 rounded"></div>
                      <div className="h-6 w-1/2 bg-slate-200 rounded mt-2"></div>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 transition-all duration-300 hover:shadow group">
                      <div className="absolute top-0 right-0 -mt-2 -mr-2 w-16 h-16 rounded-full bg-orange-500 opacity-10 transition-transform duration-500 group-hover:scale-125"></div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_pending_orders || 'Pending Orders'}</span>
                          <span className="mt-1 text-base sm:text-lg font-black tracking-tight block text-orange-700">
                            {analytics.pendingOrders}
                          </span>
                        </div>
                        <div className="p-1.5 rounded-lg bg-orange-50 text-orange-600 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Card 5: Delivered Orders */}
                  {analyticsLoading ? (
                    <div className="animate-pulse flex flex-col justify-between rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 min-h-[80px]">
                      <div className="h-3 w-2/3 bg-slate-200 rounded"></div>
                      <div className="h-6 w-1/2 bg-slate-200 rounded mt-2"></div>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-xl bg-white p-3 shadow-sm border border-slate-200/80 transition-all duration-300 hover:shadow group">
                      <div className="absolute top-0 right-0 -mt-2 -mr-2 w-16 h-16 rounded-full bg-emerald-500 opacity-10 transition-transform duration-500 group-hover:scale-125"></div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_delivered || 'Delivered'}</span>
                          <span className="mt-1 text-base sm:text-lg font-black tracking-tight block text-emerald-700">
                            {analytics.deliveredOrders}
                          </span>
                        </div>
                        <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Last Updated Timestamp */}
                {lastUpdated && (
                  <div className="text-[10px] text-slate-400 font-bold mb-3 flex items-center gap-1 justify-start">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3 h-3">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{translations.admin_last_updated || 'Last Updated'}: {lastUpdated}</span>
                  </div>
                )}

                {/* Navigation & Action Links */}
                <div className="flex flex-wrap gap-2 mb-4">
                  <Link
                    to="/admin/orders"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-sky-600 hover:shadow active:scale-[0.98] transition-all duration-150 shadow-sm"
                  >
                    <span>{translations.admin_go_to_orders || 'Go to Orders Page'}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </Link>
                  <Link
                    to="/admin/products"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] transition-all duration-150"
                  >
                    <span>{translations.admin_go_to_products || 'Go to Products Page'}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                  </Link>
                </div>

                {/* Recent Orders Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">{translations.admin_recent_orders || 'Recent Orders'}</h3>
                      <p className="text-[10px] text-slate-400 font-bold mt-0.5">{translations.admin_recent_orders_sub}</p>
                    </div>
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                      {orders.length} {translations.admin_total_suffix || 'total'}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-100">
                      <thead className="bg-slate-50/30">
                        <tr>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_order_id || 'Order ID'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_customer_details || 'Customer Details'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_items_ordered || 'Items Ordered'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_total_amount || 'Total Amount'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_status || 'Status'}</th>
                          <th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_update_status || 'Update Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {orders.slice(0, 10).map((order) => {
                          const customerName = order.customer_id ? (order.customers?.name || translations.admin_guest_customer || 'Guest Customer') : (order.phone || 'N/A');
                          const customerPhone = order.customers?.phone || order.phone || 'N/A';
                          const customerAddress = order.address || order.customers?.last_address || translations.admin_pickup_label || 'Pickup';

                          return (
                            <tr key={order.id} className="hover:bg-slate-50/70 transition-colors duration-150 text-xs">
                              {/* Order ID */}
                              <td className="whitespace-nowrap px-4 py-2 font-bold text-slate-900">
                                #{String(order.id).slice(0, 8).toUpperCase()}
                              </td>

                              {/* Customer Details */}
                              <td className="px-4 py-2">
                                <div className="font-bold text-slate-900">{customerName}</div>
                                <div className="text-slate-400 text-[10px] font-semibold">{customerPhone}</div>
                                <div className="text-slate-400 text-[10px] truncate max-w-[150px]" title={customerAddress}>
                                  {customerAddress}
                                </div>
                              </td>

                              {/* Items Ordered */}
                              <td className="px-4 py-2 text-slate-600">
                                {order.order_items && order.order_items.length > 0 ? (
                                  <ul className="list-disc list-inside space-y-0.5">
                                    {order.order_items.map((item) => {
                                      const prod = item.variants?.products;
                                      const name = prod?.name_en || 'Unknown Product';
                                      const label = item.variants?.label ? ` (${item.variants.label})` : '';
                                      return (
                                        <li key={item.id} className="text-[10px] font-medium text-slate-700">
                                          <span>{name}{label}</span>
                                          <span className="text-slate-400 font-bold"> {translations.admin_items_count_suffix || 'x'} {item.quantity}</span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">{translations.admin_no_items || 'No items found'}</span>
                                )}
                              </td>

                              {/* Total Amount */}
                              <td className="whitespace-nowrap px-4 py-2 font-black text-slate-900">
                                ₹{Number(order.total_amount || 0).toFixed(2)}
                                {order.delivery_charge > 0 && (
                                  <div className="text-[9px] text-slate-400 font-bold mt-0.5">
                                    + ₹{order.delivery_charge} {translations.admin_delivery_charge_suffix || 'delivery'}
                                  </div>
                                )}
                              </td>

                              {/* Status Badge */}
                              <td className="whitespace-nowrap px-4 py-2">
                                <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset capitalize ${getOrderStatusBadgeClass(order.status)}`}>
                                  {order.status || 'placed'}
                                </span>
                              </td>

                              {/* Update Status Dropdown */}
                              <td className="whitespace-nowrap px-4 py-2 text-right">
                                <select
                                  value={order.status || 'placed'}
                                  onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:border-slate-300 focus:outline-none focus:ring-1 focus:ring-sky-500 shadow-sm transition ml-auto block"
                                >
                                  <option value="placed">{translations.admin_status_placed || 'Placed'}</option>
                                  <option value="pending">{translations.admin_status_pending || 'Pending'}</option>
                                  <option value="processing">{translations.admin_status_processing || 'Processing'}</option>
                                  <option value="shipped">{translations.admin_status_shipped || 'Shipped'}</option>
                                  <option value="delivered">{translations.admin_status_delivered || 'Delivered'}</option>
                                  <option value="cancelled">{translations.admin_status_cancelled || 'Cancelled'}</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })}

                        {orders.length === 0 && (
                          <tr>
                            <td colSpan="6" className="px-4 py-8 text-center">
                              <div className="flex flex-col items-center justify-center">
                                <span className="text-2xl text-slate-300">📦</span>
                                <h3 className="font-bold text-slate-800 mt-2 text-xs">No orders found</h3>
                                <p className="text-slate-400 text-[10px] mt-0.5">Orders will appear here once placed by customers.</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'partners' && (
              <div className="space-y-4">
                {/* Actions Header */}
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-black text-slate-900">{translations.admin_partners_title || 'Delivery Partners'}</h3>
                  <button
                    onClick={() => setIsPartnerModalOpen(true)}
                    className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-sky-600 text-white font-bold py-1.5 px-3 rounded-lg shadow transition duration-150 text-[11px] active:scale-[0.98]"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3 h-3">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    {translations.admin_partners_add || 'Add Delivery Partner'}
                  </button>
                </div>

                {/* Partners Table / List */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-100">
                      <thead className="bg-slate-50/30">
                        <tr>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_name || 'Name'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_contact || 'Contact Details'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_status || 'Status'}</th>
                          <th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_action || 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white text-xs">
                        {partners.map((partner) => (
                          <tr key={partner.id} className="hover:bg-slate-50/70 transition-colors duration-150">
                            <td className="px-4 py-2 font-bold text-slate-900">
                              {partner.name}
                            </td>
                            <td className="px-4 py-2">
                              <div className="text-slate-900 font-bold">{partner.email}</div>
                              <div className="text-slate-400 text-[10px] font-semibold mt-0.5">{partner.phone}</div>
                            </td>
                            <td className="px-4 py-2">
                              <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                                partner.active 
                                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' 
                                  : 'bg-rose-50 text-rose-700 ring-rose-600/20'
                              }`}>
                                {partner.active ? (translations.admin_partner_status_active || 'Active') : (translations.admin_partner_status_inactive || 'Inactive')}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-right space-x-1.5">
                              <button
                                onClick={() => togglePartnerStatus(partner.id, partner.active)}
                                className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-1 text-[11px] font-bold transition active:scale-[0.98] ${
                                  partner.active
                                    ? 'border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-rose-600'
                                    : 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {partner.active ? (translations.admin_partner_btn_deactivate || 'Deactivate') : (translations.admin_partner_btn_activate || 'Activate')}
                              </button>
                              <button
                                onClick={() => handleDeletePartner(partner)}
                                className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1 text-[11px] font-bold transition active:scale-[0.98]"
                              >
                                {translations.admin_partner_btn_delete || 'Delete'}
                              </button>
                            </td>
                          </tr>
                        ))}

                        {partners.length === 0 && (
                          <tr>
                            <td colSpan="4" className="px-4 py-8 text-center">
                              <div className="flex flex-col items-center justify-center">
                                <span className="text-2xl text-slate-300">🚚</span>
                                <h3 className="font-bold text-slate-800 mt-2 text-xs">No partners found</h3>
                                <p className="text-slate-400 text-[10px] mt-0.5">Add delivery partners to assign orders to them.</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-4">
                <h3 className="text-sm font-black text-slate-900 mb-0.5">{translations.admin_settings_card_title || 'Store Settings'}</h3>
                <p className="text-[10px] text-slate-400 font-bold mb-4">{translations.admin_settings_card_subtitle}</p>
                
                <form onSubmit={handleSaveSettings} className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_settings_charge_label || 'Delivery Charge (₹) *'}</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={deliveryCharge}
                      onChange={(e) => setDeliveryCharge(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                      placeholder="e.g. 50"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_settings_threshold_label || 'Free Delivery Threshold Amount (₹)'}</label>
                    <input
                      type="number"
                      min="0"
                      value={freeDeliveryAbove}
                      onChange={(e) => setFreeDeliveryAbove(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                      placeholder={translations.admin_settings_threshold_placeholder || 'e.g. 500 (leave blank for no free delivery)'}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={settingsSaving}
                    className="w-full rounded-lg bg-slate-900 hover:bg-sky-600 py-2 text-xs font-bold text-white transition disabled:opacity-50"
                  >
                    {settingsSaving ? (translations.admin_settings_btn_saving || 'Saving...') : (translations.admin_settings_btn_save || 'Save Settings')}
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'categories' && (
              <div className="space-y-4 animate-fadeIn">
                {/* Actions Header */}
                <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                  <div>
                    <h3 className="text-sm font-black text-slate-900">{translations.admin_categories_title || 'Categories Management'}</h3>
                    <p className="text-[10px] text-slate-400 font-bold mt-0.5">{translations.admin_categories_subtitle}</p>
                  </div>
                  <button
                    onClick={handleOpenAddCategoryModal}
                    className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-sky-600 text-white font-bold py-2 px-3.5 rounded-lg shadow transition duration-150 text-[11px] active:scale-[0.98] cursor-pointer"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    {translations.admin_categories_btn_add || 'Add Category'}
                  </button>
                </div>

                {/* Categories Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-100">
                      <thead className="bg-slate-50/30">
                        <tr>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_english || 'English Name'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_telugu || 'Telugu Name'}</th>
                          <th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_hindi || 'Hindi Name'}</th>
                          <th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_action || 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white text-xs">
                        {categories.map((cat) => (
                          <tr key={cat.id} className="hover:bg-slate-50/70 transition-colors duration-150">
                            <td className="px-4 py-2 font-bold text-slate-900">
                              {cat.name_en}
                            </td>
                            <td className="px-4 py-2 font-semibold text-slate-700">
                              {cat.name_te || <span className="text-slate-300 italic">—</span>}
                            </td>
                            <td className="px-4 py-2 font-semibold text-slate-700">
                              {cat.name_hi || <span className="text-slate-300 italic">—</span>}
                            </td>
                            <td className="px-4 py-2 text-right space-x-1.5">
                              <button
                                onClick={() => handleOpenEditCategoryModal(cat)}
                                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1 text-[11px] font-bold transition active:scale-[0.98] cursor-pointer"
                              >
                                {translations.admin_categories_btn_edit || 'Edit'}
                              </button>
                              <button
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-1 text-[11px] font-bold transition active:scale-[0.98] cursor-pointer"
                              >
                                {translations.admin_categories_btn_delete || 'Delete'}
                              </button>
                            </td>
                          </tr>
                        ))}

                        {categories.length === 0 && (
                          <tr>
                            <td colSpan="4" className="px-4 py-8 text-center">
                              <div className="flex flex-col items-center justify-center">
                                <span className="text-2xl text-slate-300">📁</span>
                                <h3 className="font-bold text-slate-800 mt-2 text-xs">No categories found</h3>
                                <p className="text-slate-400 text-[10px] mt-0.5">Click Add Category to define product folders.</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Add Delivery Partner Modal */}
        {isPartnerModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                <h2 className="text-sm font-bold">{translations.admin_partner_modal_title || 'Add Delivery Partner'}</h2>
                <button
                  onClick={() => setIsPartnerModalOpen(false)}
                  className="text-slate-400 hover:text-white transition"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleAddPartner} className="p-4 space-y-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_name || 'Name *'}</label>
                  <input
                    type="text"
                    required
                    value={partnerFormData.name}
                    onChange={(e) => setPartnerFormData({ ...partnerFormData, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                    placeholder={translations.admin_partner_modal_name_placeholder || 'e.g. John Doe'}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_phone || 'Phone *'}</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    inputMode="numeric"
                    value={partnerFormData.phone}
                    onChange={(e) => setPartnerFormData({ ...partnerFormData, phone: e.target.value.replace(/\D/g, '') })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                    placeholder={translations.admin_partner_modal_phone_placeholder || 'e.g. 9876543210'}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_email || 'Email *'}</label>
                  <input
                    type="email"
                    required
                    value={partnerFormData.email}
                    onChange={(e) => setPartnerFormData({ ...partnerFormData, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                    placeholder={translations.admin_partner_modal_email_placeholder || 'e.g. john@example.com'}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_password || 'Password *'}</label>
                  <input
                    type="password"
                    required
                    value={partnerFormData.password}
                    onChange={(e) => setPartnerFormData({ ...partnerFormData, password: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                    placeholder={translations.admin_partner_modal_password_placeholder || 'Minimum 6 characters'}
                    minLength={6}
                  />
                </div>

                {/* Form Actions */}
                <div className="flex gap-2 pt-3 border-t border-slate-100 justify-end">
                  <button
                    type="button"
                    onClick={() => setIsPartnerModalOpen(false)}
                    className="rounded-lg border border-slate-200 bg-white py-1.5 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
                    disabled={partnerSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 hover:bg-sky-600 py-1.5 px-4 text-xs font-bold text-white transition shadow-sm hover:shadow disabled:opacity-50"
                    disabled={partnerSubmitting}
                  >
                    {partnerSubmitting ? (translations.admin_partner_modal_btn_creating || 'Creating...') : (translations.admin_partner_modal_btn_save || 'Save Partner')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add / Edit Category Modal */}
        {isCategoryModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                <h2 className="text-sm font-bold">
                  {editingCategory ? (translations.admin_category_modal_title_edit || 'Edit Category') : (translations.admin_category_modal_title_add || 'Add Category')}
                </h2>
                <button
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSaveCategory} className="p-4 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_category_modal_name_en || 'Category Name (English) *'}</label>
                  <input
                    type="text"
                    required
                    value={categoryFormData.name_en}
                    onChange={(e) => setCategoryFormData({ ...categoryFormData, name_en: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                    placeholder={translations.admin_category_modal_name_en_placeholder || 'e.g. Vegetables'}
                  />
                </div>

                {categoryFormData.name_en.trim() && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleCategoryAutoTranslate}
                      disabled={categoryTranslating}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-[10px] font-semibold text-sky-700 transition duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    >
                      categoryTranslating ? (translations.admin_category_modal_translating || 'Translating...') : (translations.admin_category_modal_auto_translate || 'Auto Translate')
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_category_modal_name_te || 'Category Name (Telugu Script)'}</label>
                  <input
                    type="text"
                    value={categoryFormData.name_te}
                    onChange={(e) => setCategoryFormData({ ...categoryFormData, name_te: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                    placeholder="e.g. కూరగాయలు"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_category_modal_name_hi || 'Category Name (Hindi)'}</label>
                  <input
                    type="text"
                    value={categoryFormData.name_hi}
                    onChange={(e) => setCategoryFormData({ ...categoryFormData, name_hi: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 focus:bg-white transition"
                    placeholder="e.g. सब्जियां"
                  />
                </div>

                {/* Form Actions */}
                <div className="flex gap-2 pt-3 border-t border-slate-100 justify-end">
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(false)}
                    className="rounded-lg border border-slate-200 bg-white py-1.5 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 hover:bg-sky-600 py-1.5 px-4 text-xs font-bold text-white transition shadow-sm hover:shadow active:scale-[0.98] cursor-pointer"
                  >
                    {translations.admin_category_modal_btn_save || 'Save Category'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
