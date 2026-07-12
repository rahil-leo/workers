import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Award, Star, CheckCircle, TrendingUp, Calendar, AlertCircle, MessageSquare, Send, CalendarCheck, Briefcase, User } from 'lucide-react';
import api from '../services/api';
import { fetchCategories } from '../services/categoryService';
import { fetchDistricts } from '../services/districtService';

export default function WorkerDashboard() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();

  const [activeTab, setActiveTab] = useState('bookings'); // 'bookings', 'bulk-jobs', 'profile'
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [bulkJobs, setBulkJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Profile Form States
  const [dailyWage, setDailyWage] = useState(700);
  const [experienceYears, setExperienceYears] = useState(1);
  const [district, setDistrict] = useState('Ernakulam');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState('');

  // Bulk Apply Modal State
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [applyCategory, setApplyCategory] = useState('');
  const [applyWage, setApplyWage] = useState(700);
  const [applyNotes, setApplyNotes] = useState('');

  // Chat window state
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [chatUser, setChatUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessageText, setNewMessageText] = useState('');

  // Counter offer state
  const [negotiatingBooking, setNegotiatingBooking] = useState(null);
  const [counterBudget, setCounterBudget] = useState('');
  const [counterNote, setCounterNote] = useState('');

  const loadDashboardData = async () => {
    try {
      const [resProfile, resBookings, resBulk, resCats, resDists] = await Promise.all([
        api.get(`/workers/${user._id}`),
        api.get('/bookings'),
        api.get('/bulk-requests'),
        fetchCategories().catch(() => []),
        fetchDistricts().catch(() => [])
      ]);

      const prof = resProfile.data.data;
      setProfile(prof);
      setBookings(resBookings.data.data || []);
      setBulkJobs(resBulk.data.data || []);
      setCategories(resCats || []);
      setDistricts(resDists || []);

      if (prof) {
        setDailyWage(prof.dailyWage || 700);
        setExperienceYears(prof.experienceYears || 1);
        setDistrict(prof.address?.district || 'Ernakulam');
        setCity(prof.address?.city || '');
        setPincode(prof.address?.pincode || '');
        setSkills(prof.skills?.join(', ') || '');
        setBio(user.bio || '');
        setApplyCategory(prof.category || '');
        setApplyWage(prof.dailyWage || 700);
      }
    } catch (err) {
      console.error('Failed to load worker dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Listen for socket events
  useEffect(() => {
    if (!socket) return;

    const handleIncomingMessage = (message) => {
      if (message.chatRoom === activeRoomId) {
        setMessages((prev) => [...prev, message]);
      }
      loadDashboardData();
    };

    const handleSystemNotification = ({ event, data }) => {
      console.log('System Notification Alert:', event, data);
      loadDashboardData();
    };

    socket.on('message_received', handleIncomingMessage);
    socket.on(`user_notification_${user._id}`, handleSystemNotification);

    return () => {
      socket.off('message_received', handleIncomingMessage);
      socket.off(`user_notification_${user._id}`, handleSystemNotification);
    };
  }, [socket, activeRoomId]);

  // Status transitions: Accept/Reject/Complete
  const handleStatusUpdate = async (bookingId, status) => {
    try {
      await api.put(`/bookings/${bookingId}/status`, { status });
      loadDashboardData();
    } catch (err) {
      alert(err.response?.data?.error || 'Update failed');
    }
  };

  // Propose Counter Budget Offer
  const handleProposeCounter = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/bookings/${negotiatingBooking._id}/negotiate`, {
        amount: Number(counterBudget),
        note: counterNote
      });
      setNegotiatingBooking(null);
      setCounterBudget('');
      setCounterNote('');
      loadDashboardData();
    } catch (err) {
      alert(err.response?.data?.error || 'Negotiation failed');
    }
  };

  // Open Chat Room
  const openChatRoom = async (booking) => {
    try {
      const { data } = await api.post('/chat/rooms', {
        targetUserId: booking.customer._id,
        bookingId: booking._id
      });
      
      const roomId = data.data._id;
      setActiveRoomId(roomId);
      setChatUser(booking.customer);

      if (socket) {
        socket.emit('join_room', { roomId });
      }

      const resMsg = await api.get(`/chat/rooms/${roomId}/messages`);
      setMessages(resMsg.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  // Send Message
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessageText.trim() || !socket || !activeRoomId) return;

    socket.emit('send_message', {
      roomId: activeRoomId,
      text: newMessageText,
      mediaType: 'text'
    });
    setNewMessageText('');
  };

  // Set Availability Toggle
  const toggleAvailability = async (newStatus) => {
    try {
      await api.put('/workers/availability', { status: newStatus });
      loadDashboardData();
    } catch (err) {
      console.error(err);
    }
  };

  // Save Profile Settings
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/workers/profile', {
        category: profile.category, // Keep the category assigned during registration
        experienceYears: Number(experienceYears),
        dailyWage: Number(dailyWage),
        address: {
          district,
          city,
          pincode
        },
        skills: skills.split(',').map(s => s.trim()).filter(s => s !== '')
      });

      // Update name and bio on User document
      await api.put('/auth/profile', {
        name: user.name,
        bio
      });

      alert('Profile details updated successfully!');
      loadDashboardData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update profile settings');
    }
  };

  // Apply to bulk job request
  const handleApplyToBulkJob = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/bulk-requests/${selectedJob._id}/apply`, {
        category: applyCategory,
        dailyWageOffer: Number(applyWage),
        notes: applyNotes
      });
      setShowApplyModal(false);
      setApplyNotes('');
      loadDashboardData();
      alert('Your application has been submitted to the contractor!');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to submit application');
    }
  };

  if (loading) {
    return <div className="p-12 text-center font-bold">Loading Worker Dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-darkBg text-gray-900 dark:text-gray-100 p-6">
      
      {/* Header bar */}
      <header className="flex justify-between items-center mb-8 border-b border-gray-100 dark:border-darkBg-border pb-4">
        <div>
          <h1 className="text-2xl font-black bg-gradient-to-r from-primary-600 to-green-500 bg-clip-text text-transparent">Worker Portal</h1>
          <p className="text-xs text-gray-500">Welcome back, {user.name} | Category: {profile?.category} ({district})</p>
        </div>
        <button onClick={logout} className="text-xs font-bold text-red-500 hover:underline">
          Logout
        </button>
      </header>

      {/* Analytics stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        
        {/* Earnings Card */}
        <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 bg-primary-50 dark:bg-primary-950/20 text-primary-600 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-gray-400 font-bold block uppercase">Total Earnings</span>
            <span className="text-2xl font-black">₹{bookings.filter(b => b.status === 'Completed').reduce((sum, b) => sum + b.budget, 0)}</span>
          </div>
        </div>

        {/* Completed Jobs */}
        <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 bg-green-50 dark:bg-green-950/20 text-green-600 rounded-xl flex items-center justify-center">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-gray-400 font-bold block uppercase">Jobs Completed</span>
            <span className="text-2xl font-black">{bookings.filter(b => b.status === 'Completed').length}</span>
          </div>
        </div>

        {/* Reliability Score */}
        <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/20 text-amber-500 rounded-xl flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-gray-400 font-bold block uppercase">Reliability Score</span>
            <span className="text-2xl font-black">{profile?.reliability?.score}%</span>
          </div>
        </div>

        {/* Availability Toggle Box */}
        <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl shadow-sm">
          <span className="text-xs text-gray-400 font-bold block uppercase mb-2">Availability Status</span>
          <select
            value={profile?.availabilityStatus || 'Available Now'}
            onChange={(e) => toggleAvailability(e.target.value)}
            className="w-full text-xs font-bold p-2.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border rounded-xl focus:outline-none"
          >
            <option value="Available Now">🟢 Available Now</option>
            <option value="Available Today">🟢 Available Today</option>
            <option value="Available Tomorrow">🟡 Available Tomorrow</option>
            <option value="Busy">🔴 Busy</option>
            <option value="On Leave">⚪ On Leave</option>
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-100 dark:border-darkBg-border mb-6">
        <button
          onClick={() => setActiveTab('bookings')}
          className={`pb-3 text-sm font-bold border-b-2 px-6 transition-colors ${
            activeTab === 'bookings' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
          }`}
        >
          Job Requests ({bookings.length})
        </button>
        <button
          onClick={() => setActiveTab('bulk-jobs')}
          className={`pb-3 text-sm font-bold border-b-2 px-6 transition-colors ${
            activeTab === 'bulk-jobs' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
          }`}
        >
          Bulk Job opportunities ({bulkJobs.filter(j => j.requirements?.some(r => r.category === profile?.category)).length})
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`pb-3 text-sm font-bold border-b-2 px-6 transition-colors ${
            activeTab === 'profile' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
          }`}
        >
          Profile Settings
        </button>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column content */}
        <div className="lg:col-span-2 space-y-6">
          
          {activeTab === 'bookings' && (
            <div className="space-y-4">
              <h2 className="font-extrabold text-lg flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary-500" />
                <span>Job Request Calendar</span>
              </h2>

              {bookings.length === 0 ? (
                <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border rounded-2xl p-12 text-center text-gray-400">
                  No jobs requested yet. Ensure you are marked as "Available" to receive requests!
                </div>
              ) : (
                bookings.map((booking) => (
                  <div key={booking._id} className="premium-card p-6 bg-white border border-gray-100 dark:border-darkBg-border rounded-2xl">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm">{booking.customer?.name}</span>
                          <span className="text-xs bg-gray-100 dark:bg-darkBg-border text-gray-500 px-2.5 py-0.5 rounded-full font-bold">
                            {booking.status}
                          </span>
                        </div>
                        <span className="text-xs text-gray-400 block mt-1">Date: {new Date(booking.date).toLocaleDateString()} ({booking.startTime} - {booking.endTime})</span>
                        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 leading-relaxed font-medium">
                          {booking.description}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-xs text-gray-400 block">Proposed Budget</span>
                        <span className="font-black text-primary-600">₹{booking.budget}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-6 pt-4 border-t border-gray-100 dark:border-darkBg-border flex flex-wrap justify-between items-center gap-2">
                      <button
                        onClick={() => openChatRoom(booking)}
                        className="flex items-center gap-1 text-xs font-bold text-primary-600 border border-primary-500/20 px-3.5 py-2 rounded-xl hover:bg-primary-50 transition-all"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>Negotiate Chat</span>
                      </button>

                      <div className="flex gap-2">
                        {booking.status === 'Requested' && (
                          <>
                            <button
                              onClick={() => handleStatusUpdate(booking._id, 'Accepted')}
                              className="bg-primary-600 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-primary-700"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => {
                                setNegotiatingBooking(booking);
                                setCounterBudget(booking.budget.toString());
                              }}
                              className="bg-amber-500 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-amber-600"
                            >
                              Counter Offer
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(booking._id, 'Rejected')}
                              className="bg-red-500 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-red-600"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {booking.status === 'Negotiating' && booking.negotiationHistory[booking.negotiationHistory.length - 1].proposer !== user._id && (
                          <>
                            <button
                              onClick={() => handleStatusUpdate(booking._id, 'Accepted')}
                              className="bg-primary-600 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-primary-700"
                            >
                              Accept Offer
                            </button>
                            <button
                              onClick={() => {
                                setNegotiatingBooking(booking);
                                setCounterBudget(booking.budget.toString());
                              }}
                              className="bg-amber-500 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-amber-600"
                            >
                              Counter Again
                            </button>
                          </>
                        )}

                        {booking.status === 'Accepted' && (
                          <button
                            onClick={() => handleStatusUpdate(booking._id, 'In Progress')}
                            className="bg-green-600 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-green-700"
                          >
                            Start Job
                          </button>
                        )}

                        {booking.status === 'In Progress' && (
                          <button
                            onClick={() => handleStatusUpdate(booking._id, 'Completed')}
                            className="bg-green-600 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-green-700"
                          >
                            Complete Job
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'bulk-jobs' && (
            <div className="space-y-4">
              <h2 className="font-extrabold text-lg flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-primary-500" />
                <span>Bulk Contractor Requirements matching {profile?.category}</span>
              </h2>

              {bulkJobs.filter(j => j.requirements?.some(r => r.category === profile?.category)).length === 0 ? (
                <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border rounded-2xl p-12 text-center text-gray-400">
                  No active bulk jobs found requiring {profile?.category} workers in the database.
                </div>
              ) : (
                bulkJobs
                  .filter(j => j.requirements?.some(r => r.category === profile?.category))
                  .map((job) => {
                    const req = job.requirements.find(r => r.category === profile?.category);
                    return (
                      <div key={job._id} className="premium-card p-6 bg-white border border-gray-100 dark:border-darkBg-border rounded-2xl">
                        <div className="flex justify-between items-start flex-wrap gap-4">
                          <div>
                            <h3 className="font-extrabold text-base">{job.title}</h3>
                            <span className="text-xs text-gray-400 block mt-1">
                              Posted by: {job.contractor?.name || 'Contractor'} | Location: {job.address?.city}, {job.address?.district}
                            </span>
                            <p className="mt-3 text-xs text-gray-500 leading-relaxed font-medium">{job.description}</p>
                          </div>
                          
                          <div className="bg-primary-50 dark:bg-primary-950/20 border border-primary-100 dark:border-primary-900/10 p-3.5 rounded-xl text-xs">
                            <span className="font-black text-primary-700 dark:text-primary-300 block">Required: {req.workersNeeded} Workers</span>
                            <span className="text-gray-500">Contract Budget: ₹{req.dailyWageBudget}/Day</span>
                          </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-darkBg-border flex justify-between items-center text-xs text-gray-400 font-semibold">
                          <span>Duration: {job.durationDays} Days | Starts: {new Date(job.startDate).toLocaleDateString()}</span>
                          <button
                            onClick={() => {
                              setSelectedJob(job);
                              setApplyCategory(profile.category);
                              setApplyWage(req.dailyWageBudget);
                              setShowApplyModal(true);
                            }}
                            className="bg-primary-600 text-white font-bold px-4 py-2 rounded-xl hover:bg-primary-700 shadow-md active:scale-95 transition-all text-xs"
                          >
                            Apply for Job
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl">
              <h2 className="font-extrabold text-lg flex items-center gap-2 mb-6 border-b border-gray-100 dark:border-darkBg-border pb-3">
                <User className="w-5 h-5 text-primary-500" />
                <span>My Profile Settings</span>
              </h2>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Daily Wage (₹)</label>
                    <input 
                      type="number"
                      required
                      min="100"
                      value={dailyWage}
                      onChange={(e) => setDailyWage(e.target.value)}
                      className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3.5 rounded-xl focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Experience (Years)</label>
                    <input 
                      type="number"
                      required
                      min="0"
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3.5 rounded-xl focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">District</label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3.5 rounded-xl focus:outline-none focus:border-primary-500"
                    >
                      {districts.map(d => (
                        <option key={d._id} value={d.name}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">City / Town</label>
                    <input 
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3.5 rounded-xl focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Pincode</label>
                    <input 
                      type="text"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3.5 rounded-xl focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Specialized Skills (Comma separated)</label>
                  <input 
                    type="text"
                    placeholder="e.g. Pipeline repair, leak proofing, sink fitting"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3.5 rounded-xl focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Short Bio / Introduction</label>
                  <textarea 
                    rows="3"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3.5 rounded-xl focus:outline-none focus:border-primary-500"
                  />
                </div>

                <button
                  type="submit"
                  className="bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-md transition-all active:scale-95"
                >
                  Save Profile Settings
                </button>
              </form>
            </div>
          )}

        </div>

        {/* Right Column: Chat negotiations panel */}
        <aside className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl flex flex-col justify-between h-[500px] shadow-sm">
          {activeRoomId ? (
            <>
              <div className="border-b border-gray-100 dark:border-darkBg-border pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900 dark:text-white">Chatting with {chatUser?.name}</h3>
                  <span className="text-xs text-gray-400">Negotiation Room</span>
                </div>
                <button onClick={() => setActiveRoomId(null)} className="text-xs text-gray-500 hover:underline">
                  Close
                </button>
              </div>

              <div className="flex-1 overflow-y-auto my-4 space-y-3.5 pr-2">
                {messages.map((msg, i) => {
                  const mine = msg.sender._id === user._id;
                  return (
                    <div key={i} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`p-3 rounded-2xl max-w-[80%] text-xs leading-relaxed ${
                        mine ? 'bg-primary-600 text-white rounded-tr-none' : 'bg-gray-100 dark:bg-darkBg-border text-gray-800 dark:text-gray-200 rounded-tl-none'
                      }`}>
                        <span className="font-semibold text-[10px] block mb-1 opacity-70">
                          {mine ? 'Me' : msg.sender?.name}
                        </span>
                        {msg.text}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-2 border-t border-gray-100 dark:border-darkBg-border pt-3">
                <input
                  type="text"
                  placeholder="Type message or counter wage..."
                  value={newMessageText}
                  onChange={(e) => setNewMessageText(e.target.value)}
                  className="flex-1 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary-500 dark:text-white"
                />
                <button type="submit" className="p-2 bg-primary-600 text-white rounded-xl hover:bg-primary-700">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-center text-gray-400">
              <MessageSquare className="w-10 h-10 mb-2.5 text-gray-300" />
              <p className="text-xs">Select "Negotiate Chat" on a requested booking to open negotiations.</p>
            </div>
          )}
        </aside>

      </div>

      {/* Negotiation Counter Modal */}
      {negotiatingBooking && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center px-6">
          <div className="bg-white dark:bg-darkBg-card p-6 rounded-2xl max-w-sm w-full border border-gray-100 dark:border-darkBg-border">
            <h3 className="font-black text-base mb-4">Counter Proposed Budget</h3>
            <form onSubmit={handleProposeCounter} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-500 block">Proposed Amount (₹)</label>
                <input
                  type="number"
                  required
                  value={counterBudget}
                  onChange={(e) => setCounterBudget(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500"
                />
              </div>
              
              <div>
                <label className="text-xs font-bold text-gray-500 block">Negotiation Note</label>
                <textarea
                  placeholder="Explain why you countered..."
                  value={counterNote}
                  onChange={(e) => setCounterNote(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500 h-20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNegotiatingBooking(null)}
                  className="px-4 py-2 border border-gray-200 text-gray-500 text-xs rounded-xl hover:bg-gray-55"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white text-xs rounded-xl hover:bg-primary-700"
                >
                  Send Counter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Apply to Bulk Job Modal */}
      {showApplyModal && selectedJob && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center px-6">
          <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-3xl max-w-sm w-full">
            <h3 className="font-black text-base mb-2">Apply for Bulk Job</h3>
            <p className="text-xs text-gray-500 mb-4">{selectedJob.title}</p>
            
            <form onSubmit={handleApplyToBulkJob} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">My Category Specialty</label>
                <input
                  type="text"
                  readOnly
                  value={applyCategory}
                  className="w-full mt-1.5 bg-gray-100 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none opacity-60"
                />
              </div>
              
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">My Daily Wage Offer (₹)</label>
                <input
                  type="number"
                  required
                  min="100"
                  value={applyWage}
                  onChange={(e) => setApplyWage(e.target.value)}
                  className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">Application Notes</label>
                <textarea
                  placeholder="Introduce yourself, list any special tools or terms..."
                  value={applyNotes}
                  onChange={(e) => setApplyNotes(e.target.value)}
                  className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none h-20"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100 dark:border-darkBg-border">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-500 text-xs font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-xl"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
