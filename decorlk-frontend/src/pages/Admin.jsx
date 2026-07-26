import { useState, useEffect } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiTrash2, FiX, FiSearch, FiUpload, FiDollarSign, FiPackage, FiCalendar, FiCheckSquare, FiEye, FiCheck, FiStar, FiFilter, FiAlertCircle, FiTrendingUp, FiPieChart, FiUsers, FiFileText, FiDownload } from 'react-icons/fi';
import { FaStar, FaStarHalfAlt, FaRegStar } from 'react-icons/fa';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area
} from 'recharts';

const CHART_COLORS = ['#FF8C42', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#06B6D4'];

// FIX: 'labor' added to the materials category list used across this file.
// The server's /api/budget/calculate looks up the labor day-rate from
// `materials WHERE category = 'labor'`, but the admin UI had no way to add
// or edit a material in that category - so this row could only ever be
// managed by hand in the DB. Now admins can add/edit/filter labor rate
// entries directly from the Materials tab (pick unit = 'day').
const MATERIAL_CATEGORIES = ['flooring', 'wall', 'ceiling', 'furniture', 'lighting', 'decor', 'labor'];

const toDateOnly = (value) => {
  if (!value) return '';
  const str = String(value);
  return str.includes('T') ? str.split('T')[0] : str.substring(0, 10);
};

const toTimeShort = (value) => {
  if (!value) return '';
  return String(value).substring(0, 5);
};

const getMeetingStatusColor = (status) => {
  const colors = { pending: '#F59E0B', confirmed: '#10B981', completed: '#3B82F6', cancelled: '#9CA3AF' };
  return colors[status] || '#FF8C42';
};

function Admin() {
  const { activeTab, setActiveTab } = useOutletContext();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [leads, setLeads] = useState([]);
  const [quizSubmissions, setQuizSubmissions] = useState([]);
  const [roomPrices, setRoomPrices] = useState([]);
  const [multipliers, setMultipliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [payments, setPayments] = useState([]);
  const [stats, setStats] = useState({
    totalProjects: 0, totalUsers: 0, thisMonthProjects: 0, totalLeads: 0,
    totalDesigners: 0, totalMeetings: 0, totalTasks: 0, totalRevenue: 0,
    totalMaterials: 0, totalReviews: 0, pendingMeetings: 0,
    monthlyRevenue: [], userGrowth: [], leadsByStatus: [], tasksByStatus: [],
    meetingsByStatus: [], meetingsByType: []
  });

  // --- Reviews Management States ---
  const [reviews, setReviews] = useState([]);
  const [reviewsStats, setReviewsStats] = useState({
    total_reviews: 0,
    average_rating: '0.0',
    star_5: 0,
    star_4: 0,
    star_3: 0,
    star_2: 0,
    star_1: 0
  });
  const [reviewsAnalytics, setReviewsAnalytics] = useState({
   
    recentReviews: []
  });
  const [reviewsFilters, setReviewsFilters] = useState({
    rating: [],
    designer: '',
    startDate: '',
    endDate: '',
    search: '',
    status: 'all' // 'all', 'published', 'pending', 'hidden', 'reported'
  });
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsTotalPages, setReviewsTotalPages] = useState(1);
  const [designersList, setDesignersList] = useState([]);
  const [selectedReview, setSelectedReview] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const projectsPerPage = 10;

  const [form, setForm] = useState({
    title: '',
    category_ids: [],
    style: '',
    designer: '',
    budget: '',
    description: '',
    images: []
  });
  const [editId, setEditId] = useState(null);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [existingImages, setExistingImages] = useState([]);

  const [editingCat, setEditingCat] = useState(null);
  const [catImage, setCatImage] = useState(null);
  const [editingPrice, setEditingPrice] = useState({});
  const [editingMult, setEditingMult] = useState({});

  const [materialForm, setMaterialForm] = useState({
    name: '',
    category: 'flooring',
    unit: 'sqft',
    price_per_unit: '',
    description: '',
    image: null
  });
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [materialImagePreview, setMaterialImagePreview] = useState('');
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [materialFilterCat, setMaterialFilterCat] = useState('all');

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    designer_id: '',
    user_id: '',
    deadline: '',
    priority: 'medium'
  });
  const [editingTask, setEditingTask] = useState(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskFilterStatus, setTaskFilterStatus] = useState('all');
  // --- Designers Management States & Handlers ---
  const [designers, setDesigners] = useState([]);
  const [designerSearch, setDesignerSearch] = useState('');
  const [showDesignerModal, setShowDesignerModal] = useState(false);
  const [editingDesigner, setEditingDesigner] = useState(null);
  const [designerForm, setDesignerForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    specialization: '',
    style_tags: '',
    min_budget: '',
    max_budget: '',
    rating: '5.0',
    experience_years: '',
    completed_projects: '',
    is_active: true,
    portfolio_images: []
  });
  const [designerImagePreviews, setDesignerImagePreviews] = useState([]);
  const [existingDesignerImages, setExistingDesignerImages] = useState([]);

  // --- Report Generation States ---
  const [generatingReport, setGeneratingReport] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportDateRange, setReportDateRange] = useState({ startDate: '', endDate: '' });

  const fetchDesigners = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await axios.get('http://localhost:5000/api/admin/designers', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDesigners(res.data);
    } catch (err) {
      console.error('Error fetching designers:', err);
    }
  };

  const handleDesignerImageChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length + existingDesignerImages.length > 3) {
      showMsg('Maximum 3 portfolio images only', 'error');
      return;
    }
    setDesignerForm({ ...designerForm, portfolio_images: files });
    const previews = files.map(file => URL.createObjectURL(file));
    setDesignerImagePreviews(previews);
  };

  const handleDesignerSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('name', designerForm.name);
    formData.append('email', designerForm.email || '');
    formData.append('password', designerForm.password || '');
    formData.append('phone', designerForm.phone || '');
    formData.append('specialization', designerForm.specialization || '');
    formData.append('style_tags', designerForm.style_tags || '');
    formData.append('min_budget', designerForm.min_budget || '0');
    formData.append('max_budget', designerForm.max_budget || '9999999');
    formData.append('rating', designerForm.rating || '5.0');
    formData.append('experience_years', designerForm.experience_years || '0');
    formData.append('completed_projects', designerForm.completed_projects || '0');
    formData.append('is_active', designerForm.is_active);

    if (editingDesigner) {
      formData.append('existing_portfolio', JSON.stringify(existingDesignerImages));
    }

    if (designerForm.portfolio_images && designerForm.portfolio_images.length > 0) {
      designerForm.portfolio_images.forEach(img => {
        formData.append('portfolio_images', img);
      });
    }

    const config = {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'multipart/form-data'
      }
    };

    const url = editingDesigner
      ? `http://localhost:5000/api/admin/designers/${editingDesigner.id}`
      : 'http://localhost:5000/api/admin/designers';

    try {
      if (editingDesigner) {
        await axios.put(url, formData, config);
        showMsg('Designer updated successfully!');
      } else {
        await axios.post(url, formData, config);
        showMsg('Designer added successfully!');
      }
      fetchDesigners();
      closeDesignerModal();
    } catch (err) {
      showMsg('Error saving designer: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handleEditDesigner = (designer) => {
    setEditingDesigner(designer);
    setDesignerForm({
      name: designer.name || '',
      email: designer.email || '',
      password: '',
      phone: designer.phone || '',
      specialization: designer.specialization || '',
      style_tags: designer.style_tags || '',
      min_budget: designer.min_budget || '',
      max_budget: designer.max_budget || '',
      rating: designer.rating || '5.0',
      experience_years: designer.experience_years || '',
      completed_projects: designer.completed_projects || '',
      is_active: designer.is_active === 1,
      portfolio_images: []
    });

    let existing = [];
    if (designer.portfolio_images) {
      try {
        existing = JSON.parse(designer.portfolio_images) || [];
      } catch (e) {}
    }
    setExistingDesignerImages(existing);
    setDesignerImagePreviews([]);
    setShowDesignerModal(true);
  };

  const handleDeleteDesigner = async (id) => {
    const token = localStorage.getItem('token');
    try {
      await axios.delete(`http://localhost:5000/api/admin/designers/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchDesigners();
      showMsg('Designer deleted successfully');
    } catch (err) {
      showMsg('Failed to delete designer', 'error');
    }
    setConfirmAction(null);
  };

  const closeDesignerModal = () => {
    setShowDesignerModal(false);
    setEditingDesigner(null);
    setDesignerForm({
      name: '',
      email: '',
      password: '',
      phone: '',
      specialization: '',
      style_tags: '',
      min_budget: '',
      max_budget: '',
      rating: '5.0',
      experience_years: '',
      completed_projects: '',
      is_active: true,
      portfolio_images: []
    });
    setDesignerImagePreviews([]);
    setExistingDesignerImages([]);
  };

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    const user = userStr ? JSON.parse(userStr) : null;
    if (!token || !user || user.role !== 'admin') {
      navigate('/login');
    } else {
      fetchProjects();
      fetchCategories();
      fetchStats();
      fetchMeetings();
      fetchLeads();
    }
  }, [navigate]);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      fetchStats();
      fetchMeetings();
      fetchLeads();
    }
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'leads') fetchLeads();
    if (activeTab === 'quiz') fetchQuizSubmissions();
    if (activeTab === 'pricing') {
      fetchRoomPrices();
      fetchMultipliers();
    }
    if (activeTab === 'materials') fetchMaterials();
    if (activeTab === 'meetings') fetchMeetings();
    if (activeTab === 'tasks') {
      fetchTasks();
      fetchDesigners();
      fetchUsers();
    }
    if (activeTab === 'designers') fetchDesigners();
    if (activeTab === 'payments') {
      fetchPayments();
      fetchStats();
    }
    if (activeTab === 'reviews') {
      fetchReviewsData();
      fetchDesignersList();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'reviews') {
      fetchReviewsData();
    }
  }, [
    reviewsFilters.rating.join(','),
    reviewsFilters.designer,
    reviewsFilters.startDate,
    reviewsFilters.endDate,
    reviewsFilters.search,
    reviewsFilters.status,
    reviewsPage,
    activeTab
  ]);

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

  const fetchReviewsData = async () => {
    setLoadingReviews(true);
    try {
      const token = localStorage.getItem('token');
      const ratingParam = reviewsFilters.rating.length > 0 ? reviewsFilters.rating.join(',') : '';
      const res = await axios.get('http://localhost:5000/api/admin/reviews', {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          rating: ratingParam,
          designer: reviewsFilters.designer,
          startDate: reviewsFilters.startDate,
          endDate: reviewsFilters.endDate,
          search: reviewsFilters.search,
          status: reviewsFilters.status,
          page: reviewsPage,
          limit: 10
        }
      });
      if (res.data.success) {
        setReviews(res.data.reviews);
        setReviewsStats(res.data.stats);
        setReviewsTotalPages(res.data.totalPages);
        setReviewsAnalytics(res.data.analytics);
      }
    } catch (err) {
      showMsg('Error fetching reviews: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setLoadingReviews(false);
    }
  };

  const fetchDesignersList = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/designers/list');
      setDesignersList(res.data);
    } catch (err) {
      console.error('Error fetching designers list:', err);
    }
  };

  const handleApproveReview = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(`http://localhost:5000/api/admin/reviews/${id}/status`,
        { status: 'published' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        showMsg('Review approved successfully');
        fetchReviewsData();
      }
    } catch (err) {
      showMsg('Failed to approve review: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handleRejectReview = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(`http://localhost:5000/api/admin/reviews/${id}/status`,
        { status: 'hidden' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        showMsg('Review rejected (hidden)');
        fetchReviewsData();
      }
    } catch (err) {
      showMsg('Failed to reject review: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handleHideReview = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(`http://localhost:5000/api/admin/reviews/${id}/status`,
        { status: 'hidden' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        showMsg('Review hidden successfully');
        fetchReviewsData();
      }
    } catch (err) {
      showMsg('Failed to hide review: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handleDeleteReview = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.delete(`http://localhost:5000/api/admin/reviews/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        showMsg('Review deleted successfully');
        fetchReviewsData();
      }
    } catch (err) {
      showMsg('Failed to delete review: ' + (err.response?.data?.error || err.message), 'error');
    }
    setConfirmAction(null);
  };

  const displayReviewStars = (ratingScore) => {
    const num = parseFloat(ratingScore);
    const stars = [];
    const full = Math.floor(num);
    const half = num % 1 >= 0.5;
    for (let i = 1; i <= 5; i++) {
      if (i <= full) {
        stars.push(<FaStar key={i} className="text-amber-500 w-4 h-4 fill-current" />);
      } else if (i === full + 1 && half) {
        stars.push(<FaStarHalfAlt key={i} className="text-amber-500 w-4 h-4 fill-current animate-pulse" />);
      } else {
        stars.push(<FaRegStar key={i} className="text-gray-200 w-4 h-4 fill-current" />);
      }
    }
    return <div className="flex items-center gap-0.5">{stars}</div>;
  };

  const fetchProjects = async () => {
    const res = await axios.get('http://localhost:5000/api/projects');
    setProjects(res.data);
  };

  const fetchCategories = async () => {
    const res = await axios.get('http://localhost:5000/api/categories');
    setCategories(res.data);
  };

  const fetchStats = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/admin/stats', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setStats(res.data);
  };

  const fetchUsers = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/users', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setUsers(res.data);
  };

  const fetchLeads = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/leads', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setLeads(res.data);
  };

  const fetchQuizSubmissions = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/quiz/submissions', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setQuizSubmissions(res.data);
  };

  const fetchRoomPrices = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/settings/room-pricing', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setRoomPrices(res.data);
    const editState = {};
    res.data.forEach(p => editState[p.room_type] = p.price_per_room);
    setEditingPrice(editState);
  };

  const fetchMultipliers = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/settings/multipliers', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setMultipliers(res.data);
    const editState = {};
    res.data.forEach(m => {
      editState[m.level] = { multiplier: m.multiplier, label: m.label };
    });
    setEditingMult(editState);
  };

  const fetchMaterials = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/admin/materials', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setMaterials(res.data);
  };

  const fetchMeetings = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/admin/meetings', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setMeetings(res.data);
  };

  const fetchTasks = async () => {
    const token = localStorage.getItem('token');
    const res = await axios.get('http://localhost:5000/api/admin/tasks', {
      headers: { Authorization: `Bearer ${token}` }
    });
    setTasks(res.data);
  };

  const fetchPayments = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get('http://localhost:5000/api/admin/payments', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        setPayments(res.data.payments);
      }
    } catch(err) {
      console.error('Error fetching admin payments:', err);
    }
  };

  // --- Report Generation Handler ---
  // Calls the backend PDF report endpoint and triggers a browser download.
  // If reportDateRange has both dates set, the report is scoped to that
  // period (revenue + leads); otherwise it covers all-time data.
  const generateReport = async () => {
    setGeneratingReport(true);
    const token = localStorage.getItem('token');
    try {
      const params = {};
      if (reportDateRange.startDate && reportDateRange.endDate) {
        params.startDate = reportDateRange.startDate;
        params.endDate = reportDateRange.endDate;
      }
      const res = await axios.get('http://localhost:5000/api/admin/reports/generate', {
        headers: { Authorization: `Bearer ${token}` },
        params,
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `DecorLK_Admin_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showMsg('Report generated successfully!');
      setShowReportModal(false);
    } catch (err) {
      showMsg('Failed to generate report', 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleTaskSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    try {
      if (editingTask) {
        await axios.put(`http://localhost:5000/api/admin/tasks/${editingTask.id}`, {
          ...taskForm,
          status: editingTask.status
        }, config);
        showMsg('Task updated!');
      } else {
        await axios.post('http://localhost:5000/api/admin/tasks', taskForm, config);
        showMsg('Task created!');
      }
      fetchTasks();
      closeTaskModal();
    } catch (err) {
      showMsg('Error: ' + (err.response?.data?.error || err.response?.data?.message || err.message), 'error');
    }
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || '',
      designer_id: task.designer_id || '',
      user_id: task.user_id || '',
      deadline: task.deadline ? task.deadline.split('T')[0] : '',
      priority: task.priority || 'medium'
    });
    setShowTaskModal(true);
  };

  const handleDeleteTask = async (id) => {
    const token = localStorage.getItem('token');
    await axios.delete(`http://localhost:5000/api/admin/tasks/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchTasks();
    showMsg('Task deleted');
    setConfirmAction(null);
  };

  const updateTaskStatus = async (id, status) => {
    const token = localStorage.getItem('token');
    await axios.put(`http://localhost:5000/api/admin/tasks/${id}/status`, { status }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchTasks();
    showMsg('Status updated');
  };

  const updateMeetingStatus = async (id, status) => {
    const token = localStorage.getItem('token');
    try {
      await axios.put(`http://localhost:5000/api/admin/meetings/${id}/status`, { status }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchMeetings();
      fetchStats();
      showMsg('Meeting status updated');
    } catch (err) {
      showMsg('Failed to update meeting status', 'error');
    }
  };

  const getRevenueChartData = () =>
    (stats.monthlyRevenue || []).map((r) => ({
      month: r.month,
      revenue: Number(r.revenue || 0)
    }));

  const getUserGrowthChartData = () => stats.userGrowth || [];

  const getTasksChartData = () => {
    const statusLabels = { pending: 'Pending', in_progress: 'In Progress', completed: 'Completed' };
    const fills = { pending: '#F59E0B', in_progress: '#3B82F6', completed: '#10B981' };
    return (stats.tasksByStatus || []).map((t) => ({
      name: statusLabels[t.status] || t.status,
      count: Number(t.count),
      fill: fills[t.status] || '#FF8C42'
    }));
  };

  const getLeadsChartData = () => {
    const statusLabels = { new: 'New', contacted: 'Contacted', closed: 'Closed', converted: 'Converted' };
    return (stats.leadsByStatus || []).map((l, i) => ({
      name: statusLabels[l.status] || l.status,
      count: Number(l.count),
      fill: CHART_COLORS[i % CHART_COLORS.length]
    }));
  };

  const getMeetingsStatusChartData = () => {
    const statusLabels = { pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled' };
    const fills = { pending: '#F59E0B', confirmed: '#10B981', completed: '#3B82F6', cancelled: '#9CA3AF' };
    return (stats.meetingsByStatus || []).map((m) => ({
      name: statusLabels[m.status] || m.status,
      value: Number(m.count),
      fill: fills[m.status] || '#FF8C42'
    }));
  };

  const adminCalendarEvents = meetings.map((m) => {
    const dateOnly = toDateOnly(m.meeting_date);
    const time = toTimeShort(m.meeting_time);
    return {
      id: String(m.id),
      title: `${time} · ${m.first_name || ''} ${m.last_name || ''}`.trim(),
      start: dateOnly,
      allDay: true,
      backgroundColor: getMeetingStatusColor(m.status),
      borderColor: getMeetingStatusColor(m.status),
      textColor: '#ffffff',
      extendedProps: { meeting: m }
    };
  });

  const closeTaskModal = () => {
    setShowTaskModal(false);
    setEditingTask(null);
    setTaskForm({ title: '', description: '', designer_id: '', user_id: '', deadline: '', priority: 'medium' });
  };

  const handleMaterialImageChange = (e) => {
    const file = e.target.files[0];
    setMaterialForm({ ...materialForm, image: file });
    if (file) setMaterialImagePreview(URL.createObjectURL(file));
  };

  const handleMaterialSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('name', materialForm.name);
    formData.append('category', materialForm.category);
    formData.append('unit', materialForm.unit);
    formData.append('price_per_unit', materialForm.price_per_unit);
    formData.append('description', materialForm.description);
    if (materialForm.image) formData.append('image', materialForm.image);

    const url = editingMaterial
      ? `http://localhost:5000/api/admin/materials/${editingMaterial.id}`
      : 'http://localhost:5000/api/admin/materials';

    try {
      if (editingMaterial) {
        await axios.put(url, formData, { headers: { Authorization: `Bearer ${token}` } });
        showMsg('Material updated!');
      } else {
        await axios.post(url, formData, { headers: { Authorization: `Bearer ${token}` } });
        showMsg('Material added!');
      }
      fetchMaterials();
      closeMaterialModal();
    } catch (err) {
      showMsg('Error saving material: ' + (err.response?.data?.message || err.message), 'error');
    }
  };

  const handleEditMaterial = (mat) => {
    setEditingMaterial(mat);
    setMaterialForm({
      name: mat.name,
      category: mat.category,
      unit: mat.unit,
      price_per_unit: mat.price_per_unit,
      description: mat.description || '',
      image: null
    });
    setMaterialImagePreview(mat.image_url ? `http://localhost:5000${mat.image_url}` : '');
    setShowMaterialModal(true);
  };

  const handleDeleteMaterial = async (id) => {
    const token = localStorage.getItem('token');
    await axios.delete(`http://localhost:5000/api/admin/materials/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchMaterials();
    showMsg('Material deleted');
    setConfirmAction(null);
  };

  const closeMaterialModal = () => {
    setShowMaterialModal(false);
    setEditingMaterial(null);
    setMaterialForm({ name: '', category: 'flooring', unit: 'sqft', price_per_unit: '', description: '', image: null });
    setMaterialImagePreview('');
  };

  const updatePrice = async (roomType) => {
    const token = localStorage.getItem('token');
    try {
      await axios.put(`http://localhost:5000/api/settings/room-pricing/${roomType}`,
        { price_per_room: editingPrice[roomType] },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showMsg('Price updated!');
      fetchRoomPrices();
    } catch {
      showMsg('Update failed', 'error');
    }
  };

  const updateMultiplier = async (level) => {
    const token = localStorage.getItem('token');
    try {
      await axios.put(`http://localhost:5000/api/settings/multipliers/${level}`,
        editingMult[level],
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showMsg('Multiplier updated!');
      fetchMultipliers();
    } catch {
      showMsg('Update failed', 'error');
    }
  };

  const updateLeadStatus = async (id, status) => {
    const token = localStorage.getItem('token');
    await axios.put(`http://localhost:5000/api/leads/${id}`, { status }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchLeads();
    fetchStats();
  };

  const updateQuizStatus = async (id, status) => {
    const token = localStorage.getItem('token');
    await axios.put(`http://localhost:5000/api/quiz/submissions/${id}`, { status }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchQuizSubmissions();
  };

  const deleteLead = async (id) => {
    const token = localStorage.getItem('token');
    await axios.delete(`http://localhost:5000/api/leads/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchLeads();
    fetchStats();
    showMsg('Lead deleted');
    setConfirmAction(null);
  };

  const deleteQuizSubmission = async (id) => {
    const token = localStorage.getItem('token');
    await axios.delete(`http://localhost:5000/api/quiz/submissions/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchQuizSubmissions();
    showMsg('Submission deleted');
    setConfirmAction(null);
  };

  const handleCatImageUpload = async (id) => {
    if (!catImage) {
      showMsg('Select an image first', 'error');
      return;
    }
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('image', catImage);

    try {
      await axios.put(`http://localhost:5000/api/categories/${id}`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCatImage(null);
      setEditingCat(null);
      fetchCategories();
      showMsg('Image uploaded successfully');
    } catch {
      showMsg('Upload failed', 'error');
    }
  };

  const filteredProjects = projects.filter(p => {
    const matchesSearch = p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.designer?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === '' ||
      (p.category_name && p.category_name.includes(categories.find(c => c.id == filterCategory)?.name));
    return matchesSearch && matchesCategory;
  });

  const filteredMaterials = materials.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(materialSearch.toLowerCase());
    const matchesCat = materialFilterCat === 'all' || m.category === materialFilterCat;
    return matchesSearch && matchesCat;
  });

  const filteredTasks = tasks.filter(t => {
    return taskFilterStatus === 'all' || t.status === taskFilterStatus;
  });

  const indexOfLastProject = currentPage * projectsPerPage;
  const indexOfFirstProject = indexOfLastProject - projectsPerPage;
  const currentProjects = filteredProjects.slice(indexOfFirstProject, indexOfLastProject);
  const totalPages = Math.ceil(filteredProjects.length / projectsPerPage);

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 6) {
      showMsg('Maximum 6 images only', 'error');
      return;
    }
    setForm({ ...form, images: files });
    const previews = files.map(file => URL.createObjectURL(file));
    setImagePreviews(previews);
  };

  const handleEdit = async (project) => {
    setEditId(project.id);
    const res = await axios.get(`http://localhost:5000/api/projects/${project.id}`);
    const projectData = res.data;

    setForm({
      title: projectData.title,
      category_ids: projectData.categories ? projectData.categories.map(c => c.id.toString()) : [],
      style: projectData.style,
      designer: projectData.designer,
      budget: projectData.budget,
      description: projectData.description,
      images: []
    });

    setExistingImages(projectData.images);
    setImagePreviews([]);
    window.scrollTo(0, 0);
  };

  const deleteExistingImage = async (imageId) => {
    const token = localStorage.getItem('token');
    await axios.delete(`http://localhost:5000/api/project-images/${imageId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    setExistingImages(existingImages.filter(img => img.id !== imageId));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const formData = new FormData();

    Object.keys(form).forEach(key => {
      if (key === 'images') {
        form.images.forEach(img => formData.append('images', img));
      } else if (key === 'category_ids') {
        formData.append('category_ids', JSON.stringify(form.category_ids));
      } else {
        formData.append(key, form[key]);
      }
    });

    const config = { headers: { Authorization: `Bearer ${token}` } };

    try {
      if (editId) {
        await axios.put(`http://localhost:5000/api/projects/${editId}`, formData, config);
        showMsg('Project updated');
      } else {
        await axios.post('http://localhost:5000/api/projects', formData, config);
        showMsg('Project added');
      }
      resetForm();
      fetchProjects();
      fetchStats();
    } catch (err) {
      showMsg('Error: ' + err.response?.data?.message, 'error');
    }
  };

  const resetForm = () => {
    setForm({ title: '', category_ids: [], style: '', designer: '', budget: '', description: '', images: [] });
    setImagePreviews([]);
    setExistingImages([]);
    setEditId(null);
  };

  const handleDelete = async (id) => {
    const token = localStorage.getItem('token');
    await axios.delete(`http://localhost:5000/api/projects/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchProjects();
    fetchStats();
    showMsg('Project deleted');
    setConfirmAction(null);
  };

  const handleDeleteUser = async (id) => {
    const token = localStorage.getItem('token');
    await axios.delete(`http://localhost:5000/api/users/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    fetchUsers();
    fetchStats();
    showMsg('User deleted');
    setConfirmAction(null);
  };

  return (
    <div>
      {successMsg && (
        <div className="bg-green-100 border-green-400 text-green-700 px-4 py-3 rounded-xl mb-4">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-red-100 border-red-400 text-red-700 px-4 py-3 rounded-xl mb-4">
          {errorMsg}
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl max-w-sm w-full">
            <h3 className="text-lg font-bold mb-4">Are you sure?</h3>
            <p className="text-gray-600 mb-6">{confirmAction.message}</p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 bg-gray-200 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={confirmAction.action}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPORT GENERATION MODAL */}
      {showReportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <FiFileText className="text-orange-500" /> Generate Business Report
              </h2>
              <button onClick={() => setShowReportModal(false)} className="text-gray-400 hover:text-gray-600">
                <FiX size={22} />
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              Optionally pick a date range to scope revenue &amp; leads data. Leave blank for an all-time report.
            </p>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Start Date</label>
                <input
                  type="date"
                  value={reportDateRange.startDate}
                  onChange={e => setReportDateRange({ ...reportDateRange, startDate: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">End Date</label>
                <input
                  type="date"
                  value={reportDateRange.endDate}
                  onChange={e => setReportDateRange({ ...reportDateRange, endDate: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setReportDateRange({ startDate: '', endDate: '' })}
                className="px-4 py-2 border rounded-lg text-sm font-semibold hover:bg-gray-50"
              >
                Clear Dates
              </button>
              <button
                onClick={generateReport}
                disabled={generatingReport}
                className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 font-bold flex items-center gap-2 disabled:opacity-50"
              >
                <FiDownload />
                {generatingReport ? 'Generating...' : 'Download PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4 mb-8">
        <div onClick={() => setActiveTab('projects')} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-150 cursor-pointer hover:shadow-md transition">
          <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">Projects</p>
          <p className="text-3xl font-black text-gray-900 mt-1">{stats.totalProjects}</p>
          {stats.thisMonthProjects > 0 && (
            <p className="text-[10px] text-emerald-600 font-bold mt-1">+{stats.thisMonthProjects} this month</p>
          )}
        </div>
        <div onClick={() => setActiveTab('users')} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-150 cursor-pointer hover:shadow-md transition">
          <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">Users</p>
          <p className="text-3xl font-black text-gray-900 mt-1">{stats.totalUsers}</p>
        </div>
        <div onClick={() => setActiveTab('designers')} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-150 cursor-pointer hover:shadow-md transition">
          <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">Designers</p>
          <p className="text-3xl font-black text-gray-900 mt-1">{stats.totalDesigners}</p>
        </div>
        <div onClick={() => setActiveTab('leads')} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-150 cursor-pointer hover:shadow-md transition">
          <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">Leads</p>
          <p className="text-3xl font-black text-gray-900 mt-1">{stats.totalLeads}</p>
        </div>
        <div onClick={() => setActiveTab('materials')} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-150 cursor-pointer hover:shadow-md transition">
          <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">Materials</p>
          <p className="text-3xl font-black text-gray-900 mt-1">{stats.totalMaterials}</p>
        </div>
        <div onClick={() => setActiveTab('meetings')} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-150 cursor-pointer hover:shadow-md transition">
          <p className="text-gray-500 text-xs font-bold uppercase tracking-wider flex items-center gap-1"><FiCalendar /> Meetings</p>
          <p className="text-3xl font-black text-gray-900 mt-1">{stats.totalMeetings}</p>
          {stats.pendingMeetings > 0 && (
            <p className="text-[10px] text-amber-600 font-bold mt-1">{stats.pendingMeetings} pending</p>
          )}
        </div>
        <div onClick={() => setActiveTab('tasks')} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-150 cursor-pointer hover:shadow-md transition">
          <p className="text-gray-500 text-xs font-bold uppercase tracking-wider flex items-center gap-1"><FiCheckSquare /> Tasks</p>
          <p className="text-3xl font-black text-gray-900 mt-1">{stats.totalTasks}</p>
        </div>
        <div onClick={() => setActiveTab('payments')} className="bg-emerald-50 p-5 rounded-2xl shadow-sm border border-emerald-200 cursor-pointer hover:shadow-md transition">
          <p className="text-emerald-700 text-xs font-bold uppercase tracking-wider flex items-center gap-1"><FiDollarSign /> Revenue</p>
          <p className="text-2xl font-black text-emerald-800 mt-1">LKR {Number(stats.totalRevenue).toLocaleString()}</p>
        </div>
      </div>

      {activeTab === 'dashboard' && (
        <div className="space-y-8">
          <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-orange-950 p-8 rounded-3xl text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
             
              <p className="text-xs font-semibold text-gray-300 mt-1">Manage users, portfolio projects, interior designers, materials, and consultation scheduling.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setActiveTab('projects')}
                className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-md"
              >
                + Add Project
              </button>
              <button
                onClick={() => setActiveTab('designers')}
                className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition border border-white/20"
              >
                + Add Designer
              </button>
              <button
                onClick={() => setActiveTab('tasks')}
                className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition border border-white/20"
              >
                + Create Task
              </button>
              <button
                onClick={() => setShowReportModal(true)}
                className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition border border-white/20 flex items-center gap-2"
              >
                <FiFileText /> Generate Report
              </button>
            </div>
          </div>

          {/* Analytics Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue Trend */}
            <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2">
                <FiTrendingUp className="text-[#FF8C42]" /> Monthly Revenue
              </h3>
              {getRevenueChartData().length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={getRevenueChartData()} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#FF8C42" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#FF8C42" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis dataKey="month" tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" />
                      <YAxis tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                      <Tooltip formatter={(v) => [`LKR ${Number(v).toLocaleString()}`, 'Revenue']} />
                      <Area type="monotone" dataKey="revenue" stroke="#FF8C42" strokeWidth={2} fill="url(#revenueGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-gray-400 text-xs font-bold border-2 border-dashed border-gray-100 rounded-2xl">
                  No payment data yet
                </div>
              )}
            </div>

            {/* User Growth */}
            <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2">
                <FiUsers className="text-[#FF8C42]" /> User Growth
              </h3>
              {getUserGrowthChartData().length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={getUserGrowthChartData()} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis dataKey="month" tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" />
                      <Tooltip />
                      <Line type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2} dot={{ fill: '#3B82F6', r: 4 }} name="Total Users" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-gray-400 text-xs font-bold border-2 border-dashed border-gray-100 rounded-2xl">
                  No user registration data yet
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Task Status Chart */}
            <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2">
                <FiCheckSquare className="text-[#FF8C42]" /> Tasks Overview
              </h3>
              {getTasksChartData().length > 0 ? (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getTasksChartData()} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis dataKey="name" tick={{ fontSize: 9, fontWeight: 'bold' }} stroke="#9CA3AF" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" />
                      <Tooltip />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {getTasksChartData().map((entry, index) => (
                          <Cell key={`task-${index}`} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-52 flex items-center justify-center text-gray-400 text-xs font-bold">No tasks yet</div>
              )}
            </div>

            {/* Leads Pipeline */}
            <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2">
                <FiTrendingUp className="text-[#FF8C42]" /> Leads Pipeline
              </h3>
              {getLeadsChartData().length > 0 ? (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={getLeadsChartData()} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis dataKey="name" tick={{ fontSize: 9, fontWeight: 'bold' }} stroke="#9CA3AF" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" />
                      <Tooltip />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {getLeadsChartData().map((entry, index) => (
                          <Cell key={`lead-${index}`} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-52 flex items-center justify-center text-gray-400 text-xs font-bold">No leads yet</div>
              )}
            </div>

            {/* Meetings Status Pie */}
            <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm space-y-4">
              <h3 className="font-extrabold text-gray-900 text-base flex items-center gap-2">
                <FiPieChart className="text-[#FF8C42]" /> Consultations
              </h3>
              {getMeetingsStatusChartData().length > 0 ? (
                <div className="h-52 flex flex-col">
                  <ResponsiveContainer width="100%" height="80%">
                    <PieChart>
                      <Pie
                        data={getMeetingsStatusChartData()}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={70}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {getMeetingsStatusChartData().map((entry, index) => (
                          <Cell key={`meet-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex justify-center gap-3 flex-wrap text-[10px] font-bold">
                    {getMeetingsStatusChartData().map((entry) => (
                      <div key={entry.name} className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.fill }}></span>
                        <span className="text-gray-500">{entry.name} ({entry.value})</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-52 flex items-center justify-center text-gray-400 text-xs font-bold">No meetings yet</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Recent Consultations */}
            <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-extrabold text-gray-900 text-base">Recent Consultations</h3>
                <button onClick={() => setActiveTab('meetings')} className="text-xs font-bold text-orange-600 hover:underline">
                  View All ({stats.totalMeetings}) →
                </button>
              </div>
              {meetings.slice(0, 4).length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center font-semibold">No recent consultation bookings.</p>
              ) : (
                <div className="space-y-3">
                  {meetings.slice(0, 4).map(m => (
                    <div key={m.id} className="p-3.5 border border-gray-100 rounded-2xl flex justify-between items-center bg-gray-50/50">
                      <div>
                        <p className="font-bold text-gray-900 text-xs">{m.first_name} {m.last_name}</p>
                        <p className="text-[11px] text-gray-500 font-semibold">Designer: {m.designer_name || 'Assigned Designer'}</p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        m.status === 'confirmed' ? 'bg-green-50 text-green-700 border-green-200' :
                        m.status === 'completed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                        'bg-yellow-50 text-yellow-700 border-yellow-200'
                      }`}>
                        {m.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Contact Leads */}
            <div className="bg-white p-6 rounded-3xl border border-gray-150 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-extrabold text-gray-900 text-base">Recent Inquiries & Leads</h3>
                <button onClick={() => setActiveTab('leads')} className="text-xs font-bold text-orange-600 hover:underline">
                  View All ({stats.totalLeads}) →
                </button>
              </div>
              {leads.slice(0, 4).length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center font-semibold">No recent client inquiries.</p>
              ) : (
                <div className="space-y-3">
                  {leads.slice(0, 4).map(l => (
                    <div key={l.id} className="p-3.5 border border-gray-100 rounded-2xl flex justify-between items-center bg-gray-50/50">
                      <div>
                        <p className="font-bold text-gray-900 text-xs">{l.name}</p>
                        <p className="text-[11px] text-gray-500 font-semibold truncate max-w-[200px]">{l.subject || l.message}</p>
                      </div>
                      <span className="text-[10px] text-gray-400 font-bold">{new Date(l.created_at).toLocaleDateString('en-GB')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'meetings' && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border-gray-200">
          <div className="flex flex-col md:flex-row justify-between gap-4 items-start md:items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold">Meetings Calendar</h2>
              <p className="text-gray-600">All scheduled meetings with designers — click to view details</p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-extrabold">
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-500"></span> Pending</div>
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500"></span> Confirmed</div>
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-blue-500"></span> Completed</div>
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-gray-400"></span> Cancelled</div>
            </div>
          </div>
          <div className="designer-calendar p-2">
            <FullCalendar
              plugins={[dayGridPlugin]}
              initialView="dayGridMonth"
              height="auto"
              headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth' }}
              events={adminCalendarEvents}
              dayMaxEvents={3}
              eventDidMount={(info) => {
                const m = info.event.extendedProps.meeting;
                info.el.title = `Client: ${m.first_name} ${m.last_name}\nDesigner: ${m.designer_name}\nStatus: ${m.status}\nTime: ${toTimeShort(m.meeting_time)}`;
              }}
            />
          </div>

          {/* Meetings List Table */}
          <div className="mt-10">
            <h3 className="text-xl font-bold mb-4 text-gray-900">Scheduled Meetings List</h3>
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-gray-50 border-b border-gray-250">
                  <tr>
                    <th className="p-4 font-bold text-gray-700">ID</th>
                    <th className="p-4 font-bold text-gray-700">Client Name & Email</th>
                    <th className="p-4 font-bold text-gray-700">Designer</th>
                    <th className="p-4 font-bold text-gray-700">Type</th>
                    <th className="p-4 font-bold text-gray-700">Date & Time</th>
                    <th className="p-4 font-bold text-gray-700">Location</th>
                    <th className="p-4 font-bold text-gray-700">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-150">
                  {meetings.map(m => (
                    <tr key={m.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="p-4 font-bold text-gray-500">#{m.id}</td>
                      <td className="p-4">
                        <div className="font-bold text-gray-900">{m.first_name} {m.last_name}</div>
                        <div className="text-xs text-gray-500 font-semibold">{m.user_email}</div>
                      </td>
                      <td className="p-4 font-semibold text-gray-800">{m.designer_name}</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${
                          m.meeting_type === 'online' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-orange-50 text-orange-700 border border-orange-200'
                        }`}>
                          {m.meeting_type === 'online' ? '💻 Online' : '🏢 In-Person'}
                        </span>
                      </td>
                      <td className="p-4 font-semibold text-gray-800">
                        <div>{new Date(toDateOnly(m.meeting_date)).toLocaleDateString('en-GB')}</div>
                        <div className="text-xs text-gray-500">{toTimeShort(m.meeting_time)}</div>
                      </td>
                      <td className="p-4 text-gray-600 max-w-[150px] truncate" title={m.location}>
                        {m.location || 'Online Zoom Link'}
                      </td>
                      <td className="p-4">
                        <span className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-block ${
                          m.status === 'confirmed' ? 'bg-green-50 text-green-700 border-green-200' :
                          m.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' :
                          m.status === 'completed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          'bg-yellow-50 text-yellow-700 border-yellow-200'
                        }`}>
                          {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          {meetings.length === 0 && (
            <div className="p-8 text-center text-gray-500">No meetings scheduled yet</div>
          )}
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center pb-4 border-b border-gray-150 gap-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <FiDollarSign className="text-emerald-600" /> Online Payments & Financial Ledger
              </h2>
              <p className="text-xs text-gray-500 font-semibold mt-1">Real-time record of all online payments made by clients for designer consultations & services</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowReportModal(true)}
                className="bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition flex items-center gap-2"
              >
                <FiFileText /> Generate Report
              </button>
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-5 py-2.5 rounded-2xl text-left md:text-right">
                <span className="text-[11px] font-bold uppercase block text-emerald-600 tracking-wider">Total System Revenue</span>
                <span className="text-2xl font-black">LKR {Number(stats.totalRevenue).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {getRevenueChartData().length > 0 && (
            <div className="bg-gray-50 p-6 rounded-2xl border border-gray-150">
              <h3 className="font-extrabold text-gray-900 text-sm mb-4 flex items-center gap-2">
                <FiTrendingUp className="text-emerald-600" /> Revenue Trend
              </h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={getRevenueChartData()} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" />
                    <YAxis tick={{ fontSize: 10, fontWeight: 'bold' }} stroke="#9CA3AF" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v) => [`LKR ${Number(v).toLocaleString()}`, 'Revenue']} />
                    <Bar dataKey="revenue" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-4 font-bold text-gray-700">Transaction ID</th>
                  <th className="p-4 font-bold text-gray-700">Client Info</th>
                  <th className="p-4 font-bold text-gray-700">Hired Designer</th>
                  <th className="p-4 font-bold text-gray-700">Amount</th>
                  <th className="p-4 font-bold text-gray-700">Payment Type</th>
                  <th className="p-4 font-bold text-gray-700">Payment Date</th>
                  <th className="p-4 font-bold text-gray-700">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-150 font-semibold">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-gray-400 font-bold">
                      No online payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map(p => (
                    <tr key={p.id} className="hover:bg-gray-50/50 transition">
                      <td className="p-4 font-bold text-gray-500">#PAY-{p.id}</td>
                      <td className="p-4">
                        <div className="font-bold text-gray-900">{p.user_name || 'Client'}</div>
                        <div className="text-xs text-gray-500">{p.user_email} • {p.user_phone || 'N/A'}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-gray-800">{p.designer_name}</div>
                        <div className="text-xs text-orange-600">{p.designer_specialization || 'Designer'}</div>
                      </td>
                      <td className="p-4 font-black text-emerald-700 text-base">
                        LKR {Number(p.amount).toLocaleString()}
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          p.payment_type === 'remaining'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-orange-50 text-orange-700 border-orange-205'
                        }`}>
                          {p.payment_type === 'remaining' ? 'Project Cost' : 'Consultation Fee'}
                        </span>
                      </td>
                      <td className="p-4 text-gray-600 text-xs">
                        {new Date(p.created_at).toLocaleDateString('en-GB', { dateStyle: 'medium' })} {new Date(p.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="p-4">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                          {p.status || 'success'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div>
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold">Task Management</h2>
              <p className="text-gray-600">Assign and track team tasks</p>
            </div>
            <button
              onClick={() => setShowTaskModal(true)}
              className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 flex items-center gap-2"
            >
              <FiCheckSquare /> + New Task
            </button>
          </div>

          

          <div className="bg-white rounded-2xl shadow-sm border-gray-200 overflow-hidden">
            <table className="w-full text-gray-900">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-4 text-left font-semibold">Title</th>
                  <th className="p-4 text-left font-semibold">Assigned Designer / Client</th>
                  <th className="p-4 text-left font-semibold">Deadline</th>
                  <th className="p-4 text-left font-semibold">Priority</th>
                  
                  <th className="p-4 text-left font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.length === 0 ? (
                  <tr><td colSpan="6" className="p-8 text-center text-gray-500">No tasks found</td></tr>
                ) : filteredTasks.map(task => (
                  <tr key={task.id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="p-4">
                      <p className="font-bold">{task.title}</p>
                      <p className="text-sm text-gray-600">{task.description}</p>
                    </td>
                    <td className="p-4 text-gray-600">
                      <div className="font-bold text-gray-900">{task.designer_name}</div>
                      <div className="text-xs text-gray-500">Client: {task.user_name || 'None'}</div>
                    </td>
                    <td className="p-4 text-gray-600">
                      {task.deadline ? new Date(task.deadline).toLocaleDateString('en-GB') : '-'}
                    </td>
                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${task.priority === 'high' ? 'bg-red-100 text-red-700' :
                          task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                            'bg-blue-100 text-blue-700'
                        }`}>
                        {task.priority}
                      </span>
                    </td>
                    
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button onClick={() => handleEditTask(task)} className="bg-blue-500 text-white px-3 py-2 rounded hover:bg-blue-600 text-sm">Edit</button>
                        <button onClick={() => setConfirmAction({ message: 'Delete this task?', action: () => handleDeleteTask(task.id) })} className="bg-red-500 text-white p-2 rounded hover:bg-red-600"><FiTrash2 /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {showTaskModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white rounded-2xl p-6 w-full max-w-md">
                <h2 className="text-xl font-bold mb-4">{editingTask ? 'Edit Task' : 'New Task'}</h2>
                <form onSubmit={handleTaskSubmit} className="space-y-4">
                  <input type="text" placeholder="Task Title" value={taskForm.title}
                    onChange={e => setTaskForm({ ...taskForm, title: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" required />
                  <textarea placeholder="Description" value={taskForm.description}
                    onChange={e => setTaskForm({ ...taskForm, description: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500 h-20" />
                  
                  <select value={taskForm.designer_id} onChange={e => setTaskForm({ ...taskForm, designer_id: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" required>
                    <option value="">Assign to Designer *</option>
                    {designers.map(d => (
                      <option key={d.id} value={d.id}>{d.name} ({d.specialization || 'Designer'})</option>
                    ))}
                  </select>

                  <select value={taskForm.user_id} onChange={e => setTaskForm({ ...taskForm, user_id: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500">
                    <option value="">Select Client/User (Optional)</option>
                    {users.filter(u => u.role === 'user').map(u => (
                      <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>
                    ))}
                  </select>

                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Deadline *</label>
                    <input type="date" value={taskForm.deadline}
                      onChange={e => setTaskForm({ ...taskForm, deadline: e.target.value })}
                      className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" required />
                  </div>

                  <select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500">
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={closeTaskModal} className="px-4 py-2 border rounded-lg">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600">
                      {editingTask ? 'Update' : 'Create'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'projects' && (
        <>
          <div className="bg-white p-6 rounded-2xl shadow-sm border-gray-200 mb-8">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Manage Category Images</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {categories.map(cat => (
                <div key={cat.id} className="border rounded-xl p-3 bg-gray-50">
                  <img
                    src={cat.image
                      ? `http://localhost:5000${cat.image}`
                      : 'https://placehold.co/200x200/FF7F50/ffffff?text=' + encodeURIComponent(cat.name)
                    }
                    className="w-full h-24 object-cover rounded-lg mb-2"
                    alt={cat.name}
                  />
                  <p className="font-semibold text-gray-900 text-center text-sm truncate">{cat.name}</p>

                  {editingCat === cat.id ? (
                    <div className="mt-2">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setCatImage(e.target.files[0])}
                        className="text-xs w-full mb-2"
                      />
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleCatImageUpload(cat.id)}
                          className="bg-green-500 text-white px-2 py-1 rounded text-xs flex-1 hover:bg-green-600"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEditingCat(null); setCatImage(null); }}
                          className="bg-gray-400 text-white px-2 py-1 rounded text-xs flex-1 hover:bg-gray-500"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingCat(cat.id)}
                      className="bg-blue-500 text-white px-2 py-1 rounded text-xs mt-1 w-full hover:bg-blue-600"
                    >
                      Change Image
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>








          <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl shadow-sm border-gray-200 mb-8">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-gray-900">{editId ? 'Update' : 'Add New'} Project</h2>
              {editId && <button type="button" onClick={resetForm} className="text-gray-600 hover:text-gray-900 transition"><FiX size={24} /></button>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input type="text" placeholder="Project Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                className="bg-gray-50 text-gray-900 p-3 rounded-lg col-span-2 outline-none border-gray-300 focus:ring-2 focus:ring-orange-500" required />

              <div className="col-span-2">
                <label className="block text-gray-700 text-sm font-semibold mb-2">
                  Select Categories * <span className="text-gray-500 font-normal">(Ctrl/Cmd hold karala ona tharam select karanna)</span>
                </label>
                <select
                  multiple
                  value={form.category_ids}
                  onChange={e => {
                    const selected = Array.from(e.target.selectedOptions, option => option.value);
                    setForm({ ...form, category_ids: selected });
                  }}
                  className="bg-gray-50 text-gray-900 p-3 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500 w-full h-40"
                  required
                >
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {form.category_ids.length > 0 && (
                  <p className="text-sm text-gray-600 mt-1">
                    Selected: {form.category_ids.map(id => categories.find(c => c.id == id)?.name).join(', ')}
                  </p>
                )}
              </div>

              <input type="text" placeholder="Style" value={form.style} onChange={e => setForm({ ...form, style: e.target.value })}
                className="bg-gray-50 text-gray-900 p-3 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500" />
              <input type="text" placeholder="Designer Name" value={form.designer} onChange={e => setForm({ ...form, designer: e.target.value })}
                className="bg-gray-50 text-gray-900 p-3 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500" />
              <input type="text" placeholder="Budget" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })}
                className="bg-gray-50 text-gray-900 p-3 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500" />
              <textarea placeholder="Project Description..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                className="bg-gray-50 text-gray-900 p-3 rounded-lg col-span-2 outline-none h-24 border-gray-300 focus:ring-2 focus:ring-orange-500" />

              {editId && existingImages.length > 0 && (
                <div className="col-span-2">
                  <p className="text-gray-700 text-sm mb-2 font-semibold">Current Images:</p>
                  <div className="flex gap-2 flex-wrap">
                    {existingImages.map(img => (
                      <div key={img.id} className="relative">
                        <img src={`http://localhost:5000${img.image_url}`} className="w-20 h-20 object-cover rounded-lg border-gray-200" />
                        <button type="button" onClick={() => deleteExistingImage(img.id)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600">
                          <FiX size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="col-span-2">
                <label className="block text-gray-700 text-sm font-semibold mb-2">Project Images *</label>
                <label className="relative flex items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 transition">
                  <div className="text-center">
                    <FiUpload className="mx-auto h-10 w-10 text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600">Click to upload images</p>
                    <p className="text-xs text-gray-500">PNG, JPG up to 6 files</p>
                  </div>
                  <input type="file" multiple accept="image/*" onChange={handleImageChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                </label>

                {imagePreviews.length > 0 && (
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {imagePreviews.map((src, i) => (
                      <div key={i} className="relative">
                        <img src={src} className="w-20 h-20 object-cover rounded-lg border-gray-300" />
                        <button type="button" onClick={() => {
                          const newImages = form.images.filter((_, idx) => idx !== i);
                          const newPreviews = imagePreviews.filter((_, idx) => idx !== i);
                          setForm({ ...form, images: newImages });
                          setImagePreviews(newPreviews);
                        }} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600">
                          <FiX size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" className="bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-lg font-bold col-span-2 transition">
                {editId ? 'Update' : 'Add'} Project
              </button>
            </div>
          </form>

          <div className="bg-white p-4 rounded-2xl shadow-sm border-gray-200 mb-4 flex gap-4">
            <div className="flex-1 relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" placeholder="Search by title or designer..." value={searchTerm}
                onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="w-full bg-gray-50 text-gray-900 pl-10 pr-4 py-2 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500" />
            </div>
            <select value={filterCategory} onChange={e => { setFilterCategory(e.target.value); setCurrentPage(1); }}
              className="bg-gray-50 text-gray-900 px-4 py-2 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500">
              <option value="">All Categories</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border-gray-200 overflow-hidden">
            <table className="w-full text-gray-900">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-4 text-left font-semibold">Image</th>
                  <th className="p-4 text-left font-semibold">Title</th>
                  <th className="p-4 text-left font-semibold">Category</th>
                  <th className="p-4 text-left font-semibold">Budget</th>
                  <th className="p-4 text-left font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {currentProjects.length > 0 ? currentProjects.map(p => (
                  <tr key={p.id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="p-4">
                      {p.main_image && <img src={`http://localhost:5000${p.main_image}`} className="w-16 h-16 object-cover rounded" />}
                    </td>
                    <td className="p-4 font-bold">{p.title}</td>
                    <td className="p-4 text-gray-600">{p.category_name || '-'}</td>
                    <td className="p-4 text-gray-600">{p.budget}</td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button onClick={() => navigate('/projects/' + p.id)} className="bg-green-500 text-white px-3 py-2 rounded hover:bg-green-600 text-sm">View</button>
                        <button onClick={() => handleEdit(p)} className="bg-blue-500 text-white px-3 py-2 rounded hover:bg-blue-600 text-sm">Edit</button>
                        <button onClick={() => setConfirmAction({ message: 'Delete this project?', action: () => handleDelete(p.id) })} className="bg-red-500 text-white p-2 rounded hover:bg-red-600"><FiTrash2 /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="5" className="p-8 text-center text-gray-500">No projects found</td>
                  </tr>
                )}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="flex justify-center gap-2 p-4 border-t border-gray-200">
                <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}
                  className="px-4 py-2 bg-white border-gray-300 text-gray-700 rounded disabled:opacity-50 hover:bg-gray-50">
                  Prev
                </button>
                {[...Array(totalPages)].map((_, i) => (
                  <button key={i} onClick={() => setCurrentPage(i + 1)}
                    className={`px-4 py-2 rounded ${currentPage === i + 1 ? 'bg-orange-500 text-white' : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'}`}>
                    {i + 1}
                  </button>
                ))}
                <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages}
                  className="px-4 py-2 bg-white border-gray-300 text-gray-700 rounded disabled:opacity-50 hover:bg-gray-50">
                  Next
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl shadow-sm border-gray-200 overflow-hidden">
          <table className="w-full text-gray-900">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="p-4 text-left font-semibold">ID</th>
                <th className="p-4 text-left font-semibold">Name</th>
                <th className="p-4 text-left font-semibold">Email</th>
                <th className="p-4 text-left font-semibold">Role</th>
                <th className="p-4 text-left font-semibold">Joined</th>
                <th className="p-4 text-left font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className="border-t border-gray-200 hover:bg-gray-50">
                  <td className="p-4">{u.id}</td>
                  <td className="p-4 font-bold">{u.first_name} {u.last_name}</td>
                  <td className="p-4 text-gray-600">{u.email}</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${u.role === 'admin' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-4 text-gray-600">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="p-4">
                    {u.email !== 'superadmin@decorlk.com' && (
                      <button onClick={() => setConfirmAction({ message: 'Delete this user?', action: () => handleDeleteUser(u.id) })} className="bg-red-500 text-white p-2 rounded hover:bg-red-600">
                        <FiTrash2 />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* DESIGNERS TAB */}
      {activeTab === 'designers' && (
        <div>
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold">Designer Management</h2>
              <p className="text-gray-600">Add, edit, or delete professional designers</p>
            </div>
            <button
              onClick={() => { setEditingDesigner(null); setShowDesignerModal(true); }}
              className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 flex items-center gap-2 font-bold"
            >
              + New Designer
            </button>
          </div>

          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 mb-4">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search designers by name or specialization..." 
                value={designerSearch}
                onChange={e => setDesignerSearch(e.target.value)}
                className="w-full bg-gray-50 text-gray-900 pl-10 pr-4 py-2 rounded-lg outline-none border border-gray-300 focus:ring-2 focus:ring-orange-500" 
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-x-auto">
            <table className="w-full text-gray-900">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-4 text-left font-semibold">Name</th>
                  <th className="p-4 text-left font-semibold">Contact</th>
                  <th className="p-4 text-left font-semibold">Specialization</th>
                  <th className="p-4 text-left font-semibold">Styles</th>
                  <th className="p-4 text-left font-semibold">Exp / Projects</th>
                  <th className="p-4 text-left font-semibold">Rating</th>
                  <th className="p-4 text-left font-semibold">Budget Range</th>
                  <th className="p-4 text-left font-semibold">Status</th>
                  <th className="p-4 text-left font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {designers.filter(d => 
                  d.name.toLowerCase().includes(designerSearch.toLowerCase()) ||
                  (d.specialization && d.specialization.toLowerCase().includes(designerSearch.toLowerCase()))
                ).map(designer => (
                  <tr key={designer.id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="p-4">
                      <p className="font-bold">{designer.name}</p>
                      <p className="text-xs text-gray-500">ID: #{designer.id}</p>
                    </td>
                    <td className="p-4 text-sm text-gray-600">
                      <p>{designer.email || '-'}</p>
                      <p>{designer.phone || '-'}</p>
                    </td>
                    <td className="p-4 font-medium">{designer.specialization || '-'}</td>
                    <td className="p-4 text-sm text-gray-600">
                      <div className="flex flex-wrap gap-1">
                        {(designer.style_tags || '').split(',').map((t, i) => (
                          t.trim() && <span key={i} className="bg-orange-50 text-orange-700 px-2 py-0.5 rounded text-xs border border-orange-100">{t.trim()}</span>
                        ))}
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-600 text-center">
                      <p className="font-bold">{designer.experience_years || 0} Yrs</p>
                      <p>{designer.completed_projects || 0} Projs</p>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1 font-bold text-amber-500">
                        <FiStar className="fill-current" /> {parseFloat(designer.rating).toFixed(1)}
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-600">
                      <p className="font-semibold text-gray-800">LKR {designer.min_budget?.toLocaleString()}</p>
                      <p className="text-xs text-gray-400">to LKR {designer.max_budget?.toLocaleString()}</p>
                    </td>
                    <td className="p-4 text-sm">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        designer.is_active ? 'bg-green-150 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {designer.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleEditDesigner(designer)} 
                          className="bg-blue-500 text-white px-3 py-1.5 rounded hover:bg-blue-600 text-sm font-semibold"
                        >
                          Edit
                        </button>
                        <button 
                          onClick={() => setConfirmAction({ 
                            message: `Delete designer ${designer.name}?`, 
                            action: () => handleDeleteDesigner(designer.id) 
                          })} 
                          className="bg-red-500 text-white p-2 rounded hover:bg-red-600"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {designers.length === 0 && (
                  <tr>
                    <td colSpan="9" className="p-8 text-center text-gray-500">No designers found. Add some!</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {showDesignerModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 overflow-y-auto py-10">
              <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto relative">
                <button 
                  onClick={closeDesignerModal}
                  className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
                >
                  <FiX size={24} />
                </button>
                <h2 className="text-xl font-bold mb-4">{editingDesigner ? 'Edit Designer' : 'Add New Designer'}</h2>
                <form onSubmit={handleDesignerSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Designer Name *</label>
                      <input 
                        type="text" 
                        placeholder="Full Name" 
                        value={designerForm.name}
                        onChange={e => setDesignerForm({ ...designerForm, name: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                        required 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Email Address *</label>
                      <input 
                        type="email" 
                        placeholder="email@example.com" 
                        value={designerForm.email}
                        onChange={e => setDesignerForm({ ...designerForm, email: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Password {editingDesigner ? '(Leave blank to keep current)' : '*'}</label>
                      <input 
                        type="password" 
                        placeholder={editingDesigner ? "********" : "Enter password"} 
                        value={designerForm.password}
                        onChange={e => setDesignerForm({ ...designerForm, password: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                        required={!editingDesigner}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Phone Number</label>
                      <input 
                        type="text" 
                        placeholder="Phone" 
                        value={designerForm.phone}
                        onChange={e => setDesignerForm({ ...designerForm, phone: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Specialization</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Living Rooms, Kitchens" 
                        value={designerForm.specialization}
                        onChange={e => setDesignerForm({ ...designerForm, specialization: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Style Tags (Comma-separated) *</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Modern, Minimalist, Scandinavian" 
                        value={designerForm.style_tags}
                        onChange={e => setDesignerForm({ ...designerForm, style_tags: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Experience (Years) *</label>
                      <input 
                        type="number" 
                        placeholder="e.g. 5" 
                        value={designerForm.experience_years}
                        onChange={e => setDesignerForm({ ...designerForm, experience_years: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Completed Projects *</label>
                      <input 
                        type="number" 
                        placeholder="e.g. 24" 
                        value={designerForm.completed_projects}
                        onChange={e => setDesignerForm({ ...designerForm, completed_projects: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Rating (1.0 - 5.0) *</label>
                      <input 
                        type="number" 
                        step="0.1" 
                        min="1" 
                        max="5"
                        placeholder="e.g. 4.8" 
                        value={designerForm.rating}
                        onChange={e => setDesignerForm({ ...designerForm, rating: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                        required
                      />
                    </div>
                    <div>
                      <div className="flex items-center mt-8 gap-2">
                        <input 
                          type="checkbox" 
                          id="isActive"
                          checked={designerForm.is_active}
                          onChange={e => setDesignerForm({ ...designerForm, is_active: e.target.checked })}
                          className="w-5 h-5 accent-orange-500 cursor-pointer" 
                        />
                        <label htmlFor="isActive" className="text-sm font-semibold text-gray-700 cursor-pointer">Active / Visible for Recommendations</label>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Minimum Budget (LKR)</label>
                      <input 
                        type="number" 
                        placeholder="0" 
                        value={designerForm.min_budget}
                        onChange={e => setDesignerForm({ ...designerForm, min_budget: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1 text-gray-700">Maximum Budget (LKR)</label>
                      <input 
                        type="number" 
                        placeholder="9999999" 
                        value={designerForm.max_budget}
                        onChange={e => setDesignerForm({ ...designerForm, max_budget: e.target.value })}
                        className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" 
                      />
                    </div>

                    {/* Portfolio Previews & Upload */}
                    <div className="col-span-2">
                      <label className="block text-sm font-semibold mb-2 text-gray-700">Portfolio Preview Images (Up to 3)</label>
                      
                      {/* Existing Images */}
                      {editingDesigner && existingDesignerImages.length > 0 && (
                        <div className="mb-3">
                          <p className="text-xs text-gray-500 mb-1">Current Images:</p>
                          <div className="flex gap-2">
                            {existingDesignerImages.map((imgUrl, i) => (
                              <div key={i} className="relative">
                                <img src={`http://localhost:5000${imgUrl}`} className="w-16 h-16 object-cover rounded-lg border" />
                                <button 
                                  type="button" 
                                  onClick={() => setExistingDesignerImages(existingDesignerImages.filter((_, idx) => idx !== i))}
                                  className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full p-0.5 hover:bg-red-600"
                                >
                                  <FiX size={10} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Upload Input */}
                      <input 
                        type="file" 
                        multiple 
                        accept="image/*" 
                        onChange={handleDesignerImageChange}
                        className="w-full border rounded-lg px-3 py-2 outline-none" 
                      />
                      
                      {/* New Previews */}
                      {designerImagePreviews.length > 0 && (
                        <div className="flex gap-2 mt-3">
                          {designerImagePreviews.map((src, i) => (
                            <div key={i} className="relative">
                              <img src={src} className="w-16 h-16 object-cover rounded-lg border" />
                              <button 
                                type="button" 
                                onClick={() => {
                                  const newFiles = designerForm.portfolio_images.filter((_, idx) => idx !== i);
                                  const newPreviews = designerImagePreviews.filter((_, idx) => idx !== i);
                                  setDesignerForm({ ...designerForm, portfolio_images: newFiles });
                                  setDesignerImagePreviews(newPreviews);
                                }}
                                className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full p-0.5 hover:bg-red-600"
                              >
                                <FiX size={10} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end pt-4 border-t">
                    <button type="button" onClick={closeDesignerModal} className="px-4 py-2 border rounded-lg hover:bg-gray-50 font-medium">Cancel</button>
                    <button type="submit" className="px-5 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 font-bold">
                      {editingDesigner ? 'Update Designer' : 'Add Designer'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LEADS TAB */}
      {activeTab === 'leads' && (
        <div className="bg-white rounded-2xl shadow-sm border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200">
            <h2 className="text-xl font-bold">Leads / Messages</h2>
            <p className="text-sm text-gray-600">Contact form messages</p>
          </div>

          <table className="w-full text-gray-900">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="p-4 text-left font-semibold">Name</th>
                <th className="p-4 text-left font-semibold">Email</th>
                <th className="p-4 text-left font-semibold">Phone</th>
                <th className="p-4 text-left font-semibold">Subject</th>
                <th className="p-4 text-left font-semibold">Message</th>
                <th className="p-4 text-left font-semibold">Status</th>
                <th className="p-4 text-left font-semibold">Date</th>
                <th className="p-4 text-left font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {leads.map(lead => (
                <tr key={lead.id} className="border-t border-gray-200 hover:bg-gray-50">
                  <td className="p-4 font-bold">{lead.name}</td>
                  <td className="p-4 text-gray-600">{lead.email}</td>
                  <td className="p-4 text-gray-600">{lead.phone || '-'}</td>
                  <td className="p-4 text-gray-600">{lead.subject || '-'}</td>
                  <td className="p-4 max-w-xs truncate text-gray-600">{lead.message}</td>
                  <td className="p-4">
                    <select value={lead.status} onChange={e => updateLeadStatus(lead.id, e.target.value)}
                      className={`px-3 py-1 rounded-full text-xs font-bold outline-none border ${lead.status === 'new' ? 'bg-green-100 text-green-700 border-green-200' :
                          lead.status === 'contacted' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                            'bg-gray-100 text-gray-700 border-gray-200'
                        }`}>
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="closed">Closed</option>
                    </select>
                  </td>
                  <td className="p-4 text-gray-600">{new Date(lead.created_at).toLocaleDateString('en-GB')}</td>
                  <td className="p-4">
                    <button onClick={() => setConfirmAction({ message: 'Delete this lead?', action: () => deleteLead(lead.id) })} className="bg-red-500 text-white p-2 rounded hover:bg-red-600">
                      <FiTrash2 />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {leads.length === 0 && (
            <div className="p-8 text-center text-gray-500">No leads yet</div>
          )}
        </div>
      )}

      {/* PRICE SETTINGS TAB */}
      {activeTab === 'pricing' && (
        <div className="space-y-6">
          {/* Room Prices */}
          <div className="bg-white rounded-2xl shadow-sm border-gray-200 p-6">
            <h2 className="text-2xl font-bold mb-2">Room Price Settings</h2>
            <p className="text-gray-600 mb-6">Per room base price - quiz eke use wenne mewa</p>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {roomPrices.map(p => (
                <div key={p.room_type} className="border rounded-xl p-4 bg-gray-50">
                  <p className="font-semibold capitalize mb-2">{p.room_type}</p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={editingPrice[p.room_type] || 0}
                      onChange={e => setEditingPrice({ ...editingPrice, [p.room_type]: e.target.value })}
                      className="flex-1 px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-orange-500"
                    />
                    <button
                      onClick={() => updatePrice(p.room_type)}
                      className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Budget Multipliers */}
          <div className="bg-white rounded-2xl shadow-sm border-gray-200 p-6">
            <h2 className="text-2xl font-bold mb-2 flex items-center gap-2">
              <FiDollarSign /> Budget Multipliers
            </h2>
            <p className="text-gray-600 mb-6">Budget level multipliers - final estimate calculate karanna use wenne</p>

            <div className="grid md:grid-cols-3 gap-4">
              {multipliers.map(m => (
                <div key={m.level} className="border rounded-xl p-4 bg-gray-50">
                  <p className="font-semibold capitalize mb-2">{m.level}</p>
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm text-gray-600">Label</label>
                      <input
                        type="text"
                        value={editingMult[m.level]?.label || ''}
                        onChange={e => setEditingMult({
                          ...editingMult,
                          [m.level]: { ...editingMult[m.level], label: e.target.value }
                        })}
                        className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                    <div>
                      <label className="text-sm text-gray-600">Multiplier</label>
                      <input
                        type="number"
                        step="0.1"
                        value={editingMult[m.level]?.multiplier || 0}
                        onChange={e => setEditingMult({
                          ...editingMult,
                          [m.level]: { ...editingMult[m.level], multiplier: e.target.value }
                        })}
                        className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                    <button
                      onClick={() => updateMultiplier(m.level)}
                      className="w-full bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MATERIALS TAB - UPDATED with description + new categories */}
      {activeTab === 'materials' && (
        <div>
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-bold">Material Management</h2>
              <p className="text-gray-600">Add, edit, delete materials with images</p>
            </div>
            <button
              onClick={() => setShowMaterialModal(true)}
              className="bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 flex items-center gap-2"
            >
              <FiPackage /> + Add Material
            </button>
          </div>

          <div className="bg-white p-4 rounded-2xl shadow-sm border-gray-200 mb-4 flex gap-4">
            <div className="flex-1 relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" placeholder="Search materials..." value={materialSearch}
                onChange={e => setMaterialSearch(e.target.value)}
                className="w-full bg-gray-50 text-gray-900 pl-10 pr-4 py-2 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500" />
            </div>
            {/* FIX: 'labor' added so admins can filter/find the labor rate row */}
            <select value={materialFilterCat} onChange={e => setMaterialFilterCat(e.target.value)}
              className="bg-gray-50 text-gray-900 px-4 py-2 rounded-lg outline-none border-gray-300 focus:ring-2 focus:ring-orange-500">
              <option value="all">All Categories</option>
              {MATERIAL_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border-gray-200 overflow-hidden">
            <table className="w-full text-gray-900">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-4 text-left font-semibold">Image</th>
                  <th className="p-4 text-left font-semibold">Name</th>
                  <th className="p-4 text-left font-semibold">Category</th>
                  <th className="p-4 text-left font-semibold">Description</th>
                  <th className="p-4 text-left font-semibold">Unit</th>
                  <th className="p-4 text-left font-semibold">Price</th>
                  <th className="p-4 text-left font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMaterials.length === 0 ? (
                  <tr><td colSpan="7" className="p-8 text-center text-gray-500">No materials found</td></tr>
                ) : filteredMaterials.map(mat => (
                  <tr key={mat.id} className="border-t border-gray-200 hover:bg-gray-50">
                    <td className="p-4">
                      {mat.image_url ? (
                        <img src={`http://localhost:5000${mat.image_url}`} alt={mat.name} className="w-16 h-16 object-cover rounded" />
                      ) : (
                        <div className="w-16 h-16 bg-gray-200 rounded flex items-center justify-center text-xs">No Img</div>
                      )}
                    </td>
                    <td className="p-4 font-bold">{mat.name}</td>
                    <td className="p-4 capitalize">{mat.category}</td>
                    <td className="p-4 text-sm text-gray-600 max-w-xs truncate">{mat.description || '-'}</td>
                    <td className="p-4">{mat.unit}</td>
                    <td className="p-4">Rs. {mat.price_per_unit.toLocaleString()}</td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button onClick={() => handleEditMaterial(mat)} className="bg-blue-500 text-white px-3 py-2 rounded hover:bg-blue-600 text-sm">Edit</button>
                        <button onClick={() => setConfirmAction({ message: 'Delete this material?', action: () => handleDeleteMaterial(mat.id) })} className="bg-red-500 text-white p-2 rounded hover:bg-red-600"><FiTrash2 /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add/Edit Modal - UPDATED with description */}
          {showMaterialModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
                <h2 className="text-xl font-bold mb-4">{editingMaterial ? 'Edit Material' : 'Add Material'}</h2>
                <form onSubmit={handleMaterialSubmit} className="space-y-4">
                  <input type="text" placeholder="Material Name" value={materialForm.name} onChange={e => setMaterialForm({ ...materialForm, name: e.target.value })} className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" required />
                  {/* FIX: 'labor' added so admins can add/edit the labor day-rate
                      material that /api/budget/calculate depends on. */}
                  <select value={materialForm.category} onChange={e => setMaterialForm({ ...materialForm, category: e.target.value })} className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500">
                    {MATERIAL_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={materialForm.unit} onChange={e => setMaterialForm({ ...materialForm, unit: e.target.value })} className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500">
                    {['sqft', 'piece', 'gallon', 'day', 'ft'].map(u => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <input type="number" step="0.01" placeholder="Price per Unit" value={materialForm.price_per_unit} onChange={e => setMaterialForm({ ...materialForm, price_per_unit: e.target.value })} className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500" required />
                  <textarea
                    placeholder="Description - e.g. Premium wooden flooring with natural finish"
                    value={materialForm.description}
                    onChange={e => setMaterialForm({ ...materialForm, description: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-orange-500 h-20"
                  />
                  <div>
                    <label className="block text-sm mb-1">Image</label>
                    <input type="file" accept="image/*" onChange={handleMaterialImageChange} className="w-full border rounded-lg px-3 py-2" />
                    {materialImagePreview && <img src={materialImagePreview} alt="Preview" className="mt-2 w-32 h-32 object-cover rounded" />}
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={closeMaterialModal} className="px-4 py-2 border rounded-lg">Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600">{editingMaterial ? 'Update' : 'Add'}</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* REVIEWS TAB - COMPLETE MODERATION, ANALYTICS AND FILTERS */}
      {activeTab === 'reviews' && (
        <div className="space-y-8 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Review Moderation & Analytics</h2>
              <p className="text-gray-500 mt-1">Monitor ratings, moderate user submissions, and track designer scores.</p>
            </div>
           
          </div>

          {/* 📊 Review Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/* Average Rating Card */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-center items-center text-center">
              <span className="text-5xl font-black text-gray-950 mb-1 leading-none">
                {parseFloat(reviewsStats.average_rating || 0).toFixed(1)}
              </span>
              <div className="my-2">
                {displayReviewStars(reviewsStats.average_rating)}
              </div>
              <p className="text-sm font-bold text-gray-800">Average Rating</p>
              <p className="text-xs text-gray-400 mt-1">Based on {reviewsStats.total_reviews} reviews</p>
            </div>

            {/* Total Reviews Card */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col justify-between hover:border-orange-500 transition-all duration-300">
              <div className="w-12 h-12 bg-orange-50 text-orange-500 rounded-xl flex items-center justify-center mb-4 shadow-sm border border-orange-100">
                <FiStar className="w-6 h-6 fill-current" />
              </div>
              <div>
                <span className="text-3xl font-black text-gray-900 block leading-none">{reviewsStats.total_reviews}</span>
                <span className="text-xs text-gray-400 font-bold uppercase tracking-wider block mt-1.5">Total Reviews Received</span>
              </div>
            </div>

            {/* Star Distribution Progress Indicators */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm md:col-span-2 space-y-2 flex flex-col justify-center">
              <h4 className="text-xs font-extrabold text-gray-400 uppercase tracking-wider mb-2">Rating Distribution</h4>
              {[5, 4, 3, 2, 1].map(star => {
                const count = reviewsStats[`star_${star}`] || 0;
                const percent = reviewsStats.total_reviews > 0 ? (count / reviewsStats.total_reviews) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-sm font-semibold text-gray-700">
                    <span className="w-10 text-right">{star} ⭐</span>
                    <div className="flex-1 bg-gray-100 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-amber-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                    <span className="w-12 text-gray-400 text-right text-xs">({count})</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 🔍 Filters & Search */}
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 gap-4">
              <h3 className="font-extrabold text-gray-900 text-lg flex items-center gap-2">
                <FiFilter className="text-orange-500" /> Filter & Search Reviews
              </h3>
              <button
                onClick={() => {
                  setReviewsFilters({
                    rating: [],
                    designer: '',
                    startDate: '',
                    endDate: '',
                    search: '',
                    status: 'all'
                  });
                  setReviewsPage(1);
                }}
                className="text-orange-500 hover:text-orange-600 text-sm font-bold transition-colors"
              >
                Clear All Filters
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Search input */}
              <div className="relative">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search reviewer, title, content..."
                  value={reviewsFilters.search}
                  onChange={e => {
                    setReviewsFilters(prev => ({ ...prev, search: e.target.value }));
                    setReviewsPage(1);
                  }}
                  className="w-full bg-gray-50 text-gray-900 pl-10 pr-4 py-3 rounded-xl outline-none border border-gray-200 focus:bg-white focus:border-orange-500 transition-all font-semibold text-sm"
                />
              </div>

              {/* Status filter dropdown */}
              <select
                value={reviewsFilters.status}
                onChange={e => {
                  setReviewsFilters(prev => ({ ...prev, status: e.target.value }));
                  setReviewsPage(1);
                }}
                className="bg-gray-50 text-gray-900 px-4 py-3 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-orange-500 transition-all font-semibold text-sm cursor-pointer"
              >
                <option value="all">All Statuses (Moderation)</option>
                <option value="published">Published</option>
                
                <option value="hidden">Hidden</option>
               
              </select>

              {/* Designer filter dropdown */}
              <select
                value={reviewsFilters.designer}
                onChange={e => {
                  setReviewsFilters(prev => ({ ...prev, designer: e.target.value }));
                  setReviewsPage(1);
                }}
                className="bg-gray-50 text-gray-900 px-4 py-3 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-orange-500 transition-all font-semibold text-sm cursor-pointer"
              >
                <option value="">Filter by Designer</option>
                {designersList.map(d => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>

              {/* Date Filters Inputs */}
              <div className="flex gap-2">
                <div className="w-1/2 relative">
                  <input
                    type="date"
                    value={reviewsFilters.startDate}
                    onChange={e => {
                      setReviewsFilters(prev => ({ ...prev, startDate: e.target.value }));
                      setReviewsPage(1);
                    }}
                    className="w-full bg-gray-50 text-gray-900 px-3 py-3 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-orange-500 transition-all font-semibold text-xs cursor-pointer"
                    title="From Date"
                  />
                  <span className="absolute -top-2 left-3 bg-white px-1 text-[9px] font-bold text-gray-400">START</span>
                </div>
                <div className="w-1/2 relative">
                  <input
                    type="date"
                    value={reviewsFilters.endDate}
                    onChange={e => {
                      setReviewsFilters(prev => ({ ...prev, endDate: e.target.value }));
                      setReviewsPage(1);
                    }}
                    className="w-full bg-gray-50 text-gray-900 px-3 py-3 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-orange-500 transition-all font-semibold text-xs cursor-pointer"
                    title="To Date"
                  />
                  <span className="absolute -top-2 left-3 bg-white px-1 text-[9px] font-bold text-gray-400">END</span>
                </div>
              </div>
            </div>

            {/* Rating Filter Checkbox Group */}
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="text-[11px] font-extrabold text-gray-400 uppercase tracking-wider block">Rating Stars:</span>
              <div className="flex flex-wrap gap-4">
                {[5, 4, 3, 2, 1].map(starVal => {
                  const isChecked = reviewsFilters.rating.includes(starVal);
                  return (
                    <label key={starVal} className="flex items-center gap-2 cursor-pointer select-none group">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {
                          setReviewsFilters(prev => {
                            const isChecked = prev.rating.includes(starVal);
                            const newRating = isChecked
                              ? prev.rating.filter(r => r !== starVal)
                              : [...prev.rating, starVal];
                            return { ...prev, rating: newRating };
                          });
                          setReviewsPage(1);
                        }}
                        className="w-4 h-4 rounded text-orange-500 border-gray-300 focus:ring-orange-500 cursor-pointer"
                      />
                      <span className="text-sm text-gray-600 font-bold group-hover:text-gray-900 transition-colors">
                        {starVal} ⭐
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Table & Analytics layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Reviews Table */}
            <div className="lg:col-span-9 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center">
                <h3 className="font-extrabold text-gray-900 text-lg">Reviews List</h3>
                <span className="text-xs font-bold text-gray-500 bg-gray-50 border px-3 py-1.5 rounded-full">
                  Page Items: {reviews.length}
                </span>
              </div>

              {loadingReviews ? (
                <div className="py-24 text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
                  <p className="text-gray-500 font-bold">Fetching admin reviews...</p>
                </div>
              ) : reviews.length === 0 ? (
                <div className="py-24 text-center text-gray-400 font-semibold">
                  No reviews matched your filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">ID</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Customer</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Designer</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Project / Topic</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Rating</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Comment</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Submitted</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="p-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {reviews.map(review => (
                        <tr key={review.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="p-4 text-sm font-extrabold text-gray-500">#{review.id}</td>
                          <td className="p-4">
                            <div className="font-extrabold text-gray-900 leading-tight">{review.reviewer_name}</div>
                            <div className="text-[10px] text-gray-400 font-bold">{review.reviewer_role || 'Client'}</div>
                          </td>
                          <td className="p-4">
                            {review.designer_name ? (
                              <span className="font-bold text-gray-800 text-sm">{review.designer_name}</span>
                            ) : (
                              <span className="text-gray-400 text-xs italic">N/A</span>
                            )}
                          </td>
                          <td className="p-4">
                            {review.project_name ? (
                              <span className="font-bold text-gray-800 text-sm block truncate max-w-[120px]">{review.project_name}</span>
                            ) : (
                              <span className="text-gray-400 text-xs italic">N/A</span>
                            )}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-1">
                              <span className="font-extrabold text-gray-900 text-sm">{parseFloat(review.rating).toFixed(1)}</span>
                              <span className="text-amber-500 text-xs">⭐</span>
                            </div>
                          </td>
                          <td className="p-4 max-w-xs">
                            <div className="font-extrabold text-gray-900 truncate text-sm leading-tight">{review.title}</div>
                            <div className="text-xs text-gray-500 truncate mt-0.5 leading-snug">{review.comment}</div>
                          </td>
                          <td className="p-4 text-xs text-gray-500 font-bold">
                            {new Date(review.created_at).toLocaleDateString('en-GB')}
                          </td>
                          <td className="p-4">
                            <div className="space-y-1">
                              <span className={`px-2 py-1 rounded-full text-[9px] font-extrabold uppercase border flex items-center justify-center w-24 text-center leading-none ${review.status === 'published'
                                  ? 'bg-green-50 text-green-700 border-green-200'
                                  : review.status === 'pending'
                                    ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                                    : 'bg-gray-100 text-gray-700 border-gray-200'
                                }`}>
                                {review.status}
                              </span>
                              {review.is_reported === 1 && (
                                <span className="bg-red-50 text-red-700 px-2 py-1 rounded-full text-[9px] font-extrabold uppercase border border-red-200 flex items-center justify-center w-24 text-center leading-none animate-pulse">
                                  Reported
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="flex items-center justify-center gap-1">
                              {/* View button */}
                              <button
                                onClick={() => {
                                  setSelectedReview(review);
                                  setShowReviewModal(true);
                                }}
                                className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg border border-blue-100 transition-colors"
                                title="View Details"
                              >
                                <FiEye size={14} />
                              </button>

                              {/* Approve button */}
                              {review.status !== 'published' && (
                                <button
                                  onClick={() => handleApproveReview(review.id)}
                                  className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 rounded-lg border border-emerald-100 transition-colors"
                                  title="Approve & Publish"
                                >
                                  <FiCheck size={14} />
                                </button>
                              )}

                              {/* Reject/Hide buttons */}
                              {review.status === 'published' && (
                                <button
                                  onClick={() => handleHideReview(review.id)}
                                  className="p-2 bg-yellow-50 hover:bg-yellow-100 text-yellow-600 rounded-lg border border-yellow-100 transition-colors"
                                  title="Hide Review"
                                >
                                  <FiX size={14} />
                                </button>
                              )}

                              {review.status === 'pending' && (
                                <button
                                  onClick={() => handleRejectReview(review.id)}
                                  className="p-2 bg-yellow-50 hover:bg-yellow-100 text-yellow-600 rounded-lg border border-yellow-100 transition-colors"
                                  title="Reject Review"
                                >
                                  <FiX size={14} />
                                </button>
                              )}

                              {/* Delete button */}
                              <button
                                onClick={() => setConfirmAction({
                                  message: `Are you sure you want to permanently delete review #${review.id}? This cannot be undone.`,
                                  action: () => handleDeleteReview(review.id)
                                })}
                                className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg border border-red-100 transition-colors"
                                title="Delete Permanently"
                              >
                                <FiTrash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {!loadingReviews && reviewsTotalPages > 1 && (
                <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between gap-4 text-xs font-bold">
                  <span className="text-gray-500">
                    Page {reviewsPage} of {reviewsTotalPages}
                  </span>
                  <div className="flex gap-1">
                    <button
                      disabled={reviewsPage === 1}
                      onClick={() => setReviewsPage(prev => Math.max(prev - 1, 1))}
                      className="px-3 py-1.5 rounded-lg border bg-white text-gray-600 hover:border-orange-500 hover:text-orange-500 disabled:opacity-40 disabled:pointer-events-none transition-all shadow-sm"
                    >
                      Prev
                    </button>
                    {Array.from({ length: reviewsTotalPages }).map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setReviewsPage(idx + 1)}
                        className={`w-8 h-8 rounded-lg transition-all ${reviewsPage === idx + 1
                            ? 'bg-orange-500 text-white shadow-sm'
                            : 'border bg-white text-gray-600 hover:border-orange-500 hover:text-orange-500'
                          }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                    <button
                      disabled={reviewsPage === reviewsTotalPages}
                      onClick={() => setReviewsPage(prev => Math.min(prev + 1, reviewsTotalPages))}
                      className="px-3 py-1.5 rounded-lg border bg-white text-gray-600 hover:border-orange-500 hover:text-orange-500 disabled:opacity-40 disabled:pointer-events-none transition-all shadow-sm"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar Analytics */}
            <div className="lg:col-span-3 space-y-6">
              
              

             
              {/* Recent Review Logs */}
              <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                <h3 className="font-extrabold text-gray-950 text-sm pb-3 border-b border-gray-100 flex items-center gap-2">
                  <span className="text-lg">💬</span> Recent Reviews
                </h3>
                {reviewsAnalytics.recentReviews?.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No recent review comments.</p>
                ) : (
                  <div className="space-y-4.5">
                    {reviewsAnalytics.recentReviews?.map((r, index) => (
                      <div key={index} className="space-y-1 bg-gray-50/70 p-3 rounded-xl border border-gray-100">
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-xs font-extrabold text-gray-900 truncate">{r.reviewer_name}</span>
                          <span className="text-[10px] text-amber-500 font-black flex-shrink-0">
                            {parseFloat(r.rating).toFixed(1)}⭐
                          </span>
                        </div>
                        <div className="text-xs font-extrabold text-gray-800 truncate leading-tight">{r.title}</div>
                        <div className="text-[10px] text-gray-500 line-clamp-2 leading-relaxed">{r.comment}</div>
                        <div className="text-[9px] text-gray-400 text-right font-bold pt-0.5">
                          {new Date(r.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full Review Details Modal overlay */}
          {showReviewModal && selectedReview && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
              <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-gray-100 overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                <div className="px-6 py-5 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                  <h3 className="font-extrabold text-gray-900 text-lg">Full Review Details</h3>
                  <button
                    onClick={() => {
                      setSelectedReview(null);
                      setShowReviewModal(false);
                    }}
                    className="p-1.5 hover:bg-gray-200 rounded-lg text-gray-500 hover:text-gray-950 transition-colors"
                  >
                    <FiX size={18} />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-6 flex-1">
                  {/* Rating display */}
                  <div className="flex items-center gap-4 bg-orange-50 border border-orange-100 p-4.5 rounded-2xl">
                    <span className="text-4xl font-black text-gray-950 leading-none">
                      {parseFloat(selectedReview.rating).toFixed(1)}
                    </span>
                    <div className="space-y-1">
                      {displayReviewStars(selectedReview.rating)}
                      <span className="text-xs text-gray-400 font-extrabold block">Rating Score</span>
                    </div>
                  </div>

                  {/* Review Parameters Metadata grid */}
                  <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Review ID</span>
                      <span className="text-gray-800">#{selectedReview.id}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Submission Status</span>
                      <span className="text-gray-800 capitalize">{selectedReview.status}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Customer Name</span>
                      <span className="text-gray-800">{selectedReview.reviewer_name}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Customer Role</span>
                      <span className="text-gray-800">{selectedReview.reviewer_role || 'Client'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Designer Referenced</span>
                      <span className="text-gray-800">{selectedReview.designer_name || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Project Referenced</span>
                      <span className="text-gray-800">{selectedReview.project_name || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Category (review_for)</span>
                      <span className="text-gray-800 capitalize">{selectedReview.review_for}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block mb-0.5">Creation Date</span>
                      <span className="text-gray-800">{new Date(selectedReview.created_at).toLocaleString('en-GB')}</span>
                    </div>
                  </div>

                  {/* Title & Comment Text */}
                  <div className="space-y-2">
                    <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block">Review Comments</span>
                    <div className="bg-gray-50 border border-gray-150 p-4.5 rounded-2xl space-y-2">
                      <h4 className="font-extrabold text-gray-900 text-sm leading-tight">{selectedReview.title}</h4>
                      <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{selectedReview.comment}</p>
                    </div>
                  </div>

                  {/* Attachment image */}
                  {selectedReview.image_url && (
                    <div className="space-y-2">
                      <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block">Review Image Attachment</span>
                      <img
                        src={selectedReview.image_url.startsWith('http') ? selectedReview.image_url : `http://localhost:5000${selectedReview.image_url}`}
                        alt="Submission Attachment"
                        className="w-full max-h-48 object-cover rounded-xl shadow-sm border border-gray-100"
                      />
                    </div>
                  )}
                </div>

                {/* Footer Modal Actions */}
                <div className="px-6 py-5 bg-gray-50 border-t border-gray-100 flex gap-2 justify-end">
                  <button
                    onClick={() => {
                      setSelectedReview(null);
                      setShowReviewModal(false);
                    }}
                    className="px-4 py-2 bg-white hover:bg-gray-100 text-gray-800 border rounded-lg font-bold text-xs transition-colors"
                  >
                    Close Window
                  </button>

                  {selectedReview.status !== 'published' && (
                    <button
                      onClick={() => {
                        handleApproveReview(selectedReview.id);
                        setSelectedReview(null);
                        setShowReviewModal(false);
                      }}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs transition-colors shadow-sm"
                    >
                      Approve & Publish
                    </button>
                  )}

                  {selectedReview.status === 'published' && (
                    <button
                      onClick={() => {
                        handleHideReview(selectedReview.id);
                        setSelectedReview(null);
                        setShowReviewModal(false);
                      }}
                      className="px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg font-bold text-xs transition-colors shadow-sm"
                    >
                      Hide Review
                    </button>
                  )}

                  {selectedReview.status === 'pending' && (
                    <button
                      onClick={() => {
                        handleRejectReview(selectedReview.id);
                        setSelectedReview(null);
                        setShowReviewModal(false);
                      }}
                      className="px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg font-bold text-xs transition-colors shadow-sm"
                    >
                      Reject Review
                    </button>
                  )}

                  <button
                    onClick={() => {
                      const id = selectedReview.id;
                      setSelectedReview(null);
                      setShowReviewModal(false);
                      setConfirmAction({
                        message: `Are you sure you want to permanently delete review #${id}?`,
                        action: () => handleDeleteReview(id)
                      });
                    }}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-xs transition-colors shadow-sm"
                  >
                    Delete Permanently
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Admin;