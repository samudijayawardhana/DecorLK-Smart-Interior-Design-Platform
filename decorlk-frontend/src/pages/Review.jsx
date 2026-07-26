import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { 
  FiFolder, 
  FiPlus, 
  FiX, 
  FiCheck, 
  FiUpload, 
  FiChevronDown, 
  FiChevronLeft, 
  FiChevronRight,
  FiMessageSquare,
  FiUser,
  FiLock
} from 'react-icons/fi';
import { FaStar, FaStarHalfAlt, FaRegStar } from 'react-icons/fa';

function Review() {
  const navigate = useNavigate();
  // --- States ---
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem('token'));
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    total_reviews: 0,
    average_rating: '0.0',
    star_5: 0,
    star_4: 0,
    star_3: 0,
    star_2: 0,
    star_1: 0
  });
  const [filteredCount, setFilteredCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Filters state
  const [selectedRatings, setSelectedRatings] = useState([]);
  const [reviewFor, setReviewFor] = useState('all');
  const [sortBy, setSortBy] = useState('recent');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [formError, setFormError] = useState('');

  // Form input states
  const [formData, setFormData] = useState({
    reviewer_name: '',
    reviewer_role: 'Client',
    rating: 5,
    title: '',
    comment: '',
    review_for: 'all',
    project_name: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Fetch logged in user info (if any)
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        setFormData(prev => ({
          ...prev,
          reviewer_name: parsed.name || `${parsed.firstName} ${parsed.lastName}`.trim() || ''
        }));
      } catch (e) {
        console.error('Error parsing stored user', e);
      }
    }
  }, []);

  // Fetch reviews on filters/page changes
  useEffect(() => {
    fetchReviews();
  }, [selectedRatings, reviewFor, sortBy, currentPage]);

  const fetchReviews = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setIsLoggedIn(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const ratingParam = selectedRatings.length > 0 ? selectedRatings.join(',') : '';
      const response = await axios.get('http://localhost:5000/api/reviews', {
        params: {
          rating: ratingParam,
          review_for: reviewFor,
          sortBy: sortBy,
          page: currentPage,
          limit: 5
        },
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (response.data.success) {
        setReviews(response.data.reviews);
        setStats(response.data.stats);
        setFilteredCount(response.data.filtered_count || response.data.filteredCount);
        setTotalPages(response.data.totalPages);
      } else {
        setError('Failed to fetch reviews.');
      }
    } catch (err) {
      console.error('Fetch reviews error:', err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        setIsLoggedIn(false);
      } else {
        setError('Could not load reviews. Make sure the server is running.');
      }
    } finally {
      setLoading(false);
    }
  };

  // --- Handlers ---
  const handleRatingFilterChange = (starVal) => {
    setSelectedRatings(prev => {
      let updated;
      if (prev.includes(starVal)) {
        updated = prev.filter(r => r !== starVal);
      } else {
        updated = [...prev, starVal];
      }
      setCurrentPage(1); // reset to page 1
      return updated;
    });
  };

  const handleReviewForChange = (category) => {
    setReviewFor(category);
    setCurrentPage(1);
  };

  const handleSortChange = (e) => {
    setSortBy(e.target.value);
    setCurrentPage(1);
  };

  const handlePageChange = (pageNum) => {
    if (pageNum >= 1 && pageNum <= totalPages) {
      setCurrentPage(pageNum);
      // Scroll to reviews header
      const element = document.getElementById('reviews-list-container');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleRatingSelect = (ratingVal) => {
    setFormData(prev => ({ ...prev, rating: ratingVal }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const removeSelectedImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    if (!formData.reviewer_name.trim()) {
      setFormError('Please enter your name.');
      setSubmitting(false);
      return;
    }
    if (!formData.title.trim()) {
      setFormError('Please enter a review title.');
      setSubmitting(false);
      return;
    }
    if (!formData.comment.trim()) {
      setFormError('Please enter your review description.');
      setSubmitting(false);
      return;
    }

    try {
      const data = new FormData();
      data.append('reviewer_name', formData.reviewer_name);
      data.append('reviewer_role', formData.reviewer_role);
      data.append('rating', formData.rating);
      data.append('title', formData.title);
      data.append('comment', formData.comment);
      data.append('review_for', formData.review_for);
      data.append('project_name', formData.project_name);
      if (imageFile) {
        data.append('image', imageFile);
      }

      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const response = await axios.post('http://localhost:5000/api/reviews', data, {
        headers: {
          'Content-Type': 'multipart/form-data',
          ...headers
        }
      });

      if (response.data.success) {
        setSubmitSuccess(true);
        // Reset form data (except reviewer name)
        setFormData(prev => ({
          reviewer_name: prev.reviewer_name,
          reviewer_role: 'Client',
          rating: 5,
          title: '',
          comment: '',
          review_for: 'all',
          project_name: ''
        }));
        setImageFile(null);
        setImagePreview(null);
        
        // Refresh reviews list
        fetchReviews();

        setTimeout(() => {
          setSubmitSuccess(false);
          setModalOpen(false);
        }, 2000);
      } else {
        setFormError('Failed to submit review.');
      }
    } catch (err) {
      console.error('Review submit error:', err);
      setFormError(err.response?.data?.error || 'Server error. Failed to post review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWriteReviewClick = () => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Please log in to submit a review.');
      navigate('/login');
    } else {
      setModalOpen(true);
    }
  };

  // Star rendering utility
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
        stars.push(<FaStar key={i} className="text-gray-200 w-4 h-4 fill-current" />);
      }
    }
    return <div className="flex items-center gap-0.5">{stars}</div>;
  };

  // Format date nicely (relative)
  const formatRelativeDate = (dateStr) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) {
      const weeks = Math.floor(diffDays / 7);
      return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
    }
    const months = Math.floor(diffDays / 30);
    return `${months} ${months === 1 ? 'month' : 'months'} ago`;
  };

  // Generate page numbers array for pagination
  const getPageNumbers = () => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    return pages;
  };

  if (!isLoggedIn) {
    return (
      <div className="bg-[#FAF9F6] min-h-screen text-gray-800">
        {/* 1. Header Banner & Breadcrumbs */}
        <div 
          className="relative bg-cover bg-center py-20 px-6 md:px-12 border-b border-gray-100 overflow-hidden"
          style={{ 
            backgroundImage: `linear-gradient(to right, rgba(255, 255, 255, 0.95) 40%, rgba(255, 255, 255, 0.5) 100%), url('https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=2000')` 
          }}
        >
          <div className="max-w-7xl mx-auto relative z-10">
            <nav className="text-sm text-gray-500 mb-3 flex items-center gap-2 font-medium">
              <a href="/" className="hover:text-[#FF8C42] transition-colors">Home</a>
              <span>&gt;</span>
              <span className="text-[#FF8C42]">Reviews</span>
            </nav>
            
            <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight mb-4">
              Reviews & Ratings
            </h1>
            
            <p className="text-gray-600 text-base md:text-lg max-w-2xl leading-relaxed">
              Discover what our clients say about their experience with DecorLK and our professional designers.
            </p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-16 flex justify-center">
          <div className="bg-white rounded-3xl p-8 md:p-12 border border-gray-100 shadow-xl flex flex-col items-center text-center space-y-6 max-w-2xl w-full relative overflow-hidden">
            {/* Subtle top border gradient */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#FF8C42] to-[#FFD23F]"></div>
            
            <div className="w-20 h-20 rounded-full bg-[#FFF3EB] text-[#FF8C42] flex items-center justify-center shadow-inner border border-orange-100 mb-2">
              <FiLock className="w-10 h-10" />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Login Required</h2>
              <p className="text-gray-500 font-bold text-sm">Join our design community to view reviews</p>
            </div>
            
            <p className="text-gray-600 font-semibold text-sm leading-relaxed max-w-md">
              To ensure the authenticity of client reviews, only logged-in DecorLK members can view ratings, read detailed feedback, or share their own experiences.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 w-full justify-center pt-4">
              <Link
                to="/login"
                className="bg-[#FF8C42] hover:bg-[#e0752f] text-white px-8 py-3.5 rounded-xl font-bold text-sm hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-[#FF8C42]/20 flex items-center justify-center gap-2"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="border border-gray-300 text-gray-700 hover:bg-gray-50 px-8 py-3.5 rounded-xl font-bold text-sm hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center"
              >
                Register
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF9F6] min-h-screen text-gray-800">
      {/* 1. Header Banner & Breadcrumbs */}
      <div 
        className="relative bg-cover bg-center py-20 px-6 md:px-12 border-b border-gray-100 overflow-hidden"
        style={{ 
          backgroundImage: `linear-gradient(to right, rgba(255, 255, 255, 0.95) 40%, rgba(255, 255, 255, 0.5) 100%), url('https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=2000')` 
        }}
      >
        <div className="max-w-7xl mx-auto relative z-10">
          <nav className="text-sm text-gray-500 mb-3 flex items-center gap-2 font-medium">
            <a href="/" className="hover:text-[#FF8C42] transition-colors">Home</a>
            <span>&gt;</span>
            <span className="text-[#FF8C42]">Reviews</span>
          </nav>
          
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight mb-4">
            Reviews & Ratings
          </h1>
          
          <p className="text-gray-600 text-base md:text-lg max-w-2xl leading-relaxed">
            Discover what our clients say about their experience with DecorLK and our professional designers.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
        {/* 2. Stats & Breakdown Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 mb-12">
          {/* Big Average Rating Card */}
          <div className="bg-white rounded-2xl p-6 md:col-span-3 border border-gray-100 shadow-sm flex flex-col justify-center items-center text-center">
            <span className="text-6xl font-black text-gray-950 mb-1">{stats.average_rating}</span>
            <div className="mb-3">
              {displayStars(stats.average_rating)}
            </div>
            <h3 className="font-bold text-gray-900 text-lg">Overall Rating</h3>
            <p className="text-gray-400 text-sm mt-1">Based on {stats.total_reviews.toLocaleString()} reviews</p>
          </div>

          {/* Individual Star Cards */}
          <div className="md:col-span-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* Total Reviews Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col justify-between hover:border-[#FF8C42] transition-all duration-300">
              <div className="w-10 h-10 bg-[#FFF3EB] text-[#FF8C42] rounded-xl flex items-center justify-center mb-3">
                <FiMessageSquare className="w-5 h-5" />
              </div>
              <div>
                <span className="text-2xl font-extrabold text-gray-900 block mb-0.5">{stats.total_reviews.toLocaleString()}</span>
                <span className="text-xs text-gray-400 font-medium uppercase tracking-wider block">Total Reviews</span>
              </div>
            </div>

            {/* 5 Star Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col justify-between hover:border-[#FF8C42] transition-all duration-300">
              <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-3">
                <FaStar className="w-4 h-4 fill-current" />
              </div>
              <div>
                <span className="text-2xl font-extrabold text-gray-900 block mb-0.5">{stats.star_5.toLocaleString()}</span>
                <span className="text-xs text-gray-400 font-medium uppercase tracking-wider block">5 Star Reviews</span>
              </div>
            </div>

            {/* 4 Star Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col justify-between hover:border-[#FF8C42] transition-all duration-300">
              <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-3">
                <FaStar className="w-4 h-4 fill-current" />
              </div>
              <div>
                <span className="text-2xl font-extrabold text-gray-900 block mb-0.5">{stats.star_4.toLocaleString()}</span>
                <span className="text-xs text-gray-400 font-medium uppercase tracking-wider block">4 Star Reviews</span>
              </div>
            </div>

            {/* 3 Star Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col justify-between hover:border-[#FF8C42] transition-all duration-300">
              <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-3">
                <FaStar className="w-4 h-4 fill-current" />
              </div>
              <div>
                <span className="text-2xl font-extrabold text-gray-900 block mb-0.5">{stats.star_3.toLocaleString()}</span>
                <span className="text-xs text-gray-400 font-medium uppercase tracking-wider block">3 Star Reviews</span>
              </div>
            </div>

            {/* 2 Star Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col justify-between hover:border-[#FF8C42] transition-all duration-300">
              <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-3">
                <FaStar className="w-4 h-4 fill-current" />
              </div>
              <div>
                <span className="text-2xl font-extrabold text-gray-900 block mb-0.5">{stats.star_2.toLocaleString()}</span>
                <span className="text-xs text-gray-400 font-medium uppercase tracking-wider block">2 Star Reviews</span>
              </div>
            </div>

            {/* 1 Star Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col justify-between hover:border-[#FF8C42] transition-all duration-300">
              <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-3">
                <FaStar className="w-4 h-4 fill-current" />
              </div>
              <div>
                <span className="text-2xl font-extrabold text-gray-900 block mb-0.5">{stats.star_1.toLocaleString()}</span>
                <span className="text-xs text-gray-400 font-medium uppercase tracking-wider block">1 Star Reviews</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Filter Column & Main Review list split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Filter Sidebar */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm lg:col-span-3 sticky top-24 space-y-8">
            <h2 className="text-xl font-bold text-gray-900 pb-4 border-b border-gray-100 flex items-center justify-between">
              Filter Reviews
            </h2>

            {/* Rating Filter Checkboxes */}
            <div>
              <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider mb-4">Rating</h3>
              <div className="space-y-3">
                {[5, 4, 3, 2, 1].map((starVal) => {
                  const isChecked = selectedRatings.includes(starVal);
                  const key = `star_${starVal}`;
                  const count = stats[key] || 0;
                  return (
                    <label key={starVal} className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleRatingFilterChange(starVal)}
                          className="w-4 h-4 rounded text-[#FF8C42] border-gray-300 focus:ring-[#FF8C42]"
                        />
                        <span className="text-sm text-gray-600 font-medium group-hover:text-gray-900">
                          {starVal} Stars
                        </span>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <FaStar 
                              key={i} 
                              className={`w-3 h-3 ${i < starVal ? 'text-amber-500 fill-current' : 'text-gray-200 fill-current'}`} 
                            />
                          ))}
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 font-semibold bg-gray-50 px-2 py-0.5 rounded-full">
                        ({count})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Review For Category Filter */}
            <div>
              <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider mb-4">Review For</h3>
              <div className="space-y-3">
                {[
                  { value: 'all', label: 'All' },
                  { value: 'designers', label: 'Designers' },
                  { value: 'projects', label: 'Projects' },
                  { value: 'services', label: 'Services' }
                ].map((item) => (
                  <label key={item.value} className="flex items-center gap-3 cursor-pointer group">
                    <input
                      type="radio"
                      name="review_for_filter"
                      checked={reviewFor === item.value}
                      onChange={() => handleReviewForChange(item.value)}
                      className="w-4 h-4 text-[#FF8C42] border-gray-300 focus:ring-[#FF8C42]"
                    />
                    <span className="text-sm text-gray-600 font-medium group-hover:text-gray-900">
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Sort By selector */}
            <div>
              <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider mb-3">Sort By</h3>
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={handleSortChange}
                  className="w-full bg-gray-50 text-gray-800 text-sm font-semibold p-3 pr-10 rounded-xl outline-none border border-gray-200 focus:bg-white focus:border-[#FF8C42] focus:ring-1 focus:ring-[#FF8C42] appearance-none transition-all cursor-pointer"
                >
                  <option value="recent">Most Recent</option>
                  <option value="highest">Highest Rating</option>
                  <option value="lowest">Lowest Rating</option>
                </select>
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                  <FiChevronDown className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          {/* Right Main Reviews list */}
          <div className="lg:col-span-9 space-y-6" id="reviews-list-container">
            
            {/* Reviews Header row */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  All Reviews ({filteredCount.toLocaleString()})
                </h2>
                <p className="text-gray-400 text-xs mt-0.5">
                  Showing {(reviews.length > 0 ? (currentPage - 1) * 5 + 1 : 0)} - {Math.min(currentPage * 5, filteredCount)} of {filteredCount}
                </p>
              </div>

              <button
                onClick={handleWriteReviewClick}
                className="bg-[#FF8C42] hover:bg-[#e0752f] text-white px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all duration-200 shadow-lg shadow-[#FF8C42]/20"
              >
                <FiPlus className="w-4 h-4 stroke-[2.5]" /> Write a Review
              </button>
            </div>

            {/* List Container */}
            {loading ? (
              <div className="bg-white rounded-2xl p-16 text-center border border-gray-100 shadow-sm">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#FF8C42] mx-auto mb-4"></div>
                <p className="text-gray-500 font-medium">Loading reviews...</p>
              </div>
            ) : error ? (
              <div className="bg-white rounded-2xl p-16 text-center border border-red-100 shadow-sm">
                <p className="text-red-500 font-semibold mb-2">{error}</p>
                <button 
                  onClick={fetchReviews} 
                  className="text-[#FF8C42] underline text-sm font-bold hover:text-[#e0752f]"
                >
                  Try Again
                </button>
              </div>
            ) : reviews.length === 0 ? (
              <div className="bg-white rounded-2xl p-16 text-center border border-gray-100 shadow-sm">
                <p className="text-gray-400 font-medium text-lg">No reviews found matching your filters.</p>
                <button 
                  onClick={() => {
                    setSelectedRatings([]);
                    setReviewFor('all');
                    setSortBy('recent');
                  }} 
                  className="mt-4 bg-gray-100 hover:bg-gray-200 text-gray-700 px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {reviews.map((review) => {
                  const finalImage = review.image_url 
                    ? (review.image_url.startsWith('http') ? review.image_url : `http://localhost:5000${review.image_url}`)
                    : null;

                  return (
                    <div 
                      key={review.id} 
                      className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 grid grid-cols-1 md:grid-cols-12 gap-6 relative"
                    >
                      {/* Left: Review Info (Grid Span 9 or 12 depending on whether there's an image) */}
                      <div className={finalImage ? 'md:col-span-9 space-y-4' : 'md:col-span-12 space-y-4'}>
                        {/* Header: User avatar, Name, Verified */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100 border border-gray-100 flex items-center justify-center text-gray-400 font-bold uppercase text-lg">
                              <FiUser className="w-5 h-5 text-[#FF8C42]" />
                            </div>
                            <div>
                              <h4 className="font-extrabold text-gray-900 leading-snug">{review.reviewer_name}</h4>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-xs text-gray-400 font-semibold">{review.reviewer_role || 'Client'}</span>
                                {review.is_verified ? (
                                  <span className="bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-100 flex items-center gap-0.5">
                                    <FiCheck className="w-2.5 h-2.5 stroke-[3]" /> Verified
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          {/* Date and rating info */}
                          <div className="text-right">
                            <span className="text-xs text-gray-400 font-medium block">
                              {formatRelativeDate(review.created_at)}
                            </span>
                          </div>
                        </div>

                        {/* Stars Rating inline */}
                        <div className="flex items-center gap-2">
                          {displayStars(review.rating)}
                          <span className="text-sm font-bold text-gray-900 mt-0.5">{parseFloat(review.rating).toFixed(1)}</span>
                        </div>

                        {/* Title and Comment Body */}
                        <div>
                          <h5 className="font-extrabold text-gray-900 text-lg mb-1 leading-snug">
                            {review.title}
                          </h5>
                          <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-line font-medium">
                            {review.comment}
                          </p>
                        </div>

                        {/* Project Tag */}
                        {review.project_name ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-[#FF8C42] bg-[#FFF3EB] px-3 py-1.5 rounded-full font-bold">
                            <FiFolder className="w-3.5 h-3.5 fill-none" />
                            <span>Project: {review.project_name}</span>
                          </div>
                        ) : null}
                      </div>

                      {/* Right: Optional Project image thumbnail */}
                      {finalImage ? (
                        <div className="md:col-span-3 flex md:justify-end items-center">
                          <img
                            src={finalImage}
                            alt={review.project_name || 'Project Review Thumbnail'}
                            className="w-full md:w-40 h-28 object-cover rounded-xl shadow-sm border border-gray-100 hover:opacity-95 transition-opacity cursor-pointer"
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Controls */}
            {!loading && totalPages > 1 && (
              <div className="flex items-center justify-center gap-1.5 pt-4">
                {/* Prev Button */}
                <button
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                  className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:border-[#FF8C42] hover:text-[#FF8C42] disabled:opacity-40 disabled:pointer-events-none transition-all bg-white font-medium"
                >
                  <FiChevronLeft className="w-4 h-4" />
                </button>

                {/* Page Numbers */}
                {getPageNumbers().map((pageNum) => {
                  const isActive = pageNum === currentPage;
                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm transition-all ${
                        isActive
                          ? 'bg-[#FF8C42] text-white shadow-md shadow-[#FF8C42]/20'
                          : 'border border-gray-200 text-gray-600 hover:border-[#FF8C42] hover:text-[#FF8C42] bg-white'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                {/* Next Button */}
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                  className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:border-[#FF8C42] hover:text-[#FF8C42] disabled:opacity-40 disabled:pointer-events-none transition-all bg-white font-medium"
                >
                  <FiChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

          </div>

        </div>
      </div>

      {/* 4. Write a Review Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-gray-950/60 backdrop-blur-sm transition-opacity duration-300">
          
          <div className="bg-white w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-gray-100 flex flex-col relative animate-in fade-in zoom-in duration-200">
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">Write a Review</h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="px-6 py-6 overflow-y-auto max-h-[80vh]">
              {submitSuccess ? (
                <div className="text-center py-10 space-y-4">
                  <div className="w-20 h-20 bg-emerald-50 border-2 border-emerald-200 rounded-full flex items-center justify-center mx-auto animate-bounce shadow-md">
                    <FiCheck className="text-emerald-600 text-4xl stroke-[3]" />
                  </div>
                  <h4 className="text-gray-900 text-2xl font-extrabold">Thank You!</h4>
                  <p className="text-gray-500 font-medium">Your review has been submitted successfully.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-5">
                  
                  {formError && (
                    <div className="bg-red-50 text-red-600 px-4 py-3 rounded-xl text-sm font-semibold border border-red-100 flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-600"></div>
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Reviewer Name */}
                  <div>
                    <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Your Name *</label>
                    <input
                      type="text"
                      name="reviewer_name"
                      value={formData.reviewer_name}
                      onChange={handleInputChange}
                      required
                      placeholder="e.g. Sarah Johnson"
                      className="w-full bg-gray-50 text-gray-900 text-sm font-semibold p-3.5 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-[#FF8C42] focus:ring-1 focus:ring-[#FF8C42] transition-all"
                    />
                  </div>

                  {/* Reviewer Role & Review Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Your Role</label>
                      <input
                        type="text"
                        name="reviewer_role"
                        value={formData.reviewer_role}
                        onChange={handleInputChange}
                        placeholder="e.g. Client / Guest"
                        className="w-full bg-gray-50 text-gray-900 text-sm font-semibold p-3.5 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-[#FF8C42] focus:ring-1 focus:ring-[#FF8C42] transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Review Category</label>
                      <div className="relative">
                        <select
                          name="review_for"
                          value={formData.review_for}
                          onChange={handleInputChange}
                          className="w-full bg-gray-50 text-gray-900 text-sm font-semibold p-3.5 pr-10 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-[#FF8C42] focus:ring-1 focus:ring-[#FF8C42] appearance-none transition-all cursor-pointer"
                        >
                          <option value="all">General / All</option>
                          <option value="designers">Designers</option>
                          <option value="projects">Projects</option>
                          <option value="services">Services</option>
                        </select>
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                          <FiChevronDown className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Rating Score Selection */}
                  <div>
                    <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Rating Star Score *</label>
                    <div className="flex items-center gap-2 bg-gray-50 p-3 rounded-xl border border-gray-200 w-fit">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const isFilled = star <= formData.rating;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() => handleRatingSelect(star)}
                            className="text-2xl hover:scale-110 active:scale-95 transition-all focus:outline-none"
                          >
                            <FaStar className={`w-8 h-8 ${isFilled ? 'text-amber-500 fill-current' : 'text-gray-200 fill-current'}`} />
                          </button>
                        );
                      })}
                      <span className="text-sm font-extrabold text-gray-900 ml-2 bg-white px-2.5 py-1 rounded-lg border border-gray-100 shadow-sm">
                        {formData.rating}.0 / 5.0
                      </span>
                    </div>
                  </div>

                  {/* Project Name */}
                  <div>
                    <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Project Name (Optional)</label>
                    <input
                      type="text"
                      name="project_name"
                      value={formData.project_name}
                      onChange={handleInputChange}
                      placeholder="e.g. Modern Living Room Design"
                      className="w-full bg-gray-50 text-gray-900 text-sm font-semibold p-3.5 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-[#FF8C42] focus:ring-1 focus:ring-[#FF8C42] transition-all"
                    />
                  </div>

                  {/* Review Title */}
                  <div>
                    <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Review Title *</label>
                    <input
                      type="text"
                      name="title"
                      value={formData.title}
                      onChange={handleInputChange}
                      required
                      placeholder="Summarize your experience in one sentence"
                      className="w-full bg-gray-50 text-gray-900 text-sm font-semibold p-3.5 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-[#FF8C42] focus:ring-1 focus:ring-[#FF8C42] transition-all"
                    />
                  </div>

                  {/* Review Description */}
                  <div>
                    <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Review Message *</label>
                    <textarea
                      name="comment"
                      value={formData.comment}
                      onChange={handleInputChange}
                      required
                      placeholder="Share details of your experience with DecorLK..."
                      rows="4"
                      className="w-full bg-gray-50 text-gray-900 text-sm font-semibold p-3.5 rounded-xl border border-gray-200 outline-none focus:bg-white focus:border-[#FF8C42] focus:ring-1 focus:ring-[#FF8C42] transition-all resize-none"
                    ></textarea>
                  </div>

                  {/* Image Upload Area */}
                  <div>
                    <label className="block text-gray-700 text-xs font-bold uppercase tracking-wider mb-2">Project Image (Optional)</label>
                    {imagePreview ? (
                      <div className="relative border border-gray-100 rounded-xl overflow-hidden w-full h-40 bg-gray-50 flex items-center justify-center">
                        <img src={imagePreview} alt="Selected preview" className="h-full object-contain" />
                        <button
                          type="button"
                          onClick={removeSelectedImage}
                          className="absolute top-2 right-2 bg-gray-950/70 hover:bg-gray-950 text-white p-1.5 rounded-lg transition-colors"
                        >
                          <FiX className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-gray-200 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer hover:border-[#FF8C42] hover:bg-[#FFF3EB]/10 transition-all bg-gray-50">
                        <FiUpload className="w-8 h-8 text-gray-400 mb-2" />
                        <span className="text-sm font-bold text-gray-600">Click to upload photo</span>
                        <span className="text-xs text-gray-400 mt-1">PNG, JPG, JPEG (Max 5MB)</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageChange}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#FF8C42] hover:bg-[#e0752f] text-white py-4 rounded-xl font-bold text-base hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-60 disabled:pointer-events-none flex items-center justify-center gap-2 shadow-lg shadow-[#FF8C42]/20 mt-2"
                  >
                    {submitting ? (
                      <>
                        <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                        </svg>
                        <span>Submitting Review...</span>
                      </>
                    ) : (
                      <span>Submit Review</span>
                    )}
                  </button>

                </form>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default Review;