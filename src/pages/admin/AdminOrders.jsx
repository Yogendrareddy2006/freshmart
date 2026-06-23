import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase.js';
import toast from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext.jsx';

const AdminOrders = () => {
  const { language, setLanguage, translations } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter States
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  // Payment Proof Modal States
  const [selectedProofOrder, setSelectedProofOrder] = useState(null);
  const [proofModalOpen, setProofModalOpen] = useState(false);
  const [proofLoading, setProofLoading] = useState(false);
  const [proofError, setProofError] = useState(null);
  const [proofData, setProofData] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);

  const navigate = useNavigate();

  const isDigitalPayment = (mode) => {
    if (!mode) return false;
    const m = mode.toLowerCase();
    return ['upi', 'phonepe', 'google_pay', 'googlepay', 'paytm', 'bank_transfer', 'banktransfer'].includes(m);
  };

  const handleOpenProofModal = async (order) => {
    setSelectedProofOrder(order);
    setProofModalOpen(true);
    setProofLoading(true);
    setProofError(null);
    setProofData(null);
    setZoomLevel(1);
    try {
      const { data, error: fetchErr } = await supabase
        .from('payment_proofs')
        .select('*')
        .eq('order_id', order.id)
        .maybeSingle();

      if (fetchErr) throw fetchErr;
      if (data) {
        let partnerName = null;
        if (data.uploaded_by) {
          const { data: partnerData, error: partnerErr } = await supabase
            .from('delivery_partners')
            .select('name')
            .eq('id', data.uploaded_by)
            .maybeSingle();
          if (!partnerErr && partnerData) {
            partnerName = partnerData.name;
          }
        }
        setProofData({
          ...data,
          partnerName
        });
      } else {
        setProofData(null);
      }
    } catch (err) {
      console.error('Error fetching proof details:', err);
      setProofError(err.message || 'Failed to fetch payment proof details.');
    } finally {
      setProofLoading(false);
    }
  };

  const renderPaymentStatusBadge = (order) => {
    const hasProof = order.payment_proofs && order.payment_proofs.length > 0;
    const isCash = order.payment_mode?.toLowerCase() === 'cash';
    if (isCash) {
      if (hasProof) {
        return (
          <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset bg-emerald-100 text-emerald-800 ring-emerald-600/20">
            {`Cash (${language === 'te' ? 'రుజువు అప్‌లోడ్ చేయబడింది' : language === 'hi' ? 'प्रमाण अपलोड किया गया' : 'Proof Uploaded'})`}
          </span>
        );
      }
      return (
        <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset bg-slate-100 text-slate-600 ring-slate-600/10">
          {translations.cashOnDelivery || 'Cash on Delivery'}
        </span>
      );
    }

    const isDigital = isDigitalPayment(order.payment_mode);
    if (isDigital) {
      if (hasProof) {
        return (
          <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset bg-emerald-100 text-emerald-800 ring-emerald-600/20">
            {language === 'te' ? 'రుజువు అప్‌లోడ్ చేయబడింది' : language === 'hi' ? 'प्रमाण अपलोड किया गया' : 'Proof Uploaded'}
          </span>
        );
      } else {
        return (
          <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset bg-rose-100 text-rose-800 ring-rose-600/20">
            {language === 'te' ? 'రుజువు లేదు' : language === 'hi' ? 'प्रमाण गायब है' : 'Proof Missing'}
          </span>
        );
      }
    }

    return (
      <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset bg-slate-50 text-slate-700 ring-slate-600/10">
        {order.payment_status || 'Pending'}
      </span>
    );
  };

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

      // Fetch active delivery partners
      const { data: partnersData, error: partnersError } = await supabase
        .from('delivery_partners')
        .select('*')
        .eq('active', true)
        .order('name');
      if (partnersError) throw partnersError;
      setDeliveryPartners(partnersData || []);

      // Fetch orders with nested customer, order items, delivery partner, and payment proof info
      const { data: ordersData, error: ordersError } = await supabase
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
          ),
          deliveries (
            id,
            status,
            partner_id,
            delivery_partners (
              id,
              name,
              phone
            )
          ),
          payment_proofs (
            id,
            image_url,
            uploaded_by,
            created_at
          )
        `)
        .order('created_at', { ascending: false });

      if (ordersError) throw ordersError;
      setOrders(ordersData || []);

    } catch (err) {
      console.error('Fetch orders page error:', err);
      setError(err.message || 'Failed to fetch orders data.');
    } finally {
      setLoading(false);
    }
  };

  /* eslint-disable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */
  useEffect(() => {
    fetchData();
  }, []);
  /* eslint-enable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */

  // Update Status column on orders table
  const handleUpdateStatus = async (orderId, newStatus) => {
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
    } catch (err) {
      console.error('Update status failed:', err);
      toast.error('Failed to update status: ' + err.message);
    }
  };

  // Update payment status (paid / pending)
  const handleUpdatePaymentStatus = async (orderId, newPayStatus) => {
    try {
      const { error: updateError } = await supabase
        .from('orders')
        .update({ payment_status: newPayStatus })
        .eq('id', orderId);

      if (updateError) throw updateError;

      // Update state locally
      setOrders(prev =>
        prev.map(o => (o.id === orderId ? { ...o, payment_status: newPayStatus } : o))
      );
      toast.success(`Payment status updated to ${newPayStatus} successfully!`);
    } catch (err) {
      console.error('Update payment status failed:', err);
      toast.error('Failed to update payment status: ' + err.message);
    }
  };

  // Assign delivery partner via deliveries table
  const handleAssignPartner = async (orderId, partnerId, currentDeliveries) => {
    try {
      const existingDelivery = currentDeliveries && currentDeliveries.length > 0 ? currentDeliveries[0] : null;

      if (partnerId) {
        // Assigning/re-assigning a partner
        if (existingDelivery) {
          const { error: updateError } = await supabase
            .from('deliveries')
            .update({ partner_id: partnerId })
            .eq('id', existingDelivery.id);
          if (updateError) throw updateError;
        } else {
          const { error: insertError } = await supabase
            .from('deliveries')
            .insert({
              order_id: orderId,
              partner_id: partnerId,
              status: 'assigned'
            });
          if (insertError) throw insertError;
        }
        toast.success(translations.admin_orders_partner_assigned_success || 'Delivery partner assigned successfully!');
      } else {
        // De-assigning (Unassigned)
        if (existingDelivery) {
          const { error: deleteError } = await supabase
            .from('deliveries')
            .delete()
            .eq('id', existingDelivery.id);
          if (deleteError) throw deleteError;
        }
        toast.success(translations.admin_orders_partner_unassigned_success || 'Delivery partner unassigned successfully!');
      }

      // Re-fetch orders to get current joined delivery info
      fetchData();
    } catch (err) {
      console.error('Failed to assign partner:', err);
      toast.error('Failed to assign delivery partner: ' + err.message);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/admin');
  };

  // Client-side filtering
  const filteredOrders = orders.filter(order => {
    const matchesStatus = statusFilter === 'all' || order.status?.toLowerCase() === statusFilter.toLowerCase();
    const matchesType = typeFilter === 'all' || order.type?.toLowerCase() === typeFilter.toLowerCase();
    return matchesStatus && matchesType;
  });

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
                <Link to="/admin/dashboard" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition">{translations.admin_nav_dashboard || 'Dashboard'}
                </Link>
                <Link to="/admin/dashboard?tab=categories" className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition">{translations.admin_nav_categories || 'Categories'}
                </Link>
                <Link to="/admin/orders" className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-white transition">{translations.admin_nav_orders || 'Orders'}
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
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">{translations.admin_orders_title || 'Orders Manager'}</h1>
            <p className="text-[11px] text-slate-400 font-semibold mt-0.5">{translations.admin_orders_subtitle}</p>
          </div>
          <button
            onClick={fetchData}
            className="self-start sm:self-center inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 font-bold py-1.5 px-3 rounded-lg border border-slate-200 shadow-sm hover:shadow transition duration-150 text-xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            {translations.admin_refresh_orders || 'Refresh Orders'}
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

        {/* Filters Section */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-4 shadow-sm flex flex-col gap-4">
          {/* Order Status Filters */}
          <div>
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">{translations.admin_orders_filter_status || 'Filter by Status'}</h3>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'placed', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => {
                const label = status === 'all' ? (translations.admin_orders_filter_all || 'all') : (translations['admin_status_' + status] || status);
                return (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                      statusFilter === status
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Order Type Filters */}
          <div className="border-t border-slate-100 pt-3">
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">{translations.admin_orders_filter_type || 'Filter by Order Type'}</h3>
            <div className="flex gap-1.5">
              {['all', 'delivery', 'pickup'].map((type) => {
                const label = type === 'all' ? (translations.admin_orders_filter_all || 'all') : type === 'delivery' ? (translations.admin_orders_filter_delivery || 'delivery') : (translations.admin_orders_filter_pickup || 'pickup');
                return (
                  <button
                    key={type}
                    onClick={() => setTypeFilter(type)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                      typeFilter === type
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Content list */}
        {loading ? (
          <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <div className="relative w-8 h-8">
              <div className="w-8 h-8 rounded-full border-3 border-sky-200 animate-pulse"></div>
              <div className="absolute top-0 left-0 w-8 h-8 rounded-full border-3 border-t-sky-600 animate-spin"></div>
            </div>
            <p className="text-slate-400 font-bold text-xs mt-3">{translations.admin_orders_loading_list || 'Loading store orders list...'}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const customerName = order.customers?.name || translations.admin_guest_customer || 'Guest Customer';
              const customerPhone = order.customers?.phone || order.phone || 'N/A';
              const customerAddress = order.address || order.customers?.last_address || translations.admin_orders_pickup_addr || 'Pickup';

              const assignedDelivery = order.deliveries && order.deliveries.length > 0 ? order.deliveries[0] : null;
              const assignedPartnerId = assignedDelivery?.partner_id || '';

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow transition duration-150 flex flex-col md:flex-row"
                >
                  {/* Order Overview Panel (Left side) */}
                  <div className="p-4 md:w-64 border-b md:border-b-0 md:border-r border-slate-100 flex flex-col justify-between bg-slate-50/40 gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span className="text-[10px] font-bold text-slate-400">{translations.admin_orders_lbl_order || 'Order:'}</span>
                        <span className="text-xs font-black text-slate-900">#{String(order.id).slice(0, 8).toUpperCase()}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset ${
                          order.type === 'delivery' ? 'bg-sky-50 text-sky-700 ring-sky-600/20' : 'bg-amber-50 text-amber-700 ring-amber-600/20'
                        }`}>
                          {order.type}
                        </span>
                        <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset ${getOrderStatusBadgeClass(order.status)}`}>
                          {order.status || 'placed'}
                        </span>
                        {renderPaymentStatusBadge(order)}
                      </div>
                    </div>

                    <div className="text-[11px] space-y-1 text-slate-500">
                      <div>
                        <span className="font-bold block text-slate-400 text-[8px] uppercase">{translations.admin_orders_lbl_placed_on || 'Placed On'}</span>
                        <span className="font-medium">{order.created_at ? new Date(order.created_at).toLocaleString() : 'N/A'}</span>
                      </div>
                      <div>
                        <span className="font-bold block text-slate-400 text-[8px] uppercase">{translations.admin_orders_lbl_payment_mode || 'Payment Mode'}</span>
                        <span className="capitalize font-bold text-slate-700">{order.payment_mode?.replace('_', ' ')}</span>
                      </div>
                      <div>
                        <span className="font-bold block text-slate-400 text-[8px] uppercase">{translations.admin_orders_lbl_payment_status || 'Payment Status'}</span>
                        <select
                          value={order.payment_status || 'pending'}
                          onChange={(e) => handleUpdatePaymentStatus(order.id, e.target.value)}
                          className="mt-0.5 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-sky-500 transition"
                        >
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </div>
                      {(isDigitalPayment(order.payment_mode) || (order.payment_proofs && order.payment_proofs.length > 0)) && (
                        <button
                          onClick={() => handleOpenProofModal(order)}
                          className="w-full mt-1.5 inline-flex items-center justify-center gap-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200/60 py-1.5 px-2 text-[11px] font-bold transition duration-150 active:scale-[0.98] cursor-pointer shadow-sm"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3 h-3">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.43 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          {translations.admin_orders_btn_view_proof || 'View Payment Proof'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Order Details (Center block) */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div className="grid md:grid-cols-2 gap-4">
                       {/* Customer Details */}
                       <div>
                         <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_orders_lbl_cust_details || 'Customer Details'}</h4>
                         <div className="text-xs">
                           <div className="font-bold text-slate-900">{customerName}</div>
                           <div className="text-slate-500 font-bold mt-0.5">{customerPhone}</div>
                           <div className="text-slate-500 mt-1 text-[11px] bg-slate-50 rounded-lg p-2 border border-slate-100 leading-relaxed font-semibold flex flex-col gap-1.5">
                              <div className="flex items-start justify-between gap-2 w-full">
                                <span className="flex-1">{customerAddress}</span>
                                <button
                                  onClick={() => {
                                    const navigateUrl = order.lat && order.lng
                                      ? `https://www.google.com/maps/dir/?api=1&destination=${order.lat},${order.lng}`
                                      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(customerAddress)}`;
                                    window.open(navigateUrl);
                                  }}
                                  className="flex-shrink-0 inline-flex items-center justify-center rounded bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold transition duration-150 active:scale-[0.98]"
                                  title="Navigate to Customer Location"
                                >
                                  {translations.admin_orders_btn_navigate || 'Navigate 📍'}
                                </button>
                              </div>
                              <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100/60 mt-0.5">
                                {order.lat && order.lng ? (
                                  <span className="inline-flex items-center rounded bg-emerald-100 px-1.5 py-0.5 text-[8px] font-bold text-emerald-800 ring-1 ring-inset ring-emerald-600/20">
                                    {translations.admin_orders_gps_exact || '📍 Exact GPS Location'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-bold text-slate-600 ring-1 ring-inset ring-slate-600/10">
                                    {translations.admin_orders_gps_search || '🔍 Address Search'}
                                  </span>
                                )}
                              </div>
                            </div>
                         </div>
                       </div>

                      {/* Items Ordered list */}
                      <div>
                        <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_th_items_ordered || 'Items Ordered'}</h4>
                        {order.order_items && order.order_items.length > 0 ? (
                          <div className="bg-slate-50/50 rounded-lg border border-slate-100 p-2 max-h-28 overflow-y-auto space-y-1">
                            {order.order_items.map((item) => {
                              const prodName = item.variants?.products?.name_en || 'Unknown Product';
                              const label = item.variants?.label ? ` (${item.variants.label})` : '';
                              return (
                                <div key={item.id} className="flex justify-between items-center text-[11px] font-medium">
                                  <div className="text-slate-700 truncate max-w-[140px]">
                                    <span className="font-bold text-slate-800">{prodName}</span>
                                    <span className="text-slate-400 text-[9px] ml-0.5">{label}</span>
                                  </div>
                                  <div className="text-slate-600 font-bold flex-shrink-0">
                                    <span>₹{item.price}</span>
                                    <span className="text-slate-400 font-black"> {translations.admin_items_count_suffix || 'x'} {item.quantity}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 italic bg-slate-50 rounded-lg p-2 text-center border border-slate-100">
                            {translations.admin_orders_no_items || 'No items found in order'}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Financial total bar */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex gap-3 text-[10px] text-slate-400 font-bold">
                        {order.delivery_charge > 0 && (
                          <span>{translations.admin_orders_lbl_delivery || 'Delivery:'} ₹{order.delivery_charge}</span>
                        )}
                        {order.discount > 0 && (
                          <span className="text-rose-600">{translations.admin_orders_lbl_discount || 'Discount:'} -₹{order.discount}</span>
                        )}
                      </div>
                      <div className="text-sm font-black text-slate-900">
                        {translations.admin_orders_lbl_total || 'Total:'} <span className="text-sky-600">₹{Number(order.total_amount || 0).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions & Assignments (Right Panel) */}
                  <div className="p-4 md:w-56 border-t md:border-t-0 md:border-l border-slate-100 flex flex-col justify-between bg-slate-50/10 gap-4">
                    {/* Status Changer */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_orders_lbl_change_status || 'Change Order Status'}</label>
                      <select
                        value={order.status || 'placed'}
                        onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-sky-500 shadow-sm"
                      >
                        <option value="placed">{translations.admin_status_placed || 'Placed'}</option>
                        <option value="pending">{translations.admin_status_pending || 'Pending'}</option>
                        <option value="processing">{translations.admin_status_processing || 'Processing'}</option>
                        <option value="shipped">{translations.admin_status_shipped || 'Shipped'}</option>
                        <option value="delivered">{translations.admin_status_delivered || 'Delivered'}</option>
                        <option value="cancelled">{translations.admin_status_cancelled || 'Cancelled'}</option>
                      </select>
                    </div>

                    {/* Delivery Partner Assigner */}
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_orders_lbl_assign_partner || 'Assign Delivery Partner'}</label>
                      {order.type === 'delivery' ? (
                        <select
                          value={assignedPartnerId}
                          onChange={(e) => handleAssignPartner(order.id, e.target.value, order.deliveries)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-sky-500 shadow-sm"
                        >
                          <option value="">{translations.admin_orders_lbl_unassigned || '-- Unassigned --'}</option>
                          {deliveryPartners.map((partner) => (
                            <option key={partner.id} value={partner.id}>
                              {partner.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="text-[10px] text-amber-600 font-bold bg-amber-50 rounded-lg p-2 border border-amber-100 text-center">
                          {translations.admin_orders_lbl_pickup_na || 'N/A - Store Pickup'}
                        </div>
                      )}

                      {/* Display assigned partner status details */}
                      {order.type === 'delivery' && assignedDelivery && assignedDelivery.delivery_partners && (
                        <div className="mt-2 text-[9px] text-slate-400 bg-slate-50 border border-slate-200/60 rounded-lg p-1.5 leading-relaxed font-bold">
                          <span className="text-slate-500">{translations.admin_orders_lbl_deliv_status || 'Delivery Status:'}</span>
                          <span className="capitalize text-sky-600 ml-1">{assignedDelivery.status || 'assigned'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredOrders.length === 0 && (
              <div className="bg-white rounded-3xl border border-slate-200 p-20 text-center shadow-sm">
                <span className="text-4xl">🛒</span>
                <h3 className="font-bold text-slate-800 mt-4 text-base">{translations.admin_orders_no_orders || 'No orders found'}</h3>
                <p className="text-slate-500 text-sm mt-1">{translations.admin_orders_no_orders_sub}</p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Payment Proof Modal */}
      {proofModalOpen && selectedProofOrder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setProofModalOpen(false)}
          ></div>

          {/* Modal Container */}
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all duration-300 scale-100 flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="p-1.5 bg-sky-50 text-sky-600 rounded-lg">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.03 0 1.9.693 2.166 1.638m-7.3 8.359.186.01m.011-.086h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z" />
                    </svg>
                  </span>
                  {translations.admin_proof_modal_title || 'Payment Proof Verification'}
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                  {translations.admin_proof_modal_order_id || 'Order ID:'} <span className="text-slate-800">#{selectedProofOrder.id.toUpperCase()}</span>
                </p>
              </div>
              <button 
                onClick={() => setProofModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {proofLoading ? (
                /* Loading Skeleton */
                <div className="space-y-6">
                  <div className="w-full h-80 bg-slate-100 rounded-2xl flex items-center justify-center animate-pulse">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-8 h-8 rounded-full border-4 border-slate-200 border-t-sky-500 animate-spin"></div>
                      <span className="text-xs text-slate-400 font-medium">Fetching secure image...</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="h-10 bg-slate-100 rounded-xl animate-pulse"></div>
                    <div className="h-10 bg-slate-100 rounded-xl animate-pulse"></div>
                    <div className="h-10 bg-slate-100 rounded-xl animate-pulse"></div>
                    <div className="h-10 bg-slate-100 rounded-xl animate-pulse"></div>
                  </div>
                </div>
              ) : proofError ? (
                /* Error Message */
                <div className="p-8 text-center bg-rose-50 rounded-2xl border border-rose-100 text-rose-700">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-10 h-10 text-rose-500 mx-auto mb-3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  <h4 className="font-extrabold text-rose-800">Error Loading Proof</h4>
                  <p className="text-xs mt-1 leading-relaxed">{proofError}</p>
                </div>
              ) : !proofData ? (
                /* No Proof Found */
                <div className="p-12 text-center bg-slate-50 rounded-2xl border border-slate-200/60 text-slate-500">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-12 h-12 text-slate-300 mx-auto mb-3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                  </svg>
                  <h4 className="font-bold text-slate-800 text-sm">{translations.admin_proof_modal_no_proof || 'No Payment Proof Uploaded'}</h4>
                  <p className="text-xs mt-1">{translations.admin_proof_modal_no_proof_sub}</p>
                </div>
              ) : (
                /* Payment Proof Content */
                <div className="space-y-6">
                  {/* Interactive Image Viewer */}
                  <div className="relative group bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 h-96 flex items-center justify-center">
                    
                    {/* Zoomable Image */}
                    <div 
                      className="transition-transform duration-200 ease-out select-none cursor-zoom-in"
                      style={{ 
                        transform: `scale(${zoomLevel})`,
                      }}
                      onClick={() => {
                        setZoomLevel(prev => prev === 1 ? 2 : 1);
                      }}
                    >
                      <img 
                        src={proofData.image_url} 
                        alt="Payment Proof Screenshot" 
                        className="max-h-[350px] max-w-full object-contain pointer-events-none rounded"
                        onError={(e) => {
                          e.target.src = "https://placehold.co/600x400?text=Failed+to+load+image";
                        }}
                      />
                    </div>

                    {/* Floating Zoom HUD */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-slate-950/80 backdrop-blur border border-slate-800 px-3 py-1.5 rounded-2xl text-white shadow-lg">
                      <button 
                        onClick={() => setZoomLevel(prev => Math.max(1, prev - 0.25))}
                        className="p-1 hover:bg-slate-800 rounded-lg transition text-slate-300 hover:text-white cursor-pointer"
                        title={translations.admin_proof_modal_zoom_out || "Zoom Out"}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12h-15" />
                        </svg>
                      </button>
                      <span className="text-[11px] font-bold px-2 select-none min-w-[40px] text-center">
                        {Math.round(zoomLevel * 100)}%
                      </span>
                      <button 
                        onClick={() => setZoomLevel(prev => Math.min(3, prev + 0.25))}
                        className="p-1 hover:bg-slate-800 rounded-lg transition text-slate-300 hover:text-white cursor-pointer"
                        title={translations.admin_proof_modal_zoom_in || "Zoom In"}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                        </svg>
                      </button>
                      <div className="w-[1px] h-3.5 bg-slate-800 mx-0.5"></div>
                      <button 
                        onClick={() => setZoomLevel(1)}
                        className="p-1 hover:bg-slate-800 rounded-lg transition text-slate-300 hover:text-white cursor-pointer"
                        title={translations.admin_proof_modal_zoom_reset || "Reset Zoom"}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Metadata & Information grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                    <div className="text-xs space-y-3">
                      <div>
                        <span className="font-semibold block text-slate-400 text-[10px] uppercase">{translations.admin_proof_modal_cust_name || 'Customer Name'}</span>
                        <span className="font-bold text-slate-800">{selectedProofOrder.customers?.name || 'Guest Customer'}</span>
                      </div>
                      <div>
                        <span className="font-semibold block text-slate-400 text-[10px] uppercase">{translations.admin_proof_modal_pay_mode || 'Payment Mode'}</span>
                        <span className="font-bold text-sky-700 capitalize flex items-center gap-1.5 mt-0.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse"></span>
                          {selectedProofOrder.payment_mode?.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                    
                    <div className="text-xs space-y-3">
                      <div>
                        <span className="font-semibold block text-slate-400 text-[10px] uppercase">Upload Timestamp</span>
                        <span className="font-medium text-slate-700">
                          {proofData.created_at ? new Date(proofData.created_at).toLocaleString() : 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold block text-slate-400 text-[10px] uppercase">Delivery Partner Name</span>
                        <span className="font-bold text-emerald-700 flex items-center gap-1.5 mt-0.5">
                          {proofData.partnerName ? (
                            <>
                              <span>🚚</span>
                              <span>{proofData.partnerName}</span>
                            </>
                          ) : (
                            <span className="text-slate-400 font-semibold italic">Not available / Unknown</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-3">
                    <a 
                      href={proofData.image_url} 
                      target="_blank" 
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-slate-200 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer hover:shadow-sm"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                      </svg>
                      Open in New Tab
                    </a>
                    
                    <button 
                      onClick={async () => {
                        const loadingToastId = toast.loading("Downloading image...");
                        try {
                          const res = await fetch(proofData.image_url);
                          const blob = await res.blob();
                          const blobUrl = window.URL.createObjectURL(blob);
                          const link = document.createElement('a');
                          link.href = blobUrl;
                          
                          const parts = proofData.image_url.split('/');
                          const filename = parts[parts.length - 1] || `payment-proof-${selectedProofOrder.id}.jpg`;
                          link.download = filename;
                          
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                          window.URL.revokeObjectURL(blobUrl);
                          toast.success("Download started successfully!", { id: loadingToastId });
                        } catch (err) {
                          console.error("Download failed:", err);
                          toast.error("Failed to download image: " + err.message, { id: loadingToastId });
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-sky-600 hover:shadow-lg hover:shadow-sky-500/10 transition cursor-pointer"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                      </svg>
                      Download Image
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-slate-100 px-6 py-4 bg-slate-50/50 flex justify-end">
              <button 
                onClick={() => setProofModalOpen(false)}
                className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrders;
