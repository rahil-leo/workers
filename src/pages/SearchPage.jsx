import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, MapPin, Shield, Star, Filter, ArrowLeft, RefreshCw, Calendar, Volume2, Loader2 } from 'lucide-react';
import { fetchCategories } from '../services/categoryService';
import { fetchDistricts } from '../services/districtService';
import { searchWorkers as searchWorkersService } from '../services/workerService';

export default function SearchPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Dropdown filter lists
  const [categories, setCategories] = useState([]);
  const [districts, setDistricts] = useState([]);

  // Search filter states initialized from query params
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [district, setDistrict] = useState(searchParams.get('district') || 'Ernakulam');
  const [minExp, setMinExp] = useState(searchParams.get('minExp') || '');
  const [minRating, setMinRating] = useState('');
  const [radius, setRadius] = useState(10);
  const [availability, setAvailability] = useState('');

  // Pagination & Sorting States
  const [page, setPage] = useState(1);
  const [limit] = useState(6); // Show 6 workers per page
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [sort, setSort] = useState('');

  // Audio state
  const [playingAudio, setPlayingAudio] = useState(null);

  // Fetch filters list on mount
  useEffect(() => {
    const loadFilters = async () => {
      try {
        const [catsData, distsData] = await Promise.all([
          fetchCategories(),
          fetchDistricts()
        ]);
        setCategories(catsData);
        setDistricts(distsData);
      } catch (err) {
        console.error('Failed to load filters:', err);
      }
    };
    loadFilters();
  }, []);

  // Reset page to 1 when search filters change
  useEffect(() => {
    setPage(1);
  }, [category, district, minExp, minRating, radius, availability]);

  const fetchWorkers = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        category,
        district,
        minExp,
        minRating,
        availabilityStatus: availability,
        page,
        limit,
        sort
      };

      // Mock coordinates if radius search is selected
      if (radius) {
        params.lat = 9.9312; // Kochi lat
        params.lng = 76.2673; // Kochi lng
        params.radius = radius;
      }

      const response = await searchWorkersService(params);
      setWorkers(response.data || []);
      setTotalPages(response.pagination?.pages || 1);
      setTotalCount(response.pagination?.total || 0);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch workers. Ensure the backend server is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkers();
  }, [category, district, minExp, minRating, radius, availability, page, sort]);

  const playVoiceIntro = (url) => {
    if (playingAudio) {
      playingAudio.pause();
      if (playingAudio.src === url) {
        setPlayingAudio(null);
        return;
      }
    }
    const audio = new Audio(url);
    audio.play();
    setPlayingAudio(audio);
    audio.onended = () => setPlayingAudio(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-darkBg transition-colors duration-300">
      
      {/* Search Header */}
      <header className="glass-nav px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <button 
            onClick={() => navigate('/')} 
            className="p-2 hover:bg-gray-100 dark:hover:bg-darkBg-card rounded-xl text-gray-600 dark:text-gray-300"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <span className="font-extrabold text-lg text-gray-900 dark:text-white">Discover Workers</span>
        </div>
        <button 
          onClick={fetchWorkers} 
          className="p-2.5 bg-gray-100 dark:bg-darkBg-card text-gray-600 dark:text-gray-300 hover:bg-gray-200 rounded-xl"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Filters Sidebar */}
        <aside className="bg-white dark:bg-darkBg-card p-6 rounded-2xl border border-gray-100 dark:border-darkBg-border shadow-sm h-fit">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 dark:border-darkBg-border">
            <h2 className="font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Filter className="w-5 h-5 text-primary-500" />
              <span>Filters</span>
            </h2>
          </div>

          {/* District Select */}
          <div className="mb-5">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Kerala District</label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500"
            >
              {districts.map(d => (
                <option key={d._id} value={d.name}>{d.name}</option>
              ))}
              {districts.length === 0 && (
                <option value="Ernakulam">Ernakulam</option>
              )}
            </select>
          </div>

          {/* Category Dropdown */}
          <div className="mb-5">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Job Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c._id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Radius range */}
          <div className="mb-5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Service Radius</label>
              <span className="text-xs font-semibold text-primary-600">{radius} km</span>
            </div>
            <input
              type="range"
              min="2"
              max="50"
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full mt-3 h-1.5 bg-gray-200 dark:bg-darkBg-border rounded-lg appearance-none cursor-pointer accent-primary-500"
            />
          </div>

          {/* Min Experience */}
          <div className="mb-5">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Min Experience</label>
            <select
              value={minExp}
              onChange={(e) => setMinExp(e.target.value)}
              className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500"
            >
              <option value="">Any Experience</option>
              <option value="1">1+ Years</option>
              <option value="3">3+ Years</option>
              <option value="5">5+ Years</option>
              <option value="10">10+ Years</option>
            </select>
          </div>

          {/* Min Rating */}
          <div className="mb-5">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Min Rating</label>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500"
            >
              <option value="">Any Rating</option>
              <option value="3">⭐ 3.0 & above</option>
              <option value="4">⭐ 4.0 & above</option>
              <option value="4.5">⭐ 4.5 & above</option>
            </select>
          </div>
        </aside>

        {/* Worker Cards Grid */}
        <main className="lg:col-span-3 flex flex-col gap-6">
          {loading ? (
            // Skeleton loader state
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map(n => (
                <div key={n} className="premium-card p-6 bg-white animate-pulse h-64 flex flex-col justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
                      <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-full"></div>
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-4/5"></div>
                  </div>
                  <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl"></div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="p-10 text-center bg-red-50 dark:bg-red-950/20 text-red-600 rounded-2xl border border-red-100 dark:border-red-950/30">
              <p className="font-bold">{error}</p>
            </div>
          ) : workers.length === 0 ? (
            // Empty State
            <div className="p-16 text-center bg-white dark:bg-darkBg-card rounded-2xl border border-gray-100 dark:border-darkBg-border shadow-sm flex flex-col items-center">
              <Search className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-4" />
              <h3 className="font-extrabold text-lg text-gray-800 dark:text-white">No Workers Found</h3>
              <p className="text-sm text-gray-500 max-w-sm mt-2 leading-relaxed">
                We couldn't find any workers matching those criteria in {district}. Try relaxing the filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {workers.map((worker) => (
                <div key={worker._id} className="premium-card p-6 flex flex-col justify-between hover:border-primary-400">
                  
                  {/* Top Details */}
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex gap-4">
                        <img
                          src={worker.user?.profilePhoto || 'https://images.unsplash.com/photo-1628157582853-a796fa650a6a?w=150'}
                          alt={worker.user?.name}
                          className="w-14 h-14 rounded-full object-cover border-2 border-gray-100 dark:border-darkBg-border"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-black text-gray-900 dark:text-white">{worker.user?.name}</h3>
                            {worker.user?.verification?.verificationLevel >= 2 && (
                              <Shield className="w-4 h-4 text-primary-500 fill-primary-500/20" />
                            )}
                          </div>
                          <span className="bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300 text-xs px-2.5 py-1 rounded-full font-extrabold border border-primary-100 dark:border-primary-900/20">
                            {worker.category}
                          </span>
                        </div>
                      </div>
                      
                      {/* Price Badge */}
                      <div className="text-right">
                        <span className="text-xs text-gray-500">Wage / Day</span>
                        <div className="font-black text-primary-600">₹{worker.dailyWage}</div>
                      </div>
                    </div>

                    {/* Bio & Metrics */}
                    <p className="mt-4 text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                      {worker.user?.bio || 'Professional worker experienced in all kinds of related tasks.'}
                    </p>

                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-darkBg-border flex items-center justify-between text-xs">
                      <div className="flex items-center text-amber-500 gap-1 font-bold">
                        <Star className="w-4 h-4 fill-amber-500" />
                        <span>{worker.ratings?.overall || 'New'}</span>
                        <span className="text-gray-400 font-normal">({worker.reviewsCount})</span>
                      </div>
                      <div className="text-gray-500">
                        Exp: <span className="font-bold dark:text-white">{worker.experienceYears} Years</span>
                      </div>
                      <div className="flex items-center text-primary-600 font-bold gap-1">
                        <span>Reliability: {worker.reliability?.score}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Booking Trigger Buttons */}
                  <div className="mt-6 flex gap-2">
                    {worker.voiceIntroductionUrl && (
                      <button
                        onClick={() => playVoiceIntro(worker.voiceIntroductionUrl)}
                        className="px-3 bg-gray-100 dark:bg-darkBg-border hover:bg-gray-200 text-gray-700 dark:text-gray-300 rounded-xl"
                        title="Listen to Voice Intro"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => navigate(`/auth?book=${worker.user?._id}`)}
                      className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-bold py-2.5 rounded-xl shadow-md shadow-primary-500/10 text-xs active:scale-95 transition-all"
                    >
                      Book Now
                    </button>
                  </div>

                </div>
              ))}
            </div>
          )}
        </main>
        
      </div>
    </div>
  );
}
