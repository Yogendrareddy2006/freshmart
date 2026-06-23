import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext.jsx';

const OrderSuccess = () => {
  const { translations } = useLanguage();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-slate-200">
        <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-green-100 text-5xl">
          🎉
        </div>
        <h1 className="mb-2 text-3xl font-bold text-slate-900">
          {translations.orderSuccess || 'Order Successful!'}
        </h1>
        <p className="mb-8 text-slate-500">
          {translations.orderSuccessSubText}
        </p>
        <Link
          to="/"
          className="block w-full rounded-2xl bg-slate-900 px-6 py-4 text-center text-lg font-semibold text-white hover:bg-sky-600 transition"
        >
          {translations.home || 'Back to Home'}
        </Link>
      </div>
    </div>
  );
};

export default OrderSuccess;
