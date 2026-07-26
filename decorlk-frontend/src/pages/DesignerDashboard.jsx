import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import { 
  FiCalendar, FiCheck, FiX, FiClock, FiMapPin, FiLogOut, 
  FiUser, FiCheckSquare, FiInbox, FiPhone, FiMail, FiMenu, FiHome,
  FiList, FiMessageSquare, FiSend, FiDollarSign, FiPlus, FiEdit, FiTrash,
  FiUpload, FiFile, FiDownload
} from 'react-icons/fi';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';

const toDateOnly = (value) => {
  if (!value) return '';
  const str = String(value);
  return str.includes('T') ? str.split('T')[0] : str.substring(0, 10);
};

const toTimeShort = (value) => {
  if (!value) return '';
  return String(value).substring(0, 5);
};

const getMeetingStatusColor = (status, meetingType) => {
  const colors = {
    pending: '#F59E0B',
    confirmed: '#10B981',
    completed: '#3B82F6',
    cancelled: '#9CA3AF'
  };
  return colors[status] || (meetingType === 'online' ? '#3B82F6' : '#F97316');
};

function DesignerDashboard() {
  const navigate = useNavigate();
  const [designer, setDesigner] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Chat state
  const [conversations, setConversations] = useState([]);
  const [activeClient, setActiveClient] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [socket, setSocket] = useState(null);
  const chatEndRef = useRef(null);

  // Payments state
  const [payments, setPayments] = useState([]);
  const [totalEarnings, setTotalEarnings] = useState(0);

  // Schedule meeting modal
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    user_id: '',
    meeting_type: 'online',
    meeting_date: '',
    meeting_time: '',
    location: ''
  });
  const [schedulingMeeting, setSchedulingMeeting] = useState(false);

  // Calendar state
  const [selectedCalendarMeeting, setSelectedCalendarMeeting] = useState(null);

  // Task management states
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskEditMode, setTaskEditMode] = useState(false);
  const [activeTask, setActiveTask] = useState(null);
  const [taskForm, setTaskForm] = useState({
    user_id: '',
    title: '',
    description: '',
    deadline: '',
    priority: 'medium',
    status: 'pending'
  });

  // Filtering states for meeting table
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterType, setFilterType] = useState('all');

  // Task filter
  const [taskFilterStatus, setTaskFilterStatus] = useState('all');

  // Profile Edit Form State
  const [profileForm, setProfileForm] = useState({
    specialization: '',
    phone: '',
    style_tags: '',
    min_budget: '',
    max_budget: '',
    experience_years: '',
    completed_projects: '',
    consultation_fee: ''
  });
  const [portfolioFiles, setPortfolioFiles] = useState([]);
  const [portfolioPreviews, setPortfolioPreviews] = useState([]);
  const [savingProfile, setSavingProfile] = useState(false);

  // Custom "Project Cost" modal state (replaces window.prompt)
  const [costModalOpen, setCostModalOpen] = useState(false);
  const [costModalMeetingId, setCostModalMeetingId] = useState(null);
  const [costModalValue, setCostModalValue] = useState('');
  const [costModalError, setCostModalError] = useState('');

  // Custom "Confirm Delete Task" modal state (replaces window.confirm)
  const [deleteTaskModalOpen, setDeleteTaskModalOpen] = useState(false);
  const [deleteTaskId, setDeleteTaskId] = useState(null);

  // Final Design Upload modal state (for completed projects)
  const [uploadDesignModalOpen, setUploadDesignModalOpen] = useState(false);
  const [uploadDesignMeeting, setUploadDesignMeeting] = useState(null);
  const [uploadDesignFiles, setUploadDesignFiles] = useState([]);
  const [uploadDesignNote, setUploadDesignNote] = useState('');
  const [uploadDesignLoading, setUploadDesignLoading] = useState(false);
  const [uploadDesignError, setUploadDesignError] = useState('');

  const fetchDesignerData = async () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    const loggedUser = userStr ? JSON.parse(userStr) : null;

    if (!token || !loggedUser || loggedUser.role !== 'designer') {
      navigate('/login');
      return;
    }

    try {
      setLoading(true);
      
      // Fetch profile
      try {
        const profRes = await axios.get('http://localhost:5000/api/designer/profile', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (profRes.data) {
          setDesigner(profRes.data);
          setProfileForm({
            specialization: profRes.data.specialization || '',
            phone: profRes.data.phone || '',
            style_tags: profRes.data.style_tags || '',
            min_budget: profRes.data.min_budget || '',
            max_budget: profRes.data.max_budget || '',
            experience_years: profRes.data.experience_years || '',
            completed_projects: profRes.data.completed_projects || '',
            consultation_fee: profRes.data.consultation_fee || ''
          });
          if (profRes.data.portfolio_images) {
            try {
              setPortfolioPreviews(JSON.parse(profRes.data.portfolio_images) || []);
            } catch(e) {}
          }
        }
      } catch (err) {
        console.error('Error fetching profile:', err);
      }

      // Fetch meetings assigned to designer
      const meetRes = await axios.get('http://localhost:5000/api/designer/meetings', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMeetings(meetRes.data);

      // Fetch tasks assigned to designer
      try {
        const taskRes = await axios.get('http://localhost:5000/api/designer/tasks', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTasks(taskRes.data);
      } catch(err) {
        console.error('Error fetching designer tasks:', err);
      }

      // Fetch conversations
      try {
        const convRes = await axios.get('http://localhost:5000/api/designer/conversations', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setConversations(convRes.data);
      } catch(err) {
        console.error('Error fetching conversations:', err);
      }

      // Fetch payments
      try {
        const payRes = await axios.get('http://localhost:5000/api/designer/payments', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setPayments(payRes.data.payments || []);
        setTotalEarnings(payRes.data.totalEarnings || 0);
      } catch(err) {
        console.error('Error fetching payments:', err);
      }

    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      showMsg('Failed to load dashboard statistics.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDesignerData();
  }, [navigate]);

  useEffect(() => {
    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);
    return () => newSocket.close();
  }, []);

  useEffect(() => {
    if (!socket || !designer || !activeClient) return;

    const room = `chat_${activeClient.user_id}_${designer.id}`;
    socket.emit('join_room', room);

    const onReceive = (message) => {
      if (message.user_id === activeClient.user_id) {
        setChatMessages((prev) => [...prev, message]);
      }
    };
    const onSent = (message) => {
      setChatMessages((prev) => [...prev, message]);
    };

    socket.on('receive_message', onReceive);
    socket.on('message_sent', onSent);

    return () => {
      socket.off('receive_message', onReceive);
      socket.off('message_sent', onSent);
    };
  }, [socket, designer, activeClient]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, activeClient]);

  const openChatWithClient = async (client) => {
    const token = localStorage.getItem('token');
    setActiveClient(client);
    try {
      const res = await axios.get(`http://localhost:5000/api/designer/chat/${client.user_id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setChatMessages(res.data);
    } catch (err) {
      console.error('Failed to fetch chat history:', err);
      setChatMessages([]);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !socket || !activeClient || !designer) return;

    const room = `chat_${activeClient.user_id}_${designer.id}`;
    socket.emit('send_message', {
      room,
      user_id: activeClient.user_id,
      designer_id: designer.id,
      sender_type: 'designer',
      message: newMessage.trim()
    });
    setNewMessage('');
  };

  const handleScheduleMeeting = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      setSchedulingMeeting(true);
      const res = await axios.post(
        'http://localhost:5000/api/designer/meetings/schedule',
        scheduleForm,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        showMsg('Meeting scheduled successfully!');
        setShowScheduleModal(false);
        setScheduleForm({ user_id: '', meeting_type: 'online', meeting_date: '', meeting_time: '', location: '' });
        const meetRes = await axios.get('http://localhost:5000/api/designer/meetings', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setMeetings(meetRes.data);
      }
    } catch (err) {
      showMsg(err.response?.data?.error || 'Failed to schedule meeting', 'error');
    } finally {
      setSchedulingMeeting(false);
    }
  };

  const formatLKR = (amount) => {
    return new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(amount || 0);
  };

  const showMsg = (msg, type = 'success') => {
    if (type === 'success') {
      setSuccessMsg(msg);
      setErrorMsg('');
      setTimeout(() => setSuccessMsg(''), 2500);
    } else {
      setErrorMsg(msg);
      setSuccessMsg('');
      setTimeout(() => setErrorMsg(''), 2500);
    }
  };

  const handleUpdateStatus = async (meetingId, newStatus) => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.put(
        `http://localhost:5000/api/designer/meetings/${meetingId}/status`, 
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        showMsg(`Meeting status updated to ${newStatus}!`);
        const meetRes = await axios.get('http://localhost:5000/api/designer/meetings', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setMeetings(meetRes.data);
      }
    } catch (err) {
      showMsg('Failed to update meeting status: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  // Opens our custom in-page modal instead of window.prompt when marking a project completed.
  // For every other project status, just update immediately (no dialog needed).
  const handleUpdateProjectStatus = async (meetingId, newProjectStatus) => {
    if (newProjectStatus === 'completed') {
      setCostModalMeetingId(meetingId);
      setCostModalValue('');
      setCostModalError('');
      setCostModalOpen(true);
      return; // wait for user to confirm in the modal
    }

    await submitProjectStatus(meetingId, newProjectStatus, null);
  };

  // Shared API call used both for non-cost statuses and after the cost modal is confirmed.
  const submitProjectStatus = async (meetingId, newProjectStatus, totalProjectCost) => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.put(
        `http://localhost:5000/api/designer/meetings/${meetingId}/project-status`, 
        { 
          project_status: newProjectStatus,
          total_project_cost: totalProjectCost
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        showMsg(`Project status updated to ${newProjectStatus}!`);
        const meetRes = await axios.get('http://localhost:5000/api/designer/meetings', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setMeetings(meetRes.data);
      }
    } catch (err) {
      showMsg('Failed to update project status: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      // Always resync the select input in case the request failed
      fetchDesignerData();
    }
  };

  // Called when the user clicks "Confirm" inside the custom cost modal
  const handleConfirmCostModal = async () => {
    const totalProjectCost = parseFloat(costModalValue);
    if (costModalValue.trim() === '' || isNaN(totalProjectCost) || totalProjectCost < 0) {
      setCostModalError('Please enter a valid numeric cost amount.');
      return;
    }
    const meetingId = costModalMeetingId;
    setCostModalOpen(false);
    setCostModalMeetingId(null);
    setCostModalValue('');
    setCostModalError('');
    await submitProjectStatus(meetingId, 'completed', totalProjectCost);
  };

  // Called when the user clicks "Cancel" / closes the custom cost modal
  const handleCancelCostModal = () => {
    setCostModalOpen(false);
    setCostModalMeetingId(null);
    setCostModalValue('');
    setCostModalError('');
    fetchDesignerData(); // reset the select back to its previous value
  };

  // ----- Final Design Upload (only available once a project is marked "completed") -----
  const handleOpenUploadDesign = (meeting) => {
    setUploadDesignMeeting(meeting);
    setUploadDesignFiles([]);
    setUploadDesignNote('');
    setUploadDesignError('');
    setUploadDesignModalOpen(true);
  };

  const handleUploadDesignFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 5) {
      setUploadDesignError('You can upload a maximum of 5 files at once.');
      return;
    }
    const tooBig = files.find(f => f.size > 25 * 1024 * 1024); // 25MB guard
    if (tooBig) {
      setUploadDesignError(`"${tooBig.name}" is too large. Max file size is 25MB.`);
      return;
    }
    setUploadDesignError('');
    setUploadDesignFiles(files);
  };

  const handleSubmitFinalDesign = async (e) => {
    e.preventDefault();
    setUploadDesignError('');

    if (uploadDesignFiles.length === 0) {
      setUploadDesignError('Please choose at least one file to upload.');
      return;
    }

    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('note', uploadDesignNote);
    uploadDesignFiles.forEach(file => {
      formData.append('final_design_files', file);
    });

    try {
      setUploadDesignLoading(true);
      const res = await axios.post(
        `http://localhost:5000/api/designer/meetings/${uploadDesignMeeting.id}/final-design`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      if (res.data.success) {
        showMsg('Final design uploaded! The client can now view/download it.');
        setUploadDesignModalOpen(false);
        setUploadDesignMeeting(null);
        setUploadDesignFiles([]);
        setUploadDesignNote('');
        const meetRes = await axios.get('http://localhost:5000/api/designer/meetings', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setMeetings(meetRes.data);
      }
    } catch (err) {
      setUploadDesignError(err.response?.data?.error || 'Failed to upload final design. Please try again.');
    } finally {
      setUploadDesignLoading(false);
    }
  };

  const handleCancelUploadDesign = () => {
    setUploadDesignModalOpen(false);
    setUploadDesignMeeting(null);
    setUploadDesignFiles([]);
    setUploadDesignNote('');
    setUploadDesignError('');
  };

  const handleUpdateTaskStatus = async (taskId, newStatus) => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.put(
        `http://localhost:5000/api/designer/tasks/${taskId}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        showMsg(`Task status updated to ${newStatus.replace('_', ' ')}!`);
        const taskRes = await axios.get('http://localhost:5000/api/designer/tasks', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTasks(taskRes.data);
      }
    } catch (err) {
      showMsg('Failed to update task: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handleOpenCreateTask = () => {
    setTaskForm({
      user_id: conversations[0]?.user_id || '',
      title: '',
      description: '',
      deadline: '',
      priority: 'medium',
      status: 'pending'
    });
    setTaskEditMode(false);
    setActiveTask(null);
    setTaskModalOpen(true);
  };

  const handleOpenEditTask = (task) => {
    setTaskForm({
      user_id: task.user_id || '',
      title: task.title,
      description: task.description || '',
      deadline: task.deadline ? task.deadline.substring(0, 10) : '',
      priority: task.priority || 'medium',
      status: task.status || 'pending'
    });
    setTaskEditMode(true);
    setActiveTask(task);
    setTaskModalOpen(true);
  };

  const handleTaskSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      if (taskEditMode) {
        await axios.put(`http://localhost:5000/api/designer/tasks/${activeTask.id}`, taskForm, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMsg('Task updated successfully!');
      } else {
        await axios.post('http://localhost:5000/api/designer/tasks', taskForm, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMsg('Task created successfully!');
      }
      setTaskModalOpen(false);
      const taskRes = await axios.get('http://localhost:5000/api/designer/tasks', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTasks(taskRes.data);
    } catch (err) {
      showMsg('Failed to save task: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  // Opens the custom "confirm delete" modal instead of window.confirm
  const handleDeleteTask = (taskId) => {
    setDeleteTaskId(taskId);
    setDeleteTaskModalOpen(true);
  };

  // Called when the user clicks "Delete" inside the custom confirm modal
  const handleConfirmDeleteTask = async () => {
    const taskId = deleteTaskId;
    setDeleteTaskModalOpen(false);
    setDeleteTaskId(null);
    if (!taskId) return;

    const token = localStorage.getItem('token');
    try {
      await axios.delete(`http://localhost:5000/api/designer/tasks/${taskId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      showMsg('Task deleted successfully!');
      const taskRes = await axios.get('http://localhost:5000/api/designer/tasks', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTasks(taskRes.data);
    } catch (err) {
      showMsg('Failed to delete task: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handlePortfolioFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 3) {
      showMsg('You can upload a maximum of 3 portfolio photos', 'error');
      return;
    }
    setPortfolioFiles(files);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      setSavingProfile(true);
      const formData = new FormData();
      formData.append('specialization', profileForm.specialization);
      formData.append('phone', profileForm.phone);
      formData.append('style_tags', profileForm.style_tags);
      formData.append('min_budget', profileForm.min_budget);
      formData.append('max_budget', profileForm.max_budget);
      formData.append('experience_years', profileForm.experience_years);
      formData.append('completed_projects', profileForm.completed_projects);
      formData.append('consultation_fee', profileForm.consultation_fee);

      portfolioFiles.forEach(file => {
        formData.append('portfolio_images', file);
      });

      const res = await axios.put('http://localhost:5000/api/designer/profile', formData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      if (res.data.success) {
        showMsg('Profile updated successfully!');
        fetchDesignerData();
      }
    } catch (err) {
      showMsg('Failed to update profile: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  // Filtered meetings for Table
  const filteredMeetings = meetings.filter(m => {
    const clientName = `${m.first_name || ''} ${m.last_name || ''}`.toLowerCase();
    const clientEmail = (m.user_email || '').toLowerCase();
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = clientName.includes(searchLower) || clientEmail.includes(searchLower);

    const matchesStatus = filterStatus === 'all' || m.status === filterStatus;
    const matchesType = filterType === 'all' || m.meeting_type === filterType;

    return matchesSearch && matchesStatus && matchesType;
  });

  // Filtered tasks
  const filteredTasks = tasks.filter(t => {
    return taskFilterStatus === 'all' || t.status === taskFilterStatus;
  });

  // Calculate statistics
  const stats = {
    total: meetings.length,
    pending: meetings.filter(m => m.status === 'pending').length,
    confirmed: meetings.filter(m => m.status === 'confirmed').length,
    completed: meetings.filter(m => m.status === 'completed').length,
    pendingTasks: tasks.filter(t => t.status !== 'completed').length,
    totalClients: conversations.length
  };

  const calendarEvents = meetings.map((m) => {
    const dateOnly = toDateOnly(m.meeting_date);
    const time = toTimeShort(m.meeting_time);
    const clientName = `${m.first_name || ''} ${m.last_name || ''}`.trim() || 'Client';
    return {
      id: String(m.id),
      title: `${time} · ${clientName}`,
      start: dateOnly,
      allDay: true,
      backgroundColor: getMeetingStatusColor(m.status, m.meeting_type),
      borderColor: getMeetingStatusColor(m.status, m.meeting_type),
      textColor: '#ffffff',
      extendedProps: { meeting: m, time, dateOnly }
    };
  });

  const upcomingCalendarMeetings = [...meetings]
    .filter(m => m.status !== 'cancelled')
    .sort((a, b) => {
      const dateA = `${toDateOnly(a.meeting_date)} ${toTimeShort(a.meeting_time)}`;
      const dateB = `${toDateOnly(b.meeting_date)} ${toTimeShort(b.meeting_time)}`;
      return dateA.localeCompare(dateB);
    });

  if (loading && !designer) {
    return (
      <div className="min-h-screen bg-[#F5F5F0] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto"></div>
          <p className="text-gray-500 font-bold">Loading Designer Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#FAF9F5] font-sans">
      {/* Sidebar Navigation */}
      <aside className={`${sidebarOpen ? 'w-72' : 'w-20'} bg-[#1F1E1B] text-gray-300 transition-all duration-300 fixed h-full z-40 flex flex-col justify-between`}>
        <div>
          {/* Logo Section */}
          <div className="h-20 flex items-center px-6 border-b border-gray-800 justify-between">
            {sidebarOpen ? (
              <div className="flex items-center gap-2">
                <FiHome className="text-orange-500 text-2xl" />
                <span className="font-black text-white text-xl tracking-wide">DecorLK</span>
                </div>
            ) : (
              <FiHome className="text-orange-500 text-2xl mx-auto" />
            )}
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-400 hover:text-white transition">
              <FiMenu size={20} />
            </button>
          </div>

          {/* Designer Profile Card Info */}
          {sidebarOpen && designer && (
            <div className="p-6 border-b border-gray-800 bg-[#292724] m-4 rounded-2xl">
              <div className="flex items-center gap-4 mb-3">
                <div className="w-12 h-12 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-black text-xl border border-orange-200 uppercase flex-shrink-0">
                  {designer.name ? designer.name[0] : 'D'}
                </div>
                <div className="min-w-0">
                  <h4 className="font-extrabold text-white text-sm truncate">{designer.name}</h4>
                  <p className="text-xs text-orange-500 font-semibold">{designer.specialization || 'Interior Designer'}</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs text-gray-400 font-semibold border-t border-gray-800 pt-3">
                <p className="flex items-center gap-2"><FiPhone className="text-gray-500" /> {designer.phone || 'N/A'}</p>
                <p className="flex items-center gap-2"><FiMail className="text-gray-500 truncate" /> {designer.email}</p>
                <div className="flex justify-between text- text-gray-500 font-extrabold mt-3 bg-black/25 px-2.5 py-1.5 rounded-lg">
                  <span>Rating: {designer.rating} ⭐</span>
                  <span>Exp: {designer.experience_years} yrs</span>
                </div>
              </div>
            </div>
          )}

          {/* Nav Menu Tabs */}
          <nav className="py-4 px-2 space-y-1">
            <button
              onClick={() => setActiveTab('overview')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition ${
                activeTab === 'overview'
                  ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                  : 'text-gray-400 hover:bg-[#292724] hover:text-white font-semibold'
              }`}
            >
              <FiCheckSquare size={18} />
              {sidebarOpen && <span>Overview</span>}
            </button>

            <button
              onClick={() => setActiveTab('meetings-table')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition ${
                activeTab === 'meetings-table'
                  ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                  : 'text-gray-400 hover:bg-[#292724] hover:text-white font-semibold'
              }`}
            >
              <FiCalendar size={18} />
              {sidebarOpen && <span>Consultations Table</span>}
            </button>

            <button
              onClick={() => setActiveTab('meetings-calendar')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition ${
                activeTab === 'meetings-calendar'
                  ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                  : 'text-gray-400 hover:bg-[#292724] hover:text-white font-semibold'
              }`}
            >
              <FiCalendar size={18} />
              {sidebarOpen && <span>Schedule Calendar</span>}
            </button>

            <button
              onClick={() => setActiveTab('messages')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition relative ${
                activeTab === 'messages'
                  ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                  : 'text-gray-400 hover:bg-[#292724] hover:text-white font-semibold'
              }`}
            >
              <FiMessageSquare size={18} />
              {sidebarOpen && <span className="flex-1 text-left">Client Messages</span>}
              {conversations.length > 0 && (
                <span className="bg-emerald-500 text-white text- font-black px-2 py-0.5 rounded-full">
                  {conversations.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('tasks')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition relative ${
                activeTab === 'tasks'
                  ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                  : 'text-gray-400 hover:bg-[#292724] hover:text-white font-semibold'
              }`}
            >
              <FiList size={18} />
              {sidebarOpen && <span className="flex-1 text-left">My Tasks</span>}
              {stats.pendingTasks > 0 && (
                <span className="bg-amber-500 text-white text- font-black px-2 py-0.5 rounded-full">
                  {stats.pendingTasks}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('payments')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition ${
                activeTab === 'payments'
                  ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                  : 'text-gray-400 hover:bg-[#292724] hover:text-white font-semibold'
              }`}
            >
              <FiDollarSign size={18} />
              {sidebarOpen && <span>Earnings</span>}
            </button>

            <button
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition ${
                activeTab === 'profile'
                  ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                  : 'text-gray-400 hover:bg-[#292724] hover:text-white font-semibold'
              }`}
            >
              <FiUser size={18} />
              {sidebarOpen && <span>Profile Settings</span>}
            </button>
          </nav>
        </div>

        {/* Bottom Actions - Logout */}
        <div className="p-4 border-t border-gray-800">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3.5 w-full text-gray-400 hover:bg-red-900/30 hover:text-red-500 rounded-xl transition font-bold"
          >
            <FiLogOut size={18} />
            {sidebarOpen && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Panel Content */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarOpen ? 'ml-72' : 'ml-20'}`}>
        
        {/* Top Header sticky panel */}
        <header className="h-20 bg-white border-b border-gray-200 flex items-center justify-between px-8 sticky top-0 z-30">
          <div>
            <h2 className="text-2xl font-black text-gray-900 capitalize">
              {{
                overview: 'Overview',
                'meetings-table': 'Consultations',
                'meetings-calendar': 'Schedule Calendar',
                messages: 'Client Messages',
                tasks: 'My Tasks',
                payments: 'Earnings',
                profile: 'Profile Settings'
              }[activeTab] || activeTab.replace(/-/g, ' ')}
            </h2>
            <p className="text-xs font-semibold text-gray-500 mt-0.5">Welcome to your DecorLK Professional Dashboard</p>
          </div>
          <div className="flex items-center gap-3">
            
          </div>
        </header>

        {/* Scrollable workspace area */}
        <main className="p-8 overflow-y-auto flex-1 max-w-7xl w-full mx-auto space-y-8">
          
          {/* Notification Alerts */}
          {successMsg && (
            <div className="bg-emerald-50 text-emerald-800 p-4 rounded-2xl border border-emerald-200 font-semibold text-sm shadow-sm animate-in slide-in-from-top duration-300">
              {successMsg}
            </div>
          )}
          {errorMsg && (
            <div className="bg-red-50 text-red-800 p-4 rounded-2xl border border-red-200 font-semibold text-sm shadow-sm animate-in slide-in-from-top duration-300">
              {errorMsg}
            </div>
          )}

          {/* --- Tab 1: Overview Dashboard --- */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Statistics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                
                <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between">
                  <div>
                    <span className="text-3xl font-black text-gray-900">{stats.total}</span>
                    <span className="text-xs text-gray-400 font-extrabold uppercase tracking-wide block mt-1.5">Total Requests</span>
                  </div>
                  <div className="w-12 h-12 bg-gray-50 text-gray-600 rounded-2xl flex items-center justify-center border border-gray-100">
                    <FiInbox size={22} />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between">
                  <div>
                    <span className="text-3xl font-black text-amber-600">{stats.pending}</span>
                    <span className="text-xs text-gray-400 font-extrabold uppercase tracking-wide block mt-1.5">Pending</span>
                  </div>
                  <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center border border-amber-100">
                    <FiClock size={22} />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between cursor-pointer" onClick={() => setActiveTab('messages')}>
                  <div>
                    <span className="text-3xl font-black text-emerald-600">{stats.totalClients}</span>
                    <span className="text-xs text-gray-400 font-extrabold uppercase tracking-wide block mt-1.5">Active Clients</span>
                  </div>
                  <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-100">
                    <FiMessageSquare size={22} />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm hover:shadow-md transition-all duration-300 flex items-center justify-between cursor-pointer" onClick={() => setActiveTab('payments')}>
                  <div>
                    <span className="text-2xl font-black text-orange-600">{formatLKR(totalEarnings)}</span>
                    <span className="text-xs text-gray-400 font-extrabold uppercase tracking-wide block mt-1.5">Total Earnings</span>
                  </div>
                  <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center border border-orange-100">
                    <FiDollarSign size={22} />
                  </div>
                </div>

              </div>

              {/* Secondary stats row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-3xl font-black text-emerald-600">{stats.confirmed}</span>
                    <span className="text-xs text-gray-400 font-extrabold uppercase tracking-wide block mt-1.5">Confirmed Slots</span>
                  </div>
                  <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center border border-emerald-100">
                    <FiCheck size={22} />
                  </div>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-3xl font-black text-blue-600">{stats.completed}</span>
                    <span className="text-xs text-gray-400 font-extrabold uppercase tracking-wide block mt-1.5">Completed Consults</span>
                  </div>
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center border border-blue-100">
                    <FiCheckSquare size={22} />
                  </div>
                </div>
              </div>

              {/* Next Upcoming Meetings */}
              <div className="bg-white p-6 md:p-8 rounded-3xl border border-gray-150 shadow-sm space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Upcoming Consultations</h3>
                  <p className="text-xs font-semibold text-gray-500 mt-0.5">Your next scheduled client discussions</p>
                </div>
                
                {meetings.filter(m => m.status === 'confirmed').slice(0, 3).length === 0 ? (
                  <div className="py-10 text-center text-gray-400 font-bold border-2 border-dashed border-gray-100 rounded-2xl bg-gray-50/50">
                    🎉 No upcoming confirmed meetings. Take some rest!
                  </div>
                ) : (
                  <div className="space-y-4">
                    {meetings.filter(m => m.status === 'confirmed').slice(0, 3).map(m => (
                      <div key={m.id} className="p-5 border border-gray-150 rounded-2xl hover:border-orange-500 hover:shadow-sm transition-all duration-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gray-50/20">
                        <div className="space-y-2">
                          <div className="flex items-center gap-3">
                            <span className="font-extrabold text-gray-900">{m.first_name} {m.last_name}</span>
                            <span className={`px-2 py-0.5 rounded text- font-bold ${
                              m.meeting_type === 'online' ? 'bg-blue-50 text-blue-700' : 'bg-orange-50 text-orange-700'
                            }`}>
                              {m.meeting_type === 'online' ? '💻 Online' : '🏢 In-Person'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-500 font-semibold">
                            <span className="flex items-center gap-1"><FiCalendar /> {new Date(m.meeting_date).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</span>
                            <span className="flex items-center gap-1"><FiClock /> {m.meeting_time}</span>
                            <span className="flex items-center gap-1"><FiMapPin /> {m.location || 'Online zoom link'}</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              openChatWithClient({
                                user_id: m.user_id,
                                first_name: m.first_name,
                                last_name: m.last_name,
                                email: m.user_email
                              });
                              setActiveTab('messages');
                            }}
                            className="bg-gray-100 text-gray-700 font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-gray-200 transition flex items-center gap-1"
                          >
                            <FiMessageSquare size={12} /> Message
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(m.id, 'completed')}
                            className="bg-orange-500 text-white font-bold text-xs px-4.5 py-2.5 rounded-xl hover:bg-orange-600 transition"
                          >
                            Mark Completed
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- Tab 2: Meetings Table --- */}
          {activeTab === 'meetings-table' && (
            <div className="bg-white p-6 md:p-8 rounded-3xl border border-gray-150 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row justify-between gap-4 items-start md:items-center">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Consultation Bookings</h3>
                  <p className="text-xs font-semibold text-gray-500 mt-0.5">Filter and manage client requests</p>
                </div>

                <div className="flex flex-wrap gap-3 w-full md:w-auto items-center">
                  <button
                    onClick={() => setShowScheduleModal(true)}
                    className="flex items-center gap-2 bg-orange-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-orange-600 transition"
                  >
                    <FiPlus size={14} /> Schedule Meeting
                  </button>
                  <input
                    type="text"
                    placeholder="Search by client..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500 flex-1 md:w-48"
                  />

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className="px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  >
                    <option value="all">All Types</option>
                    <option value="online">Online</option>
                    <option value="physical">In-Person</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto border border-gray-150 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 text-gray-400 font-extrabold uppercase border-b border-gray-150 tracking-wider">
                      <th className="p-4">Client Details</th>
                      <th className="p-4">Meeting Slot</th>
                      <th className="p-4">Type & Location</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-semibold text-gray-700">
                    {filteredMeetings.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="p-8 text-center text-gray-400 font-bold">
                          No consultation requests matching your filters.
                        </td>
                      </tr>
                    ) : (
                      filteredMeetings.map(m => (
                        <tr key={m.id} className="hover:bg-gray-50/50 transition">
                          <td className="p-4">
                            <div className="font-bold text-gray-900">{m.first_name} {m.last_name}</div>
                            <div className="text-gray-400 text-">{m.user_email} • {m.user_phone || 'N/A'}</div>
                          </td>
                          <td className="p-4">
                            <div className="font-bold">{new Date(m.meeting_date).toLocaleDateString('en-GB')}</div>
                            <div className="text-gray-400 text-">{m.meeting_time}</div>
                          </td>
                          <td className="p-4">
                            <span className={`px-2 py-0.5 rounded text- font-bold block w-max mb-1 ${
                              m.meeting_type === 'online' ? 'bg-blue-50 text-blue-700' : 'bg-orange-50 text-orange-700'
                            }`}>
                              {m.meeting_type}
                            </span>
                            <span className="text-gray-500 text- block truncate max-w-">{m.location || 'Online zoom link'}</span>
                          </td>
                          <td className="p-4">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                              m.status === 'confirmed' ? 'bg-green-50 text-green-700 border-green-200' :
                              m.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                              m.status === 'completed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                              'bg-yellow-50 text-yellow-750 border-yellow-200'
                            }`}>
                              {m.status}
                            </span>
                          </td>
                          <td className="p-4">
                            <div className="flex gap-1">
                              {m.status === 'pending' && (
                                <button
                                  onClick={() => handleUpdateStatus(m.id, 'confirmed')}
                                  className="p-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600 transition"
                                  title="Approve Meeting"
                                >
                                  <FiCheck />
                                </button>
                              )}
                              
                              {m.status === 'confirmed' && (
                                <button
                                  onClick={() => handleUpdateStatus(m.id, 'completed')}
                                  className="p-1.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
                                  title="Mark Completed"
                                >
                                  <FiCheckSquare />
                                </button>
                              )}

                              {m.status !== 'cancelled' && m.status !== 'completed' && (
                                <button
                                  onClick={() => handleUpdateStatus(m.id, 'cancelled')}
                                  className="p-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition"
                                  title="Cancel Meeting"
                                >
                                  <FiX />
                                </button>
                              )}
                              
                              {(m.status === 'cancelled' || m.status === 'completed') && (
                                <div className="flex flex-col gap-1 items-start">
                                  <span className="text-gray-400 text-xs italic">Closed</span>
                                  {m.status === 'completed' && (
                                    <div className="flex items-center gap-1.5 mt-1 border-t border-gray-100 pt-1">
                                      <span className="text- text-gray-500 font-bold uppercase">Project:</span>
                                      <select
                                        value={m.project_status || 'not_started'}
                                        onChange={(e) => handleUpdateProjectStatus(m.id, e.target.value)}
                                        className={`px-1.5 py-0.5 rounded text- font-black border focus:outline-none uppercase ${
                                          m.project_status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-300' :
                                          m.project_status === 'started' ? 'bg-blue-50 text-blue-700 border-blue-300' :
                                          'bg-gray-50 text-gray-600 border-gray-300'
                                        }`}
                                      >
                                        <option value="not_started">Not Started</option>
                                        <option value="started">Started</option>
                                        <option value="completed">Completed</option>
                                      </select>
                                    </div>
                                  )}
                                  {/* Final design upload becomes available once the PROJECT itself
                                      (not just the consultation) is marked completed. */}
                                  {m.status === 'completed' && m.project_status === 'completed' && (
                                    <button
                                      onClick={() => handleOpenUploadDesign(m)}
                                      className="flex items-center gap-1 mt-1 px-2 py-1 rounded-lg text- font-bold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition"
                                      title="Upload Final Design"
                                    >
                                      <FiUpload size={11} />
                                      {m.final_design_files ? 'Update Final Design' : 'Upload Final Design'}
                                    </button>
                                  )}
                                </div>
                              )}

                              <button
                                onClick={() => {
                                  openChatWithClient({
                                    user_id: m.user_id,
                                    first_name: m.first_name,
                                    last_name: m.last_name,
                                    email: m.user_email
                                  });
                                  setActiveTab('messages');
                                }}
                                className="p-1.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition"
                                title="Message Client"
                              >
                                <FiMessageSquare />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* --- Tab 3: Schedule Calendar --- */}
          {activeTab === 'meetings-calendar' && (
            <div className="space-y-6">
              <div className="bg-white p-6 md:p-8 rounded-3xl border border-gray-150 shadow-sm space-y-6">
                <div className="flex flex-col md:flex-row justify-between gap-4 items-start md:items-center pb-3 border-b border-gray-100">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">Your Consultations Calendar</h3>
                    <p className="text-xs font-semibold text-gray-500">Click a meeting on the calendar to view details</p>
                  </div>
                  <div className="flex flex-wrap gap-3 text- font-extrabold">
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-amber-500"></span>
                      <span>Pending</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                      <span>Confirmed</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-blue-500"></span>
                      <span>Completed</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-gray-400"></span>
                      <span>Cancelled</span>
                    </div>
                  </div>
                </div>

                <div className="designer-calendar p-2">
                  <FullCalendar
                    plugins={[dayGridPlugin]}
                    initialView="dayGridMonth"
                    height="auto"
                    headerToolbar={{
                      left: 'prev,next today',
                      center: 'title',
                      right: 'dayGridMonth'
                    }}
                    events={calendarEvents}
                    eventClick={(info) => {
                      setSelectedCalendarMeeting(info.event.extendedProps.meeting);
                    }}
                    eventDidMount={(info) => {
                      const m = info.event.extendedProps.meeting;
                      info.el.title = [
                        `${m.first_name} ${m.last_name}`,
                        `${toDateOnly(m.meeting_date)} at ${toTimeShort(m.meeting_time)}`,
                        `Status: ${m.status}`,
                        `Type: ${m.meeting_type}`,
                        m.location ? `Location: ${m.location}` : '',
                        m.user_email ? `Email: ${m.user_email}` : ''
                      ].filter(Boolean).join('\n');
                    }}
                    dayMaxEvents={3}
                    moreLinkClick="popover"
                    fixedWeekCount={false}
                    showNonCurrentDates={true}
                  />
                </div>

                {calendarEvents.length === 0 && (
                  <div className="py-8 text-center text-gray-400 font-bold border-2 border-dashed border-gray-100 rounded-2xl bg-gray-50/50">
                    No meetings scheduled yet. Use &quot;Schedule Meeting&quot; in Consultations tab to add one.
                  </div>
                )}
              </div>

              {/* Selected meeting detail */}
              {selectedCalendarMeeting && (
                <div className="bg-white p-6 md:p-8 rounded-3xl border-2 border-orange-200 shadow-sm space-y-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-lg font-black text-gray-900">Meeting Details</h3>
                      <p className="text-xs font-semibold text-gray-500 mt-0.5">Selected from calendar</p>
                    </div>
                    <button
                      onClick={() => setSelectedCalendarMeeting(null)}
                      className="text-gray-400 hover:text-gray-600 p-1"
                    >
                      <FiX size={20} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-gray-50 rounded-2xl space-y-2">
                      <p className="text- font-extrabold uppercase text-gray-400 tracking-wider">Client</p>
                      <p className="font-black text-gray-900">{selectedCalendarMeeting.first_name} {selectedCalendarMeeting.last_name}</p>
                      <p className="text-xs text-gray-500 flex items-center gap-1"><FiMail size={12} /> {selectedCalendarMeeting.user_email}</p>
                      <p className="text-xs text-gray-500 flex items-center gap-1"><FiPhone size={12} /> {selectedCalendarMeeting.user_phone || 'N/A'}</p>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-2xl space-y-2">
                      <p className="text- font-extrabold uppercase text-gray-400 tracking-wider">Schedule</p>
                      <p className="text-xs font-bold text-gray-700 flex items-center gap-1">
                        <FiCalendar size={12} /> {new Date(toDateOnly(selectedCalendarMeeting.meeting_date)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      </p>
                      <p className="text-xs font-bold text-gray-700 flex items-center gap-1">
                        <FiClock size={12} /> {toTimeShort(selectedCalendarMeeting.meeting_time)}
                      </p>
                      <p className="text-xs font-bold text-gray-700 flex items-center gap-1">
                        <FiMapPin size={12} /> {selectedCalendarMeeting.location || (selectedCalendarMeeting.meeting_type === 'online' ? 'Online Meeting' : 'TBD')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      selectedCalendarMeeting.status === 'confirmed' ? 'bg-green-50 text-green-700 border-green-200' :
                      selectedCalendarMeeting.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                      selectedCalendarMeeting.status === 'completed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      'bg-yellow-50 text-yellow-700 border-yellow-200'
                    }`}>
                      {selectedCalendarMeeting.status}
                    </span>
                    <span className={`px-2 py-0.5 rounded text- font-bold ${
                      selectedCalendarMeeting.meeting_type === 'online' ? 'bg-blue-50 text-blue-700' : 'bg-orange-50 text-orange-700'
                    }`}>
                      {selectedCalendarMeeting.meeting_type === 'online' ? '💻 Online' : '🏢 In-Person'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
                    {selectedCalendarMeeting.status === 'pending' && (
                      <button
                        onClick={() => { handleUpdateStatus(selectedCalendarMeeting.id, 'confirmed'); setSelectedCalendarMeeting({ ...selectedCalendarMeeting, status: 'confirmed' }); }}
                        className="flex items-center gap-1 bg-green-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-green-600 transition"
                      >
                        <FiCheck size={14} /> Approve
                      </button>
                    )}
                    {selectedCalendarMeeting.status === 'confirmed' && (
                      <button
                        onClick={() => { handleUpdateStatus(selectedCalendarMeeting.id, 'completed'); setSelectedCalendarMeeting({ ...selectedCalendarMeeting, status: 'completed' }); }}
                        className="flex items-center gap-1 bg-blue-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-blue-600 transition"
                      >
                        <FiCheckSquare size={14} /> Mark Completed
                      </button>
                    )}
                    {selectedCalendarMeeting.status !== 'cancelled' && selectedCalendarMeeting.status !== 'completed' && (
                      <button
                        onClick={() => { handleUpdateStatus(selectedCalendarMeeting.id, 'cancelled'); setSelectedCalendarMeeting({ ...selectedCalendarMeeting, status: 'cancelled' }); }}
                        className="flex items-center gap-1 bg-red-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-red-600 transition"
                      >
                        <FiX size={14} /> Cancel
                      </button>
                    )}
                    <button
                      onClick={() => {
                        openChatWithClient({
                          user_id: selectedCalendarMeeting.user_id,
                          first_name: selectedCalendarMeeting.first_name,
                          last_name: selectedCalendarMeeting.last_name,
                          email: selectedCalendarMeeting.user_email
                        });
                        setActiveTab('messages');
                      }}
                      className="flex items-center gap-1 bg-orange-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl hover:bg-orange-600 transition"
                    >
                      <FiMessageSquare size={14} /> Message Client
                    </button>
                  </div>
                </div>
              )}

              {/* All meetings list below calendar */}
              <div className="bg-white p-6 md:p-8 rounded-3xl border border-gray-150 shadow-sm space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">All Scheduled Meetings</h3>
                  <p className="text-xs font-semibold text-gray-500 mt-0.5">{upcomingCalendarMeetings.length} meeting{upcomingCalendarMeetings.length !== 1 ? 's' : ''} on your calendar</p>
                </div>

                {upcomingCalendarMeetings.length === 0 ? (
                  <div className="py-8 text-center text-gray-400 font-bold text-xs">No meetings to display.</div>
                ) : (
                  <div className="space-y-3">
                    {upcomingCalendarMeetings.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setSelectedCalendarMeeting(m)}
                        className={`w-full text-left p-4 border rounded-2xl hover:border-orange-400 hover:shadow-sm transition flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                          selectedCalendarMeeting?.id === m.id ? 'border-orange-400 bg-orange-50/30' : 'border-gray-150 bg-gray-50/20'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className="w-1.5 h-12 rounded-full flex-shrink-0"
                            style={{ backgroundColor: getMeetingStatusColor(m.status, m.meeting_type) }}
                          />
                          <div>
                            <p className="font-extrabold text-gray-900 text-sm">{m.first_name} {m.last_name}</p>
                            <p className="text- text-gray-400">{m.user_email}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-gray-600 md:ml-auto">
                          <span className="flex items-center gap-1"><FiCalendar size={12} /> {new Date(toDateOnly(m.meeting_date)).toLocaleDateString('en-GB')}</span>
                          <span className="flex items-center gap-1"><FiClock size={12} /> {toTimeShort(m.meeting_time)}</span>
                          <span className={`px-2 py-0.5 rounded-full text- font-bold ${
                            m.status === 'confirmed' ? 'bg-green-50 text-green-700' :
                            m.status === 'completed' ? 'bg-blue-50 text-blue-700' :
                            m.status === 'cancelled' ? 'bg-gray-100 text-gray-500' :
                            'bg-amber-50 text-amber-700'
                          }`}>
                            {m.status}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- Tab 4: Tasks --- */}
          {activeTab === 'tasks' && (
            <div className="bg-white p-6 md:p-8 rounded-3xl border border-gray-150 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row justify-between gap-4 items-start md:items-center">
                <div className="flex justify-between items-center w-full">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">Assigned Tasks</h3>
                    <p className="text-xs font-semibold text-gray-500 mt-0.5">Track your project tasks and update progress</p>
                  </div>
                  
                </div>
              </div>

              <div className="flex justify-end">
                  <select
                    value={taskFilterStatus}
                    onChange={(e) => setTaskFilterStatus(e.target.value)}
                    className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  >
                    <option value="all">All Tasks</option>
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              

              {filteredTasks.length === 0 ? (
                <div className="py-12 text-center text-gray-400 font-bold border-2 border-dashed border-gray-100 rounded-2xl bg-gray-50/50">
                  📋 No assigned tasks found for this filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredTasks.map(t => (
                    <div key={t.id} className="p-6 border border-gray-200 rounded-2xl bg-white space-y-4 hover:shadow-md transition">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-extrabold text-gray-900 text-base">{t.title}</h4>
                          {t.user_name && (
                            <p className="text-xs text-orange-600 font-semibold mt-0.5">Client: {t.user_name}</p>
                          )}
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text- font-black uppercase border ${
                          t.priority === 'high' ? 'bg-red-50 text-red-700 border-red-200' :
                          t.priority === 'medium' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {t.priority} priority
                        </span>
                      </div>

                      <p className="text-xs text-gray-600 leading-relaxed font-normal">{t.description || 'No detailed instructions provided.'}</p>

                      <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs font-semibold">
                        <span className="flex items-center gap-1 text-gray-500">
                          <FiClock /> Deadline: {t.deadline ? new Date(t.deadline).toLocaleDateString('en-GB') : 'Flexible'}
                        </span>

                        <div className="flex items-center gap-2">
                          <select
                            value={t.status}
                            onChange={(e) => handleUpdateTaskStatus(t.id, e.target.value)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none ${
                              t.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-300' :
                              t.status === 'in_progress' ? 'bg-blue-50 text-blue-700 border-blue-300' :
                              'bg-amber-50 text-amber-700 border-amber-300'
                            }`}
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                          
                          
                          
                          <button 
                            onClick={() => handleDeleteTask(t.id)}
                            className="p-1.5 bg-gray-50 text-gray-600 hover:text-red-655 hover:bg-red-55 rounded-lg border border-gray-200 transition"
                            title="Delete Task"
                          >
                            <FiTrash size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --- Tab: Client Messages --- */}
          {activeTab === 'messages' && (
            <div className="bg-white rounded-3xl border border-gray-150 shadow-sm overflow-hidden flex flex-col md:flex-row" style={{ minHeight: '600px' }}>
              {/* Conversation List */}
              <div className="w-full md:w-80 border-r border-gray-150 flex flex-col">
                <div className="p-5 border-b border-gray-100">
                  <h3 className="text-lg font-bold text-gray-900">Client Messages</h3>
                  <p className="text-xs font-semibold text-gray-500 mt-0.5">{conversations.length} conversation{conversations.length !== 1 ? 's' : ''}</p>
                </div>
                <div className="flex-1 overflow-y-auto">
                  {conversations.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 font-bold text-xs">
                      No client messages yet. Clients will appear here when they message you or book a consultation.
                    </div>
                  ) : (
                    conversations.map((conv) => (
                      <button
                        key={conv.user_id}
                        onClick={() => openChatWithClient(conv)}
                        className={`w-full text-left p-4 border-b border-gray-50 hover:bg-orange-50/50 transition ${
                          activeClient?.user_id === conv.user_id ? 'bg-orange-50 border-l-4 border-l-orange-500' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-black text-sm uppercase flex-shrink-0">
                            {conv.first_name ? conv.first_name[0] : 'C'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-gray-900 text-sm truncate">{conv.first_name} {conv.last_name}</p>
                            <p className="text- text-gray-400 truncate">{conv.last_message || 'No messages yet'}</p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Chat Panel */}
              <div className="flex-1 flex flex-col">
                {!activeClient ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-8">
                    <FiMessageSquare size={48} className="mb-4 text-gray-200" />
                    <p className="font-bold text-sm">Select a client to start messaging</p>
                    <p className="text-xs mt-1">Reply to client inquiries and discuss project details</p>
                  </div>
                ) : (
                  <>
                    <div className="p-4 border-b border-gray-100 flex items-center gap-3 bg-gray-50/50">
                      <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-black uppercase">
                        {activeClient.first_name ? activeClient.first_name[0] : 'C'}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-gray-900 text-sm">{activeClient.first_name} {activeClient.last_name}</h4>
                        <p className="text- text-gray-400">{activeClient.email}</p>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/30" style={{ maxHeight: '450px' }}>
                      {chatMessages.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-gray-400 text-xs font-bold">
                          No messages yet. Send a greeting to your client!
                        </div>
                      ) : (
                        chatMessages.map((msg) => {
                          const isMe = msg.sender_type === 'designer';
                          return (
                            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                              <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-xs font-semibold leading-relaxed shadow-sm ${
                                isMe
                                  ? 'bg-orange-500 text-white rounded-br-none'
                                  : 'bg-white text-gray-800 border border-gray-100 rounded-bl-none'
                              }`}>
                                <p>{msg.message}</p>
                                <span className={`text- block mt-1 text-right ${isMe ? 'text-white/70' : 'text-gray-400'}`}>
                                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-100 flex gap-2 bg-white">
                      <input
                        type="text"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Type your reply..."
                        className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-orange-500 bg-gray-50"
                      />
                      <button
                        type="submit"
                        className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2.5 rounded-xl transition flex items-center justify-center"
                      >
                        <FiSend size={16} />
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* --- Tab: Earnings / Payments --- */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-8 rounded-3xl text-white shadow-lg">
                <p className="text-xs font-bold uppercase tracking-wider opacity-80">Total Earnings</p>
                <p className="text-4xl font-black mt-2">{formatLKR(totalEarnings)}</p>
                <p className="text-xs font-semibold mt-2 opacity-80">{payments.length} successful payment{payments.length !== 1 ? 's' : ''} received</p>
              </div>

              <div className="bg-white p-6 md:p-8 rounded-3xl border border-gray-150 shadow-sm space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Payment History</h3>
                  <p className="text-xs font-semibold text-gray-500 mt-0.5">All client payments received</p>
                </div>

                {payments.length === 0 ? (
                  <div className="py-12 text-center text-gray-400 font-bold border-2 border-dashed border-gray-100 rounded-2xl bg-gray-50/50">
                    No payments received yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-gray-150 rounded-2xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-gray-50 text-gray-400 font-extrabold uppercase border-b border-gray-150 tracking-wider">
                          <th className="p-4">Client</th>
                          <th className="p-4">Amount</th>
                          <th className="p-4">Type</th>
                          <th className="p-4">Date</th>
                          <th className="p-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 font-semibold text-gray-700">
                        {payments.map((p) => (
                          <tr key={p.id} className="hover:bg-gray-50/50 transition">
                            <td className="p-4">
                              <div className="font-bold text-gray-900">{p.user_name}</div>
                              <div className="text-gray-400 text-">{p.user_email}</div>
                            </td>
                            <td className="p-4 font-black text-emerald-600">{formatLKR(p.amount)}</td>
                            <td className="p-4">
                              <span className={`px-2 py-0.5 rounded text- font-bold border ${
                                p.payment_type === 'remaining'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-orange-50 text-orange-700 border-orange-205'
                              }`}>
                                {p.payment_type === 'remaining' ? 'Project Cost' : 'Consultation Fee'}
                              </span>
                            </td>
                            <td className="p-4">{new Date(p.created_at).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</td>
                            <td className="p-4">
                              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {p.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- Tab 5: Profile Settings --- */}
          {activeTab === 'profile' && (
            <div className="bg-white p-6 md:p-8 rounded-3xl border border-gray-150 shadow-sm space-y-8 max-w-4xl">
              <div>
                <h3 className="text-xl font-bold text-gray-900">Designer Profile Settings</h3>
                <p className="text-xs font-semibold text-gray-500 mt-0.5">Update your professional credentials and showcase portfolio</p>
              </div>

              <form onSubmit={handleProfileSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Specialization / Title</label>
                    <input
                      type="text"
                      value={profileForm.specialization}
                      onChange={(e) => setProfileForm({...profileForm, specialization: e.target.value})}
                      placeholder="e.g. Luxury Modern Interior Architect"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Phone Number</label>
                    <input
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({...profileForm, phone: e.target.value})}
                      placeholder="e.g. +94 77 123 4567"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Years of Experience</label>
                    <input
                      type="number"
                      value={profileForm.experience_years}
                      onChange={(e) => setProfileForm({...profileForm, experience_years: e.target.value})}
                      placeholder="e.g. 5"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Completed Projects Count</label>
                    <input
                      type="number"
                      value={profileForm.completed_projects}
                      onChange={(e) => setProfileForm({...profileForm, completed_projects: e.target.value})}
                      placeholder="e.g. 18"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Design Style Tags (Comma separated)</label>
                  <input
                    type="text"
                    value={profileForm.style_tags}
                    onChange={(e) => setProfileForm({...profileForm, style_tags: e.target.value})}
                    placeholder="e.g. Modern, Minimalist, Luxury, Industrial"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Min Project Budget (LKR)</label>
                    <input
                      type="number"
                      value={profileForm.min_budget}
                      onChange={(e) => setProfileForm({...profileForm, min_budget: e.target.value})}
                      placeholder="e.g. 100000"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Max Project Budget (LKR)</label>
                    <input
                      type="number"
                      value={profileForm.max_budget}
                      onChange={(e) => setProfileForm({...profileForm, max_budget: e.target.value})}
                      placeholder="e.g. 5000000"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Consultation Fee (LKR)</label>
                  <input
                    type="number"
                    value={profileForm.consultation_fee}
                    onChange={(e) => setProfileForm({...profileForm, consultation_fee: e.target.value})}
                    placeholder="e.g. 5000"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div className="space-y-3 pt-4 border-t border-gray-100">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Portfolio Showcase Images (Max 3)</label>
                  
                  {portfolioPreviews.length > 0 && (
                    <div className="flex gap-4 mb-3">
                      {portfolioPreviews.map((url, i) => (
                        <img key={i} src={`http://localhost:5000${url}`} alt="Portfolio" className="w-24 h-24 object-cover rounded-xl border border-gray-200" />
                      ))}
                    </div>
                  )}

                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handlePortfolioFileChange}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 focus:outline-none"
                  />
                  <p className="text- text-gray-400">Uploading new files will replace your current portfolio preview.</p>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="bg-orange-500 text-white font-black text-xs px-8 py-3.5 rounded-xl hover:bg-orange-600 transition shadow-lg shadow-orange-500/20 disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving Changes...' : 'Save Profile Settings'}
                  </button>
                </div>
              </form>
            </div>
          )}

        </main>
      </div>

      {/* Schedule Meeting Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-xl font-black text-gray-900">Schedule Meeting</h3>
                <p className="text-xs font-semibold text-gray-500 mt-0.5">Book a consultation with a client</p>
              </div>
              <button onClick={() => setShowScheduleModal(false)} className="text-gray-400 hover:text-gray-600">
                <FiX size={22} />
              </button>
            </div>

            <form onSubmit={handleScheduleMeeting} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Select Client</label>
                <select
                  value={scheduleForm.user_id}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, user_id: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  required
                >
                  <option value="">Choose a client...</option>
                  {conversations.map((c) => (
                    <option key={c.user_id} value={c.user_id}>
                      {c.first_name} {c.last_name} ({c.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Meeting Type</label>
                <select
                  value={scheduleForm.meeting_type}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, meeting_type: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                >
                  <option value="online">Online</option>
                  <option value="physical">In-Person</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Date</label>
                  <input
                    type="date"
                    value={scheduleForm.meeting_date}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, meeting_date: e.target.value })}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Time (9AM–6PM)</label>
                  <input
                    type="time"
                    value={scheduleForm.meeting_time}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, meeting_time: e.target.value })}
                    min="09:00"
                    max="18:00"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Location / Link</label>
                <input
                  type="text"
                  value={scheduleForm.location}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, location: e.target.value })}
                  placeholder="Zoom link or office address"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={schedulingMeeting}
                className="w-full bg-orange-500 text-white font-black text-sm py-3.5 rounded-xl hover:bg-orange-600 transition disabled:opacity-50"
              >
                {schedulingMeeting ? 'Scheduling...' : 'Confirm & Schedule'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      {taskModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full relative space-y-6 shadow-2xl border border-gray-100">
            <button
              onClick={() => setTaskModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-50 transition"
            >
              <FiX size={20} />
            </button>

            <div>
              <h3 className="text-xl font-bold text-gray-900">{taskEditMode ? 'Edit Client Task' : 'Assign New Task'}</h3>
              <p className="text-xs font-semibold text-gray-500 mt-0.5">
                {taskEditMode ? 'Modify task parameters and milestones' : 'Create a new project milestone for your client'}
              </p>
            </div>

            <form onSubmit={handleTaskSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Client / Project</label>
                <select
                  value={taskForm.user_id}
                  onChange={(e) => setTaskForm({ ...taskForm, user_id: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  required
                  disabled={taskEditMode}
                >
                  <option value="" disabled>Choose a client...</option>
                  {conversations.map((c) => (
                    <option key={c.user_id} value={c.user_id}>
                      {c.first_name} {c.last_name} ({c.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Task Title</label>
                <input
                  type="text"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  placeholder="e.g. Design Concepts Submission"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Description</label>
                <textarea
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  placeholder="Detailed breakdown of tasks and expected outcomes..."
                  rows="3"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500 resize-none"
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Deadline</label>
                  <input
                    type="date"
                    value={taskForm.deadline}
                    onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {taskEditMode && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Status</label>
                  <select
                    value={taskForm.status}
                    onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-orange-500 hover:bg-orange-600 text-white font-black text-sm py-3.5 rounded-xl transition"
              >
                {taskEditMode ? 'Save Changes' : 'Create Task'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Custom "Project Cost" Modal — replaces window.prompt() so the browser's
          "localhost:5173 says" dialog never appears */}
      {costModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 space-y-5">
            <div>
              <h3 className="text-lg font-black text-gray-900">Project Completed 🎉</h3>
              <p className="text-xs font-semibold text-gray-500 mt-1">Enter the Total Project Cost (LKR) for this completed project</p>
            </div>

            <div className="space-y-2">
              <input
                type="number"
                autoFocus
                value={costModalValue}
                onChange={(e) => { setCostModalValue(e.target.value); setCostModalError(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') handleConfirmCostModal(); }}
                placeholder="e.g. 450000"
                min="0"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:outline-none focus:border-orange-500"
              />
              {costModalError && (
                <p className="text-xs font-bold text-red-600">{costModalError}</p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleCancelCostModal}
                className="flex-1 bg-gray-100 text-gray-700 font-bold text-sm py-3 rounded-xl hover:bg-gray-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmCostModal}
                className="flex-1 bg-orange-500 text-white font-bold text-sm py-3 rounded-xl hover:bg-orange-600 transition"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom "Delete Task" Confirm Modal — replaces window.confirm() */}
      {deleteTaskModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm p-8 space-y-5">
            <div>
              <h3 className="text-lg font-black text-gray-900">Delete this task?</h3>
              <p className="text-xs font-semibold text-gray-500 mt-1">This action cannot be undone.</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setDeleteTaskModalOpen(false); setDeleteTaskId(null); }}
                className="flex-1 bg-gray-100 text-gray-700 font-bold text-sm py-3 rounded-xl hover:bg-gray-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDeleteTask}
                className="flex-1 bg-red-500 text-white font-bold text-sm py-3 rounded-xl hover:bg-red-600 transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Design Upload Modal — available once a project is marked "completed" */}
      {uploadDesignModalOpen && uploadDesignMeeting && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full relative space-y-5 shadow-2xl border border-gray-100">
            <button
              onClick={handleCancelUploadDesign}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-50 transition"
            >
              <FiX size={20} />
            </button>

            <div>
              <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <FiUpload className="text-purple-500" /> Upload Final Design
              </h3>
              <p className="text-xs font-semibold text-gray-500 mt-1">
                For {uploadDesignMeeting.first_name} {uploadDesignMeeting.last_name}'s completed project. The client will be able to view and download these files.
              </p>
            </div>

            {uploadDesignError && (
              <div className="bg-red-50 text-red-700 p-3 rounded-xl text-xs font-semibold border border-red-200">
                {uploadDesignError}
              </div>
            )}

            <form onSubmit={handleSubmitFinalDesign} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Design Files (PDF, images, max 5 files, 25MB each)</label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/*,.dwg,.skp"
                  onChange={handleUploadDesignFileChange}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 focus:outline-none"
                  required
                />
                {uploadDesignFiles.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {uploadDesignFiles.map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-xs font-semibold text-gray-600 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
                        <FiFile className="text-purple-400 flex-shrink-0" />
                        <span className="truncate">{f.name}</span>
                        <span className="text-gray-400 ml-auto flex-shrink-0">{(f.size / (1024 * 1024)).toFixed(1)}MB</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wide block">Note to Client (optional)</label>
                <textarea
                  value={uploadDesignNote}
                  onChange={(e) => setUploadDesignNote(e.target.value)}
                  placeholder="e.g. Here's the final design pack including floor plans and 3D renders."
                  rows="3"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500 resize-none"
                ></textarea>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCancelUploadDesign}
                  className="flex-1 bg-gray-100 text-gray-700 font-bold text-sm py-3 rounded-xl hover:bg-gray-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadDesignLoading}
                  className="flex-[2] bg-purple-600 text-white font-bold text-sm py-3 rounded-xl hover:bg-purple-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {uploadDesignLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      Uploading...
                    </>
                  ) : (
                    <>
                      <FiUpload size={14} /> Upload & Notify Client
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default DesignerDashboard;