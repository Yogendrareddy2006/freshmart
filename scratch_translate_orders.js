import fs from 'fs';

const file = 'src/pages/admin/AdminOrders.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Imports and state hook
content = content.replace(
  "import toast from 'react-hot-toast';",
  "import toast from 'react-hot-toast';\nimport { useLanguage } from '../../context/LanguageContext.jsx';"
);

content = content.replace(
  "const AdminOrders = () => {",
  "const AdminOrders = () => {\n  const { language, setLanguage, translations } = useLanguage();"
);

// 2. Toasts inside AdminOrders.jsx
content = content.replace(
  "toast.success('Delivery partner assigned successfully!');",
  "toast.success(translations.admin_orders_partner_assigned_success || 'Delivery partner assigned successfully!');"
);
content = content.replace(
  "toast.success('Delivery partner unassigned successfully!');",
  "toast.success(translations.admin_orders_partner_unassigned_success || 'Delivery partner unassigned successfully!');"
);

// 3. renderPaymentStatusBadge helper
content = content.replace(
  "Cash (Proof Uploaded)",
  "{\`Cash (\${language === 'te' ? 'రుజువు అప్‌లోడ్ చేయబడింది' : language === 'hi' ? 'प्रमाण अपलोड किया गया' : 'Proof Uploaded'})\`}"
);
content = content.replace(
  "Cash on Delivery",
  "{translations.cashOnDelivery || 'Cash on Delivery'}"
);
content = content.replace(
  "Proof Uploaded",
  "{language === 'te' ? 'రుజువు అప్‌లోడ్ చేయబడింది' : language === 'hi' ? 'प्रमाण अपलोड किया गया' : 'Proof Uploaded'}"
);
content = content.replace(
  "Proof Missing",
  "{language === 'te' ? 'రుజువు లేదు' : language === 'hi' ? 'प्रमाण गायब है' : 'Proof Missing'}"
);

// 4. Navbar Links & Sign Out
content = content.replace(
  'FreshMart Admin',
  "{translations.admin_title || 'FreshMart Admin'}"
);
content = content.replace(
  '>\n                  Dashboard',
  `>{translations.admin_nav_dashboard || 'Dashboard'}`
);
content = content.replace(
  '>\n                  Categories',
  `>{translations.admin_nav_categories || 'Categories'}`
);
content = content.replace(
  '>\n                  Orders',
  `>{translations.admin_nav_orders || 'Orders'}`
);
content = content.replace(
  '>\n                  Products',
  `>{translations.admin_nav_products || 'Products'}`
);

// Replace sign out button with translation + language switcher
const signOutTarget = `<button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/40 border border-slate-700 hover:border-rose-900/60 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-rose-200 transition duration-150"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
              </svg>
              Sign out
            </button>`;

const signOutReplacement = `<div className="flex items-center gap-3">
              {/* Language Switcher */}
              <div className="flex gap-1 items-center shrink-0">
                {['en', 'te', 'hi'].map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className={\`rounded-lg px-2 py-0.5 text-[10px] font-bold transition cursor-pointer flex items-center justify-center \${
                      language === lang
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }\`}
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
            </div>`;

content = content.replace(signOutTarget, signOutReplacement);

// 5. Header Title
content = content.replace(
  '<h1 className="text-xl font-black text-slate-900 tracking-tight">Orders Manager</h1>',
  '<h1 className="text-xl font-black text-slate-900 tracking-tight">{translations.admin_orders_title || \'Orders Manager\'}</h1>'
);
content = content.replace(
  '<p className="text-[11px] text-slate-400 font-semibold mt-0.5">Review orders, filter workflows, handle payments, and dispatch with delivery partners.</p>',
  '<p className="text-[11px] text-slate-400 font-semibold mt-0.5">{translations.admin_orders_subtitle}</p>'
);
content = content.replace(
  'Refresh Orders\n          </button>',
  '{translations.admin_refresh_orders || \'Refresh Orders\'}\n          </button>'
);
content = content.replace(
  '<h3 className="font-bold text-rose-800">Error Loading Data</h3>',
  '<h3 className="font-bold text-rose-800">{translations.admin_error_loading || \'Error Loading Data\'}</h3>'
);

// 6. Filters
content = content.replace(
  '<h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Filter by Status</h3>',
  '<h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">{translations.admin_orders_filter_status || \'Filter by Status\'}</h3>'
);
content = content.replace(
  "{['all', 'placed', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => (",
  "{['all', 'placed', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => {\n                const label = status === 'all' ? (translations.admin_orders_filter_all || 'all') : (translations['admin_status_' + status] || status);"
);
// replace status text in map
content = content.replace(
  '                   {status}\n                </button>',
  '                   {label}\n                </button>'
);

content = content.replace(
  '<h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Filter by Order Type</h3>',
  '<h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">{translations.admin_orders_filter_type || \'Filter by Order Type\'}</h3>'
);
content = content.replace(
  "{['all', 'delivery', 'pickup'].map((type) => (",
  "{['all', 'delivery', 'pickup'].map((type) => {\n                const label = type === 'all' ? (translations.admin_orders_filter_all || 'all') : type === 'delivery' ? (translations.admin_orders_filter_delivery || 'delivery') : (translations.admin_orders_filter_pickup || 'pickup');"
);
// replace type text in map
content = content.replace(
  '                   {type}\n                </button>',
  '                   {label}\n                </button>'
);

content = content.replace(
  '<p className="text-slate-400 font-bold text-xs mt-3">Loading store orders list...</p>',
  '<p className="text-slate-400 font-bold text-xs mt-3">{translations.admin_orders_loading_list || \'Loading store orders list...\'}</p>'
);

// 7. Order Cards
content = content.replace(
  '<span className="text-[10px] font-bold text-slate-400">Order:</span>',
  '<span className="text-[10px] font-bold text-slate-400">{translations.admin_orders_lbl_order || \'Order:\'}</span>'
);
content = content.replace(
  '<span className="font-bold block text-slate-400 text-[8px] uppercase">Placed On</span>',
  '<span className="font-bold block text-slate-400 text-[8px] uppercase">{translations.admin_orders_lbl_placed_on || \'Placed On\'}</span>'
);
content = content.replace(
  '<span className="font-bold block text-slate-400 text-[8px] uppercase">Payment Mode</span>',
  '<span className="font-bold block text-slate-400 text-[8px] uppercase">{translations.admin_orders_lbl_payment_mode || \'Payment Mode\'}</span>'
);
content = content.replace(
  '<span className="font-bold block text-slate-400 text-[8px] uppercase">Payment Status</span>',
  '<span className="font-bold block text-slate-400 text-[8px] uppercase">{translations.admin_orders_lbl_payment_status || \'Payment Status\'}</span>'
);

// payment status options
content = content.replace(
  `<option value="pending">Pending</option>
                           <option value="paid">Paid</option>
                           <option value="refunded">Refunded</option>`,
  `<option value="pending">{translations.admin_status_pending || 'Pending'}</option>
                           <option value="paid">{language === 'te' ? 'చెల్లించబడింది' : language === 'hi' ? 'भुगतान किया गया' : 'Paid'}</option>
                           <option value="refunded">{language === 'te' ? 'రీఫండ్ చేయబడింది' : language === 'hi' ? 'रिफंड किया गया' : 'Refunded'}</option>`
);

content = content.replace(
  'View Payment Proof\n                        </button>',
  '{translations.admin_orders_btn_view_proof || \'View Payment Proof\'}\n                        </button>'
);

// Customer details
content = content.replace(
  '<h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">Customer Details</h4>',
  '<h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_orders_lbl_cust_details || \'Customer Details\'}</h4>'
);

content = content.replace(
  "const customerName = order.customers?.name || 'Guest Customer';",
  "const customerName = order.customers?.name || translations.admin_guest_customer || 'Guest Customer';"
);
content = content.replace(
  "const customerAddress = order.address || order.customers?.last_address || 'Pickup';",
  "const customerAddress = order.address || order.customers?.last_address || translations.admin_orders_pickup_addr || 'Pickup';"
);
content = content.replace(
  'Navigate 📍\n                                </button>',
  '{translations.admin_orders_btn_navigate || \'Navigate 📍\'}\n                                </button>'
);
content = content.replace(
  '📍 Exact GPS Location',
  "{translations.admin_orders_gps_exact || '📍 Exact GPS Location'}"
);
content = content.replace(
  '🔍 Address Search',
  "{translations.admin_orders_gps_search || '🔍 Address Search'}"
);

// Items Ordered
content = content.replace(
  '<h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">Items Ordered</h4>',
  '<h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_th_items_ordered || \'Items Ordered\'}</h4>'
);
content = content.replace(
  '<span className="text-slate-400 font-black"> x {item.quantity}</span>',
  '<span className="text-slate-400 font-black"> {translations.admin_items_count_suffix || \'x\'} {item.quantity}</span>'
);
content = content.replace(
  'No items found in order\n                          </div>',
  '{translations.admin_orders_no_items || \'No items found in order\'}\n                          </div>'
);

// Delivery discounts
content = content.replace(
  'Delivery: ₹{order.delivery_charge}',
  "{translations.admin_orders_lbl_delivery || 'Delivery:'} ₹{order.delivery_charge}"
);
content = content.replace(
  'Discount: -₹{order.discount}',
  "{translations.admin_orders_lbl_discount || 'Discount:'} -₹{order.discount}"
);
content = content.replace(
  'Total: <span className="text-sky-600">₹{Number(order.total_amount || 0).toFixed(2)}</span>',
  "{translations.admin_orders_lbl_total || 'Total:'} <span className=\"text-sky-600\">₹{Number(order.total_amount || 0).toFixed(2)}</span>"
);

// Actions panel
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">Change Order Status</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_orders_lbl_change_status || \'Change Order Status\'}</label>'
);
content = content.replace(
  `<option value="placed">Placed</option>
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>`,
  `<option value="placed">{translations.admin_status_placed || 'Placed'}</option>
                        <option value="pending">{translations.admin_status_pending || 'Pending'}</option>
                        <option value="processing">{translations.admin_status_processing || 'Processing'}</option>
                        <option value="shipped">{translations.admin_status_shipped || 'Shipped'}</option>
                        <option value="delivered">{translations.admin_status_delivered || 'Delivered'}</option>
                        <option value="cancelled">{translations.admin_status_cancelled || 'Cancelled'}</option>`
);

content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">Assign Delivery Partner</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1">{translations.admin_orders_lbl_assign_partner || \'Assign Delivery Partner\'}</label>'
);
content = content.replace(
  '<option value="">-- Unassigned --</option>',
  '<option value="">{translations.admin_orders_lbl_unassigned || \'-- Unassigned --\'}</option>'
);
content = content.replace(
  'N/A - Store Pickup\n                        </div>',
  '{translations.admin_orders_lbl_pickup_na || \'N/A - Store Pickup\'}\n                        </div>'
);
content = content.replace(
  '<span className="text-slate-500">Delivery Status:</span>',
  '<span className="text-slate-500">{translations.admin_orders_lbl_deliv_status || \'Delivery Status:\'}</span>'
);

// Empty state
content = content.replace(
  '<h3 className="font-bold text-slate-800 mt-4 text-base">No orders found</h3>\n                <p className="text-slate-500 text-sm mt-1">Try modifying your filter categories or refreshing the list.</p>',
  '<h3 className="font-bold text-slate-800 mt-4 text-base">{translations.admin_orders_no_orders || \'No orders found\'}</h3>\n                <p className="text-slate-500 text-sm mt-1">{translations.admin_orders_no_orders_sub}</p>'
);

// 8. Payment Proof Modal
content = content.replace(
  'Payment Proof Verification\n                </h3>',
  '{translations.admin_proof_modal_title || \'Payment Proof Verification\'}\n                </h3>'
);
content = content.replace(
  'Order ID: <span className="text-slate-800">#{selectedProofOrder.id.toUpperCase()}</span>',
  '{translations.admin_proof_modal_order_id || \'Order ID:\'} <span className="text-slate-800">#{selectedProofOrder.id.toUpperCase()}</span>'
);
content = content.replace(
  'Fetching secure image...\n                    </div>',
  '{translations.admin_proof_modal_fetching || \'Fetching secure image...\'}\n                    </div>'
);
content = content.replace(
  'Error Loading Proof\n                  </h4>',
  '{translations.admin_proof_modal_error || \'Error Loading Proof\'}\n                  </h4>'
);
content = content.replace(
  '<h4 className="font-bold text-slate-800 text-sm">No Payment Proof Uploaded</h4>\n                  <p className="text-xs mt-1">The delivery partner has not uploaded a screenshot for this order yet.</p>',
  '<h4 className="font-bold text-slate-800 text-sm">{translations.admin_proof_modal_no_proof || \'No Payment Proof Uploaded\'}</h4>\n                  <p className="text-xs mt-1">{translations.admin_proof_modal_no_proof_sub}</p>'
);
content = content.replace(
  'title="Zoom Out"',
  'title={translations.admin_proof_modal_zoom_out || "Zoom Out"}'
);
content = content.replace(
  'title="Zoom In"',
  'title={translations.admin_proof_modal_zoom_in || "Zoom In"}'
);
content = content.replace(
  'title="Reset Zoom"',
  'title={translations.admin_proof_modal_zoom_reset || "Reset Zoom"}'
);
content = content.replace(
  '<span className="font-semibold block text-slate-400 text-[10px] uppercase">Customer Name</span>',
  '<span className="font-semibold block text-slate-400 text-[10px] uppercase">{translations.admin_proof_modal_cust_name || \'Customer Name\'}</span>'
);
content = content.replace(
  '<span className="font-semibold block text-slate-400 text-[10px] uppercase">Payment Mode</span>',
  '<span className="font-semibold block text-slate-400 text-[10px] uppercase">{translations.admin_proof_modal_pay_mode || \'Payment Mode\'}</span>'
);

fs.writeFileSync(file, content, 'utf8');
console.log("Successfully updated AdminOrders.jsx");
