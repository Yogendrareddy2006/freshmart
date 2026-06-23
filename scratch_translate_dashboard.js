import fs from 'fs';
import path from 'path';

const file = 'src/pages/admin/AdminDashboard.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Imports and state hook
content = content.replace(
  "import toast from 'react-hot-toast';",
  "import toast from 'react-hot-toast';\nimport { useLanguage } from '../../context/LanguageContext.jsx';"
);

content = content.replace(
  "const AdminDashboard = () => {",
  "const AdminDashboard = () => {\n  const { language, setLanguage, translations } = useLanguage();"
);

// 2. Toast modifications
content = content.replace(
  "toast.success('Store settings saved successfully!');",
  "toast.success(translations.admin_settings_toast_saved || 'Store settings saved successfully!');"
);
content = content.replace(
  "toast.success('Delivery partner created successfully!');",
  "toast.success(translations.admin_partner_toast_created || 'Delivery partner created successfully!');"
);
content = content.replace(
  "toast.success(`Partner ${newActiveStatus ? 'activated' : 'deactivated'} successfully!`);",
  "toast.success(newActiveStatus ? (translations.admin_partner_toast_activated || 'Partner activated successfully!') : (translations.admin_partner_toast_deactivated || 'Partner deactivated successfully!'));"
);
content = content.replace(
  "toast.success('Delivery partner removed successfully!');",
  "toast.success(translations.admin_partner_toast_removed || 'Delivery partner removed successfully!');"
);
content = content.replace(
  "toast.error('Please enter English Category Name first');",
  "toast.error(translations.admin_category_modal_toast_translate_error || 'Please enter English Category Name first');"
);
content = content.replace(
  "toast.success('Auto-translated successfully!');",
  "toast.success(translations.admin_category_modal_toast_translate_success || 'Auto-translated successfully!');"
);
content = content.replace(
  "toast.error('Translation failed: ' + err.message);",
  "toast.error((translations.admin_category_modal_toast_translate_failed || 'Translation failed: ') + err.message);"
);
content = content.replace(
  "toast.success('Category updated successfully!');",
  "toast.success(translations.admin_categories_toast_updated || 'Category updated successfully!');"
);
content = content.replace(
  "toast.success('Category created successfully!');",
  "toast.success(translations.admin_categories_toast_saved || 'Category created successfully!');"
);
content = content.replace(
  "toast.success('Category deleted successfully!');",
  "toast.success(translations.admin_categories_toast_deleted || 'Category deleted successfully!');"
);
content = content.replace(
  "toast.error(`Cannot delete — ${count} products use this category. Reassign them first.`);",
  "toast.error((translations.admin_categories_delete_error_products || 'Cannot delete — {count} products use this category. Reassign them first.').replace('{count}', count));"
);

// 3. Confirmations and helper components inside dashboard
content = content.replace(
  '<p className="font-semibold text-slate-800 text-sm">Are you sure you want to remove this delivery partner?</p>',
  '<p className="font-semibold text-slate-800 text-sm">{translations.admin_partner_confirm_delete || \'Are you sure you want to remove this delivery partner?\'}</p>'
);
content = content.replace(
  'Yes, Remove',
  '{translations.admin_partner_confirm_yes || \'Yes, Remove\'}'
);
content = content.replace(
  '<p className="font-semibold text-slate-800 text-sm">Are you sure you want to delete this category?</p>',
  '<p className="font-semibold text-slate-800 text-sm">{translations.admin_categories_delete_confirm || \'Are you sure you want to delete this category?\'}</p>'
);
content = content.replace(
  'Yes, Delete',
  '{translations.admin_categories_delete_yes || \'Yes, Delete\'}'
);

// We need to be careful with the multiple Cancel occurrences
// Let's replace the cancel button in handleDeletePartner toast
content = content.replace(
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n          >\n            Cancel',
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n          >\n            {translations.admin_partner_confirm_cancel || \'Cancel\'}'
);

// Cancel button in handleDeleteCategory toast
content = content.replace(
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n            >\n              Cancel',
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n            >\n              {translations.admin_categories_delete_cancel || \'Cancel\'}'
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

// 5. Dashboard Overview Header
content = content.replace(
  '<h1 className="text-xl font-black text-slate-900 tracking-tight">Dashboard Overview</h1>',
  '<h1 className="text-xl font-black text-slate-900 tracking-tight">{translations.admin_header_title || \'Dashboard Overview\'}</h1>'
);
content = content.replace(
  '<p className="text-[11px] text-slate-400 font-semibold mt-0.5">Real-time store metrics, recent order management and operations control.</p>',
  '<p className="text-[11px] text-slate-400 font-semibold mt-0.5">{translations.admin_header_subtitle}</p>'
);
content = content.replace(
  'Refresh\n          </button>',
  '{translations.admin_refresh || \'Refresh\'}\n          </button>'
);
content = content.replace(
  '<h3 className="font-bold text-rose-800">Error Loading Data</h3>',
  '<h3 className="font-bold text-rose-800">{translations.admin_error_loading || \'Error Loading Data\'}</h3>'
);
content = content.replace(
  '<p className="text-slate-400 font-bold text-xs mt-3">Loading stats and orders...</p>',
  '<p className="text-slate-400 font-bold text-xs mt-3">{translations.admin_loading_data || \'Loading stats and orders...\'}</p>'
);

// 6. Tabs
content = content.replace(
  'Overview\n              </button>',
  '{translations.admin_tab_overview || \'Overview\'}\n              </button>'
);
content = content.replace(
  'Delivery Partners\n              </button>',
  '{translations.admin_tab_partners || \'Delivery Partners\'}\n              </button>'
);
content = content.replace(
  'Store Settings\n              </button>',
  '{translations.admin_tab_settings || \'Store Settings\'}\n              </button>'
);
content = content.replace(
  'Categories\n              </button>',
  '{translations.admin_tab_categories || \'Categories\'}\n              </button>'
);

// 7. Stat Cards
content = content.replace(
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Today\'s Revenue</span>',
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_today_revenue || "Today\'s Revenue"}</span>'
);
content = content.replace(
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Month Revenue</span>',
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_month_revenue || \'Month Revenue\'}</span>'
);
content = content.replace(
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Orders Today</span>',
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_today_orders || \'Orders Today\'}</span>'
);
content = content.replace(
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending Orders</span>',
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_pending_orders || \'Pending Orders\'}</span>'
);
content = content.replace(
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Delivered</span>',
  '<span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{translations.admin_stat_delivered || \'Delivered\'}</span>'
);
content = content.replace(
  '<span>Last Updated: {lastUpdated}</span>',
  '<span>{translations.admin_last_updated || \'Last Updated\'}: {lastUpdated}</span>'
);

// 8. Overview Quick Actions & Recent Orders
content = content.replace(
  '<span>Go to Orders Page</span>',
  '<span>{translations.admin_go_to_orders || \'Go to Orders Page\'}</span>'
);
content = content.replace(
  '<span>Go to Products Page</span>',
  '<span>{translations.admin_go_to_products || \'Go to Products Page\'}</span>'
);
content = content.replace(
  '<h3 className="text-sm font-black text-slate-900">Recent Orders</h3>',
  '<h3 className="text-sm font-black text-slate-900">{translations.admin_recent_orders || \'Recent Orders\'}</h3>'
);
content = content.replace(
  '<p className="text-[10px] text-slate-400 font-bold mt-0.5">Showing the latest orders received in chronological order.</p>',
  '<p className="text-[10px] text-slate-400 font-bold mt-0.5">{translations.admin_recent_orders_sub}</p>'
);
content = content.replace(
  '{orders.length} total',
  `{orders.length} {translations.admin_total_suffix || 'total'}`
);

// Table headers
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Order ID</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_order_id || \'Order ID\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer Details</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_customer_details || \'Customer Details\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Items Ordered</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_items_ordered || \'Items Ordered\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Amount</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_total_amount || \'Total Amount\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_status || \'Status\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">Update Status</th>',
  '<th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_th_update_status || \'Update Status\'}</th>'
);

// Guest / Pickup / Total / dropdown labels
content = content.replace(
  "const customerName = order.customer_id ? (order.customers?.name || 'Guest Customer') : (order.phone || 'N/A');",
  "const customerName = order.customer_id ? (order.customers?.name || translations.admin_guest_customer || 'Guest Customer') : (order.phone || 'N/A');"
);
content = content.replace(
  "const customerAddress = order.address || order.customers?.last_address || 'Pickup';",
  "const customerAddress = order.address || order.customers?.last_address || translations.admin_pickup_label || 'Pickup';"
);
content = content.replace(
  '<span className="text-slate-400 font-bold"> x {item.quantity}</span>',
  '<span className="text-slate-400 font-bold"> {translations.admin_items_count_suffix || \'x\'} {item.quantity}</span>'
);
content = content.replace(
  '<span className="text-[10px] text-slate-400 italic">No items found</span>',
  '<span className="text-[10px] text-slate-400 italic">{translations.admin_no_items || \'No items found\'}</span>'
);
content = content.replace(
  '+ ₹{order.delivery_charge} delivery',
  '+ ₹{order.delivery_charge} {translations.admin_delivery_charge_suffix || \'delivery\'}'
);

// Table dropdown options
const selectOptionsTarget = `<option value="placed">Placed</option>
                                  <option value="pending">Pending</option>
                                  <option value="processing">Processing</option>
                                  <option value="shipped">Shipped</option>
                                  <option value="delivered">Delivered</option>
                                  <option value="cancelled">Cancelled</option>`;

const selectOptionsReplacement = `<option value="placed">{translations.admin_status_placed || 'Placed'}</option>
                                  <option value="pending">{translations.admin_status_pending || 'Pending'}</option>
                                  <option value="processing">{translations.admin_status_processing || 'Processing'}</option>
                                  <option value="shipped">{translations.admin_status_shipped || 'Shipped'}</option>
                                  <option value="delivered">{translations.admin_status_delivered || 'Delivered'}</option>
                                  <option value="cancelled">{translations.admin_status_cancelled || 'Cancelled'}</option>`;

content = content.replace(selectOptionsTarget, selectOptionsReplacement);

// No orders row
content = content.replace(
  '<span className="text-2xl text-slate-300">📦</span>\n                                 <h3 className="font-bold text-slate-800 mt-2 text-xs">No orders found</h3>\n                                 <p className="text-slate-400 text-[10px] mt-0.5">Orders will appear here once placed by customers.</p>',
  '<span className="text-2xl text-slate-300">📦</span>\n                                 <h3 className="font-bold text-slate-800 mt-2 text-xs">{translations.admin_no_orders_found || \'No orders found\'}</h3>\n                                 <p className="text-slate-400 text-[10px] mt-0.5">{translations.admin_no_orders_found_sub}</p>'
);

// 9. Delivery Partners Tab
content = content.replace(
  '<h3 className="text-sm font-black text-slate-900">Delivery Partners</h3>',
  '<h3 className="text-sm font-black text-slate-900">{translations.admin_partners_title || \'Delivery Partners\'}</h3>'
);
content = content.replace(
  'Add Delivery Partner\n                  </button>',
  '{translations.admin_partners_add || \'Add Delivery Partner\'}\n                  </button>'
);

// Partner Headers
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Name</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_name || \'Name\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Contact Details</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_contact || \'Contact Details\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_status || \'Status\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">Action</th>',
  '<th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_partners_th_action || \'Action\'}</th>'
);

// Status active/inactive inside row
content = content.replace(
  "{partner.active ? 'Active' : 'Inactive'}",
  "{partner.active ? (translations.admin_partner_status_active || 'Active') : (translations.admin_partner_status_inactive || 'Inactive')}"
);

// Action buttons inside row
content = content.replace(
  "{partner.active ? 'Deactivate' : 'Activate'}",
  "{partner.active ? (translations.admin_partner_btn_deactivate || 'Deactivate') : (translations.admin_partner_btn_activate || 'Activate')}"
);
content = content.replace(
  'Delete\n                              </button>',
  '{translations.admin_partner_btn_delete || \'Delete\'}\n                              </button>'
);

// Empty partners
content = content.replace(
  '<span className="text-2xl text-slate-300">🚚</span>\n                                 <h3 className="font-bold text-slate-800 mt-2 text-xs">No partners found</h3>\n                                 <p className="text-slate-400 text-[10px] mt-0.5">Add delivery partners to assign orders to them.</p>',
  '<span className="text-2xl text-slate-300">🚚</span>\n                                 <h3 className="font-bold text-slate-800 mt-2 text-xs">{translations.admin_partner_no_partners || \'No partners found\'}</h3>\n                                 <p className="text-slate-400 text-[10px] mt-0.5">{translations.admin_partner_no_partners_sub}</p>'
);

// 10. Store Settings Tab
content = content.replace(
  '<h3 className="text-sm font-black text-slate-900 mb-0.5">Store Settings</h3>',
  '<h3 className="text-sm font-black text-slate-900 mb-0.5">{translations.admin_settings_card_title || \'Store Settings\'}</h3>'
);
content = content.replace(
  '<p className="text-[10px] text-slate-400 font-bold mb-4">Configure delivery charges and free delivery thresholds for your customers.</p>',
  '<p className="text-[10px] text-slate-400 font-bold mb-4">{translations.admin_settings_card_subtitle}</p>'
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Delivery Charge (₹) *</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_settings_charge_label || \'Delivery Charge (₹) *\'}</label>'
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Free Delivery Threshold Amount (₹)</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_settings_threshold_label || \'Free Delivery Threshold Amount (₹)\'}</label>'
);
content = content.replace(
  'placeholder="e.g. 500 (leave blank for no free delivery)"',
  'placeholder={translations.admin_settings_threshold_placeholder || \'e.g. 500 (leave blank for no free delivery)\'}'
);
content = content.replace(
  '{settingsSaving ? \'Saving...\' : \'Save Settings\'}',
  "{settingsSaving ? (translations.admin_settings_btn_saving || 'Saving...') : (translations.admin_settings_btn_save || 'Save Settings')}"
);

// 11. Categories Management Tab
content = content.replace(
  '<h3 className="text-sm font-black text-slate-900">Categories Management</h3>',
  '<h3 className="text-sm font-black text-slate-900">{translations.admin_categories_title || \'Categories Management\'}</h3>'
);
content = content.replace(
  '<p className="text-[10px] text-slate-400 font-bold mt-0.5">Create, edit, or delete categories for items.</p>',
  '<p className="text-[10px] text-slate-400 font-bold mt-0.5">{translations.admin_categories_subtitle}</p>'
);
content = content.replace(
  'Add Category\n                  </button>',
  '{translations.admin_categories_btn_add || \'Add Category\'}\n                  </button>'
);

// Table Headers Categories
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">English Name</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_english || \'English Name\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Telugu Name</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_telugu || \'Telugu Name\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Hindi Name</th>',
  '<th className="px-4 py-2 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_hindi || \'Hindi Name\'}</th>'
);
content = content.replace(
  '<th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">Action</th>',
  '<th className="px-4 py-2 text-right text-[10px] font-bold text-slate-500 uppercase tracking-wider">{translations.admin_categories_th_action || \'Action\'}</th>'
);

// Actions in row
content = content.replace(
  'Edit\n                              </button>',
  '{translations.admin_categories_btn_edit || \'Edit\'}\n                              </button>'
);
content = content.replace(
  'Delete\n                              </button>',
  '{translations.admin_categories_btn_delete || \'Delete\'}\n                              </button>'
);

// Empty categories
content = content.replace(
  '<span className="text-2xl text-slate-300">📁</span>\n                                 <h3 className="font-bold text-slate-800 mt-2 text-xs">No categories found</h3>\n                                 <p className="text-slate-400 text-[10px] mt-0.5">Click Add Category to define product folders.</p>',
  '<span className="text-2xl text-slate-300">📁</span>\n                                 <h3 className="font-bold text-slate-800 mt-2 text-xs">{translations.admin_categories_no_categories || \'No categories found\'}</h3>\n                                 <p className="text-slate-400 text-[10px] mt-0.5">{translations.admin_categories_no_categories_sub}</p>'
);

// 12. Add Delivery Partner Modal UI
content = content.replace(
  '<h2 className="text-sm font-bold">Add Delivery Partner</h2>',
  '<h2 className="text-sm font-bold">{translations.admin_partner_modal_title || \'Add Delivery Partner\'}</h2>'
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Name *</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_name || \'Name *\'}</label>'
);
content = content.replace(
  'placeholder="e.g. John Doe"',
  'placeholder={translations.admin_partner_modal_name_placeholder || \'e.g. John Doe\'}'
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Phone *</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_phone || \'Phone *\'}</label>'
);
content = content.replace(
  'placeholder="e.g. 9876543210"',
  'placeholder={translations.admin_partner_modal_phone_placeholder || \'e.g. 9876543210\'}'
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Email *</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_email || \'Email *\'}</label>'
);
content = content.replace(
  'placeholder="e.g. john@example.com"',
  'placeholder={translations.admin_partner_modal_email_placeholder || \'e.g. john@example.com\'}'
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Password *</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_partner_modal_password || \'Password *\'}</label>'
);
content = content.replace(
  'placeholder="Minimum 6 characters"',
  'placeholder={translations.admin_partner_modal_password_placeholder || \'Minimum 6 characters\'}'
);
content = content.replace(
  'Cancel\n                    </button>',
  '{translations.admin_partner_modal_btn_cancel || \'Cancel\'}\n                    </button>'
);
content = content.replace(
  "{partnerSubmitting ? 'Creating...' : 'Save Partner'}",
  "{partnerSubmitting ? (translations.admin_partner_modal_btn_creating || 'Creating...') : (translations.admin_partner_modal_btn_save || 'Save Partner')}"
);

// 13. Add / Edit Category Modal UI
content = content.replace(
  `<h2 className="text-sm font-bold">
                  {editingCategory ? 'Edit Category' : 'Add Category'}
                </h2>`,
  `<h2 className="text-sm font-bold">
                  {editingCategory ? (translations.admin_category_modal_title_edit || 'Edit Category') : (translations.admin_category_modal_title_add || 'Add Category')}
                </h2>`
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Category Name (English) *</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_category_modal_name_en || \'Category Name (English) *\'}</label>'
);
content = content.replace(
  'placeholder="e.g. Vegetables"',
  'placeholder={translations.admin_category_modal_name_en_placeholder || \'e.g. Vegetables\'}'
);
content = content.replace(
  `{categoryTranslating ? (
                        <>
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-sky-600 border-t-transparent mr-1"></span>
                          Translating...
                        </>
                      ) : (
                        <>
                          <span>✨</span>
                          <span>Auto Translate</span>
                        </>
                      )}`,
  `categoryTranslating ? (translations.admin_category_modal_translating || 'Translating...') : (translations.admin_category_modal_auto_translate || 'Auto Translate')`
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Category Name (Telugu Script)</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_category_modal_name_te || \'Category Name (Telugu Script)\'}</label>'
);
content = content.replace(
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Category Name (Hindi)</label>',
  '<label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{translations.admin_category_modal_name_hi || \'Category Name (Hindi)\'}</label>'
);
content = content.replace(
  'Cancel\n                    </button>',
  '{translations.admin_category_modal_btn_cancel || \'Cancel\'}\n                    </button>'
);
content = content.replace(
  'Save Category\n                  </button>',
  '{translations.admin_category_modal_btn_save || \'Save Category\'}\n                  </button>'
);

fs.writeFileSync(file, content, 'utf8');
console.log("Successfully updated AdminDashboard.jsx");
