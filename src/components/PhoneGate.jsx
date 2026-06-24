import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';

const PhoneGate = ({ children }) => {
  const location = useLocation();
  const [phone, setPhone] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedPhone = localStorage.getItem('freshmart_phone');
    const verified = localStorage.getItem('freshmart_phone_verified');
    if (savedPhone && verified === 'true') {
      setIsVerified(true);
    }
    setLoading(false);
  }, []);

  const isValidIndianPhone = (phone) => {
    const cleaned = phone.replace(/\D/g, ''); // remove non-digits
    return /^[6-9]\d{9}$/.test(cleaned);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanPhone = phone.trim();
    if (!isValidIndianPhone(cleanPhone)) {
      toast.error('Please enter a valid 10-digit Indian mobile number');
      return;
    }

    localStorage.setItem('freshmart_phone', cleanPhone);
    localStorage.setItem('freshmart_phone_verified', 'true');
    setIsVerified(true);
    toast.success('Mobile number verified successfully!');
  };

  const handleClearPhone = () => {
    localStorage.removeItem('freshmart_phone');
    localStorage.removeItem('freshmart_phone_verified');
    setIsVerified(false);
    setPhone('');
    toast.success('Signed out. Please enter your mobile number again.');
  };

  // Check if we bypass for admin or delivery
  const isBypass = location.pathname.startsWith('/admin') || location.pathname.startsWith('/delivery');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></span>
      </div>
    );
  }

  // If verified or bypassed, show contents
  if (isVerified || isBypass) {
    const currentPhone = localStorage.getItem('freshmart_phone') || '';
    return (
      <>
        {children}
        {/* Float/fixed clear phone button shown on client routes */}
        {!isBypass && isVerified && (
          <div className="fixed bottom-4 left-4 sm:left-auto sm:right-4 z-50">
            <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg hover:shadow-xl rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-600 transition hover:border-emerald-200">
              <span className="flex items-center gap-1 select-none">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5 text-emerald-600">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
                </svg>
                {currentPhone}
              </span>
              <span className="text-slate-300">|</span>
              <button 
                onClick={handleClearPhone}
                className="text-[10px] text-rose-500 hover:text-rose-700 hover:underline cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // Otherwise, show full screen overlay
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative background blur blobs */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-emerald-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse"></div>

      <div className="relative w-full max-w-md bg-white/90 backdrop-blur-md rounded-3xl border border-slate-200/50 shadow-2xl p-6 sm:p-8 text-center transition-all duration-300 hover:shadow-emerald-100">
        {/* Logo */}
        <div className="flex flex-col items-center gap-2 mb-6 select-none">
          <div className="h-16 w-16 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-200/50">
            <span className="text-3xl">🛒</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 flex items-center gap-0.5 mt-2">
            <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">FreshMart</span>
          </h1>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Your Neighborhood Grocery Store</p>
        </div>

        {/* Form Description */}
        <h2 className="text-lg font-extrabold text-slate-800 mb-2">Welcome to FreshMart!</h2>
        <p className="text-xs text-slate-400 font-bold mb-6">Enter your mobile number to continue</p>

        {/* Mobile Input Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
              <span className="text-xs font-bold text-slate-400">+91</span>
            </div>
            <input
              type="tel"
              required
              maxLength={10}
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter your 10-digit mobile number"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-12 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
              style={{ minHeight: '48px' }}
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 text-white font-extrabold py-3 text-sm shadow-lg shadow-emerald-100 hover:shadow-emerald-200 transition-all duration-300 active:scale-[0.98] cursor-pointer"
            style={{ minHeight: '48px' }}
          >
            Continue
          </button>
        </form>

        {/* Footer note */}
        <p className="text-[10px] text-slate-400 font-bold mt-6">
          🔒 Your mobile number is used to track and display your orders securely.
        </p>
      </div>
    </div>
  );
};

export default PhoneGate;
