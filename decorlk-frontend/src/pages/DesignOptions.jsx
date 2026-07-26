import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiStar, FiBriefcase, FiCheck, FiMail, FiPhone, FiCalendar, 
  FiMessageSquare, FiX, FiAward, FiArrowLeft, FiClock, FiMapPin,
  FiCreditCard, FiLock
} from 'react-icons/fi';

const API_URL = 'http://localhost:5000/api';

// Fixed office address used for all "physical" meetings.
// Change this single value if the office ever relocates.
const OFFICE_ADDRESS = '123 Galle Road, Colombo 03, Sri Lanka';

const DesignOptions = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const quizState = location.state || {};

  const {
    quizData = {},
    budget = 0,
    estimationId = null,
    totalRooms = 0,
    totalSqft = 0,
    breakdown = {},
    form = {}
  } = quizState;

  const [designers, setDesigners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [user, setUser] = useState(null);

  // Active designer portfolios current index tracking
  const [carouselIndices, setCarouselIndices] = useState({});

  // Modals state
  const [activeBookingDesigner, setActiveBookingDesigner] = useState(null);
  const bookingFee = activeBookingDesigner?.consultation_fee 
    ? parseFloat(activeBookingDesigner.consultation_fee) 
    : 5000;
  const [bookingForm, setBookingForm] = useState({
    meeting_type: 'online',
    meeting_date: '',
    meeting_time: '',
    location: ''
  });
  const [bookingStep, setBookingStep] = useState(1);
  const [bookingPaymentForm, setBookingPaymentForm] = useState({
    cardName: '',
    cardNumber: '',
    expiryDate: '',
    cvv: ''
  });
  const [bookingCardFocused, setBookingCardFocused] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [bookingError, setBookingError] = useState('');

  const [activeChatDesigner, setActiveChatDesigner] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMsg, setNewMsg] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // Payment State
  const [myPayments, setMyPayments] = useState([]);
  const [activePaymentDesigner, setActivePaymentDesigner] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    cardName: '',
    cardNumber: '',
    expiryDate: '',
    cvv: ''
  });
  const [cardFocused, setCardFocused] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState('');

  useEffect(() => {
    // Parse user
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }

    // Fetch recommendations
    const fetchRecommendations = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await axios.get(`${API_URL}/designers/recommend`, {
          params: {
            budget: budget,
            style: quizData.style || ''
          }
        });
        setDesigners(res.data);
        
        // Initialize carousel indices
        const indices = {};
        res.data.forEach(d => {
          indices[d.id] = 0;
        });
        setCarouselIndices(indices);
      } catch (err) {
        console.error('Error fetching designer recommendations:', err);
        setErrorMsg('Failed to load recommended designers.');
      } finally {
        setLoading(false);
      }
    };

    const fetchMyPayments = async () => {
      if (!token) return;
      try {
        const res = await axios.get(`${API_URL}/payments/my`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.data.success) {
          setMyPayments(res.data.payments);
        }
      } catch (err) {
        console.error('Error fetching my payments:', err);
      }
    };

    fetchRecommendations();
    fetchMyPayments();
  }, [budget, quizData.style]);

  // Handle portfolio navigation
  const prevSlide = (designerId, portfolioLength) => {
    setCarouselIndices(prev => {
      const current = prev[designerId] || 0;
      const next = current === 0 ? portfolioLength - 1 : current - 1;
      return { ...prev, [designerId]: next };
    });
  };

  const nextSlide = (designerId, portfolioLength) => {
    setCarouselIndices(prev => {
      const current = prev[designerId] || 0;
      const next = current === portfolioLength - 1 ? 0 : current + 1;
      return { ...prev, [designerId]: next };
    });
  };

  // Payment Handlers
  const handleOpenPayment = (designer) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setActivePaymentDesigner(designer);
    setPaymentForm({
      cardName: '',
      cardNumber: '',
      expiryDate: '',
      cvv: ''
    });
    setCardFocused('');
    setPaymentSuccess('');
    setPaymentError('');
  };

  const handlePaymentFormChange = (e) => {
    let { name, value } = e.target;
    if (name === 'cardNumber') {
      value = value.replace(/\D/g, '').substring(0, 16);
      value = value.replace(/(\d{4})(?=\d)/g, '$1 ');
    } else if (name === 'expiryDate') {
      value = value.replace(/\D/g, '').substring(0, 4);
      if (value.length > 2) {
        value = value.substring(0, 2) + '/' + value.substring(2);
      }
    } else if (name === 'cvv') {
      value = value.replace(/\D/g, '').substring(0, 3);
    }
    setPaymentForm(prev => ({ ...prev, [name]: value }));
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setPaymentError('');
    setPaymentSuccess('');

    const { cardName, cardNumber, expiryDate, cvv } = paymentForm;
    if (!cardName.trim() || !cardNumber.trim() || !expiryDate.trim() || !cvv.trim()) {
      setPaymentError('All payment fields are required.');
      return;
    }

    const cleanCard = cardNumber.replace(/\s+/g, '');
    if (cleanCard.length !== 16 || isNaN(cleanCard)) {
      setPaymentError('Please enter a valid 16-digit card number.');
      return;
    }

    if (!expiryDate.match(/^(0[1-9]|1[0-2])\/?([0-9]{2})$/)) {
      setPaymentError('Please enter a valid expiry date (MM/YY).');
      return;
    }

    if (cvv.length !== 3 || isNaN(cvv)) {
      setPaymentError('CVV must be a 3-digit number.');
      return;
    }

    setPaymentLoading(true);
    const token = localStorage.getItem('token');
    const depositAmount = budget ? Math.round(budget * 0.05) : 15000;

    try {
      const res = await axios.post(
        `${API_URL}/payments/pay`,
        {
          designer_id: activePaymentDesigner.id,
          amount: depositAmount
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (res.data.success) {
        setPaymentSuccess('Payment successful! Designer is now locked.');
        const newPayment = {
          designer_id: activePaymentDesigner.id,
          amount: depositAmount,
          status: 'success',
          created_at: new Date()
        };
        setMyPayments(prev => [newPayment, ...prev]);

        setTimeout(() => {
          setActivePaymentDesigner(null);
        }, 2000);
      }
    } catch (err) {
      setPaymentError(err.response?.data?.error || 'Failed to process payment. Try again.');
    } finally {
      setPaymentLoading(false);
    }
  };

  // Consultation booking
  const handleOpenBooking = (designer) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setActiveBookingDesigner(designer);
    setBookingForm({
      meeting_type: 'online',
      meeting_date: '',
      meeting_time: '',
      location: ''
    });
    setBookingStep(1);
    setBookingPaymentForm({
      cardName: '',
      cardNumber: '',
      expiryDate: '',
      cvv: ''
    });
    setBookingCardFocused('');
    setBookingLoading(false);
    setBookingSuccess('');
    setBookingError('');
  };

  const handleBookingPaymentFormChange = (e) => {
    let { name, value } = e.target;
    if (name === 'cardNumber') {
      value = value.replace(/\D/g, '').substring(0, 16);
      value = value.replace(/(\d{4})(?=\d)/g, '$1 ');
    } else if (name === 'expiryDate') {
      value = value.replace(/\D/g, '').substring(0, 4);
      if (value.length > 2) {
        value = value.substring(0, 2) + '/' + value.substring(2);
      }
    } else if (name === 'cvv') {
      value = value.replace(/\D/g, '').substring(0, 3);
    }
    setBookingPaymentForm(prev => ({ ...prev, [name]: value }));
  };

  const handleBookingProceedToPayment = async (e) => {
    e.preventDefault();
    setBookingError('');
    setBookingSuccess('');

    if (!bookingForm.meeting_date || !bookingForm.meeting_time) {
      setBookingError('Please specify date and time');
      return;
    }

    // Guard against past dates even if the native date picker's min
    // attribute is bypassed (e.g. via devtools).
    const selectedDate = new Date(bookingForm.meeting_date + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
      setBookingError('You cannot select a past date. Please choose today or a future date.');
      return;
    }

    // Physical meetings always happen at the fixed office address -
    // the user never types their own location.
    const finalLocation = bookingForm.meeting_type === 'physical' ? OFFICE_ADDRESS : 'Online Zoom Meeting';

    const timeParts = bookingForm.meeting_time.split(':');
    const hour = parseInt(timeParts[0], 10);
    const mins = parseInt(timeParts[1], 10);
    if (hour < 9 || hour > 18 || (hour === 18 && mins > 0)) {
      setBookingError('Meetings can only be booked between 9:00 AM and 6:00 PM.');
      return;
    }

    const isLocked = myPayments.some(p => p.designer_id === activeBookingDesigner.id);
    if (isLocked) {
      setBookingLoading(true);
      const token = localStorage.getItem('token');
      try {
        const bookingRes = await axios.post(
          `${API_URL}/meetings/book`,
          {
            user_id: user?.id,
            designer_id: activeBookingDesigner.id,
            meeting_type: bookingForm.meeting_type,
            meeting_date: bookingForm.meeting_date,
            meeting_time: bookingForm.meeting_time,
            location: finalLocation
          },
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        if (bookingRes.data.success) {
          setBookingSuccess('Meeting booked successfully! View details in dashboard.');
          setTimeout(() => {
            setActiveBookingDesigner(null);
          }, 2500);
        }
      } catch (err) {
        setBookingError(err.response?.data?.error || 'Failed to book meeting. Try again.');
      } finally {
        setBookingLoading(false);
      }
    } else {
      setBookingStep(2);
    }
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setBookingError('');
    setBookingSuccess('');

    const { cardName, cardNumber, expiryDate, cvv } = bookingPaymentForm;
    if (!cardName.trim() || !cardNumber.trim() || !expiryDate.trim() || !cvv.trim()) {
      setBookingError('All payment fields are required.');
      return;
    }

    const cleanCard = cardNumber.replace(/\s+/g, '');
    if (cleanCard.length !== 16 || isNaN(cleanCard)) {
      setBookingError('Please enter a valid 16-digit card number.');
      return;
    }

    if (!expiryDate.match(/^(0[1-9]|1[0-2])\/?([0-9]{2})$/)) {
      setBookingError('Please enter a valid expiry date (MM/YY).');
      return;
    }

    if (cvv.length !== 3 || isNaN(cvv)) {
      setBookingError('CVV must be a 3-digit number.');
      return;
    }

    setBookingLoading(true);
    const token = localStorage.getItem('token');

    // Physical meetings always happen at the fixed office address.
    const finalLocation = bookingForm.meeting_type === 'physical' ? OFFICE_ADDRESS : 'Online Zoom Meeting';

    try {
      // 1. Process payment first
      const paymentRes = await axios.post(
        `${API_URL}/payments/pay`,
        {
          designer_id: activeBookingDesigner.id,
          amount: bookingFee,
          payment_type: 'deposit'
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (paymentRes.data.success) {
        // 2. Book the meeting slot
        const bookingRes = await axios.post(
          `${API_URL}/meetings/book`,
          {
            user_id: user?.id,
            designer_id: activeBookingDesigner.id,
            meeting_type: bookingForm.meeting_type,
            meeting_date: bookingForm.meeting_date,
            meeting_time: bookingForm.meeting_time,
            location: finalLocation
          },
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        if (bookingRes.data.success) {
          setBookingSuccess('Payment successful & meeting booked! View details in dashboard.');
          setTimeout(() => {
            setActiveBookingDesigner(null);
          }, 2500);
        }
      }
    } catch (err) {
      setBookingError(err.response?.data?.error || 'Failed to complete booking payment. Try again.');
    } finally {
      setBookingLoading(false);
    }
  };

  // Inline Chat
  const handleOpenChat = async (designer) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setActiveChatDesigner(designer);
    setChatMessages([]);
    setNewMsg('');
    setChatLoading(true);

    try {
      const res = await axios.get(`${API_URL}/chat/${designer.id}/${user?.id}`);
      setChatMessages(res.data);
    } catch (err) {
      console.error('Error fetching chat history:', err);
    } finally {
      setChatLoading(false);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!newMsg.trim()) return;

    const token = localStorage.getItem('token');
    try {
      const res = await axios.post(
        `${API_URL}/chat/send`,
        {
          user_id: user?.id,
          designer_id: activeChatDesigner.id,
          sender_type: 'user',
          message: newMsg
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (res.data.success) {
        const sentMessage = {
          id: res.data.id,
          user_id: user?.id,
          designer_id: activeChatDesigner.id,
          sender_type: 'user',
          message: newMsg,
          created_at: new Date()
        };
        setChatMessages(prev => [...prev, sentMessage]);
        setNewMsg('');
      }
    } catch (err) {
      console.error('Error sending message:', err);
    }
  };

  // Card Styles for Interactive 3D Flip Preview
  const cardContainerStyle = {
    perspective: '1000px',
    width: '100%',
    maxWidth: '320px',
    height: '180px',
    margin: '0 auto 1.5rem',
  };

  const cardInnerStyle = {
    position: 'relative',
    width: '100%',
    height: '100%',
    transition: 'transform 0.6s',
    transformStyle: 'preserve-3d',
    transform: cardFocused === 'cvv' ? 'rotateY(180deg)' : 'rotateY(0deg)',
  };

  const cardFaceStyle = {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backfaceVisibility: 'hidden',
    borderRadius: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '1.5rem',
    color: '#fff',
    boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
  };

  const cardFrontStyle = {
    ...cardFaceStyle,
    background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
  };

  const cardBackStyle = {
    ...cardFaceStyle,
    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
    transform: 'rotateY(180deg)',
  };

  const bookingCardInnerStyle = {
    position: 'relative',
    width: '100%',
    height: '100%',
    transition: 'transform 0.6s',
    transformStyle: 'preserve-3d',
    transform: bookingCardFocused === 'cvv' ? 'rotateY(180deg)' : 'rotateY(0deg)',
  };

  return (
    <div className="bg-gradient-to-b from-[#f5f1eb] to-white min-h-screen pt-28 pb-20 px-4 md:px-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-10">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100">
          <div className="space-y-2">
            <Link to="/quiz" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-orange-600 font-bold transition">
              <FiArrowLeft /> Back to Quiz
            </Link>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
              Recommended Designers for {quizData.name || 'Your Project'}
            </h1>
            <p className="text-gray-600 font-semibold">
              Based on budget range <span className="text-orange-600 font-bold">LKR {budget?.toLocaleString()}</span> and style <span className="text-orange-600 font-bold">{quizData.style || 'unspecified'}</span>.
            </p>
          </div>
          <div className="flex gap-4">
            <div className="bg-orange-50 text-orange-700 px-5 py-3 rounded-2xl border border-orange-100 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-500">Rooms Chosen</p>
              <p className="text-2xl font-black">{totalRooms}</p>
            </div>
            <div className="bg-orange-50 text-orange-700 px-5 py-3 rounded-2xl border border-orange-100 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-500">Total Sqft</p>
              <p className="text-2xl font-black">{totalSqft}</p>
            </div>
          </div>
        </div>

        {/* Loading / Error States */}
        {loading && (
          <div className="py-20 text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto"></div>
            <p className="text-gray-500 font-bold">Matching top designers with your design plan...</p>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 text-red-700 p-6 rounded-2xl border border-red-200 text-center max-w-md mx-auto">
            <p className="font-bold mb-2">Error Occurred</p>
            <p className="text-sm font-semibold">{errorMsg}</p>
            <button onClick={() => window.location.reload()} className="mt-4 px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition">Try Again</button>
          </div>
        )}

        {/* Recommendations list */}
        {!loading && !errorMsg && (
          <div className="space-y-8">
            {designers.length === 0 ? (
              <div className="bg-white text-center py-16 rounded-3xl border border-gray-100 shadow-sm space-y-4 max-w-lg mx-auto">
                <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-gray-400 border border-dashed text-3xl">📭</div>
                <h3 className="text-lg font-bold text-gray-950">No exact matches found</h3>
                <p className="text-gray-500 text-sm font-semibold leading-relaxed px-6">
                  We couldn't find designers matching that exact budget or style. Try adjusting your quiz parameters or contact support.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {designers.map(designer => {
                  const portfolio = designer.portfolio_preview || [];
                  const activeSlide = carouselIndices[designer.id] || 0;

                  return (
                    <motion.div 
                      key={designer.id}
                      className="bg-white rounded-3xl border border-gray-150 shadow-sm overflow-hidden flex flex-col hover:shadow-lg transition-all duration-300"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4 }}
                    >
                      {/* Top Header Card: Profile details & Match Score */}
                      <div className="p-6 md:p-8 flex items-start justify-between gap-4 border-b border-gray-100 bg-[#FCFBFA]">
                        <div className="flex gap-4">
                          <div className="w-14 h-14 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center text-2xl font-black border border-orange-200 uppercase">
                            {designer.name[0]}
                          </div>
                          <div>
                            <h2 className="text-xl font-bold text-gray-950 flex items-center gap-1.5">
                              {designer.name} 
                              {designer.is_active === 1 && <FiAward className="text-orange-500 stroke-[2.5]" title="Verified Partner" />}
                            </h2>
                            <p className="text-sm font-bold text-orange-600 mt-0.5">{designer.specialization || 'Interior Designer'}</p>
                            
                            {/* Stars */}
                            <div className="flex items-center gap-1 mt-1">
                              <div className="flex text-amber-500 fill-current">
                                {[...Array(5)].map((_, i) => (
                                  <FiStar key={i} className={`w-3.5 h-3.5 ${i < Math.floor(designer.rating) ? 'fill-amber-500 text-amber-500' : 'text-gray-200'}`} />
                                ))}
                              </div>
                              <span className="text-xs font-bold text-gray-500">({parseFloat(designer.rating).toFixed(1)})</span>
                            </div>
                          </div>
                        </div>

                        {/* Match Score Gauge */}
                        <div className="flex flex-col items-center">
                          <div className="relative w-16 h-16">
                            <svg className="w-full h-full transform -rotate-90">
                              <circle cx="32" cy="32" r="28" stroke="#f1f3f5" strokeWidth="4" fill="transparent" />
                              <circle 
                                cx="32" 
                                cy="32" 
                                r="28" 
                                stroke="#ff6b35" 
                                strokeWidth="4" 
                                fill="transparent"
                                strokeDasharray={175} 
                                strokeDashoffset={175 - (175 * designer.match_percentage) / 100}
                                strokeLinecap="round" 
                                className="transition-all duration-1000 ease-out"
                              />
                            </svg>
                            <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-gray-900">
                              {designer.match_percentage}%
                            </span>
                          </div>
                          <span className="text-[10px] font-extrabold uppercase text-gray-400 tracking-wider mt-1">Match Score</span>
                        </div>
                      </div>

                      {/* Portfolio Preview Panel */}
                      <div className="p-6 md:p-8 flex-1 flex flex-col justify-between space-y-6">
                        
                        {/* Profile Info Grid */}
                        <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                          <div className="bg-[#FAF9F6] p-3 rounded-xl border border-gray-100 flex items-center gap-2">
                            <FiBriefcase className="text-gray-400 w-4 h-4" />
                            <div>
                              <span className="text-[9px] text-gray-400 block uppercase font-bold tracking-wide">Experience</span>
                              <span className="text-gray-900 font-bold">{designer.experience_years || 0} Years Exp</span>
                            </div>
                          </div>
                          <div className="bg-[#FAF9F6] p-3 rounded-xl border border-gray-100 flex items-center gap-2">
                            <FiCheck className="text-gray-400 w-4 h-4" />
                            <div>
                              <span className="text-[9px] text-gray-400 block uppercase font-bold tracking-wide">Finished Work</span>
                              <span className="text-gray-900 font-bold">{designer.completed_projects || 0} Projects</span>
                            </div>
                          </div>
                        </div>

                        {/* Preferred Styles Tag List */}
                        <div>
                          <h4 className="text-xs font-extrabold text-gray-400 uppercase tracking-wider mb-2">Designer's Styles</h4>
                          <div className="flex flex-wrap gap-1.5">
                            {(designer.style_tags || '').split(',').map((t, i) => (
                              t.trim() && (
                                <span 
                                  key={i} 
                                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                                    t.trim().toLowerCase() === (quizData.style || '').toLowerCase()
                                      ? 'bg-orange-50 text-orange-700 border-orange-200 shadow-sm'
                                      : 'bg-gray-50 text-gray-700 border-gray-200'
                                  }`}
                                >
                                  {t.trim()}
                                </span>
                              )
                            ))}
                          </div>
                        </div>

                        {/* Portfolio Preview Slider */}
                        <div>
                          <h4 className="text-xs font-extrabold text-gray-400 uppercase tracking-wider mb-2">Portfolio Preview</h4>
                          {portfolio.length === 0 ? (
                            <div className="h-44 bg-gray-50 rounded-2xl flex items-center justify-center text-xs text-gray-400 font-semibold border border-dashed">
                              No preview images uploaded.
                            </div>
                          ) : (
                            <div className="relative h-48 bg-gray-50 rounded-2xl border overflow-hidden group">
                              <img 
                                src={portfolio[activeSlide].image_url.startsWith('http') ? portfolio[activeSlide].image_url : `http://localhost:5000${portfolio[activeSlide].image_url}`} 
                                alt={portfolio[activeSlide].title} 
                                className="w-full h-full object-cover transition duration-500 hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-4">
                                <p className="text-white text-xs font-bold">{portfolio[activeSlide].title}</p>
                              </div>

                              {portfolio.length > 1 && (
                                <>
                                  <button 
                                    onClick={() => prevSlide(designer.id, portfolio.length)}
                                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-gray-900 flex items-center justify-center shadow-md text-xs font-bold transition"
                                  >
                                    ←
                                  </button>
                                  <button 
                                    onClick={() => nextSlide(designer.id, portfolio.length)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-gray-900 flex items-center justify-center shadow-md text-xs font-bold transition"
                                  >
                                    →
                                  </button>
                                  <div className="absolute top-2 right-2 bg-black/55 text-white text-[9px] px-2 py-0.5 rounded-full font-bold">
                                    {activeSlide + 1} / {portfolio.length}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Actions section */}
                        <div className="space-y-3 pt-4 border-t border-gray-100">
                          <div className="flex gap-3">
                            <button 
                              onClick={() => handleOpenChat(designer)}
                              className="flex-1 bg-white border border-gray-300 text-gray-700 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-gray-50 transition active:scale-95"
                            >
                              <FiMessageSquare /> Chat Now
                            </button>
                            {(() => {
                              const isLocked = myPayments.some(p => p.designer_id === designer.id);
                              return (
                                <button 
                                  onClick={() => handleOpenBooking(designer)}
                                  className="flex-grow py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 bg-[#FF8C42] text-white hover:bg-orange-600 shadow-md shadow-orange-500/20"
                                >
                                  <FiCalendar /> {isLocked ? 'Book Consultation (Hired)' :  'Book Consultation (Hired)'}
                                </button>
                              );
                            })()}
                          </div>
                        </div>

                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {/* MODALS */}
      <AnimatePresence>
          {/* Meeting Booking Modal */}
        {activeBookingDesigner && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <motion.div 
              className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full relative max-h-[90vh] overflow-y-auto"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              <button 
                onClick={() => setActiveBookingDesigner(null)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
              >
                <FiX size={22} />
              </button>
              
              <h2 className="text-xl font-bold mb-1">Book Consultation</h2>
              <p className="text-xs text-gray-500 mb-4">
                {bookingStep === 1 
                  ? `Schedule a slot with ${activeBookingDesigner.name}` 
                  : `Complete payment to confirm slot with ${activeBookingDesigner.name}`}
              </p>

              {/* Step indicator */}
              <div className="flex gap-2 mb-5">
                <div className={`h-1.5 rounded-full flex-grow transition ${bookingStep === 1 ? 'bg-orange-500' : 'bg-orange-200'}`}></div>
                <div className={`h-1.5 rounded-full flex-grow transition ${bookingStep === 2 ? 'bg-orange-500' : 'bg-orange-200'}`}></div>
              </div>

              {bookingSuccess && (
                <div className="bg-green-50 text-green-700 p-4 rounded-xl text-xs font-semibold mb-4 border border-green-200">
                  {bookingSuccess}
                </div>
              )}
              {bookingError && (
                <div className="bg-red-50 text-red-700 p-4 rounded-xl text-xs font-semibold mb-4 border border-red-200">
                  {bookingError}
                </div>
              )}

              {bookingStep === 1 ? (
                <form onSubmit={handleBookingProceedToPayment} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Meeting Type</label>
                    <select 
                      value={bookingForm.meeting_type}
                      onChange={e => setBookingForm({ ...bookingForm, meeting_type: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold"
                    >
                      <option value="online">💻 Online Meeting (Zoom)</option>
                      <option value="physical">🏢 Physical Meeting (In-Person)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Preferred Date</label>
                    <input 
                      type="date"
                      value={bookingForm.meeting_date}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={e => setBookingForm({ ...bookingForm, meeting_date: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Preferred Time</label>
                    <input 
                      type="time"
                      value={bookingForm.meeting_time}
                      onChange={e => setBookingForm({ ...bookingForm, meeting_time: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold"
                      required
                    />
                  </div>

                  {/* Physical meetings: show the fixed office address + a live map preview.
                      The user does NOT type a location - it's always this one office. */}
                  {bookingForm.meeting_type === 'physical' && (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                        Meeting Location
                      </label>

                      <div className="bg-orange-50 border border-orange-100 rounded-xl px-3.5 py-3 flex items-start gap-2 mb-3">
                        <FiMapPin className="text-orange-500 mt-0.5 flex-shrink-0" />
                        <p className="text-xs font-bold text-gray-800 leading-relaxed">
                          {OFFICE_ADDRESS}
                        </p>
                      </div>

                      <div className="rounded-xl overflow-hidden border border-gray-200 h-44 bg-gray-100">
                        <iframe
                          title="Office Location Map"
                          width="100%"
                          height="100%"
                          style={{ border: 0 }}
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                          src={`https://www.google.com/maps?q=${encodeURIComponent(OFFICE_ADDRESS)}&output=embed`}
                        />
                      </div>
                    </div>
                  )}

                  <button 
                    type="submit"
                    disabled={bookingLoading}
                    className="w-full bg-[#FF8C42] hover:bg-orange-600 text-white py-3 rounded-xl font-bold text-xs transition mt-6 active:scale-95 flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {bookingLoading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                        Booking Slot...
                      </>
                    ) : (
                      myPayments.some(p => p.designer_id === activeBookingDesigner.id) ? 'Confirm & Book Meeting' : 'Proceed to Payment →'
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleBookingSubmit} className="space-y-4">
                  {/* Selected Booking Details Summary */}
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-xs space-y-2 mb-4">
                    <div className="flex justify-between font-bold text-gray-700">
                      <span>Booking Type:</span>
                      <span className="uppercase text-[10px] bg-slate-200 px-2 py-0.5 rounded-full font-extrabold text-slate-800">
                        {bookingForm.meeting_type}
                      </span>
                    </div>
                    <div className="flex justify-between text-gray-600 font-semibold">
                      <span>Date & Time:</span>
                      <span>{bookingForm.meeting_date} at {bookingForm.meeting_time}</span>
                    </div>
                    {bookingForm.meeting_type === 'physical' && (
                      <div className="flex justify-between text-gray-600 font-semibold gap-3">
                        <span className="flex-shrink-0">Location:</span>
                        <span className="text-right">{OFFICE_ADDRESS}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                      <span className="font-bold text-orange-600">Consultation Fee:</span>
                      <span className="text-sm font-black text-gray-900">LKR {bookingFee.toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Virtual Card Preview for Booking */}
                  <div style={cardContainerStyle}>
                    <div style={bookingCardInnerStyle}>
                      {/* Front Side */}
                      <div style={cardFrontStyle}>
                        <div className="flex justify-between items-start">
                          <FiCreditCard className="text-2xl text-slate-300" />
                          <div className="flex -space-x-2">
                            <div className="w-6 h-6 rounded-full bg-red-500/90"></div>
                            <div className="w-6 h-6 rounded-full bg-amber-500/90 mix-blend-screen"></div>
                          </div>
                        </div>
                        
                        {/* Chip */}
                        <div className="w-9 h-7 bg-amber-400/80 rounded-md my-1 flex items-center justify-center overflow-hidden border border-amber-300">
                          <div className="grid grid-cols-3 gap-0.5 w-full h-full p-1 opacity-30">
                            <div className="border border-black/20"></div>
                            <div className="border border-black/20"></div>
                            <div className="border border-black/20"></div>
                            <div className="border border-black/20"></div>
                            <div className="border border-black/20"></div>
                            <div className="border border-black/20"></div>
                          </div>
                        </div>

                        <div className="text-base tracking-widest font-mono text-white/90 select-none my-1">
                          {bookingPaymentForm.cardNumber || '•••• •••• •••• ••••'}
                        </div>

                        <div className="flex justify-between items-end mt-1">
                          <div className="max-w-[70%]">
                            <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">Card Holder</div>
                            <div className="text-xs tracking-wider uppercase font-semibold truncate">
                              {bookingPaymentForm.cardName || 'YOUR NAME'}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">Expires</div>
                            <div className="text-xs font-mono font-semibold">
                              {bookingPaymentForm.expiryDate || 'MM/YY'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Back Side */}
                      <div style={cardBackStyle}>
                        <div className="w-full h-8 bg-black -mx-6 mt-1"></div>
                        <div className="mt-4">
                          <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold mb-1">CVV</div>
                          <div className="flex items-center gap-2">
                            <div className="flex-grow h-8 bg-slate-200/90 rounded-md flex justify-end items-center px-3 text-slate-700 font-mono italic tracking-widest text-xs select-none">
                              ••••
                            </div>
                            <div className="w-12 h-8 bg-white text-slate-900 rounded-md font-mono flex items-center justify-center text-sm font-bold border border-slate-300">
                              {bookingPaymentForm.cvv || '•••'}
                            </div>
                          </div>
                        </div>
                        <div className="text-[7px] text-slate-400 leading-tight mt-3 select-none">
                          Authorized signatures only. Secure Checkout via Decor.LK.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cardholder Input */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Cardholder Name</label>
                    <input 
                      type="text"
                      name="cardName"
                      placeholder="e.g. John Doe"
                      value={bookingPaymentForm.cardName}
                      onChange={handleBookingPaymentFormChange}
                      onFocus={() => setBookingCardFocused('cardName')}
                      onBlur={() => setBookingCardFocused('')}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold transition"
                      required
                    />
                  </div>

                  {/* Card Number Input */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Card Number</label>
                    <input 
                      type="text"
                      name="cardNumber"
                      placeholder="•••• •••• •••• ••••"
                      value={bookingPaymentForm.cardNumber}
                      onChange={handleBookingPaymentFormChange}
                      onFocus={() => setBookingCardFocused('cardNumber')}
                      onBlur={() => setBookingCardFocused('')}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-mono font-semibold transition"
                      required
                    />
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-grow">
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Expiry Date</label>
                      <input 
                        type="text"
                        name="expiryDate"
                        placeholder="MM/YY"
                        value={bookingPaymentForm.expiryDate}
                        onChange={handleBookingPaymentFormChange}
                        onFocus={() => setBookingCardFocused('expiryDate')}
                        onBlur={() => setBookingCardFocused('')}
                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-mono font-semibold transition"
                        required
                      />
                    </div>

                    <div className="w-32">
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">CVV</label>
                      <input 
                        type="text"
                        name="cvv"
                        placeholder="•••"
                        value={bookingPaymentForm.cvv}
                        onChange={handleBookingPaymentFormChange}
                        onFocus={() => setBookingCardFocused('cvv')}
                        onBlur={() => setBookingCardFocused('')}
                        className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-mono font-semibold transition"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex gap-3 mt-6">
                    <button 
                      type="button"
                      onClick={() => setBookingStep(1)}
                      className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-xl font-bold text-xs hover:bg-gray-50 transition active:scale-95"
                    >
                      ← Back
                    </button>
                    <button 
                      type="submit"
                      disabled={bookingLoading}
                      className="flex-[2] bg-gradient-to-r from-[#FF8C42] to-[#e0621b] text-white py-3 rounded-xl font-bold text-xs hover:opacity-95 transition shadow-lg shadow-orange-500/20 flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:scale-100 disabled:shadow-none active:scale-95"
                    >
                      {bookingLoading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                          Processing Payment...
                        </>
                      ) : (
                        <>
                          Pay LKR {bookingFee.toLocaleString()} & Book
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}

        {/* Chat Modal */}
        {activeChatDesigner && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <motion.div 
              className="bg-white rounded-3xl max-w-md w-full relative h-[500px] flex flex-col justify-between"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              {/* Chat Header */}
              <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-bold uppercase">
                    {activeChatDesigner.name[0]}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 leading-snug">{activeChatDesigner.name}</h3>
                    <span className="text-[10px] text-green-500 font-extrabold uppercase flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping"></span> Online Now
                    </span>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveChatDesigner(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <FiX size={22} />
                </button>
              </div>

              {/* Chat Body */}
              <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-gray-50/50">
                {chatLoading ? (
                  <div className="py-12 text-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-500 mx-auto"></div>
                  </div>
                ) : chatMessages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400 font-semibold">
                    No messages yet. Say hello to start discussing your project!
                  </div>
                ) : (
                  chatMessages.map((msg, i) => {
                    const isUser = msg.sender_type === 'user';
                    return (
                      <div 
                        key={msg.id || i}
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        <div 
                          className={`max-w-[75%] p-3 rounded-2xl text-xs font-semibold leading-relaxed shadow-sm ${
                            isUser 
                              ? 'bg-orange-500 text-white rounded-tr-none' 
                              : 'bg-white text-gray-800 rounded-tl-none border border-gray-150'
                          }`}
                        >
                          {msg.message}
                          <span className={`block text-[8px] text-right mt-1 opacity-70 ${isUser ? 'text-white' : 'text-gray-400'}`}>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendChat} className="p-4 border-t border-gray-100 flex gap-2">
                <input 
                  type="text"
                  placeholder="Type a message..."
                  value={newMsg}
                  onChange={e => setNewMsg(e.target.value)}
                  className="flex-1 border border-gray-300 rounded-xl px-4 py-2 text-xs outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                  required
                />
                <button 
                  type="submit"
                  className="bg-orange-500 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-orange-600 transition active:scale-95"
                >
                  Send
                </button>
              </form>
            </motion.div>
          </div>
        )}



      </AnimatePresence>
    </div>
  );
};

export default DesignOptions;