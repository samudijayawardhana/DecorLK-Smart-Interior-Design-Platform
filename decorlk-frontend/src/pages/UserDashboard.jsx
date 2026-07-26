import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FiUser, FiMessageSquare, FiStar, FiCalendar, FiPlus, FiAlertCircle, 
  FiCheckCircle, FiClock, FiCreditCard, FiTrendingUp, FiPieChart, 
  FiChevronRight, FiList, FiBriefcase, FiSend, FiX, FiInfo, FiLock, FiEdit2,
  FiFile, FiDownload
} from 'react-icons/fi';
import { FaStar, FaStarHalfAlt, FaRegStar } from 'react-icons/fa';
import { 
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid 
} from 'recharts';

const COLORS = ['#FF8C42', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6'];

// Base URL for the backend - used to build full image URLs from relative paths
// stored in the DB (e.g. "/uploads/12345-profile.png").
const API_BASE_URL = 'http://localhost:5000';

function UserDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Payments / Remaining Balance States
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

  // Profile Edit States
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: ''
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  // Profile Picture Upload States
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState('');
  const fileInputRef = useRef(null);

  // Dashboard summary state
  const [dashboardData, setDashboardData] = useState({
    pendingRequestsCount: 0,
    upcomingMeetings: [],
    latestQuiz: null,
    latestEstimation: null,
    paymentsSummary: { totalPaid: 0, recentPayments: [] },
    projectProgress: { totalTasks: 0, completedTasks: 0, inProgressTasks: 0, pendingTasks: 0, progressPercentage: 0, tasks: [] },
    recommendedDesigners: [],
    recentNotifications: []
  });
  
  // Reviews state
  const [myReviews, setMyReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Chat Drawer State
  const [chatOpen, setChatOpen] = useState(false);
  const [activeChatDesigner, setActiveChatDesigner] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [socket, setSocket] = useState(null);
  const chatEndRef = useRef(null);

  // Load User and Fetch Dashboard Data
  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    if (!token || !storedUser) {
      navigate('/login');
      return;
    }
    
    const parsedUser = JSON.parse(storedUser);
    setUser(parsedUser);
    
    fetchDashboardSummary(token);
    fetchMyReviews(token);

    // Set up Socket.io for chat
    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, [navigate]);

  // Socket Listener for incoming chat messages
  useEffect(() => {
    if (!socket || !user || !activeChatDesigner) return;

    const room = `chat_${user.id}_${activeChatDesigner.id}`;
    socket.emit('join_room', room);

    socket.on('receive_message', (message) => {
      if (message.designer_id === activeChatDesigner.id) {
        setChatMessages((prev) => [...prev, message]);
      }
    });

    socket.on('message_sent', (message) => {
      setChatMessages((prev) => [...prev, message]);
    });

    return () => {
      socket.off('receive_message');
      socket.off('message_sent');
    };
  }, [socket, user, activeChatDesigner]);

  // Auto scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatOpen]);

  const fetchDashboardSummary = async (token) => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('http://localhost:5000/api/user/dashboard-summary', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        setDashboardData(res.data);
      } else {
        setError('Failed to load dashboard statistics.');
      }
    } catch (err) {
      console.error('Error fetching dashboard summary:', err);
      setError('Could not connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMyReviews = async (token) => {
    setLoadingReviews(true);
    try {
      const res = await axios.get('http://localhost:5000/api/reviews/my', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        setMyReviews(res.data.reviews);
      }
    } catch (err) {
      console.error('Error fetching my reviews:', err);
    } finally {
      setLoadingReviews(false);
    }
  };

  // Chat actions
  const openChatWithDesigner = async (designer) => {
    setActiveChatDesigner(designer);
    setChatOpen(true);
    
    // Fetch message history
    try {
      const res = await axios.get(`http://localhost:5000/api/chat/${designer.id}/${user.id}`);
      setChatMessages(res.data);
    } catch (err) {
      console.error('Failed to fetch chat history:', err);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !socket || !activeChatDesigner || !user) return;

    const room = `chat_${user.id}_${activeChatDesigner.id}`;
    const messageData = {
      room,
      user_id: user.id,
      designer_id: activeChatDesigner.id,
      sender_type: 'user',
      message: newMessage
    };

    socket.emit('send_message', messageData);
    setNewMessage('');
  };

  const displayStars = (ratingScore) => {
    const num = parseFloat(ratingScore);
    const stars = [];
    const full = Math.floor(num);
    const half = num % 1 >= 0.5;
    for (let i = 1; i <= 5; i++) {
      if (i <= full) {
        stars.push(<FaStar key={i} className="text-[#FF8C42] w-4 h-4 fill-current" />);
      } else if (i === full + 1 && half) {
        stars.push(<FaStarHalfAlt key={i} className="text-[#FF8C42] w-4 h-4 fill-current" />);
      } else {
        stars.push(<FaRegStar key={i} className="text-gray-200 w-4 h-4 fill-current" />);
      }
    }
    return <div className="flex items-center gap-0.5">{stars}</div>;
  };

  // Helper to format currency
  const formatLKR = (amount) => {
    return `LKR ${parseFloat(amount || 0).toLocaleString()}`;
  };

  // Helper to build a full URL for a profile image (or any relative /uploads/... file)
  // stored as a relative path in the DB.
  const getProfileImageUrl = (relativePath) => {
    if (!relativePath) return '';
    if (relativePath.startsWith('http') || relativePath.startsWith('data:')) return relativePath;
    return `${API_BASE_URL}${relativePath}`;
  };

  // Prepare chart data for budget breakdown
  const getBudgetChartData = () => {
    if (!dashboardData.latestEstimation) return [];
    
    // Safely parse or read breakdown
    const rawBreakdown = dashboardData.latestEstimation.breakdown;
    const breakdown = typeof rawBreakdown === 'string' 
      ? JSON.parse(rawBreakdown) 
      : (rawBreakdown || {});
      
    const data = [
      { name: 'Materials', value: breakdown.materials || 0 },
      { name: 'Labor', value: breakdown.labor || 0 }
    ];
    if (breakdown.tax && breakdown.tax > 0) {
      data.push({ name: `Tax (${breakdown.tax_percentage !== undefined ? breakdown.tax_percentage : 10}%)`, value: breakdown.tax });
    }
    return data;
  };

  // Parses the final_design_files JSON column (set by the designer once a
  // project is marked completed) into a plain array of relative file paths.
  const getFinalDesignFiles = () => {
    if (!latestMeeting || !latestMeeting.final_design_files) return [];
    try {
      const raw = latestMeeting.final_design_files;
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  };

  // Find active designer or fallback to recommended
  const handleChatWithActiveDesigner = () => {
    // 1. Check if there's an upcoming meeting
    if (dashboardData.upcomingMeetings && dashboardData.upcomingMeetings.length > 0) {
      const meeting = dashboardData.upcomingMeetings[0];
      openChatWithDesigner({ id: meeting.designer_id, name: meeting.designer_name });
      return;
    }
    // 2. Check if there's an active task
    if (dashboardData.projectProgress && dashboardData.projectProgress.tasks && dashboardData.projectProgress.tasks.length > 0) {
      const task = dashboardData.projectProgress.tasks[0];
      openChatWithDesigner({ id: task.designer_id, name: task.designer_name });
      return;
    }
    // 3. Fallback to recommended designer
    if (dashboardData.recommendedDesigners && dashboardData.recommendedDesigners.length > 0) {
      openChatWithDesigner(dashboardData.recommendedDesigners[0]);
      return;
    }
    alert("No designers are currently assigned to your project. Try booking a consultation from the design options page!");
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

    try {
      const res = await axios.post(
        'http://localhost:5000/api/payments/pay',
        {
          designer_id: activePaymentDesigner.id,
          amount: activePaymentDesigner.amount,
          payment_type: 'remaining',
          meeting_id: activePaymentDesigner.meeting_id
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (res.data.success) {
        setPaymentSuccess('Payment successful! Remaining balance has been cleared.');
        setTimeout(async () => {
          await fetchDashboardSummary(token);
          setActivePaymentDesigner(null);
        }, 2000);
      }
    } catch (err) {
      setPaymentError(err.response?.data?.error || 'Failed to process payment. Try again.');
    } finally {
      setPaymentLoading(false);
    }
  };

  // --- Profile Edit Handlers ---

  // Opens the profile modal, pre-filled with whatever we currently know about the user
  const handleOpenProfileModal = () => {
    if (!user) return;
    setProfileForm({
      firstName: user.firstName || user.first_name || (user.name ? user.name.split(' ')[0] : '') || '',
      lastName: user.lastName || user.last_name || (user.name ? user.name.split(' ').slice(1).join(' ') : '') || '',
      phone: user.phone || '',
      email: user.email || ''
    });
    // Reset any pending image selection and show the currently saved picture (if any)
    setProfileImageFile(null);
    setProfileImagePreview(getProfileImageUrl(user.profileImage));
    if (fileInputRef.current) fileInputRef.current.value = '';
    setProfileError('');
    setProfileSuccess('');
    setProfileModalOpen(true);
  };

  const handleProfileFormChange = (e) => {
    const { name, value } = e.target;
    setProfileForm(prev => ({ ...prev, [name]: value }));
  };

  // Called when the user picks a new photo from the file input
  const handleProfileImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setProfileError('Please select a valid image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileError('Image must be smaller than 5MB.');
      return;
    }

    setProfileError('');
    setProfileImageFile(file);

    // Show an instant local preview before it's uploaded
    const reader = new FileReader();
    reader.onload = () => setProfileImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  // Cancels a pending (not-yet-saved) photo selection and reverts back to the saved photo
  const handleRemoveProfileImagePreview = () => {
    setProfileImageFile(null);
    setProfileImagePreview(getProfileImageUrl(user?.profileImage));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const { firstName, lastName, phone, email } = profileForm;
    if (!firstName.trim() || !email.trim()) {
      setProfileError('First name and email are required.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setProfileError('Please enter a valid email address.');
      return;
    }

    setSavingProfile(true);
    const token = localStorage.getItem('token');

    try {
      // Use FormData so we can send the image file alongside the text fields
      const formData = new FormData();
      formData.append('firstName', firstName);
      formData.append('lastName', lastName);
      formData.append('phone', phone);
      formData.append('email', email);
      if (profileImageFile) {
        formData.append('profileImage', profileImageFile);
      }

      const res = await axios.put(
        'http://localhost:5000/api/user/profile',
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      if (res.data.success) {
        const updatedUser = {
          ...user,
          firstName,
          lastName,
          phone,
          email,
          name: `${firstName} ${lastName}`.trim(),
          profileImage: res.data.user?.profile_image ?? user.profileImage
        };
        setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
        setProfileImageFile(null);
        setProfileSuccess('Profile updated successfully!');
        setTimeout(() => {
          setProfileModalOpen(false);
        }, 1200);
      } else {
        setProfileError(res.data.error || 'Failed to update profile.');
      }
    } catch (err) {
      setProfileError(err.response?.data?.error || 'Failed to update profile. Try again.');
    } finally {
      setSavingProfile(false);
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

  // Remaining Payment variables calculations
  const meetings = dashboardData.allMeetings || [];
  const latestMeeting = meetings.length > 0 ? meetings[0] : null;

  const hiredDesigner = dashboardData.paymentsSummary.recentPayments.find(p => p.payment_type === 'deposit' || p.amount > 0);
  const activeDesignerId = hiredDesigner?.designer_id || (dashboardData.projectProgress?.tasks?.[0] ? dashboardData.projectProgress.tasks[0].designer_id : null);
  const activeDesignerName = hiredDesigner?.designer_name || (dashboardData.projectProgress?.tasks?.[0] ? dashboardData.projectProgress.tasks[0].designer_name : null);

  const hasRemainingPaid = latestMeeting ? (latestMeeting.is_project_paid === 1 || latestMeeting.is_project_paid === true) : false;
  const isProjectCompleted = latestMeeting?.project_status === 'completed';
  const remainingBalance = latestMeeting?.total_project_cost ? parseFloat(latestMeeting.total_project_cost) : 0;
  const finalDesignFiles = getFinalDesignFiles();

  let consultationStatus = 'pending';
  let projectStartedStatus = 'pending';
  let projectCompletedStatus = 'pending';
  let progressLinePercent = '0%';

  if (latestMeeting) {
    if (latestMeeting.status === 'completed') {
      consultationStatus = 'completed';
    } else if (latestMeeting.status === 'confirmed' || latestMeeting.status === 'pending') {
      consultationStatus = 'in_progress';
    }

    if (latestMeeting.project_status === 'completed') {
      projectStartedStatus = 'completed';
      projectCompletedStatus = 'completed';
      progressLinePercent = '100%';
    } else if (latestMeeting.project_status === 'started') {
      projectStartedStatus = 'completed';
      projectCompletedStatus = 'in_progress';
      progressLinePercent = '100%';
    } else if (latestMeeting.status === 'completed') {
      projectStartedStatus = 'in_progress';
      progressLinePercent = '50%';
    }
  }

  if (loading && !user) {
    return (
      <div className="min-h-screen bg-[#f6f5f4] pt-32 flex justify-center items-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#FF8C42] mx-auto"></div>
          <p className="text-gray-500 font-bold">Loading your interior design workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#f8f4e7] min-h-screen text-gray-800 pt-28 pb-16 px-4 md:px-8">
      <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
        
        {/* TOP GREETING & STATS BANNER */}
        <div className="bg-white rounded-3xl p-6 md:p-8 border border-gray-150 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="relative flex-shrink-0">
              <div className="w-16 h-16 rounded-full bg-[#e9cbb7] text-[#FF8C42] flex items-center justify-center text-3xl font-black uppercase shadow-inner border border-orange-100 overflow-hidden">
                {user.profileImage ? (
                  <img
                    src={getProfileImageUrl(user.profileImage)}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user.firstName ? user.firstName[0] : (user.name ? user.name[0] : 'U')
                )}
              </div>
              <button
                onClick={handleOpenProfileModal}
                title="Edit Profile"
                className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#FF8C42] hover:bg-[#e0752f] text-white rounded-full flex items-center justify-center shadow-md border-2 border-white transition"
              >
                <FiEdit2 size={11} />
              </button>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">
                  Hello, {user.firstName || user.name || 'Client'}!
                </h1>
              </div>
              <p className="text-gray-500 font-bold text-sm mt-0.5">Let's create your dream space today.</p>
              <button
                onClick={handleOpenProfileModal}
                className="text-[11px] text-[#FF8C42] font-black underline mt-1 inline-flex items-center gap-1"
              >
                <FiEdit2 size={10} /> Edit Profile
              </button>
            </div>
          </div>
          
          {/* Quick Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 lg:w-3/5">
            <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-100 text-center relative group overflow-hidden">
              <span className="text-[10px] text-gray-450 font-black uppercase tracking-wider block">Pending Requests</span>
              <span className="text-2xl font-black text-gray-900 mt-1 block">
                {dashboardData.pendingRequestsCount}
              </span>
              <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF8C42] animate-pulse"></div>
            </div>
            
            
              

            <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-100 text-center col-span-2 sm:col-span-1">
              <span className="text-[10px] text-gray-450 font-black uppercase tracking-wider block">Total Invested</span>
              <span className="text-lg font-black text-[#FF8C42] mt-2 block truncate">
                {formatLKR(dashboardData.paymentsSummary.totalPaid)}
              </span>
            </div>
          </div>
        </div>

        {/* QUICK ACTIONS ROW */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Link to="/quiz" className="bg-white hover:bg-[#FFF3EB] border border-gray-150 p-4 rounded-2xl text-center font-bold text-sm text-gray-800 transition-all shadow-sm hover:scale-[1.02] active:scale-95 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-[#FFF3EB] text-[#FF8C42] flex items-center justify-center text-lg"><FiList /></div>
            Take Style Quiz
          </Link>
          <Link to="/design-options" className="bg-white hover:bg-orange-50/40 border border-gray-150 p-4 rounded-2xl text-center font-bold text-sm text-gray-800 transition-all shadow-sm hover:scale-[1.02] active:scale-95 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-lg"><FiBriefcase /></div>
            Calculate Budget
          </Link>
          <button 
            onClick={handleChatWithActiveDesigner}
            className="bg-white hover:bg-orange-50/40 border border-gray-150 p-4 rounded-2xl text-center font-bold text-sm text-gray-800 transition-all shadow-sm hover:scale-[1.02] active:scale-95 flex flex-col items-center gap-2"
          >
            <div className="w-10 h-10 rounded-full bg-green-50 text-green-600 flex items-center justify-center text-lg"><FiMessageSquare /></div>
            Chat with Designer
          </button>
          <Link to="/review" className="bg-white hover:bg-orange-50/40 border border-gray-150 p-4 rounded-2xl text-center font-bold text-sm text-gray-800 transition-all shadow-sm hover:scale-[1.02] active:scale-95 flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center text-lg"><FiStar /></div>
            Write a Review
          </Link>
          <button
            onClick={handleOpenProfileModal}
            className="bg-white hover:bg-orange-50/40 border border-gray-150 p-4 rounded-2xl text-center font-bold text-sm text-gray-800 transition-all shadow-sm hover:scale-[1.02] active:scale-95 flex flex-col items-center gap-2"
          >
            <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center text-lg"><FiUser /></div>
            Edit Profile
          </button>
        </div>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: PROJECT PROGRESS, BUDGET CHART, DESIGNERS (8 COLS) */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* REMAINING BALANCE WARNING/SUCCESS BLOCK */}
            {isProjectCompleted && activeDesignerId && (
              <div className={`p-6 rounded-3xl border shadow-sm space-y-4 ${
                hasRemainingPaid 
                  ? 'bg-emerald-50/50 border-emerald-200' 
                  : 'bg-orange-50/50 border-orange-200'
              }`}>
                <div className="flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg mt-0.5 ${
                    hasRemainingPaid 
                      ? 'bg-emerald-100 text-emerald-600' 
                      : 'bg-orange-100 text-orange-600'
                  }`}>
                    {hasRemainingPaid ? <FiCheckCircle /> : <FiAlertCircle />}
                  </div>
                  <div className="flex-1 space-y-1">
                    <h3 className="font-extrabold text-gray-900 text-base">
                      {hasRemainingPaid ? 'Project Fully Paid & Completed!' : 'Project Completed - Remaining Balance Due'}
                    </h3>
                    <p className="text-xs text-gray-600 font-semibold leading-relaxed">
                      {hasRemainingPaid 
                        ? `All payments for your project with designer ${activeDesignerName || ''} have been settled. Thank you for designing with Decor.LK!`
                        : `Your designer ${activeDesignerName || ''} has completed the project. Please pay the total project cost to settle the project balance.`
                      }
                    </p>
                    {!hasRemainingPaid && (
                      <div className="pt-2 flex justify-between items-center text-sm font-bold text-gray-700">
                        <span>Total Project Cost:</span>
                        <span className="text-base font-black text-orange-600">{formatLKR(remainingBalance)}</span>
                      </div>
                    )}
                  </div>
                </div>
                {!hasRemainingPaid && (
                  <button 
                    onClick={() => {
                      setActivePaymentDesigner({
                        id: activeDesignerId,
                        name: activeDesignerName,
                        amount: remainingBalance,
                        meeting_id: latestMeeting?.id
                      });
                      setPaymentForm({
                        cardName: '',
                        cardNumber: '',
                        expiryDate: '',
                        cvv: ''
                      });
                      setCardFocused('');
                      setPaymentSuccess('');
                      setPaymentError('');
                    }}
                    className="w-full bg-[#FF8C42] hover:bg-orange-600 text-white py-3 rounded-xl font-bold text-xs transition active:scale-95 flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/10"
                  >
                    <FiCreditCard /> Pay Remaining Balance
                  </button>
                )}
              </div>
            )}

            {/* FINAL DESIGN DELIVERABLES */}
            {isProjectCompleted && finalDesignFiles.length > 0 && (
              <div className="bg-white rounded-3xl p-6 border border-gray-150 shadow-sm space-y-5">
                <h3 className="font-extrabold text-gray-900 text-lg flex items-center gap-2 border-b border-gray-100 pb-3">
                  <FiFile className="text-[#FF8C42]" />
                  Final Design Files
                </h3>

                {latestMeeting.final_design_note && (
                  <p className="text-xs text-gray-600 font-semibold bg-gray-50/60 p-3.5 rounded-xl border border-gray-100 leading-relaxed">
                    {latestMeeting.final_design_note}
                  </p>
                )}

                <div className="space-y-2">
                  {finalDesignFiles.map((filePath, i) => {
                    const fileName = filePath.split('/').pop();
                    const fullUrl = getProfileImageUrl(filePath);
                    return (
                      <a
                        key={i}
                        href={fullUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="flex items-center gap-3 bg-gray-50/60 hover:bg-orange-50 border border-gray-100 hover:border-orange-200 rounded-xl px-4 py-3 text-xs font-bold text-gray-700 transition-all"
                      >
                        <FiFile className="text-[#FF8C42] flex-shrink-0" size={16} />
                        <span className="truncate flex-1">{fileName}</span>
                        <FiDownload className="text-gray-400 flex-shrink-0" size={14} />
                      </a>
                    );
                  })}
                </div>

                {latestMeeting.final_design_uploaded_at && (
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">
                    Delivered on {new Date(latestMeeting.final_design_uploaded_at).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
                  </p>
                )}
              </div>
            )}

            {/* PROJECT PROGRESS TRACKER */}
            <div className="bg-white rounded-3xl p-6 border border-gray-150 shadow-sm space-y-6">
              <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                <h3 className="font-extrabold text-gray-900 text-lg flex items-center gap-2">
                  <FiTrendingUp className="text-[#FF8C42]" /> Project Tasks & Progress
                </h3>
                <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-3 py-1.5 rounded-full border border-emerald-100">
                  {dashboardData.projectProgress.completedTasks} / {dashboardData.projectProgress.totalTasks} Tasks Done
                </span>
              </div>

              {/* MILISTONE STEPPER */}
              {latestMeeting && (
                <div className="border-b border-gray-100 pb-6 mb-6">
                  <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-5">Project Milestones</h4>
                  <div className="relative flex flex-col md:flex-row justify-between gap-6 md:gap-2">
                    {/* Connector line behind steps */}
                    <div className="absolute top-5 left-5 right-5 bottom-5 md:bottom-auto md:top-5 md:left-[16%] md:right-[16%] md:h-0.5 bg-gray-100 -z-0 hidden md:block">
                      <div 
                        className="h-full bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] transition-all duration-500"
                        style={{ width: progressLinePercent }}
                      ></div>
                    </div>
                    
                    {[
                      { id: 1, name: 'Consultation', desc: 'Meeting with Designer', status: consultationStatus },
                      { id: 2, name: 'Project Started', desc: 'Design & Collaboration', status: projectStartedStatus },
                      { id: 3, name: 'Project Completed', desc: 'Final Handover Done', status: projectCompletedStatus }
                    ].map((step) => (
                      <div key={step.id} className="flex md:flex-col items-center md:text-center flex-1 gap-4 md:gap-2 relative z-10">
                        {/* Step Icon/Bubble */}
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 font-bold text-xs transition-all duration-300 ${
                          step.status === 'completed'
                            ? 'bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] text-white border-transparent shadow-lg shadow-orange-500/20'
                            : step.status === 'in_progress'
                            ? 'bg-white text-[#FF8C42] border-[#FF8C42] ring-4 ring-orange-100 scale-105 animate-pulse'
                            : 'bg-white text-gray-400 border-gray-200'
                        }`}>
                          {step.status === 'completed' ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            step.id
                          )}
                        </div>
                        
                        {/* Step Labels */}
                        <div className="flex-grow md:flex-grow-0 text-left md:text-center">
                          <p className={`text-xs font-extrabold ${step.status !== 'pending' ? 'text-gray-900' : 'text-gray-400'}`}>
                            {step.name}
                          </p>
                          <p className="text-[10px] text-gray-500 font-semibold leading-tight">
                            {step.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {dashboardData.projectProgress.totalTasks === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-14 h-14 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-gray-400 border border-dashed">
                    <FiCheckCircle size={20} />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-gray-900">No project tasks assigned yet</h4>
                    <p className="text-gray-500 text-xs mt-1 font-bold">
                      Once a designer starts working on your space, your task list and milestones will appear here.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto pr-2">
                    {dashboardData.projectProgress.tasks.map((task) => (
                      <div key={task.id} className="py-3.5 flex items-start justify-between gap-4 group">
                        <div className="space-y-1">
                          <h4 className="font-extrabold text-sm text-gray-955 group-hover:text-[#FF8C42] transition-colors">
                            {task.title}
                          </h4>
                          <p className="text-xs text-gray-500 font-bold">{task.description}</p>
                          <div className="flex items-center gap-2 pt-1">
                            <span className="text-[9px] font-black text-gray-450 uppercase">
                              Designer: {task.designer_name}
                            </span>
                            {task.deadline && (
                              <span className="text-[9px] font-black text-gray-455 uppercase flex items-center gap-0.5">
                                <FiClock className="w-2.5 h-2.5" /> Due: {new Date(task.deadline).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex flex-col items-end gap-1.5">
                          <span className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider border leading-none ${
                            task.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : task.status === 'in_progress'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-gray-50 text-gray-600 border-gray-200'
                          }`}>
                            {task.status.replace('_', ' ')}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                            task.priority === 'high'
                              ? 'bg-red-50 text-red-700'
                              : task.priority === 'medium'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}>
                            {task.priority} Priority
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* BUDGET ESTIMATION PANEL */}
            <div className="bg-white rounded-3xl p-6 border border-gray-150 shadow-sm space-y-6">
              <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                <h3 className="font-extrabold text-gray-900 text-lg flex items-center gap-2">
                  <FiPieChart className="text-[#FF8C42]" /> Budget Distribution
                </h3>
                {dashboardData.latestEstimation && (
                  <a 
                    href={`http://localhost:5000/api/budget/pdf/${dashboardData.latestEstimation.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs bg-orange-50 hover:bg-orange-100 text-[#FF8C42] font-bold px-3 py-1.5 rounded-full border border-orange-100 transition-colors flex items-center gap-1"
                  >
                    Download PDF Estimate
                  </a>
                )}
              </div>
              
              {dashboardData.latestEstimation ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                  {/* Pie Chart Section */}
                  <div className="h-64 flex flex-col justify-center items-center">
                    <ResponsiveContainer width="100%" height="85%">
                      <PieChart>
                        <Pie
                          data={getBudgetChartData()}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {getBudgetChartData().map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => `LKR ${value.toLocaleString()}`} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex justify-center gap-4 text-xs font-bold flex-wrap mt-2">
                      {getBudgetChartData().map((entry, index) => (
                        <div key={entry.name} className="flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                          <span className="text-gray-550">{entry.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Details Section */}
                  <div className="space-y-4 bg-gray-50/50 p-6 rounded-2xl border border-gray-100">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center pb-2 border-b border-gray-200/60">
                        <span className="text-xs text-gray-500 font-bold">Room Type(s)</span>
                        <span className="text-xs text-gray-900 font-extrabold text-right max-w-[180px] truncate">{dashboardData.latestEstimation.room_type}</span>
                      </div>
                      <div className="flex justify-between items-center pb-2 border-b border-gray-200/60">
                        <span className="text-xs text-gray-500 font-bold">Total Area</span>
                        <span className="text-xs text-gray-900 font-extrabold">{dashboardData.latestEstimation.room_size_sqft} sqft</span>
                      </div>
                      
                      {/* Cost Breakdown */}
                      {(() => {
                        const rawBreakdown = dashboardData.latestEstimation.breakdown;
                        const b = typeof rawBreakdown === 'string' ? JSON.parse(rawBreakdown) : (rawBreakdown || {});
                        return (
                          <>
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-gray-550 font-semibold flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[0] }}></span> Materials Cost
                              </span>
                              <span className="text-gray-905 font-bold">{formatLKR(b.materials)}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-gray-550 font-semibold flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[1] }}></span> Labor Cost
                              </span>
                              <span className="text-gray-905 font-bold">{formatLKR(b.labor)}</span>
                            </div>
                            {b.tax > 0 && (
                              <div className="flex justify-between items-center text-xs">
                                <span className="text-gray-555 font-semibold flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[2] }}></span> Tax ({b.tax_percentage !== undefined ? b.tax_percentage : 10}%)
                                </span>
                                <span className="text-gray-905 font-bold">{formatLKR(b.tax)}</span>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>

                    <div className="pt-4 border-t border-gray-200 flex justify-between items-center">
                      <span className="text-sm text-gray-900 font-black">Total Estimate</span>
                      <span className="text-lg font-black text-[#FF8C42]">{formatLKR(dashboardData.latestEstimation.total_estimate)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-3 bg-gray-50/40 rounded-2xl border border-dashed">
                  <FiInfo className="text-gray-400 w-8 h-8" />
                  <div className="max-w-xs">
                    <p className="text-xs text-gray-500 font-bold">No budget calculations found.</p>
                    <Link to="/design-options" className="text-xs text-[#FF8C42] font-black underline block mt-1">
                      Try our budget tool now
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* RECOMMENDED DESIGNERS */}
            <div className="bg-white rounded-3xl p-6 border border-gray-150 shadow-sm space-y-6">
              <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                <h3 className="font-extrabold text-gray-900 text-lg flex items-center gap-2">
                  <FiUser className="text-[#FF8C42]" /> Recommended Designers for You
                </h3>
                <span className="text-xs text-gray-500 font-bold">Based on style & budget</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {dashboardData.recommendedDesigners.map((designer) => (
                  <div 
                    key={designer.id} 
                    className="bg-gray-50/60 rounded-2xl p-5 border border-gray-100 hover:bg-white hover:shadow-md transition-all duration-300 flex flex-col justify-between space-y-4 group"
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <span className="bg-orange-50 text-[#FF8C42] text-[9px] font-black px-2 py-1 rounded-md border border-orange-100">
                          {designer.match_percentage}% Match
                        </span>
                        {displayStars(designer.rating)}
                      </div>
                      
                      <div>
                        <h4 className="font-extrabold text-gray-900 text-sm">{designer.name}</h4>
                        <p className="text-[11px] text-gray-450 font-bold text-gray-400">{designer.specialization}</p>
                      </div>

                      <div className="space-y-1.5 text-[11px] font-semibold text-gray-600 pt-1.5">
                        <p><span className="text-gray-400 font-bold">Experience:</span> {designer.experience_years} Years</p>
                        <p><span className="text-gray-400 font-bold">Min Budget:</span> {formatLKR(designer.min_budget)}</p>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {(designer.style_tags || '').split(',').slice(0, 2).map((tag) => (
                            <span key={tag} className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-[9px] font-bold lowercase">
                              #{tag.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => openChatWithDesigner(designer)}
                      className="w-full bg-white hover:bg-[#FF8C42] hover:text-white text-gray-800 border border-gray-200 hover:border-[#FF8C42] py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1"
                    >
                      <FiMessageSquare className="w-3.5 h-3.5" /> Start Chat
                    </button>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: STYLE QUIZ, MEETINGS, PAYMENTS (4 COLS) */}
          <div className="lg:col-span-4 space-y-8">
            
            

            {/* UPCOMING MEETINGS */}
            <div className="bg-white rounded-3xl p-6 border border-gray-150 shadow-sm space-y-5">
              <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2 border-b border-gray-100 pb-3">
                <FiCalendar className="text-[#FF8C42]" /> Upcoming Meetings
              </h3>

              {dashboardData.upcomingMeetings.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-xs text-gray-500 font-bold">No consultations scheduled.</p>
                  <button 
                    onClick={handleChatWithActiveDesigner}
                    className="text-xs text-[#FF8C42] font-black underline"
                  >
                    Schedule a chat with a designer
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {dashboardData.upcomingMeetings.map((meeting) => (
                    <div key={meeting.id} className="bg-gray-50/65 border border-gray-100 rounded-2xl p-4 space-y-3 hover:bg-white hover:shadow-sm transition-all">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-extrabold text-xs text-gray-955">
                            Consultation with {meeting.designer_name}
                          </h4>
                          <p className="text-[10px] text-gray-400 font-bold uppercase mt-0.5">
                            {meeting.meeting_type} meeting
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                          meeting.status === 'confirmed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100 border'
                            : 'bg-amber-50 text-amber-700 border-amber-100 border'
                        }`}>
                          {meeting.status}
                        </span>
                      </div>
                      
                      <div className="flex justify-between items-center text-xs font-bold text-gray-600">
                        <span className="flex items-center gap-1"><FiCalendar className="w-3.5 h-3.5 text-[#FF8C42]" /> {new Date(meeting.meeting_date).toLocaleDateString()}</span>
                        <span className="flex items-center gap-1"><FiClock className="w-3.5 h-3.5 text-[#FF8C42]" /> {meeting.meeting_time.substring(0, 5)}</span>
                      </div>

                      <button 
                        onClick={() => openChatWithDesigner({ id: meeting.designer_id, name: meeting.designer_name })}
                        className="w-full bg-white hover:bg-gray-100 text-gray-800 border border-gray-200 py-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1"
                      >
                        <FiMessageSquare className="w-3 h-3" /> Message Designer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* PAYMENTS HISTORY */}
            <div className="bg-white rounded-3xl p-6 border border-gray-150 shadow-sm space-y-5">
              <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2 border-b border-gray-100 pb-3">
                <FiCreditCard className="text-[#FF8C42]" /> Recent Payments
              </h3>

              {dashboardData.paymentsSummary.recentPayments.length === 0 ? (
                <p className="text-xs text-gray-500 font-bold text-center py-6">No payments processed yet.</p>
              ) : (
                <div className="space-y-3.5">
                  {dashboardData.paymentsSummary.recentPayments.map((payment) => (
                    <div key={payment.id} className="flex justify-between items-center text-xs font-bold">
                      <div className="space-y-0.5">
                        <h4 className="text-gray-955 text-xs font-extrabold">Paid {payment.designer_name}</h4>
                        <p className="text-[10px] text-gray-450 font-bold">
                          {new Date(payment.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="text-[#FF8C42] font-black">
                        +{parseFloat(payment.amount).toLocaleString()} LKR
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>

      </div>

      {/* REAL-TIME CHAT DRAWER */}
      <div className={`fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out border-l border-gray-150 flex flex-col justify-between ${
        chatOpen ? 'translate-x-0' : 'translate-x-full'
      }`}>
        
        {/* Chat Header */}
        <div className="p-4 border-b border-gray-150 flex justify-between items-center bg-[#1F1E1B] text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF3EB] text-[#FF8C42] flex items-center justify-center font-bold text-lg uppercase shadow-inner">
              {activeChatDesigner ? activeChatDesigner.name[0] : 'D'}
            </div>
            <div>
              <h4 className="font-extrabold text-sm leading-tight">
                {activeChatDesigner ? activeChatDesigner.name : 'Designer Chat'}
              </h4>
              <span className="text-[10px] text-gray-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Active Support Channel
              </span>
            </div>
          </div>
          <button 
            onClick={() => setChatOpen(false)}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Chat Messages Space */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
          {chatMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
              <FiMessageSquare className="text-gray-300 w-10 h-10" />
              <p className="text-xs text-gray-500 font-bold">
                Say hello to your designer! Type a message below to start the discussion about your project.
              </p>
            </div>
          ) : (
            chatMessages.map((msg) => {
              const isMe = msg.sender_type === 'user';
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-xs font-bold leading-relaxed shadow-sm ${
                    isMe 
                      ? 'bg-[#FF8C42] text-white rounded-br-none' 
                      : 'bg-white text-gray-800 border border-gray-100 rounded-bl-none'
                  }`}>
                    <p>{msg.message}</p>
                    <span className={`text-[8px] font-medium block mt-1 text-right ${isMe ? 'text-white/80' : 'text-gray-400'}`}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Chat Input Bar */}
        <form onSubmit={handleSendMessage} className="p-3 border-t border-gray-150 bg-white flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type your message here..."
            className="flex-1 border border-gray-205 rounded-xl px-4 py-2 text-xs font-bold focus:outline-none focus:border-[#FF8C42] bg-gray-50/50"
          />
          <button 
            type="submit"
            className="bg-[#FF8C42] hover:bg-[#e0752f] text-white px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center"
          >
            <FiSend />
          </button>
        </form>

      </div>

      {/* PAYMENT MODAL */}
      <AnimatePresence>
        {activePaymentDesigner && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <motion.div 
              className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full relative"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              <button 
                onClick={() => setActivePaymentDesigner(null)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition"
              >
                <FiX size={22} />
              </button>
              
              <h2 className="text-xl font-bold mb-1">Final Settlement</h2>
              <p className="text-xs text-gray-500 mb-4">
                Pay remaining 97.5% balance to <strong>{activePaymentDesigner.name}</strong> to close project.
              </p>

              {/* Deposit Info Badge */}
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 mb-5 flex justify-between items-center">
                <div>
                  <span className="text-[10px] uppercase font-bold text-orange-600 tracking-wider">Remaining Balance</span>
                  <div className="text-xl font-black text-gray-900">
                    {formatLKR(activePaymentDesigner.amount)}
                  </div>
                </div>
                <div className="bg-[#FF8C42]/10 text-[#FF8C42] p-2 rounded-xl">
                  <FiLock size={20} />
                </div>
              </div>

              {/* Graphical Credit Card Preview */}
              <div style={cardContainerStyle}>
                <div style={cardInnerStyle}>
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
                      {paymentForm.cardNumber || '•••• •••• •••• ••••'}
                    </div>

                    <div className="flex justify-between items-end mt-1">
                      <div className="max-w-[70%]">
                        <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">Card Holder</div>
                        <div className="text-xs tracking-wider uppercase font-semibold truncate">
                          {paymentForm.cardName || 'YOUR NAME'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[8px] uppercase tracking-wider text-slate-400 font-bold">Expires</div>
                        <div className="text-xs font-mono font-semibold">
                          {paymentForm.expiryDate || 'MM/YY'}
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
                          {paymentForm.cvv || '•••'}
                        </div>
                      </div>
                    </div>
                    <div className="text-[7px] text-slate-400 leading-tight mt-3 select-none">
                      Authorized signatures only. Secure Settlement via Decor.LK.
                    </div>
                  </div>
                </div>
              </div>

              {/* Status Notifications */}
              {paymentSuccess && (
                <div className="bg-green-50 text-green-700 p-4 rounded-xl text-xs font-semibold mb-4 border border-green-200">
                  {paymentSuccess}
                </div>
              )}
              {paymentError && (
                <div className="bg-red-50 text-red-700 p-4 rounded-xl text-xs font-semibold mb-4 border border-red-200">
                  {paymentError}
                </div>
              )}

              {/* Checkout Form */}
              <form onSubmit={handlePaymentSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Cardholder Name</label>
                  <input 
                    type="text"
                    name="cardName"
                    placeholder="e.g. John Doe"
                    value={paymentForm.cardName}
                    onChange={handlePaymentFormChange}
                    onFocus={() => setCardFocused('cardName')}
                    onBlur={() => setCardFocused('')}
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Card Number</label>
                  <input 
                    type="text"
                    name="cardNumber"
                    placeholder="•••• •••• •••• ••••"
                    value={paymentForm.cardNumber}
                    onChange={handlePaymentFormChange}
                    onFocus={() => setCardFocused('cardNumber')}
                    onBlur={() => setCardFocused('')}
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
                      value={paymentForm.expiryDate}
                      onChange={handlePaymentFormChange}
                      onFocus={() => setCardFocused('expiryDate')}
                      onBlur={() => setCardFocused('')}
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
                      value={paymentForm.cvv}
                      onChange={handlePaymentFormChange}
                      onFocus={() => setCardFocused('cvv')}
                      onBlur={() => setCardFocused('')}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-mono font-semibold transition"
                      required
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={paymentLoading}
                  className="w-full bg-gradient-to-r from-[#FF8C42] to-[#e0621b] text-white py-3.5 rounded-xl font-bold text-xs hover:opacity-95 transition shadow-lg shadow-orange-500/20 mt-6 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 disabled:scale-100 disabled:shadow-none"
                >
                  {paymentLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      Processing Balance Settlement...
                    </>
                  ) : (
                    <>
                      <FiLock className="stroke-[2.5]" />
                      Pay Balance & Finalize Project
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PROFILE EDIT MODAL */}
      <AnimatePresence>
        {profileModalOpen && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <motion.div
              className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full relative"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              <button
                onClick={() => setProfileModalOpen(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition"
              >
                <FiX size={22} />
              </button>

              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-full bg-[#FFF3EB] text-[#FF8C42] flex items-center justify-center">
                  <FiUser size={18} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Edit Profile</h2>
                  <p className="text-xs text-gray-500 font-semibold">Update your personal details</p>
                </div>
              </div>

              {/* Profile Picture Upload */}
              <div className="flex flex-col items-center gap-3 mt-5">
                <div className="relative w-24 h-24">
                  <div className="w-24 h-24 rounded-full bg-[#FFF3EB] border-2 border-orange-100 overflow-hidden flex items-center justify-center text-3xl font-black text-[#FF8C42] uppercase">
                    {profileImagePreview ? (
                      <img src={profileImagePreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      profileForm.firstName ? profileForm.firstName[0] : 'U'
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-1 -right-1 w-8 h-8 bg-[#FF8C42] hover:bg-[#e0752f] text-white rounded-full flex items-center justify-center shadow-md border-2 border-white transition"
                    title="Change photo"
                  >
                    <FiEdit2 size={13} />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleProfileImageChange}
                    className="hidden"
                  />
                </div>
                {profileImageFile && (
                  <button
                    type="button"
                    onClick={handleRemoveProfileImagePreview}
                    className="text-[11px] text-red-500 font-bold underline"
                  >
                    Cancel new photo
                  </button>
                )}
                <p className="text-[10px] text-gray-400 font-semibold">Click the icon to upload a new photo (max 5MB)</p>
              </div>

              {/* Status Notifications */}
              {profileSuccess && (
                <div className="bg-green-50 text-green-700 p-3.5 rounded-xl text-xs font-semibold mt-4 border border-green-200">
                  {profileSuccess}
                </div>
              )}
              {profileError && (
                <div className="bg-red-50 text-red-700 p-3.5 rounded-xl text-xs font-semibold mt-4 border border-red-200">
                  {profileError}
                </div>
              )}

              <form onSubmit={handleProfileSubmit} className="space-y-4 mt-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">First Name</label>
                    <input
                      type="text"
                      name="firstName"
                      placeholder="e.g. Kamal"
                      value={profileForm.firstName}
                      onChange={handleProfileFormChange}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold transition"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Last Name</label>
                    <input
                      type="text"
                      name="lastName"
                      placeholder="e.g. Silva"
                      value={profileForm.lastName}
                      onChange={handleProfileFormChange}
                      className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Email Address</label>
                  <input
                    type="email"
                    name="email"
                    placeholder="e.g. kamal@example.com"
                    value={profileForm.email}
                    onChange={handleProfileFormChange}
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold transition"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">Phone Number</label>
                  <input
                    type="text"
                    name="phone"
                    placeholder="e.g. +94 77 123 4567"
                    value={profileForm.phone}
                    onChange={handleProfileFormChange}
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-orange-500 text-xs font-semibold transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full bg-gradient-to-r from-[#FF8C42] to-[#e0621b] text-white py-3.5 rounded-xl font-bold text-xs hover:opacity-95 transition shadow-lg shadow-orange-500/20 mt-2 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 disabled:scale-100 disabled:shadow-none"
                >
                  {savingProfile ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      Saving Changes...
                    </>
                  ) : (
                    'Save Profile Changes'
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default UserDashboard;