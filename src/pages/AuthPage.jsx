import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Phone, Shield, User, Key, Mail, Lock } from 'lucide-react';
import api from '../services/api';
import { fetchCategories } from '../services/categoryService';

export default function AuthPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const bookWorkerId = searchParams.get('book');

  const { login, loginOTP, register } = useAuth();

  const [mode, setMode] = useState('otp'); // 'otp' or 'email' or 'register'
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  
  // Registration and Email Login states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('customer');
  const [category, setCategory] = useState('Painters');

  // Expanded Profile Details
  const [categories, setCategories] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [district, setDistrict] = useState('Ernakulam');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [dailyWage, setDailyWage] = useState(700);
  const [experienceYears, setExperienceYears] = useState(1);
  const [bio, setBio] = useState('');

  const [error, setError] = useState('');
  const [simulatedOtp, setSimulatedOtp] = useState('');

  // Fetch metadata on load
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [catsRes, distsRes] = await Promise.all([
          fetchCategories().catch(() => []),
          api.get('/districts').catch(() => ({ data: { data: [] } }))
        ]);
        const cats = Array.isArray(catsRes) ? catsRes : [];
        setCategories(cats);
        if (cats.length > 0) {
          setCategory(cats[0].name);
        }
        const dists = distsRes?.data?.data || [];
        setDistricts(dists);
        if (dists.length > 0) {
          setDistrict(dists[0].name);
        }
      } catch (err) {
        console.error('Failed to fetch metadata in auth:', err);
      }
    };
    loadMetadata();
  }, []);

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError('');
    setOtpLoading(true);
    try {
      // Send email instead of mobile to the OTP endpoint (since we are temporarily routing OTP through email)
      const { data } = await api.post('/auth/send-otp', { email: mobile });
      setOtpSent(true);
      // Removed dev mock display
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError('');
    
    // Call Context loginOTP
    // We pass `mobile` as the first argument, but the API expects `email` in verifyOTP payload.
    // AuthContext's loginOTP takes `(mobile, otp, name, role)`. 
    // Wait, let's just pass it as `mobile` for now and modify AuthContext later.
    const result = await loginOTP(mobile, otp, name, role, { category });
    
    if (result.success) {
      if (result.newUser) {
        // Mode switch to gather registration profile details (Name, role)
        setMode('register');
        return;
      }
      redirectUser(result.user);
    } else {
      setError(result.error);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError('');
    const result = await login(email, password);
    if (result.success) {
      // Find current user object
      const storedUser = JSON.parse(localStorage.getItem('user'));
      redirectUser(storedUser);
    } else {
      setError(result.error);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    
    // Register action inside AuthContext
    const result = await register({
      name,
      mobile,
      email,
      password,
      role,
      category,
      dailyWage: Number(dailyWage),
      experienceYears: Number(experienceYears),
      district,
      city,
      pincode,
      bio
    });

    if (result.success) {
      const storedUser = JSON.parse(localStorage.getItem('user'));
      redirectUser(storedUser);
    } else {
      setError(result.error);
    }
  };

  const redirectUser = (currentUser) => {
    if (bookWorkerId) {
      navigate(`/dashboard/customer?book=${bookWorkerId}`);
    } else if (currentUser.role === 'worker') {
      navigate('/dashboard/worker');
    } else if (currentUser.role === 'contractor') {
      navigate('/dashboard/contractor');
    } else {
      navigate('/dashboard/customer');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-darkBg flex items-center justify-center py-12 px-6">
      <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border shadow-xl p-8 rounded-3xl w-full max-w-md">
        
        {/* App Logo branding */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-primary-500 rounded-xl flex items-center justify-center text-white font-extrabold text-2xl shadow-md mb-3">
            W
          </div>
          <h2 className="font-extrabold text-xl dark:text-white">Welcome to WorkerKerala</h2>
          <p className="text-xs text-gray-500 mt-1">Kerala's trusted local daily-wage marketplace</p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/20 text-red-600 border border-red-100 dark:border-red-900/30 text-xs font-bold p-3.5 rounded-xl mb-6 text-center">
            {error}
          </div>
        )}

        {/* Tab Headers */}
        {mode !== 'register' && (
          <div className="flex border-b border-gray-100 dark:border-darkBg-border mb-6">
            <button
              onClick={() => { setMode('otp'); setError(''); }}
              className={`flex-1 pb-3 text-sm font-bold border-b-2 text-center transition-colors ${
                mode === 'otp' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
              }`}
            >
              OTP Login
            </button>
            <button
              onClick={() => { setMode('email'); setError(''); }}
              className={`flex-1 pb-3 text-sm font-bold border-b-2 text-center transition-colors ${
                mode === 'email' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
              }`}
            >
              Email Login
            </button>
          </div>
        )}

        {/* OTP Mode Form */}
        {mode === 'otp' && (
          <form onSubmit={otpSent ? handleVerifyOTP : handleSendOTP} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email Address</label>
              <div className="mt-2 flex items-center bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border px-3.5 py-3 rounded-xl">
                <Mail className="w-4 h-4 text-gray-400 mr-2" />
                <input
                  type="email"
                  placeholder="e.g. user@gmail.com"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  disabled={otpSent}
                  className="w-full bg-transparent text-sm focus:outline-none dark:text-white"
                />
              </div>
            </div>

            {otpSent && (
              <>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Verification OTP Code</label>
                  <div className="mt-2 flex items-center bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border px-3.5 py-3 rounded-xl">
                    <Key className="w-4 h-4 text-gray-400 mr-2" />
                    <input
                      type="text"
                      maxLength="6"
                      placeholder="Enter 6 digit OTP"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="w-full bg-transparent text-sm focus:outline-none dark:text-white tracking-widest"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={otpLoading}
              className="w-full bg-primary-600 text-white font-bold py-3.5 rounded-xl hover:bg-primary-700 shadow-md shadow-primary-600/10 hover:shadow-lg transition-all"
            >
              {otpLoading ? 'Loading...' : otpSent ? 'Verify OTP' : 'Send Verification OTP'}
            </button>
          </form>
        )}

        {/* Email Login Mode Form */}
        {mode === 'email' && (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email Address</label>
              <div className="mt-2 flex items-center bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border px-3.5 py-3 rounded-xl">
                <Mail className="w-4 h-4 text-gray-400 mr-2" />
                <input
                  type="email"
                  placeholder="e.g. shaji@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-sm focus:outline-none dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
              <div className="mt-2 flex items-center bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border px-3.5 py-3 rounded-xl">
                <Lock className="w-4 h-4 text-gray-400 mr-2" />
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent text-sm focus:outline-none dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-primary-600 text-white font-bold py-3.5 rounded-xl hover:bg-primary-700 shadow-md shadow-primary-600/10 transition-all"
            >
              Login
            </button>

            <div className="text-center mt-4">
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className="text-xs text-primary-600 font-bold hover:underline"
              >
                Need an account? Sign Up instead
              </button>
            </div>
          </form>
        )}

        {/* Registration Complete Form */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <h3 className="font-extrabold text-sm text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-darkBg-border pb-2 mb-4">
              Complete Account Profile Details
            </h3>

            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Full Name</label>
              <div className="mt-2 flex items-center bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border px-3.5 py-3 rounded-xl">
                <User className="w-4 h-4 text-gray-400 mr-2" />
                <input
                  type="text"
                  placeholder="e.g. Rajesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full bg-transparent text-sm focus:outline-none dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Who are you?</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
              >
                <option value="customer">I want to hire workers (Customer)</option>
                <option value="worker">I am a Worker looking for jobs</option>
                <option value="contractor">I am a Builder / Contractor</option>
              </select>
            </div>

            {role === 'worker' && (
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Worker Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
                >
                  {categories.map(c => (
                    <option key={c._id} value={c.name}>{c.name}</option>
                  ))}
                  {categories.length === 0 && (
                    <>
                      <option value="Painters">Painters</option>
                      <option value="Plumbers">Plumbers</option>
                      <option value="Electricians">Electricians</option>
                    </>
                  )}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Kerala District</label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
              >
                {districts.map(d => (
                  <option key={d._id} value={d.name}>{d.name}</option>
                ))}
                {districts.length === 0 && (
                  <option value="Ernakulam">Ernakulam</option>
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">City / Town</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kakkanad"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Pincode</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 682030"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
                />
              </div>
            </div>

            {role === 'worker' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Daily Wage (₹)</label>
                    <input
                      type="number"
                      required
                      min="100"
                      value={dailyWage}
                      onChange={(e) => setDailyWage(e.target.value)}
                      className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Experience (Years)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Short Bio / Introduction</label>
                  <textarea
                    placeholder="Describe your skills, typical jobs, availability..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none h-20"
                  />
                </div>
              </>
            )}

            {/* Email & Password for Email Flow signup if they directly clicked Sign Up */}
            {!mobile && (
              <>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. shaji@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
                  <input
                    type="password"
                    placeholder="Min 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3.5 rounded-xl dark:text-white focus:outline-none"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              className="w-full bg-primary-600 text-white font-bold py-3.5 rounded-xl hover:bg-primary-700 shadow-md shadow-primary-600/10 transition-all"
            >
              Complete Sign Up
            </button>
            
            <div className="text-center mt-4">
              <button
                type="button"
                onClick={() => { setMode('otp'); setError(''); }}
                className="text-xs text-gray-500 hover:underline"
              >
                Go back to login
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}
