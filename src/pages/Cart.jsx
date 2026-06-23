import { useCart } from '../context/CartContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { Link, useNavigate } from 'react-router-dom';

const Cart = () => {
  const { cartItems, updateQuantity, removeFromCart, totalPrice } = useCart();
  const { language, translations } = useLanguage();
  const navigate = useNavigate();

  const getItemName = (item) => {
    if (language === 'te') return item.name_te || item.name_en;
    if (language === 'hi') return item.name_hi || item.name_en;
    return item.name_en;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-2xl px-3 py-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
          <h1 className="text-xl font-black text-slate-900">{translations.cart || 'Cart'}</h1>
          <Link to="/" className="text-xs font-bold text-sky-600 hover:text-sky-700 transition">
            &larr; {translations.backToShopping}
          </Link>
        </div>

        {cartItems.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200/60">
            <div className="text-4xl mb-3">🛒</div>
            <h2 className="text-sm font-bold text-slate-900 mb-1">{translations.emptyCart}</h2>
            <p className="text-xs text-slate-400 mb-4">{translations.emptyCartSub}</p>
            <Link to="/" className="inline-flex rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-sky-600 transition">
              {translations.startShopping}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/60 divide-y divide-slate-100">
              {cartItems.map((item) => (
                <div key={item.id} className="flex flex-row items-center py-4 first:pt-0 last:pb-0 gap-4">
                  <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-slate-100 flex items-center justify-center">
                    {item.image ? (
                      <img src={item.image} alt={getItemName(item)} className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-2xl">🛍️</span>
                    )}
                  </div>
                  
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">{getItemName(item)}</h3>
                        {item.variantLabel && <p className="text-[10px] text-slate-400 font-semibold">{item.variantLabel}</p>}
                      </div>
                      <p className="text-xs sm:text-sm font-black text-sky-600">₹{(Number(item.price) * Number(item.quantity)).toFixed(2)}</p>
                    </div>
                    
                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="flex items-center rounded-lg ring-1 ring-slate-200 bg-slate-50 overflow-hidden">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="px-2 py-1 text-slate-500 hover:text-slate-900 text-xs font-bold transition"
                        >
                          -
                        </button>
                        <span className="px-3 py-0.5 text-xs font-bold text-slate-900 bg-white border-x border-slate-200">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="px-2 py-1 text-slate-500 hover:text-slate-900 text-xs font-bold transition"
                        >
                          +
                        </button>
                      </div>
                      
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="text-[11px] font-bold text-red-500 hover:text-red-700 transition"
                      >
                        {translations.remove}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/60">
              <div className="flex justify-between items-center text-sm font-bold text-slate-900 mb-4">
                <span>{translations.total || 'Total'}</span>
                <span className="text-lg text-sky-600 font-black">₹{totalPrice.toFixed(2)}</span>
              </div>
              <button
                onClick={() => navigate('/checkout')}
                className="w-full rounded-xl bg-slate-900 py-2.5 text-center text-xs sm:text-sm font-bold text-white hover:bg-sky-600 transition"
              >
                {translations.proceedToCheckout}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
