import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Shield, Star, Hammer, Zap, Award, CheckCircle, Loader2 } from 'lucide-react';
import { fetchCategories } from '../services/categoryService';
import { fetchDistricts } from '../services/districtService';
import { fetchHomepageStats } from '../services/statsService';

const iconMap = {
  'Hammer': Hammer,
  'Zap': Zap,
  'Shield': Shield
};

export default function LandingPage() {
  const navigate = useNavigate();
  const [searchCategory, setSearchCategory] = useState('');
  const [searchDistrict, setSearchDistrict] = useState('Ernakulam');
  const [categories, setCategories] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError('');
        const [catsData, distsData, statsData] = await Promise.all([
          fetchCategories(),
          fetchDistricts(),
          fetchHomepageStats()
        ]);
        setCategories(catsData);
        setDistricts(distsData);
        setStats(statsData);
      } catch (err) {
        console.error('Failed to load landing page data:', err);
        setError('Failed to connect to database APIs. Ensure backend server is running.');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/search?category=${searchCategory}&district=${searchDistrict}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-darkBg transition-colors duration-300">
      
      {/* Premium Glass Header */}
      <nav className="glass-nav px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/')}>
          <div className="w-10 h-10 bg-primary-500 rounded-xl flex items-center justify-center text-white font-extrabold text-xl shadow-md shadow-primary-500/30">
            W
          </div>
          <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-primary-600 to-green-500 bg-clip-text text-transparent">
            WorkerKerala
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={() => navigate('/search')} 
            className="text-gray-600 dark:text-gray-300 hover:text-primary-600 font-semibold text-sm hidden md:block"
          >
            Find Workers
          </button>
          <button 
            onClick={() => navigate('/auth')} 
            className="bg-primary-600 text-white font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-primary-700 shadow-md shadow-primary-600/20 active:scale-95 transition-all"
          >
            Login / Join
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative px-6 py-16 md:py-24 max-w-7xl mx-auto flex flex-col items-center text-center hero-gradient">
        <div className="inline-flex items-center space-x-2 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 px-4 py-2 rounded-full mb-6 font-medium text-xs tracking-wider uppercase border border-primary-100 dark:border-primary-800/30">
          <Award className="w-4 h-4" />
          <span>Kerala's First Daily Wage Workers Marketplace</span>
        </div>
        
        <h1 className="text-4xl md:text-6xl font-black text-gray-900 dark:text-white leading-tight max-w-4xl tracking-tight">
          Find Trusted, Verified <br />
          <span className="bg-gradient-to-r from-primary-500 to-green-400 bg-clip-text text-transparent">Daily Wage Workers</span> in Kerala
        </h1>
        
        <p className="mt-6 text-gray-600 dark:text-gray-400 max-w-2xl text-base md:text-lg">
          Connect directly with painters, plumbers, electricians, and helper categories nearby. Transparent wages, reliable reviews, and zero broker fees.
        </p>

        {/* Search Engine Form */}
        <form onSubmit={handleSearch} className="w-full max-w-3xl mt-10 bg-white dark:bg-darkBg-card p-3 rounded-2xl shadow-xl dark:shadow-black/40 border border-gray-100 dark:border-darkBg-border flex flex-col md:flex-row items-center gap-2">
          <div className="flex items-center w-full px-3 py-2 border-b md:border-b-0 md:border-r border-gray-100 dark:border-darkBg-border">
            <Search className="w-5 h-5 text-gray-400 mr-2" />
            <input 
              type="text" 
              placeholder="What job do you need? (e.g. Painting, Plumbing)"
              value={searchCategory}
              onChange={(e) => setSearchCategory(e.target.value)}
              className="w-full bg-transparent focus:outline-none text-sm dark:text-white"
            />
          </div>
          
          <div className="flex items-center w-full px-3 py-2">
            <MapPin className="w-5 h-5 text-gray-400 mr-2" />
            <select 
              value={searchDistrict}
              onChange={(e) => setSearchDistrict(e.target.value)}
              className="w-full bg-transparent focus:outline-none text-sm dark:text-white appearance-none cursor-pointer"
            >
              {districts.map(d => (
                <option key={d._id} value={d.name} className="dark:bg-darkBg-card dark:text-white">{d.name}</option>
              ))}
              {districts.length === 0 && (
                <option value="Ernakulam" className="dark:bg-darkBg-card dark:text-white">Ernakulam</option>
              )}
            </select>
          </div>
          
          <button 
            type="submit" 
            className="w-full md:w-auto bg-primary-600 text-white font-bold px-8 py-3.5 rounded-xl hover:bg-primary-700 shadow-md shadow-primary-600/30 whitespace-nowrap active:scale-95 transition-all text-sm"
          >
            Find Nearby
          </button>
        </form>

        {/* Stats Bar */}
        {stats && (
          <div className="mt-12 flex flex-wrap justify-center gap-4 md:gap-8 animate-fadeIn">
            <div className="bg-white/70 dark:bg-darkBg-card/70 backdrop-blur-md px-6 py-3 rounded-2xl flex items-center gap-2.5 border border-gray-100 dark:border-darkBg-border shadow-sm">
              <span className="text-lg md:text-xl font-black text-primary-600 dark:text-primary-400">{stats.totalWorkers}</span>
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Verified Workers</span>
            </div>
            <div className="bg-white/70 dark:bg-darkBg-card/70 backdrop-blur-md px-6 py-3 rounded-2xl flex items-center gap-2.5 border border-gray-100 dark:border-darkBg-border shadow-sm">
              <span className="text-lg md:text-xl font-black text-green-500">{stats.activeBookings}</span>
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Active Bookings</span>
            </div>
            <div className="bg-white/70 dark:bg-darkBg-card/70 backdrop-blur-md px-6 py-3 rounded-2xl flex items-center gap-2.5 border border-gray-100 dark:border-darkBg-border shadow-sm">
              <span className="text-lg md:text-xl font-black text-amber-500">{stats.completedBookings}</span>
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Completed Jobs</span>
            </div>
          </div>
        )}
      </section>

      {/* Categories Grid */}
      <section className="px-6 py-16 max-w-7xl mx-auto">
        <div className="flex flex-col items-center mb-10">
          <h2 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white">
            Popular Categories
          </h2>
          <p className="text-gray-500 text-sm mt-2">Browse workers by standard specialty category</p>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            <span className="ml-3 text-gray-500 font-medium">Loading worker categories...</span>
          </div>
        ) : error ? (
          <div className="p-6 text-center bg-red-50 dark:bg-red-950/20 text-red-600 rounded-2xl border border-red-100 dark:border-red-950/30">
            <p className="font-bold">{error}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {categories.map((cat, idx) => {
              const IconComponent = iconMap[cat.icon] || Hammer;
              return (
                <div 
                  key={cat._id || idx}
                  onClick={() => navigate(`/search?category=${cat.name}`)}
                  className="premium-card p-6 flex flex-col items-start cursor-pointer hover:border-primary-500 dark:hover:border-primary-500 group transition-all"
                >
                  <div className="w-12 h-12 bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <IconComponent className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-gray-800 dark:text-gray-200">{cat.name}</h3>
                  <span className="text-xs text-gray-500 mt-1">{cat.workerCount || 0} workers active</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Trust & Safety Section */}
      <section className="bg-white dark:bg-darkBg-card/40 border-y border-gray-100 dark:border-darkBg-border py-16 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
          <div className="flex flex-col items-center md:items-start">
            <div className="w-12 h-12 bg-green-50 dark:bg-green-950/30 text-green-600 rounded-full flex items-center justify-center mb-4">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-lg text-gray-900 dark:text-white">Aadhaar & Police Verified</h3>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              We verify workers with Aadhaar mapping and local police verification. Check verification level badges on every card.
            </p>
          </div>
          <div className="flex flex-col items-center md:items-start">
            <div className="w-12 h-12 bg-blue-50 dark:bg-blue-950/30 text-blue-600 rounded-full flex items-center justify-center mb-4">
              <Star className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-lg text-gray-900 dark:text-white">Fair Wage Transparency</h3>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              No middle-broker commissions. Wage ranges are published clearly, allowing negotiations and counters.
            </p>
          </div>
          <div className="flex flex-col items-center md:items-start">
            <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/30 text-amber-600 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-lg text-gray-900 dark:text-white">Reliability Score Engine</h3>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              Every worker's dashboard calculates dynamic values for on-time arrival rate, job completion, and behavior ratings.
            </p>
          </div>
        </div>
      </section>

      {/* Premium Footer */}
      <footer className="px-6 py-12 bg-gray-900 text-gray-400 text-sm border-t border-gray-800">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center space-x-2 text-white">
            <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center text-white font-extrabold text-base">
              W
            </div>
            <span className="font-extrabold tracking-tight">WorkerKerala</span>
          </div>
          <p>© 2026 WorkerKerala Marketplace. Built with enterprise-grade scalability. Malayalam ready.</p>
        </div>
      </footer>
    </div>
  );
}
