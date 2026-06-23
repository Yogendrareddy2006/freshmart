import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase.js';
import toast from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext.jsx';

const DeliveryDashboard = () => {
  const { language, setLanguage, translations } = useLanguage();
  const [partner, setPartner] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Tracking selected files per order ID
  const [files, setFiles] = useState({});
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [completedExpanded, setCompletedExpanded] = useState(false);

  const navigate = useNavigate();


  const fetchData = async () => {
    // 1. Verify session
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      navigate('/delivery');
      return;
    }

    const authUser = sessionData.session.user;

    try {
      setLoading(true);
      setError(null);

      // 2. Fetch delivery partner profile by email or user ID match
      let partnerProfile = null;
      const { data: partnerByEmail } = await supabase
        .from('delivery_partners')
        .select('*')
        .eq('email', authUser.email)
        .maybeSingle();

      if (partnerByEmail) {
        partnerProfile = partnerByEmail;
      } else {
        const { data: partnerById } = await supabase
          .from('delivery_partners')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();
        if (partnerById) partnerProfile = partnerById;
      }

      if (!partnerProfile) {
        setError(translations.delivery_profile_not_found || 'Delivery partner profile not found. Please contact admin.');
        setLoading(false);
        return;
      }

      setPartner(partnerProfile);

      // 3. Fetch orders assigned to this partner via deliveries relation
      const { data: deliveriesData, error: deliveriesError } = await supabase
        .from('deliveries')
        .select(`
          id,
          status,
          partner_id,
          order_id,
          orders (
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
          )
        `)
        .eq('partner_id', partnerProfile.id);

      if (deliveriesError) throw deliveriesError;

      // Extract and map orders
      const orderList = (deliveriesData || [])
        .filter(d => d.orders)
        .map(d => ({
          deliveryId: d.id,
          deliveryStatus: d.status,
          ...d.orders
        }));

      setOrders(orderList);

    } catch (err) {
      console.error('Fetch delivery data error:', err);
      setError(err.message || translations.delivery_load_ops_failed || 'Failed to load delivery operations.');
    } finally {
      setLoading(false);
    }
  };

  /* eslint-disable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */
  useEffect(() => {
    fetchData();
  }, []);
  /* eslint-enable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */

  const handleFileChange = (orderId, file) => {
    setFiles(prev => ({ ...prev, [orderId]: file }));
  };

  const handleUpdateStatus = async (orderId, deliveryId, newStatus) => {
    const selectedFile = files[orderId];
    const order = orders.find(o => o.id === orderId);
    const paymentMode = order?.payment_mode?.toLowerCase() || '';
    const isUpiOrBank = ['upi', 'phonepe', 'google_pay', 'googlepay', 'paytm', 'bank_transfer', 'banktransfer'].includes(paymentMode);

    console.log(`[handleUpdateStatus] Started for Order: ${orderId}, Status: ${newStatus}, Payment Mode: ${paymentMode}, isUpiOrBank: ${isUpiOrBank}`);

    // 1. Validation for marking delivered
    if (newStatus === 'delivered') {
      if (isUpiOrBank && !selectedFile) {
        toast.error(translations.delivery_toast_proof_required || 'Payment proof image is required before marking digital payment orders as delivered.');
        console.warn(`[handleUpdateStatus] Blocked delivery: digital payment order ${orderId} has no selected proof file.`);
        return;
      }
    }

    try {
      setUpdatingOrderId(orderId);
      setError(null);

      let publicProofUrl = null;

      // 2. Upload file if selected
      if (newStatus === 'delivered' && selectedFile) {
        const fileExt = selectedFile.name.split('.').pop();
        const fileName = `${orderId}-${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        console.log(`[Upload] upload start: Order: ${orderId}, Target File: ${filePath}`);

        // Upload to storage bucket using standard supabase client (subject to database RLS policies)
        const { error: uploadError } = await supabase.storage
          .from('payment-proofs')
          .upload(filePath, selectedFile);

        if (uploadError) {
          console.error(`[Upload] upload failure: Order: ${orderId}, Error:`, uploadError);
          throw new Error(`Payment proof upload failed: ${uploadError.message || uploadError}`);
        }

        console.log(`[Upload] upload success: Order: ${orderId}, File: ${filePath}`);

        // Get public URL using standard supabase client
        const { data: getUrlData } = supabase.storage
          .from('payment-proofs')
          .getPublicUrl(filePath);
        
        if (!getUrlData || !getUrlData.publicUrl) {
          console.error(`[Upload] getPublicUrl failure: Order: ${orderId}`);
          throw new Error('Failed to resolve the public URL of the uploaded image.');
        }
        
        publicProofUrl = getUrlData.publicUrl;
        console.log(`[Upload] resolved URL: Order: ${orderId}, URL: ${publicProofUrl}`);

        console.log(`[Database] Inserting payment proof record for Order: ${orderId}`);

        // Insert row in payment_proofs using standard supabase client
        const { data: insertedData, error: insertError } = await supabase
          .from('payment_proofs')
          .insert({
            order_id: orderId,
            image_url: publicProofUrl,
            uploaded_by: partner.id,
            verified: false
          })
          .select();
        
        if (insertError) {
          console.error(`[Database] database insert failure: Order: ${orderId}, Error:`, insertError);
          throw new Error(`Failed to save payment proof record: ${insertError.message}`);
        }

        console.log(`[Database] database insert success: Order: ${orderId}, Record:`, insertedData);

        // Update payment status to paid on orders table
        const { error: payError } = await supabase
          .from('orders')
          .update({ payment_status: 'paid' })
          .eq('id', orderId);
        
        if (payError) {
          throw new Error(`Failed to update payment status to paid: ${payError.message}`);
        }
      } else if (newStatus === 'delivered' && order.payment_mode === 'cash') {
        // Cash order delivered without file - automatically mark paid
        const { error: payError } = await supabase
          .from('orders')
          .update({ payment_status: 'paid' })
          .eq('id', orderId);
        
        if (payError) {
          throw new Error(`Failed to update cash payment status: ${payError.message}`);
        }
      }

      // 3. Update orders status
      const { error: orderError } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);
      
      if (orderError) {
        throw new Error(`Failed to update order status to ${newStatus}: ${orderError.message}`);
      }

      // 4. Update deliveries status
      const { error: deliveryError } = await supabase
        .from('deliveries')
        .update({ status: newStatus })
        .eq('id', deliveryId);
      
      if (deliveryError) {
        throw new Error(`Failed to update delivery assignment status: ${deliveryError.message}`);
      }

      // Clear loaded file references for this order
      setFiles(prev => {
        const copy = { ...prev };
        delete copy[orderId];
        return copy;
      });

      console.log(`[handleUpdateStatus] Completed successfully for Order: ${orderId}`);
      toast.success(translations.delivery_toast_success || 'Order updated successfully!');
      fetchData(); // Refresh list

    } catch (err) {
      console.error('[handleUpdateStatus] execution failure:', err);
      toast.error((translations.delivery_toast_failed || 'Failed to update status: ') + err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  };


  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/delivery');
  };

  const getStatusBadgeClass = (status) => {
    switch (status?.toLowerCase()) {
      case 'pending':
      case 'placed':
        return 'bg-amber-50 text-amber-700 ring-amber-600/20';
      case 'in_transit':
      case 'processing':
        return 'bg-sky-50 text-sky-700 ring-sky-600/20';
      case 'delivered':
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case 'cancelled':
        return 'bg-rose-50 text-rose-700 ring-rose-600/20';
      default:
        return 'bg-slate-50 text-slate-700 ring-slate-600/10';
    }
  };

  const activeOrders = orders.filter(
    (order) => order.status?.toLowerCase() !== 'delivered' && order.status?.toLowerCase() !== 'cancelled'
  );
  const completedOrders = orders.filter(
    (order) => order.status?.toLowerCase() === 'delivered' || order.status?.toLowerCase() === 'cancelled'
  );

  const renderOrderCard = (order) => {
    const customer = order.customers || {};
    const customerName = customer.name || translations.admin_guest_customer || 'Guest Customer';
    const customerPhone = customer.phone || order.phone || 'N/A';
    const customerAddress = order.address || 'N/A';
    const paymentMode = order.payment_mode?.toLowerCase() || '';
    const isUpiOrBank = ['upi', 'phonepe', 'google_pay', 'googlepay', 'paytm', 'bank_transfer', 'banktransfer'].includes(paymentMode);
    const hasFileSelected = !!files[order.id];

    return (
      <div
        key={order.id}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col text-left"
      >
        {/* Card Header */}
        <div className="bg-slate-50 border-b border-slate-100 px-3 py-2 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 block uppercase leading-none mb-0.5">
              {translations.delivery_order_id || 'Order ID'}
            </span>
            <span className="font-bold text-slate-900 text-[11px] leading-none">#{String(order.id).slice(0, 8).toUpperCase()}</span>
          </div>
          <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset ${getStatusBadgeClass(order.status)}`}>
            {translations['admin_status_' + order.status] || order.status || 'placed'}
          </span>
        </div>

        {/* Card Body */}
        <div className="p-3 space-y-2.5">
          {/* Customer Info */}
          <div>
            <h4 className="text-[9px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
              {translations.delivery_cust_dest || 'Customer & Destination'}
            </h4>
            <div className="text-xs">
              <div className="flex items-center justify-between">
                <div className="font-extrabold text-slate-800 text-xs">{customerName}</div>
                <a href={`tel:${customerPhone}`} className="text-emerald-600 font-bold text-[11px] hover:underline flex items-center gap-0.5">
                  📞 {customerPhone}
                </a>
              </div>
              <div className="text-slate-600 mt-1 bg-slate-50 border border-slate-100 rounded-lg p-2 text-[11px] font-semibold leading-normal flex flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex-1">{customerAddress}</span>
                  <button
                    onClick={() => {
                      let navigateUrl = '';
                      if (order.lat && order.lng) {
                        navigateUrl = `https://www.google.com/maps/dir/?api=1&destination=${order.lat},${order.lng}`;
                      } else {
                        let area = '';
                        let pincode = '';
                        const parts = customerAddress.split(',').map(p => p.trim()).filter(Boolean);
                        
                        if (parts.length > 0) {
                          const lastPart = parts[parts.length - 1];
                          if (/\d{5,6}/.test(lastPart)) {
                            pincode = lastPart;
                          }
                        }
                        
                        if (parts.length === 4) {
                          area = parts[1];
                        } else if (parts.length === 3) {
                          area = parts[1];
                        } else if (parts.length === 2) {
                          area = parts[0];
                        } else {
                          area = customerAddress;
                        }
                        
                        const searchableAddress = `${area} ${pincode}`.trim() || customerAddress;
                        navigateUrl = `https://maps.google.com/?q=${encodeURIComponent(searchableAddress)}`;
                      }
                      window.open(navigateUrl);
                    }}
                    className="flex-shrink-0 inline-flex items-center justify-center rounded bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold transition duration-150 active:scale-[0.98]"
                    title="Navigate to Customer"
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

          {/* Items display */}
          <div>
            <h4 className="text-[9px] font-bold uppercase text-slate-400 tracking-wider mb-0.5">
              {translations.delivery_items_list || 'Items list'}
            </h4>
            {order.order_items && order.order_items.length > 0 ? (
              <div className="bg-slate-50 border border-slate-100 rounded-lg p-2 space-y-1">
                {order.order_items.map((item) => {
                  const name = (language === 'te' ? item.variants?.products?.name_te : language === 'hi' ? item.variants?.products?.name_hi : '') || item.variants?.products?.name_en || 'Unknown Item';
                  const label = item.variants?.label ? ` (${item.variants.label})` : '';
                  return (
                    <div key={item.id} className="flex justify-between items-center text-[10px] text-slate-700 font-semibold">
                      <span className="truncate max-w-[180px]">{name}{label}</span>
                      <span className="text-slate-400">{translations.admin_items_count_suffix || 'x'}{item.quantity}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[10px] text-slate-400 italic">
                {translations.delivery_no_items || 'No items listed.'}
              </div>
            )}
          </div>

          {/* Total & Payment details */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <div className="text-xs">
              <span className="text-slate-400 block text-[9px] uppercase font-bold leading-none mb-0.5">
                {translations.delivery_pay_method || 'Payment Method'}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-slate-700 text-[11px] capitalize">
                  {paymentMode === 'cash' ? (translations.cashOnDelivery || 'Cash on Delivery') : (translations.upiPayment || 'QR Code / UPI')}
                </span>
                <span className={`text-[8px] font-extrabold uppercase px-1 py-0.2 rounded ${
                  order.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}>
                  {order.payment_status === 'paid'
                    ? (language === 'te' ? 'చెల్లించబడింది' : language === 'hi' ? 'भुगतान किया गया' : 'paid')
                    : (translations.admin_status_pending || 'pending')}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9px] uppercase font-bold leading-none mb-0.5">
                {translations.delivery_total_bill || 'Total Bill'}
              </span>
              <span className="text-sm font-extrabold text-slate-900">₹{Number(order.total_amount || 0).toFixed(2)}</span>
            </div>
          </div>

          {/* Status & Proof Upload Section */}
          {order.status !== 'delivered' && order.status !== 'cancelled' && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              {/* File selector for payment proof */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-[9px] font-bold uppercase text-slate-400 tracking-wider">
                    {translations.delivery_pay_proof || 'Payment Proof'} {isUpiOrBank ? <span className="text-rose-600 font-bold">*{translations.delivery_required || 'Required'}*</span> : <span className="text-slate-400 font-normal">({translations.delivery_optional || 'Optional'})</span>}
                  </label>
                  {isUpiOrBank && !hasFileSelected && (
                    <span className="text-[8px] text-amber-600 font-semibold">
                      {translations.delivery_attach_tip || 'Attach slip before delivering'}
                    </span>
                  )}
                </div>
                
                <input
                  type="file"
                  accept="image/*"
                  id={`file-input-${order.id}`}
                  onChange={(e) => handleFileChange(order.id, e.target.files[0])}
                  className="w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[10px] file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer border border-slate-200 rounded-lg p-0.5 bg-slate-50/50"
                />
                {hasFileSelected && (
                  <p className="text-[9px] text-emerald-600 font-semibold mt-0.5">
                    ✓ {translations.delivery_proof_attached || 'Proof attached'}: {files[order.id].name}
                  </p>
                )}
              </div>

              {/* Order Operations buttons */}
              <div className="flex gap-2 pt-0.5">
                {order.status !== 'in_transit' && (
                  <button
                    disabled={updatingOrderId === order.id}
                    onClick={() => handleUpdateStatus(order.id, order.deliveryId, 'in_transit')}
                    className="flex-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 text-xs shadow transition duration-150 active:scale-[0.98] disabled:opacity-50"
                  >
                    {updatingOrderId === order.id ? (translations.delivery_btn_updating || 'Updating...') : (translations.delivery_btn_start || 'Start Delivery')}
                  </button>
                )}
                
                <button
                  disabled={updatingOrderId === order.id || (isUpiOrBank && !hasFileSelected)}
                  onClick={() => handleUpdateStatus(order.id, order.deliveryId, 'delivered')}
                  className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold py-2 text-xs shadow transition duration-150 active:scale-[0.98]"
                >
                  {updatingOrderId === order.id ? (translations.delivery_btn_processing || 'Processing...') : (translations.delivery_btn_mark || 'Mark Delivered')}
                </button>

                <button
                  disabled={updatingOrderId === order.id}
                  onClick={() => handleUpdateStatus(order.id, order.deliveryId, 'cancelled')}
                  className="rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 font-bold px-2.5 py-2 text-xs transition duration-150 active:scale-[0.98]"
                >
                  {translations.delivery_btn_cancel || 'Cancel'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 font-sans">
      {/* Mobile Navbar */}
      <nav className="bg-slate-900 text-white shadow-md sticky top-0 z-50">
        <div className="max-w-md mx-auto px-3 py-2 flex items-center justify-between">
          <span className="font-extrabold text-base bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
            {translations.delivery_title || 'FreshMart Logistics'}
          </span>
          <div className="flex items-center gap-2">
            {/* Language Switcher */}
            <div className="flex gap-0.5 items-center shrink-0">
              {['en', 'te', 'hi'].map((lang) => (
                <button
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold transition cursor-pointer ${
                    language === lang
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                  style={{ minHeight: '26px' }}
                >
                  <span>{lang === 'en' ? 'EN' : lang === 'te' ? 'తె' : 'हि'}</span>
                </button>
              ))}
            </div>

            <button
              onClick={handleLogout}
              className="text-[10px] font-bold text-slate-300 bg-slate-800 hover:bg-rose-955/40 border border-slate-700 px-2 py-0.5 rounded transition duration-150"
              style={{ minHeight: '26px' }}
            >
              {translations.delivery_nav_sign_out || 'Sign out'}
            </button>
          </div>
        </div>
      </nav>

      {/* Main container optimized for mobile screens */}
      <main className="max-w-md mx-auto px-3 py-4">
        {/* Partner Profiling header */}
        {partner && (
          <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm mb-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 text-lg font-bold">
              🚚
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-800">{partner.name}</h2>
              <p className="text-[11px] text-slate-500 font-medium">{partner.phone} • {translations.delivery_active_partner || 'Active Partner'}</p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700 flex items-start gap-2 shadow-sm">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4 flex-shrink-0 mt-0.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-xs font-bold uppercase text-slate-400 tracking-wider">
            {translations.delivery_assigned_deliveries || 'Assigned Deliveries'} ({orders.length})
          </h3>
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-600 hover:text-emerald-700"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
            {translations.delivery_refresh || 'Refresh'}
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 bg-white rounded-xl border border-slate-200 shadow-sm">
            <span className="h-6 w-6 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent mb-2.5"></span>
            <p className="text-slate-500 text-xs font-medium">{translations.delivery_loading_orders || 'Loading assigned orders...'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center shadow-sm">
                <span className="text-2xl">📦</span>
                <h3 className="font-bold text-slate-800 mt-3 text-sm">{translations.delivery_no_orders || 'No orders assigned'}</h3>
                <p className="text-slate-500 text-[11px] mt-1">{translations.delivery_no_orders_sub || 'Orders assigned to you by the administrator will appear here.'}</p>
              </div>
            ) : (
              <>
                {/* Active orders */}
                {activeOrders.map((order) => renderOrderCard(order))}

                {activeOrders.length === 0 && (
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center shadow-sm">
                    <span className="text-2xl">📦</span>
                    <h3 className="font-bold text-slate-800 mt-3 text-sm">{translations.delivery_no_active || 'No active deliveries'}</h3>
                    <p className="text-slate-500 text-[11px] mt-1">{translations.delivery_no_active_sub || 'Active deliveries assigned to you will appear here.'}</p>
                  </div>
                )}

                {/* Collapsed completed orders section */}
                {completedOrders.length > 0 && (
                  <div className="mt-6 border-t border-slate-200 pt-4">
                    <button
                      id="completed-orders-toggle"
                      onClick={() => setCompletedExpanded(!completedExpanded)}
                      className="w-full flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200 shadow-sm hover:bg-slate-50 transition duration-150 active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-base">✅</span>
                        <span className="font-bold text-xs text-slate-700">
                          {translations.delivery_completed_orders || 'Completed Orders'} ({completedOrders.length})
                        </span>
                      </div>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth="2.5"
                        stroke="currentColor"
                        className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
                          completedExpanded ? 'rotate-180' : ''
                        }`}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                      </svg>
                    </button>

                    {completedExpanded && (
                      <div className="mt-3 space-y-3">
                        {completedOrders.map((order) => renderOrderCard(order))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default DeliveryDashboard;
