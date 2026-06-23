import fs from 'fs';

const file = 'src/pages/admin/AdminProducts.jsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Imports and state hook
content = content.replace(
  "import toast from 'react-hot-toast';",
  "import toast from 'react-hot-toast';\nimport { useLanguage } from '../../context/LanguageContext.jsx';"
);

content = content.replace(
  "const AdminProducts = () => {",
  "const AdminProducts = () => {\n  const { language, setLanguage, translations } = useLanguage();"
);

// 2. Toasts inside AdminProducts.jsx
content = content.replace(
  "toast.success('Image uploaded and applied successfully!');",
  "toast.success(language === 'te' ? 'చిత్రం విజయవంతంగా అప్‌లోడ్ చేయబడింది!' : language === 'hi' ? 'छवि सफलतापूर्वक अपलोड की गई!' : 'Image uploaded and applied successfully!');"
);
content = content.replace(
  "toast.success('Auto-translated successfully!');",
  "toast.success(translations.admin_prod_modal_toast_translate_success || 'Auto-translated successfully!');"
);
content = content.replace(
  "toast.error('Translation failed: ' + err.message);",
  "toast.error((translations.admin_prod_modal_toast_translate_failed || 'Translation failed: ') + err.message);"
);
content = content.replace(
  "toast.success('Product updated successfully!');",
  "toast.success(translations.admin_prod_modal_toast_update_success || 'Product updated successfully!');"
);
content = content.replace(
  "toast.success('Product created successfully!');",
  "toast.success(translations.admin_prod_modal_toast_save_success || 'Product created successfully!');"
);
content = content.replace(
  "toast.success('Product and all its variants deleted successfully!');",
  "toast.success(translations.admin_prod_modal_toast_delete_success || 'Product and all its variants deleted successfully!');"
);
content = content.replace(
  "toast.error('Please enter a valid price');",
  "toast.error(translations.admin_variant_toast_price_error || 'Please enter a valid price');"
);
content = content.replace(
  "toast.success('Variant added successfully!');",
  "toast.success(translations.admin_variant_toast_added || 'Variant added successfully!');"
);
content = content.replace(
  "toast.success('Variant deleted successfully!');",
  "toast.success(translations.admin_variant_toast_deleted || 'Variant deleted successfully!');"
);

// 3. Confirmations
content = content.replace(
  '<p className="font-semibold text-slate-800 text-sm">Are you sure you want to delete this product and all its variants?</p>',
  '<p className="font-semibold text-slate-800 text-sm">{translations.admin_prod_confirm_delete || \'Are you sure you want to delete this product and all its variants?\'}</p>'
);
content = content.replace(
  'Yes, Delete',
  '{translations.admin_prod_delete_yes || \'Yes, Delete\'}'
);
content = content.replace(
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n          >\n            Cancel',
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n          >\n            {translations.admin_prod_delete_cancel || \'Cancel\'}'
);

// variant confirmation toast delete
content = content.replace(
  '<p className="font-semibold text-slate-800 text-sm">Delete this variant?</p>',
  '<p className="font-semibold text-slate-800 text-sm">{translations.admin_variant_confirm_delete || \'Delete this variant?\'}</p>'
);
content = content.replace(
  'Delete\n          </button>',
  '{translations.admin_variant_delete_yes || \'Delete\'}\n          </button>'
);
content = content.replace(
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n            >\n              Cancel',
  'bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300 transition"\n            >\n              {translations.admin_variant_delete_cancel || \'Cancel\'}'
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
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-rose-900/40 border border-slate-700 hover:border-rose-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:text-rose-200 transition duration-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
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
                className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-rose-900/40 border border-slate-700 hover:border-rose-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:text-rose-200 transition duration-200"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                </svg>
                {translations.admin_nav_sign_out || 'Sign out'}
              </button>
            </div>`;

content = content.replace(signOutTarget, signOutReplacement);

// 5. Header Title
content = content.replace(
  '<h1 className="text-2xl font-bold text-slate-900 tracking-tight">Products Management</h1>',
  '<h1 className="text-2xl font-bold text-slate-900 tracking-tight">{translations.admin_prod_title || \'Products Management\'}</h1>'
);
content = content.replace(
  '<p className="text-xs text-slate-500 mt-0.5">Manage catalog inventory, name translations, and units/variants pricing.</p>',
  '<p className="text-xs text-slate-500 mt-0.5">{translations.admin_prod_subtitle}</p>'
);
content = content.replace(
  'Add New Product\n          </button>',
  '{translations.admin_prod_btn_add || \'Add New Product\'}\n          </button>'
);
content = content.replace(
  '<h3 className="font-semibold text-rose-800">Error Loading Data</h3>',
  '<h3 className="font-semibold text-rose-800">{translations.admin_error_loading || \'Error Loading Data\'}</h3>'
);
content = content.replace(
  '<p className="text-slate-500 font-medium mt-4">Loading products and categories...</p>',
  '<p className="text-slate-500 font-medium mt-4">{translations.admin_prod_loading_catalog || \'Loading products and categories...\'}</p>'
);

// 6. Product Cards UI
content = content.replace(
  "{matchedCategory?.name_en || 'No Category'}",
  "{matchedCategory?.name_en || translations.admin_prod_no_category || 'No Category'}"
);
content = content.replace(
  '<span className="text-slate-400 font-medium block">Telugu Translit.</span>',
  '<span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_telugu_translit || \'Telugu Translit.\'}</span>'
);
content = content.replace(
  '<span className="text-slate-400 font-medium block">Telugu Script</span>',
  '<span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_telugu_script || \'Telugu Script\'}</span>'
);
content = content.replace(
  '<span className="text-slate-400 font-medium block">Hindi</span>',
  '<span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_hindi || \'Hindi\'}</span>'
);
content = content.replace(
  '<span className="text-slate-400 font-medium block">Image URL</span>',
  '<span className="text-slate-400 font-medium block">{translations.admin_prod_lbl_image_url || \'Image URL\'}</span>'
);
content = content.replace(
  "{product.image_url ? 'Yes' : 'None'}",
  "{product.image_url ? (translations.admin_prod_val_yes || 'Yes') : (translations.admin_prod_val_none || 'None')}"
);

// Edit & Delete buttons
content = content.replace(
  'Edit Info\n                      </button>',
  '{translations.admin_prod_btn_edit_info || \'Edit Info\'}\n                      </button>'
);
content = content.replace(
  'Delete\n                      </button>',
  '{translations.admin_prod_btn_delete || \'Delete\'}\n                      </button>'
);

// Empty catalog
content = content.replace(
  '<span className="text-4xl">🍎</span>\n                <h3 className="font-bold text-slate-800 mt-4 text-base">Catalog is empty</h3>\n                <p className="text-slate-500 text-sm mt-1">Add products to get started showing items in the store.</p>',
  '<span className="text-4xl">🍎</span>\n                <h3 className="font-bold text-slate-800 mt-4 text-base">{translations.admin_prod_empty_catalog || \'Catalog is empty\'}</h3>\n                <p className="text-slate-500 text-sm mt-1">{translations.admin_prod_empty_catalog_sub}</p>'
);

// Status helper
content = content.replace(
  "case 'in_stock':\n        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';\n      case 'out_of_stock':\n        return 'bg-rose-50 text-rose-700 ring-rose-600/20';\n      case 'hidden':\n        return 'bg-slate-100 text-slate-600 ring-slate-500/20';",
  "case 'in_stock':\n        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';\n      case 'out_of_stock':\n        return 'bg-rose-50 text-rose-700 ring-rose-600/20';\n      case 'hidden':\n        return 'bg-slate-100 text-slate-600 ring-slate-500/20';"
);

// 7. Add Product Modal UI
content = content.replace(
  `{editingProduct ? 'Edit Product Details' : 'Add New Product'}`,
  `{editingProduct ? (translations.admin_prod_modal_title_edit || 'Edit Product Details') : (translations.admin_prod_modal_title_add || 'Add New Product')}`
);
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Product Name (English) *</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_en || \'Product Name (English) *\'}</label>'
);
content = content.replace(
  'placeholder="e.g. Red Apple"',
  'placeholder={translations.admin_prod_modal_name_en_placeholder || \'e.g. Red Apple\'}'
);
content = content.replace(
  `{translating ? (
                          <>
                            <span className="h-3 w-3 animate-spin rounded-full border-2 border-sky-600 border-t-transparent"></span>
                            Translating...
                          </>
                        ) : (
                          <>
                            <span>✨</span>
                            <span>Auto Translate</span>
                          </>
                        )}`,
  `translating ? (translations.admin_prod_modal_translating || 'Translating...') : (translations.admin_prod_modal_auto_translate || 'Auto Translate')`
);
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Telugu Transliteration</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_te_translit || \'Telugu Transliteration\'}</label>'
);
content = content.replace(
  'placeholder="Ex: Pallilu, Kandi Pappu"',
  'placeholder={translations.admin_prod_modal_name_te_translit_placeholder || \'Ex: Pallilu, Kandi Pappu\'}'
);
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Telugu Script</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_te_script || \'Telugu Script\'}</label>'
);
content = content.replace(
  'placeholder="e.g. ఆపిల్"',
  'placeholder={translations.admin_prod_modal_name_te_script_placeholder || \'e.g. ఆపిల్\'}'
);
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Hindi Name</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_name_hi || \'Hindi Name\'}</label>'
);
content = content.replace(
  'placeholder="e.g. सेब"',
  'placeholder={translations.admin_prod_modal_name_hi_placeholder || \'e.g. सेब\'}'
);
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Category *</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_category || \'Category *\'}</label>'
);
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Type *</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_type || \'Type *\'}</label>'
);
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Status *</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_status || \'Status *\'}</label>'
);

// options inside Status
content = content.replace(
  `<option value="in_stock">In Stock</option>
                      <option value="out_of_stock">Out of Stock</option>
                      <option value="hidden">Hidden</option>`,
  `<option value="in_stock">{language === 'te' ? 'స్టాక్ ఉంది' : language === 'hi' ? 'स्टॉक में' : 'In Stock'}</option>
                      <option value="out_of_stock">{translations.outOfStock || 'Out of Stock'}</option>
                      <option value="hidden">{language === 'te' ? 'దాచబడింది' : language === 'hi' ? 'छिपा हुआ' : 'Hidden'}</option>`
);

// Image select
content = content.replace(
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">Product Image</label>',
  '<label className="block text-xs font-semibold text-slate-700 mb-0.5">{translations.admin_prod_modal_image || \'Product Image\'}</label>'
);
content = content.replace(
  '<span className="text-[10px] text-slate-400 font-bold uppercase block text-center my-1.5">OR</span>',
  '<span className="text-[10px] text-slate-400 font-bold uppercase block text-center my-1.5">{translations.admin_prod_modal_or || \'OR\'}</span>'
);
content = content.replace(
  'placeholder="http://example.com/image.jpg"',
  'placeholder={translations.admin_prod_modal_image_placeholder || \'http://example.com/image.jpg\'}'
);
content = content.replace(
  `<span className="text-xs text-slate-600 font-semibold">Select Image file</span>`,
  `<span className="text-xs text-slate-600 font-semibold">{translations.admin_prod_modal_file || 'Select Image file'}</span>`
);
content = content.replace(
  'Uploading...',
  '{translations.admin_prod_modal_uploading || \'Uploading...\'}'
);

content = content.replace(
  'Cancel\n                </button>',
  '{translations.admin_prod_modal_btn_cancel || \'Cancel\'}\n                </button>'
);
content = content.replace(
  'Save Product\n                </button>',
  '{translations.admin_prod_modal_btn_save || \'Save Product\'}\n                </button>'
);

// 8. Variants UI
content = content.replace(
  '<h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Variants</h4>',
  '<h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">{translations.admin_variant_title || \'Variants\'}</h4>'
);
content = content.replace(
  '+ Add Variant\n                        </button>',
  '{translations.admin_variant_btn_add || \'+ Add Variant\'}\n                        </button>'
);
content = content.replace(
  '<div className="font-semibold text-slate-800">New Variant details:</div>',
  '<div className="font-semibold text-slate-800">{translations.admin_variant_form_title || \'New Variant details:\'}</div>'
);
content = content.replace(
  '<label className="block text-slate-400 mb-0.5">Label</label>',
  '<label className="block text-slate-400 mb-0.5">{translations.admin_variant_lbl_label || \'Label\'}</label>'
);
content = content.replace(
  'placeholder="1kg"',
  'placeholder={translations.admin_variant_lbl_label_placeholder || \'1kg\'}'
);
content = content.replace(
  '<label className="block text-slate-400 mb-0.5">Price (₹)</label>',
  '<label className="block text-slate-400 mb-0.5">{translations.admin_variant_lbl_price || \'Price (₹)\'}</label>'
);
content = content.replace(
  'placeholder="150"',
  'placeholder={translations.admin_variant_lbl_price_placeholder || \'150\'}'
);
content = content.replace(
  '<label className="block text-slate-400 mb-0.5">Unit</label>',
  '<label className="block text-slate-400 mb-0.5">{translations.admin_variant_lbl_unit || \'Unit\'}</label>'
);
content = content.replace(
  'placeholder="kg"',
  'placeholder={translations.admin_variant_lbl_unit_placeholder || \'kg\'}'
);
content = content.replace(
  'Cancel\n                            </button>',
  '{translations.admin_variant_btn_cancel || \'Cancel\'}\n                            </button>'
);
content = content.replace(
  'Save\n                            </button>',
  '{translations.admin_variant_btn_save || \'Save\'}\n                            </button>'
);
content = content.replace(
  'No variants defined yet. Add one.\n                        </div>',
  '{translations.admin_variant_no_variants || \'No variants defined yet. Add one.\'}\n                        </div>'
);

fs.writeFileSync(file, content, 'utf8');
console.log("Successfully updated AdminProducts.jsx");
