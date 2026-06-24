import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase.js';
import toast from 'react-hot-toast';
import { useLanguage } from '../context/LanguageContext.jsx';

const Orders = () => {
  const { translations } = useLanguage();
  const [phone, setPhone] = useState(() => localStorage.getItem('freshmart_phone') || '');
  const [orders, setOrders] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const savedPhone = localStorage.getItem('freshmart_phone');
    if (savedPhone) {
      performFetchOrders(savedPhone);
    }
  }, []);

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

  const performFetchOrders = async (phoneNum) => {
    const cleanPhone = phoneNum.trim();
    if (!cleanPhone) {
      toast.error(translations.toastPhoneError || 'Please enter a phone number');
      return;
    }

    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const alternatePhone = cleanPhone.startsWith('0') ? cleanPhone.slice(1) : '0' + cleanPhone;

      const { data, error: fetchError } = await supabase
        .from('orders')
        .select(`
          id,
          created_at,
          status,
          total_amount,
          order_items (
            id,
            quantity,
            price,
            variants (
              id,
              label,
              unit,
              products (
                id,
                name_en,
                name_te,
                name_hi
              )
            )
          )
        `)
        .or(`phone.eq.${cleanPhone},phone.eq.${alternatePhone}`)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setOrders(data || []);
    } catch (err) {
      console.error('Error fetching customer orders:', err);
      setError(err.message || translations.toastFetchFailed);
    } finally {
      setLoading(false);
    }
  };

  const isValidIndianPhone = (phone) => {
    const cleaned = phone.replace(/\D/g, ''); // remove non-digits
    return /^[6-9]\d{9}$/.test(cleaned);
  };

  const fetchOrders = async (e) => {
    e.preventDefault();
    if (!isValidIndianPhone(phone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number');
      return;
    }
    performFetchOrders(phone);
  };

  const getStatusBadgeClass = (status) => {
    switch (status?.toLowerCase()) {
      case 'pending':
      case 'placed':
        return 'bg-amber-50 text-amber-700 ring-amber-600/20';
      case 'in_transit':
      case 'processing':
      case 'shipped':
        return 'bg-sky-50 text-sky-700 ring-sky-600/20';
      case 'delivered':
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case 'cancelled':
        return 'bg-rose-50 text-rose-700 ring-rose-600/20';
      default:
        return 'bg-slate-50 text-slate-700 ring-slate-600/10';
    }
  };

  const formatStatus = (status) => {
    if (!status) return 'Placed';
    if (status.toLowerCase() === 'in_transit') return 'In Transit';
    return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
  };

  return (
    <div className="min-h-screen bg-slate-100 font-sans">
      {/* Top Navbar */}
      <nav className="bg-slate-900 text-white shadow-md sticky top-0 z-50">
        <div className="max-w-md mx-auto px-3 py-2.5 flex items-center justify-between">
          <Link to="/" className="font-extrabold text-sm bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
            🛒 FreshMart
          </Link>
          <Link to="/" className="text-[10px] font-bold text-slate-300 hover:text-white bg-slate-800 px-2.5 py-1.2 rounded-lg transition">
            {translations.backToHome}
          </Link>
        </div>
      </nav>

      {/* Main Container */}
      <main className="max-w-md mx-auto px-3 py-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm mb-4">
          <h2 className="text-base font-black text-slate-900 mb-1">{translations.trackYourOrders}</h2>
          <p className="text-[10px] text-slate-400 font-bold mb-3">{translations.enterPhoneNumberText}</p>

          <form onSubmit={fetchOrders} className="space-y-3">
            <div>
              <input
                type="tel"
                maxLength={10}
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder={translations.phoneNumberPlaceholder}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 focus:bg-white transition"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 text-xs shadow transition active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent mr-1.5"></span>
                  {translations.processing}
                </>
              ) : (
                translations.viewMyOrders
              )}
            </button>
          </form>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-[11px] font-bold text-rose-700 flex items-start gap-2 shadow-sm">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5 flex-shrink-0 mt-0.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {searched && !loading && (
          <div className="space-y-3">
            <h3 className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">{translations.myOrders} ({orders.length})</h3>
            
            {orders.map((order) => (
              <div key={order.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
                {/* Header */}
                <div className="bg-slate-50 border-b border-slate-100 p-3 flex items-center justify-between">
                  <div>
                    <span className="text-[8px] font-bold text-slate-400 block uppercase">{translations.orderId}</span>
                    <span className="font-bold text-slate-900 text-xs">#{String(order.id).slice(0, 8).toUpperCase()}</span>
                  </div>
                  <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ring-1 ring-inset ${getStatusBadgeClass(order.status)}`}>
                    {formatStatus(order.status)}
                  </span>
                </div>

                {/* Body */}
                <div className="p-3 space-y-2.5">
                  <div>
                    <span className="text-[8px] font-bold uppercase text-slate-400 tracking-wider block mb-0.5">{translations.orderedOn}</span>
                    <span className="text-[10px] font-bold text-slate-600">
                      {order.created_at ? new Date(order.created_at).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : 'N/A'}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-[8px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.items}</h4>
                    {order.order_items && order.order_items.length > 0 ? (
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 space-y-1">
                        {order.order_items.map((item) => {
                          const name = capitalizeName(item.variants?.products?.name_en || 'Unknown Item');
                          const label = getVariantDisplay(item.variants);
                          const variantText = label ? ` (${label})` : '';
                          return (
                            <div key={item.id} className="flex justify-between items-center text-[11px] text-slate-700 font-semibold">
                              <span>{name}{variantText}</span>
                              <span className="text-slate-400">{translations.quantityLabel}: {item.quantity}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-400 italic">No items listed.</div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-slate-400 text-[9px] uppercase font-bold">{translations.totalBill}</span>
                    <span className="text-sm font-black text-slate-900">₹{Number(order.total_amount || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ))}

            {orders.length === 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
                <span className="text-2xl">📦</span>
                <h3 className="font-bold text-slate-800 mt-2 text-sm">{translations.noOrdersFound}</h3>
                <p className="text-slate-400 text-[10px] mt-0.5">{translations.noOrdersFoundSub} ({phone})</p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default Orders;
