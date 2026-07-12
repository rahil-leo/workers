import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { FileText, Users, PlusCircle, Check, X, CalendarCheck, ShieldAlert, Award, MessageSquare, Send } from 'lucide-react';
import api from '../services/api';
import { fetchCategories } from '../services/categoryService';
import { fetchDistricts } from '../services/districtService';

export default function ContractorDashboard() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('bulk-jobs'); // 'bulk-jobs', 'applications', 'bookings'
  const [bulkRequests, setBulkRequests] = useState([]);
  const [applications, setApplications] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);

  // New Bulk Job Form Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [durationDays, setDurationDays] = useState(1);
  const [district, setDistrict] = useState('Ernakulam');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');

  // Bulk requirements builder
  const [reqCategory, setReqCategory] = useState('');
  const [reqCount, setReqCount] = useState(1);
  const [reqWage, setReqWage] = useState(700);
  const [requirementsList, setRequirementsList] = useState([]);

  // Active chat state
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [chatUser, setChatUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessageText, setNewMessageText] = useState('');

  const loadContractorData = async () => {
    try {
      const [resBulk, resApps, resBookings, resCats, resDists] = await Promise.all([
        api.get('/bulk-requests'),
        api.get('/bulk-requests/applications'),
        api.get('/bookings'),
        fetchCategories().catch(() => []),
        fetchDistricts().catch(() => [])
      ]);

      // Filter bulk requests that belong to this contractor
      const myBulk = resBulk.data.data.filter(r => r.contractor?._id === user._id || r.contractor === user._id);
      setBulkRequests(myBulk || []);
      setApplications(resApps.data.data || []);
      setBookings(resBookings.data.data || []);
      setCategories(resCats || []);
      setDistricts(resDists || []);

      if (resCats && resCats.length > 0) {
        setReqCategory(resCats[0].name);
      }
    } catch (err) {
      console.error('Failed to load contractor dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContractorData();
  }, []);

  // Listen for socket events
  useEffect(() => {
    if (!socket) return;

    const handleIncomingMessage = (message) => {
      if (message.chatRoom === activeRoomId) {
        setMessages((prev) => [...prev, message]);
      }
      loadContractorData();
    };

    socket.on('message_received', handleIncomingMessage);
    socket.on(`user_notification_${user._id}`, loadContractorData);

    return () => {
      socket.off('message_received', handleIncomingMessage);
      socket.off(`user_notification_${user._id}`, loadContractorData);
    };
  }, [socket, activeRoomId]);

  // Add requirement to list
  const addRequirement = () => {
    if (!reqCategory) return;
    if (requirementsList.some(r => r.category === reqCategory)) {
      alert('Category already added to requirements.');
      return;
    }
    setRequirementsList([...requirementsList, {
      category: reqCategory,
      workersNeeded: Number(reqCount),
      dailyWageBudget: Number(reqWage)
    }]);
  };

  const removeRequirement = (idx) => {
    setRequirementsList(requirementsList.filter((_, i) => i !== idx));
  };

  // Submit Bulk Request
  const handleCreateBulkRequest = async (e) => {
    e.preventDefault();
    if (requirementsList.length === 0) {
      alert('Please add at least one worker requirement.');
      return;
    }
    try {
      await api.post('/bulk-requests', {
        title,
        description,
        requirements: requirementsList,
        startDate,
        durationDays: Number(durationDays),
        address: {
          district,
          city,
          pincode
        }
      });
      setShowAddModal(false);
      setTitle('');
      setDescription('');
      setRequirementsList([]);
      loadContractorData();
      alert('Bulk worker job request posted successfully!');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to submit bulk request');
    }
  };

  // Application Status Accept/Reject
  const handleAppStatus = async (appId, status) => {
    try {
      await api.put(`/bulk-requests/applications/${appId}`, { status });
      loadContractorData();
      alert(`Application updated successfully: ${status}`);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update application');
    }
  };

  // Chat implementation
  const openChatRoom = async (bookingOrWorkerId, isBooking = true) => {
    try {
      const targetUserId = isBooking ? bookingOrWorkerId.worker._id : bookingOrWorkerId;
      const bookingId = isBooking ? bookingOrWorkerId._id : undefined;

      const { data } = await api.post('/chat/rooms', {
        targetUserId,
        bookingId
      });
      
      const roomId = data.data._id;
      setActiveRoomId(roomId);
      setChatUser(isBooking ? bookingOrWorkerId.worker : { name: 'Worker' });

      if (socket) {
        socket.emit('join_room', { roomId });
      }

      const resMsg = await api.get(`/chat/rooms/${roomId}/messages`);
      setMessages(resMsg.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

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

  if (loading) {
    return <div className="p-12 text-center font-bold">Loading Contractor Dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-darkBg text-gray-900 dark:text-gray-100 p-6">
      
      {/* Dashboard Header */}
      <header className="flex justify-between items-center mb-8 border-b border-gray-100 dark:border-darkBg-border pb-4">
        <div>
          <h1 className="text-2xl font-black bg-gradient-to-r from-primary-600 to-green-500 bg-clip-text text-transparent">Contractor Hub</h1>
          <p className="text-xs text-gray-500">Welcome back, {user.name} | Contractor & Builder Account</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setShowAddModal(true)} 
            className="flex items-center gap-1 text-xs bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Post Bulk Requirement</span>
          </button>
          <button onClick={logout} className="text-xs font-bold text-red-500 hover:underline">
            Logout
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex border-b border-gray-100 dark:border-darkBg-border mb-6">
        <button
          onClick={() => setActiveTab('bulk-jobs')}
          className={`pb-3 text-sm font-bold border-b-2 px-6 transition-colors ${
            activeTab === 'bulk-jobs' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
          }`}
        >
          Bulk Job Requests ({bulkRequests.length})
        </button>
        <button
          onClick={() => setActiveTab('applications')}
          className={`pb-3 text-sm font-bold border-b-2 px-6 transition-colors ${
            activeTab === 'applications' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
          }`}
        >
          Applications Received ({applications.length})
        </button>
        <button
          onClick={() => setActiveTab('bookings')}
          className={`pb-3 text-sm font-bold border-b-2 px-6 transition-colors ${
            activeTab === 'bookings' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'
          }`}
        >
          Individual Bookings ({bookings.length})
        </button>
      </div>

      {/* Main Grid: Info Cards vs Chat Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column content depends on Tab */}
        <div className="lg:col-span-2 space-y-6">
          
          {activeTab === 'bulk-jobs' && (
            <div className="space-y-4">
              {bulkRequests.length === 0 ? (
                <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border rounded-2xl p-12 text-center text-gray-400">
                  No bulk job requests posted. Click "Post Bulk Requirement" to hire multiple workers simultaneously.
                </div>
              ) : (
                bulkRequests.map((req) => (
                  <div key={req._id} className="premium-card p-6 bg-white border border-gray-100 dark:border-darkBg-border rounded-2xl">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-extrabold text-base">{req.title}</h3>
                        <span className="text-xs bg-primary-50 dark:bg-primary-950/20 text-primary-600 px-3 py-1 rounded-full font-bold inline-block mt-1">
                          {req.status}
                        </span>
                        <p className="mt-3 text-xs text-gray-500 leading-relaxed">{req.description}</p>
                      </div>
                      <div className="text-right text-xs text-gray-400 font-semibold">
                        <span>Duration: {req.durationDays} days</span>
                        <span className="block mt-1">Start: {new Date(req.startDate).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-darkBg-border">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Requirements</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {req.requirements.map((r, idx) => (
                          <div key={idx} className="bg-gray-50 dark:bg-darkBg p-3 rounded-xl border border-gray-100 dark:border-darkBg-border text-xs">
                            <span className="font-extrabold block">{r.category}</span>
                            <span className="text-gray-500">Needed: {r.workersNeeded} | Budget: ₹{r.dailyWageBudget}/day</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'applications' && (
            <div className="space-y-4">
              {applications.length === 0 ? (
                <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border rounded-2xl p-12 text-center text-gray-400">
                  No worker applications received yet.
                </div>
              ) : (
                applications.map((app) => (
                  <div key={app._id} className="premium-card p-6 bg-white border border-gray-100 dark:border-darkBg-border rounded-2xl">
                    <div className="flex justify-between items-start flex-wrap gap-4">
                      <div className="flex gap-4">
                        <img 
                          src={app.worker?.profilePhoto || 'https://images.unsplash.com/photo-1628157582853-a796fa650a6a?w=150'} 
                          alt="worker profile" 
                          className="w-12 h-12 rounded-full object-cover border"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-extrabold text-sm">{app.worker?.name}</h3>
                            {app.worker?.verification?.verificationLevel >= 2 && (
                              <Award className="w-4 h-4 text-primary-500 fill-primary-500/10" />
                            )}
                          </div>
                          <span className="text-xs text-primary-600 font-bold block mt-0.5">Applied as: {app.category}</span>
                          <span className="text-[10px] text-gray-400 block mt-0.5">Job: {app.bulkRequest?.title}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-gray-400 block font-semibold">Wage Offer</span>
                        <span className="font-black text-primary-600 text-sm">₹{app.dailyWageOffer}/Day</span>
                        <span className={`text-[10px] font-bold block mt-1 ${
                          app.status === 'Hired' ? 'text-green-500' : app.status === 'Rejected' ? 'text-red-500' : 'text-amber-500'
                        }`}>{app.status}</span>
                      </div>
                    </div>

                    {app.notes && (
                      <p className="mt-3 text-xs bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border p-3 rounded-xl text-gray-500 leading-relaxed italic">
                        " {app.notes} "
                      </p>
                    )}

                    {app.status === 'Pending' && (
                      <div className="mt-4 pt-4 border-t border-gray-100 dark:border-darkBg-border flex justify-end gap-2">
                        <button
                          onClick={() => handleAppStatus(app._id, 'Hired')}
                          className="flex items-center gap-1 bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-all"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Hire Worker</span>
                        </button>
                        <button
                          onClick={() => handleAppStatus(app._id, 'Rejected')}
                          className="flex items-center gap-1 border border-red-200 text-red-500 font-bold text-xs px-3.5 py-2 rounded-xl hover:bg-red-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'bookings' && (
            <div className="space-y-4">
              {bookings.length === 0 ? (
                <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border rounded-2xl p-12 text-center text-gray-400">
                  No individual worker bookings found. Use the search to hire workers directly.
                </div>
              ) : (
                bookings.map((booking) => (
                  <div key={booking._id} className="premium-card p-6 bg-white border border-gray-100 dark:border-darkBg-border rounded-2xl">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm">{booking.worker?.name}</span>
                          <span className="text-xs bg-gray-100 dark:bg-darkBg-border text-gray-500 px-2.5 py-0.5 rounded-full font-bold">
                            {booking.status}
                          </span>
                        </div>
                        <span className="text-xs text-gray-400 block mt-1">Category: {booking.category} | Date: {new Date(booking.date).toLocaleDateString()}</span>
                        <p className="mt-2 text-xs text-gray-500 leading-relaxed">
                          {booking.description}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-xs text-gray-400 block font-semibold">Price / Day</span>
                        <span className="font-black text-primary-600">₹{booking.budget}</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-darkBg-border flex justify-between items-center">
                      <button
                        onClick={() => openChatRoom(booking, true)}
                        className="flex items-center gap-1 text-xs font-bold text-primary-600 border border-primary-500/20 px-3.5 py-2 rounded-xl hover:bg-primary-50 transition-all"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span>Negotiation Chat</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

        </div>

        {/* Right Column: Chat integration */}
        <aside className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl flex flex-col justify-between h-[500px] shadow-sm">
          {activeRoomId ? (
            <>
              <div className="border-b border-gray-100 dark:border-darkBg-border pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900 dark:text-white">Chatting with {chatUser?.name}</h3>
                  <span className="text-xs text-gray-400">Negotiate wages here</span>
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
                  placeholder="Propose counter budget..."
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
              <p className="text-xs">Click "Negotiate Chat" on an individual booking card to speak directly with the worker.</p>
            </div>
          )}
        </aside>

      </div>

      {/* Post Bulk Job Request Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center px-6 overflow-y-auto">
          <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-3xl max-w-xl w-full my-8">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-black text-lg">Post Bulk Worker Request</h3>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBulkRequest} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-gray-500 block uppercase">Project / Job Title</label>
                <input 
                  type="text" 
                  required 
                  placeholder="e.g. Painting contract for commercial building"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-500 block uppercase">Job Details & Description</label>
                <textarea 
                  required 
                  rows="3"
                  placeholder="Provide details of the job scope, work schedule, tools required..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 block uppercase">Start Date</label>
                  <input 
                    type="date" 
                    required 
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 block uppercase">Duration (Days)</label>
                  <input 
                    type="number" 
                    required 
                    min="1"
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 block uppercase">District</label>
                  <select 
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                  >
                    {districts.map(d => (
                      <option key={d._id} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 block uppercase">City / Town</label>
                  <input 
                    type="text" 
                    required 
                    placeholder="e.g. Kakkanad"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-500 block uppercase">Pincode</label>
                  <input 
                    type="text" 
                    placeholder="e.g. 682030"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full mt-1.5 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-3 rounded-xl dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Requirements Builder */}
              <div className="border border-dashed border-gray-200 dark:border-darkBg-border p-4 rounded-2xl bg-gray-50/50 dark:bg-darkBg/30">
                <h4 className="text-xs font-black mb-3">Add Worker Requirements</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="text-[9px] font-bold text-gray-500 block">Worker Category</label>
                    <select
                      value={reqCategory}
                      onChange={(e) => setReqCategory(e.target.value)}
                      className="w-full mt-1.5 bg-white dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-2.5 rounded-xl dark:text-white focus:outline-none"
                    >
                      {categories.map(c => (
                        <option key={c._id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-gray-500 block">Workers Needed</label>
                    <input 
                      type="number"
                      min="1"
                      value={reqCount}
                      onChange={(e) => setReqCount(e.target.value)}
                      className="w-full mt-1.5 bg-white dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-2 rounded-xl dark:text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-gray-500 block">Budget / Day (₹)</label>
                    <input 
                      type="number"
                      min="100"
                      value={reqWage}
                      onChange={(e) => setReqWage(e.target.value)}
                      className="w-full mt-1.5 bg-white dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-2 rounded-xl dark:text-white focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addRequirement}
                  className="mt-3 text-xs text-primary-600 font-bold border border-primary-500/20 px-4 py-2 rounded-xl hover:bg-primary-50 transition-all"
                >
                  Add Requirement Row
                </button>

                {/* Added list */}
                {requirementsList.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {requirementsList.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-3 rounded-xl text-xs">
                        <div>
                          <span className="font-extrabold">{item.category}</span>
                          <span className="text-gray-500 block">Needed: {item.workersNeeded} | Budget: ₹{item.dailyWageBudget}/Day</span>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => removeRequirement(idx)} 
                          className="text-red-500 font-bold hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100 dark:border-darkBg-border">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-5 py-2.5 border border-gray-200 text-gray-500 text-xs font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-xl shadow-md"
                >
                  Publish Job Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
