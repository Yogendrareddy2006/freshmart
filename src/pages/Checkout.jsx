import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { supabase } from '../supabase.js';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix leaflet default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function LocationPicker({ position, setPosition }) {
  useMapEvents({
    click(e) {
      setPosition([e.latlng.lat, e.latlng.lng]);
    }
  });
  return position ? <Marker position={position} /> : null;
}

const Checkout = () => {
  const { cartItems, totalPrice, clearCart } = useCart();
  const { translations, language } = useLanguage();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState(() => localStorage.getItem('freshmart_phone') || '');
  const [houseNo, setHouseNo] = useState('');
  const [area, setArea] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pincode, setPincode] = useState('');
  const [addressMethod, setAddressMethod] = useState('manual');
  const [apartmentName, setApartmentName] = useState('');
  const [flatNo, setFlatNo] = useState('');
  const [floor, setFloor] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('delivery');
  const [paymentMode, setPaymentMode] = useState('cash');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pinPosition, setPinPosition] = useState(null);
  const [userPosition, setUserPosition] = useState(null);
  const [deliveryCharge, setDeliveryCharge] = useState(50);
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState(null);

  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [manualPosition, setManualPosition] = useState(null); // { lat, lng }
  const [lastSelectedSuggestion, setLastSelectedSuggestion] = useState('');

  useEffect(() => {
    if (!area || area.length < 4 || area === lastSelectedSuggestion) {
      setSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setSuggestionsLoading(true);
      setShowSuggestions(true);
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(area)}&format=json&countrycodes=in&limit=5&addressdetails=1`,
          { headers: { 'Accept-Language': 'en' } }
        );
        const data = await response.json();
        setSuggestions(data || []);
      } catch (err) {
        console.error('Error fetching suggestions:', err);
        setSuggestions([]);
      } finally {
        setSuggestionsLoading(false);
      }
    }, 600);

    return () => clearTimeout(delayDebounceFn);
  }, [area, lastSelectedSuggestion]);

  const handleSelectSuggestion = (suggestion) => {
    setLastSelectedSuggestion(suggestion.display_name);
    setArea(suggestion.display_name);
    if (suggestion.address && suggestion.address.postcode) {
      setPincode(suggestion.address.postcode);
    }
    setManualPosition({
      lat: Number(suggestion.lat),
      lng: Number(suggestion.lon)
    });
    setSuggestions([]);
    setShowSuggestions(false);
  };

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPosition([pos.coords.latitude, pos.coords.longitude]);
        setPinPosition([pos.coords.latitude, pos.coords.longitude]);
      },
      () => setUserPosition([16.3067, 80.4365]),
      { timeout: 5000 }
    );
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await supabase
          .from('store_settings')
          .select('*')
          .eq('id', '75e8459c-a9d9-4723-bb41-286d8afcd3e7')
          .maybeSingle();
        if (data) {
          setDeliveryCharge(Number(data.delivery_charge));
          setFreeDeliveryAbove(data.free_delivery_above !== null ? Number(data.free_delivery_above) : null);
        }
      } catch (err) {
        console.error('Error fetching store settings:', err);
      }
    };
    fetchSettings();
  }, []);

  // If cart is empty, user shouldn't be here
  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-slate-900 mb-4">{translations.emptyCart}</h2>
          <button onClick={() => navigate('/')} className="rounded-2xl bg-slate-900 px-6 py-3 text-white">
            {translations.startShopping}
          </button>
        </div>
      </div>
    );
  }

  const isValidIndianPhone = (phone) => {
    const cleaned = phone.replace(/\D/g, ''); // remove non-digits
    return /^[6-9]\d{9}$/.test(cleaned);
  };

  const handlePlaceOrder = async (e) => {
    console.log('cartItems:', cartItems, 'totalPrice:', totalPrice);
    e.preventDefault();

    if (!isValidIndianPhone(phone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number');
      return;
    }

    setLoading(true);
    setError(null);

    let combinedAddress = 'Pickup';
    let latitude = null;
    let longitude = null;

    if (deliveryMode === 'delivery') {
      if (addressMethod === 'manual') {
        combinedAddress = [houseNo.trim(), area.trim(), landmark.trim(), pincode.trim()].filter(Boolean).join(', ');
        if (manualPosition) {
          latitude = manualPosition.lat;
          longitude = manualPosition.lng;
        }
      } else {
        if (!pinPosition) {
          setError(translations.pleaseDropPinError);
          setLoading(false);
          return;
        }
        latitude = pinPosition[0];
        longitude = pinPosition[1];
        combinedAddress = [flatNo.trim(), floor.trim() ? `Floor ${floor.trim()}` : '', apartmentName.trim()].filter(Boolean).join(', ');
      }
    }

    try {
      // 1. Handle Customer record
      let customerId = null;
      const { data: existingCustomers, error: checkError } = await supabase
        .from('customers')
        .select('id')
        .eq('phone', phone)
        .limit(1);

      if (checkError) throw new Error(checkError.message);
      
      if (existingCustomers && existingCustomers.length > 0) {
        customerId = existingCustomers[0].id;
        const { error: updateCustErr } = await supabase
          .from('customers')
          .update({ name })
          .eq('id', customerId);
        if (updateCustErr) throw new Error(updateCustErr.message);
      } else {
        const { data: newCust, error: custErr } = await supabase
          .from('customers')
          .insert({ name, phone, address: combinedAddress || null })
          .select()
          .limit(1);
        if (custErr) throw new Error(custErr.message);
        if (!newCust || newCust.length === 0) throw new Error('Customer creation failed.');
        customerId = newCust[0].id;
      }

      if (!customerId) {
        throw new Error('Customer ID could not be resolved.');
      }

      // 2. Insert Order
      const cartTotal = Number(totalPrice || 0);
      const isFreeDelivery = freeDeliveryAbove !== null && cartTotal >= freeDeliveryAbove;
      const calculatedDeliveryFee = (deliveryMode === 'delivery' && !isFreeDelivery) ? deliveryCharge : 0;
      const finalTotal = cartTotal + calculatedDeliveryFee;

      console.log('total_amount before insert:', finalTotal);

      const orderPayload = {
        phone,
        address: combinedAddress || null,
        delivery_mode: deliveryMode,
        payment_mode: paymentMode,
        total_amount: finalTotal,
        status: 'pending',
        customer_id: customerId,
        lat: latitude,
        lng: longitude,
        delivery_charge: calculatedDeliveryFee
      };

      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert(orderPayload)
        .select();

      if (orderError) throw new Error(orderError.message);
      if (!orderData || orderData.length === 0) throw new Error('Order creation failed.');

      const orderId = orderData[0].id;

      // 3. Insert Order Items
      const itemsPayload = cartItems.map(item => ({
        order_id: orderId,
        product_id: item.product_id,
        variant_id: item.id !== item.product_id ? item.id : null,
        quantity: item.quantity,
        price: item.price
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(itemsPayload);

      if (itemsError) throw new Error(itemsError.message);

      clearCart();
      navigate('/order-success');
    } catch (err) {
      console.error('Checkout Error:', err);
      setError(err.message || translations.toastPlaceOrderFailed);
    } finally {
      setLoading(false);
    }
  };

  const isFreeDelivery = freeDeliveryAbove !== null && totalPrice >= freeDeliveryAbove;
  const deliveryFee = (deliveryMode === 'delivery' && !isFreeDelivery) ? deliveryCharge : 0;
  const finalTotal = totalPrice + deliveryFee;

  const getItemName = (item) => {
    if (language === 'te') return item.name_te || item.name_en;
    if (language === 'hi') return item.name_hi || item.name_en;
    return item.name_en;
  };

  return (
    <div className="min-h-screen bg-slate-50 py-4">
      <div className="mx-auto max-w-4xl px-3 sm:px-6 lg:px-8">
        
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
          <h1 className="text-xl font-black text-slate-900">{translations.checkout}</h1>
          <Link to="/cart" className="text-xs font-bold text-sky-600 hover:text-sky-700 transition">
            &larr; {translations.backToCart}
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-600 ring-1 ring-red-200">
            {error}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-12">
          
          {/* Left Column: Form */}
          <div className="lg:col-span-7">
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
              
              {/* Delivery Option */}
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/60">
                <h2 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-3">{translations.deliveryOptions}</h2>
                <div className="grid grid-cols-2 gap-3">
                  <label className={`cursor-pointer rounded-xl border-2 p-3 transition flex flex-col justify-between ${deliveryMode === 'delivery' ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                    <input type="radio" name="deliveryMode" value="delivery" checked={deliveryMode === 'delivery'} onChange={() => setDeliveryMode('delivery')} className="sr-only" />
                    <div className="font-bold text-slate-900 text-xs">{translations.delivery}</div>
                    <div className="text-[10px] text-slate-400 font-semibold mt-1">
                      {isFreeDelivery ? translations.freeDelivery : `₹${deliveryCharge} ${translations.deliveryFeeSuffix}`}
                    </div>
                  </label>
                  <label className={`cursor-pointer rounded-xl border-2 p-3 transition flex flex-col justify-between ${deliveryMode === 'pickup' ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                    <input type="radio" name="deliveryMode" value="pickup" checked={deliveryMode === 'pickup'} onChange={() => setDeliveryMode('pickup')} className="sr-only" />
                    <div className="font-bold text-slate-900 text-xs">{translations.pickup}</div>
                    <div className="text-[10px] text-slate-400 font-semibold mt-1">{translations.free}</div>
                  </label>
                </div>
              </div>

              {/* Contact Details */}
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/60 space-y-3">
                <h2 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-1">{translations.contactDetails}</h2>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.nameLabel}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={translations.namePlaceholder}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.phoneLabel}</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder={translations.phonePlaceholder}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                </div>
                
                {deliveryMode === 'delivery' && (
                  <div className="space-y-3 pt-2">
                    <h3 className="text-xs font-bold uppercase text-slate-900 border-b border-slate-100 pb-1.5">{translations.deliveryAddress}</h3>
                    
                    {/* Address Method Selector */}
                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <label className={`cursor-pointer rounded-xl border-2 p-3 transition flex flex-col items-center justify-center text-center ${addressMethod === 'manual' ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                        <input type="radio" name="addressMethod" value="manual" checked={addressMethod === 'manual'} onChange={() => setAddressMethod('manual')} className="sr-only" />
                        <div className="font-bold text-slate-900 text-xs">{translations.addressMethodManual}</div>
                      </label>
                      <label className={`cursor-pointer rounded-xl border-2 p-3 transition flex flex-col items-center justify-center text-center ${addressMethod === 'map' ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                        <input type="radio" name="addressMethod" value="map" checked={addressMethod === 'map'} onChange={() => setAddressMethod('map')} className="sr-only" />
                        <div className="font-bold text-slate-900 text-xs">{translations.addressMethodMap}</div>
                      </label>
                    </div>

                    {addressMethod === 'manual' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fadeIn">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">{translations.houseNoLabel}</label>
                          <input
                            type="text"
                            required={deliveryMode === 'delivery' && addressMethod === 'manual'}
                            value={houseNo}
                            onChange={(e) => setHouseNo(e.target.value)}
                            placeholder={translations.houseNoPlaceholder}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                          />
                        </div>
                        <div className="relative">
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">{translations.areaLabel}</label>
                          <input
                            type="text"
                            required={deliveryMode === 'delivery' && addressMethod === 'manual'}
                            value={area}
                            onChange={(e) => setArea(e.target.value)}
                            placeholder={translations.areaPlaceholder}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                            onFocus={() => setShowSuggestions(true)}
                            onBlur={() => setTimeout(() => setShowSuggestions(false), 250)}
                          />
                          
                          {showSuggestions && area.length >= 4 && area !== lastSelectedSuggestion && (
                            <div className="absolute left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                              {suggestionsLoading ? (
                                <div className="flex items-center justify-center py-4 px-3 gap-2 text-xs text-slate-500 font-semibold">
                                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-500 border-t-transparent"></span>
                                  Loading suggestions...
                                </div>
                              ) : suggestions.length > 0 ? (
                                suggestions.map((s, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => handleSelectSuggestion(s)}
                                    className="w-full text-left rounded-lg px-3 py-2 text-xs hover:bg-slate-50 font-medium text-slate-700 transition leading-tight cursor-pointer"
                                  >
                                    📍 {s.display_name}
                                  </button>
                                ))
                              ) : (
                                <div className="py-3 px-3 text-xs text-slate-400 font-semibold italic text-center">
                                  No suggestions found — you can type manually
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                            {translations.landmarkLabel} ({language === 'te' ? 'ఐచ్ఛికం' : language === 'hi' ? 'वैकल्पिक' : 'Optional'})
                          </label>
                          <input
                            type="text"
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            placeholder={translations.landmarkPlaceholder}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">{translations.pincodeLabel}</label>
                          <input
                            type="number"
                            required={deliveryMode === 'delivery' && addressMethod === 'manual'}
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value)}
                            placeholder={translations.pincodePlaceholder}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 animate-fadeIn">
                        <p className="text-[10px] text-sky-700 font-bold bg-sky-50 border border-sky-100 rounded-lg p-2">
                          {translations.tapMapTip}
                        </p>
                        <div className="mt-2">
                          <MapContainer 
                            key={userPosition ? userPosition.join(',') : 'default'}
                            center={userPosition || [16.3067, 80.4365]} 
                            zoom={15} 
                            style={{height: '240px', width: '100%', borderRadius: '10px'}}
                          >
                            <TileLayer url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png' />
                            <LocationPicker position={pinPosition} setPosition={setPinPosition} />
                          </MapContainer>
                          {pinPosition && (
                            <p className="text-[10px] text-emerald-600 font-bold mt-1">
                              {translations.pinnedSuccess}: {pinPosition[0].toFixed(5)}, {pinPosition[1].toFixed(5)}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">{translations.flatNoLabel}</label>
                            <input
                              type="text"
                              required={deliveryMode === 'delivery' && addressMethod === 'map'}
                              value={flatNo}
                              onChange={(e) => setFlatNo(e.target.value)}
                              placeholder={translations.flatNoPlaceholder}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">{translations.apartmentLabel}</label>
                            <input
                              type="text"
                              value={apartmentName}
                              onChange={(e) => setApartmentName(e.target.value)}
                              placeholder={translations.apartmentPlaceholder}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">{translations.floorLabel}</label>
                            <input
                              type="text"
                              value={floor}
                              onChange={(e) => setFloor(e.target.value)}
                              placeholder={translations.floorPlaceholder}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Payment Option */}
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/60">
                <h2 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-3">{translations.paymentMethod}</h2>
                <div className="space-y-2">
                  {[
                    { id: 'cash', label: translations.cashOnDelivery },
                    { id: 'upi', label: translations.upiPayment }
                  ].map((option) => (
                    <label key={option.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition ${paymentMode === option.id ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                      <input type="radio" name="paymentMode" value={option.id} checked={paymentMode === option.id} onChange={() => setPaymentMode(option.id)} className="h-4.5 w-4.5 text-sky-600 focus:ring-sky-500" />
                      <span className="font-bold text-slate-900 text-xs">{option.label}</span>
                    </label>
                  ))}
                </div>

                {paymentMode === 'upi' && (
                  <div className="mt-3 flex flex-col items-center justify-center p-3 border border-dashed border-slate-200 rounded-xl bg-slate-50">
                    <img 
                      src="https://nxbofzsvltmpkyvvgypb.supabase.co/storage/v1/object/public/store-assets/upi-qr.png.png" 
                      alt="UPI QR Code" 
                      className="w-32 h-32 object-contain rounded-lg shadow-sm bg-white"
                    />
                    <p className="mt-2 text-center text-[10px] font-bold text-slate-500 leading-tight">
                      {translations.upiInstruction}
                    </p>
                  </div>
                )}
              </div>

            </form>
          </div>

          {/* Right Column: Order Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/60">
              <h2 className="text-xs font-black uppercase text-slate-400 tracking-wider mb-4">{translations.orderSummary}</h2>
              
              <div className="space-y-3 max-h-[30vh] overflow-y-auto pr-1 mb-4">
                {cartItems.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 flex items-center justify-center">
                      {item.image ? (
                        <img src={item.image} alt={getItemName(item)} className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-xl">🛍️</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{getItemName(item)}</p>
                      {item.variantLabel && <p className="text-[9px] text-slate-400 font-semibold">{item.variantLabel}</p>}
                      <p className="text-[9px] text-slate-400 font-semibold mt-0.5">{translations.quantityLabel}: {item.quantity}</p>
                    </div>
                    <div className="text-xs font-bold text-slate-900">
                      ₹{(Number(item.price) * Number(item.quantity)).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4">
                <div className="flex justify-between text-xs text-slate-500 font-medium">
                  <span>{translations.subtotal}</span>
                  <span>₹{totalPrice.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500 font-medium">
                  <span>{translations.deliveryFee}</span>
                  <span>{deliveryFee === 0 ? translations.free : `₹${deliveryFee.toFixed(2)}`}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-100">
                  <span>{translations.total}</span>
                  <span className="text-sky-600">₹{finalTotal.toFixed(2)}</span>
                </div>
              </div>

              <button
                type="submit"
                form="checkout-form"
                disabled={loading}
                className="mt-4 w-full rounded-xl bg-slate-900 py-2.5 text-center text-xs sm:text-sm font-bold text-white hover:bg-sky-600 transition disabled:opacity-70 flex items-center justify-center gap-1.5 shadow-sm"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                    {translations.processing}
                  </>
                ) : (
                  translations.placeOrder
                )}
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Checkout;
