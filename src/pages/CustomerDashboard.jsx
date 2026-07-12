import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Star, MessageSquare, Send, CalendarCheck, ShieldAlert, Award, FileText, CheckCircle } from 'lucide-react';
import api from '../services/api';

export default function CustomerDashboard() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const bookWorkerId = searchParams.get('book');

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Instant booking state
  const [showInstantBook, setShowInstantBook] = useState(false);
  const [workerToBook, setWorkerToBook] = useState(null);
  const [bookDescription, setBookDescription] = useState('');
  const [bookBudget, setBookBudget] = useState('');
  const [bookDate, setBookDate] = useState('');

  // Rating review state
  const [reviewBooking, setReviewBooking] = useState(null);
  const [overallRating, setOverallRating] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratings, setRatings] = useState({
    workQuality: 5,
    communication: 5,
    punctuality: 5,
    behaviour: 5,
    valueForMoney: 5
  });

  // Dispute state
  const [disputeBooking, setDisputeBooking] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');

  // Active chat state
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [chatUser, setChatUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessageText, setNewMessageText] = useState('');

  // Counter offer state
  const [negotiatingBooking, setNegotiatingBooking] = useState(null);
  const [counterBudget, setCounterBudget] = useState('');

  const loadCustomerData = async () => {
    try {
      const resBookings = await api.get('/bookings');
      setBookings(resBookings.data.data || []);
      
      // If book query parameter is present, fetch worker details to display instant booking prompt
      if (bookWorkerId) {
        const resWorker = await api.get(`/workers/${bookWorkerId}`);
        setWorkerToBook(resWorker.data.data);
        setBookBudget(resWorker.data.data.dailyWage.toString());
        setShowInstantBook(true);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomerData();
  }, [bookWorkerId]);

  // Handle Socket Events
  useEffect(() => {
    if (!socket) return;

    const handleIncomingMessage = (message) => {
      if (message.chatRoom === activeRoomId) {
        setMessages((prev) => [...prev, message]);
      }
      loadCustomerData();
    };

    socket.on('message_received', handleIncomingMessage);
    socket.on(`user_notification_${user._id}`, loadCustomerData);

    return () => {
      socket.off('message_received', handleIncomingMessage);
      socket.off(`user_notification_${user._id}`, loadCustomerData);
    };
  }, [socket, activeRoomId]);

  // Create booking
  const handleCreateBooking = async (e) => {
    e.preventDefault();
    try {
      await api.post('/bookings', {
        workerId: bookWorkerId,
        category: workerToBook.category,
        description: bookDescription,
        budget: Number(bookBudget),
        date: bookDate,
        startTime: '09:00',
        endTime: '17:00',
        address: {
          district: workerToBook.address.district,
          city: workerToBook.address.city || 'Kochi'
        }
      });
      setShowInstantBook(false);
      navigate('/dashboard/customer');
      loadCustomerData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to submit booking request');
    }
  };

  // State transitions: Cancel
  const handleStatusUpdate = async (bookingId, status) => {
    try {
      await api.put(`/bookings/${bookingId}/status`, { status });
      loadCustomerData();
    } catch (err) {
      alert(err.response?.data?.error || 'Update failed');
    }
  };

  // Propose Counter Budget
  const handleProposeCounter = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/bookings/${negotiatingBooking._id}/negotiate`, {
        amount: Number(counterBudget),
        note: 'Customer Counter Offer'
      });
      setNegotiatingBooking(null);
      loadCustomerData();
    } catch (err) {
      alert(err.response?.data?.error || 'Negotiation failed');
    }
  };

  // Submit Review Rating
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      await api.post('/reviews', {
        booking: reviewBooking._id,
        worker: reviewBooking.worker._id,
        ratings,
        overallRating,
        comment: ratingComment
      });
      setReviewBooking(null);
      alert('Thank you for rating your worker!');
      loadCustomerData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to submit review');
    }
  };

  // Raise Dispute
  const handleSubmitDispute = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/bookings/${disputeBooking._id}/status`, {
        status: 'Disputed',
        disputeReason
      });
      setDisputeBooking(null);
      setDisputeReason('');
      alert('Dispute raised. Admin will review this shortly.');
      loadCustomerData();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to raise dispute');
    }
  };

  // Open Chat Room
  const openChatRoom = async (booking) => {
    try {
      const { data } = await api.post('/chat/rooms', {
        targetUserId: booking.worker._id,
        bookingId: booking._id
      });
      
      const roomId = data.data._id;
      setActiveRoomId(roomId);
      setChatUser(booking.worker);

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

  if (loading) {
    return <div className="p-12 text-center font-bold">Loading Customer Dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-darkBg text-gray-900 dark:text-gray-100 p-6">
      
      {/* Header bar */}
      <header className="flex justify-between items-center mb-8 border-b border-gray-100 dark:border-darkBg-border pb-4">
        <div>
          <h1 className="text-2xl font-black">Customer Hub</h1>
          <p className="text-xs text-gray-500">Welcome, {user.name} | Direct Hiring Platform</p>
        </div>
        <div className="flex gap-4">
          <button onClick={() => navigate('/search')} className="text-xs bg-primary-600 text-white font-bold px-4 py-2 rounded-xl">
            Find Workers
          </button>
          <button onClick={logout} className="text-xs font-bold text-red-500 hover:underline">
            Logout
          </button>
        </div>
      </header>

      {/* Instant Booking Banner */}
      {showInstantBook && workerToBook && (
        <div className="bg-primary-50 dark:bg-primary-950/20 border border-primary-100 dark:border-primary-900/30 p-6 rounded-2xl mb-8">
          <h3 className="font-extrabold text-sm text-primary-800 dark:text-primary-300">Book {workerToBook.user?.name} ({workerToBook.category})</h3>
          <form onSubmit={handleCreateBooking} className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="text-[10px] font-bold text-gray-500 block uppercase">Work Description</label>
              <input
                type="text"
                required
                placeholder="Describe your job..."
                value={bookDescription}
                onChange={(e) => setBookDescription(e.target.value)}
                className="w-full mt-1.5 bg-white dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-2.5 rounded-xl dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-500 block uppercase">Job Date</label>
              <input
                type="date"
                required
                value={bookDate}
                onChange={(e) => setBookDate(e.target.value)}
                className="w-full mt-1.5 bg-white dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-2.5 rounded-xl dark:text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-500 block uppercase">Daily Wage Budget (₹)</label>
              <input
                type="number"
                required
                value={bookBudget}
                onChange={(e) => setBookBudget(e.target.value)}
                className="w-full mt-1.5 bg-white dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-xs p-2.5 rounded-xl dark:text-white focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-primary-600 text-white font-bold py-2.5 rounded-xl text-xs">
                Request Booking
              </button>
              <button type="button" onClick={() => setShowInstantBook(false)} className="px-3 border border-gray-200 text-gray-500 rounded-xl text-xs">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Grid: Bookings vs Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Bookings history list */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="font-extrabold text-lg flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-primary-500" />
            <span>My Bookings ({bookings.length})</span>
          </h2>

          {bookings.length === 0 ? (
            <div className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border rounded-2xl p-12 text-center text-gray-400">
              You haven't booked any workers yet. Find and compare workers to start negotiations.
            </div>
          ) : (
            <div className="space-y-4">
              {bookings.map((booking) => (
                <div key={booking._id} className="premium-card p-6 bg-white flex flex-col justify-between">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm">{booking.worker?.name}</span>
                        <span className="text-xs bg-gray-100 dark:bg-darkBg-border text-gray-500 px-2.5 py-0.5 rounded-full font-bold">
                          {booking.status}
                        </span>
                      </div>
                      <span className="text-xs text-gray-400 block mt-1">Category: {booking.category} | Date: {new Date(booking.date).toLocaleDateString()}</span>
                      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                        {booking.description}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-gray-400 block font-semibold">Active Price</span>
                      <span className="font-black text-primary-600">₹{booking.budget}</span>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100 dark:border-darkBg-border flex flex-wrap justify-between items-center gap-2">
                    <button
                      onClick={() => openChatRoom(booking)}
                      className="flex items-center gap-1 text-xs font-bold text-primary-600 border border-primary-500/20 px-3.5 py-2 rounded-xl hover:bg-primary-50 dark:hover:bg-primary-950/20 transition-all"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Negotiate Chat</span>
                    </button>

                    <div className="flex gap-2">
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
                            Counter
                          </button>
                        </>
                      )}

                      {booking.status === 'Completed' && (
                        <button
                          onClick={() => setReviewBooking(booking)}
                          className="bg-amber-500 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-amber-600 flex items-center gap-1"
                        >
                          <Star className="w-3.5 h-3.5 fill-white" />
                          <span>Leave Rating</span>
                        </button>
                      )}

                      {booking.status === 'In Progress' && (
                        <button
                          onClick={() => setDisputeBooking(booking)}
                          className="bg-red-500 text-white font-bold text-xs px-4 py-2 rounded-xl hover:bg-red-600 flex items-center gap-1"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Raise Dispute</span>
                        </button>
                      )}

                      {!['Completed', 'Cancelled', 'Disputed'].includes(booking.status) && (
                        <button
                          onClick={() => handleStatusUpdate(booking._id, 'Cancelled')}
                          className="border border-red-200 text-red-500 font-bold text-xs px-4 py-2 rounded-xl hover:bg-red-50"
                        >
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Chat sidebar */}
        <aside className="bg-white dark:bg-darkBg-card border border-gray-100 dark:border-darkBg-border p-6 rounded-2xl flex flex-col justify-between h-[500px]">
          {activeRoomId ? (
            <>
              <div className="border-b border-gray-100 dark:border-darkBg-border pb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900 dark:text-white">Chatting with {chatUser?.name}</h3>
                  <span className="text-xs text-gray-400">Negotiate daily wage here</span>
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
                  placeholder="Ask a question or propose counter..."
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
              <p className="text-xs">Click "Negotiate Chat" on a booking card to talk directly with the worker.</p>
            </div>
          )}
        </aside>

      </div>

      {/* Review Modal */}
      {reviewBooking && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center px-6">
          <div className="bg-white dark:bg-darkBg-card p-6 rounded-3xl max-w-sm w-full border border-gray-100 dark:border-darkBg-border">
            <h3 className="font-black text-base mb-4">Rate Your Worker</h3>
            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-500 block">Overall Rating (1-5)</label>
                <div className="flex gap-1.5 mt-2">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setOverallRating(n)}
                      className={`p-1.5 rounded ${overallRating >= n ? 'text-amber-500' : 'text-gray-300'}`}
                    >
                      <Star className="w-6 h-6 fill-current" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 block">Add a Comment</label>
                <textarea
                  placeholder="Describe your work experience..."
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500 h-20"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewBooking(null)}
                  className="px-4 py-2 border border-gray-200 text-gray-500 text-xs rounded-xl hover:bg-gray-55"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white text-xs rounded-xl hover:bg-primary-700"
                >
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispute Modal */}
      {disputeBooking && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center px-6">
          <div className="bg-white dark:bg-darkBg-card p-6 rounded-3xl max-w-sm w-full border border-gray-100 dark:border-darkBg-border">
            <h3 className="font-black text-base mb-4 text-red-500 flex items-center gap-1.5">
              <ShieldAlert className="w-5 h-5" />
              <span>Raise Dispute Complaint</span>
            </h3>
            <form onSubmit={handleSubmitDispute} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-500 block">Dispute Reason Details</label>
                <textarea
                  required
                  placeholder="Provide details about the dispute, unfinished work, punctuality, etc."
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500 h-24"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDisputeBooking(null)}
                  className="px-4 py-2 border border-gray-200 text-gray-500 text-xs rounded-xl hover:bg-gray-55"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-600 text-white text-xs rounded-xl hover:bg-red-750"
                >
                  Raise Dispute
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Counter Modal */}
      {negotiatingBooking && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center px-6">
          <div className="bg-white dark:bg-darkBg-card p-6 rounded-2xl max-w-sm w-full border border-gray-100 dark:border-darkBg-border">
            <h3 className="font-black text-base mb-4">Propose Counter Offer</h3>
            <form onSubmit={handleProposeCounter} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-500 block">Counter Budget Amount (₹)</label>
                <input
                  type="number"
                  required
                  value={counterBudget}
                  onChange={(e) => setCounterBudget(e.target.value)}
                  className="w-full mt-2 bg-gray-50 dark:bg-darkBg border border-gray-100 dark:border-darkBg-border text-sm p-3 rounded-xl dark:text-white focus:outline-none focus:border-primary-500"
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

    </div>
  );
}
