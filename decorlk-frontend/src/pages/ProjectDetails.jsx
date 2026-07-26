import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FiArrowLeft, FiUser, FiDollarSign, FiTag, FiCalendar, FiArrowRight } from 'react-icons/fi';

function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeImage, setActiveImage] = useState(null);

  useEffect(() => {
    const fetchProjectDetails = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`http://localhost:5000/api/projects/${id}`);
        setProject(res.data);
        if (res.data.images && res.data.images.length > 0) {
          setActiveImage(res.data.images[0].image_url);
        } else if (res.data.image_url) {
          setActiveImage(res.data.image_url);
        }
      } catch (err) {
        console.error('Error fetching project details:', err);
        setError(err.response?.data?.message || 'Project not found or server error');
      } finally {
        setLoading(false);
      }
    };

    fetchProjectDetails();
  }, [id]);

  const formatCurrency = (amount) => {
    if (!amount) return 'N/A';
    return new Intl.NumberFormat('en-LK', {
      style: 'currency',
      currency: 'LKR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 pt-32 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-orange-500 border-t-transparent mx-auto"></div>
          <p className="text-gray-500 font-semibold">Loading project details...</p>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-gray-50 pt-32 px-4">
        <div className="max-w-md mx-auto bg-white rounded-3xl p-8 shadow-xl text-center border border-gray-150 space-y-6">
          <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto border border-red-100">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-gray-900">Project Not Found</h2>
            <p className="text-gray-500 text-sm font-medium">{error || "The project you're looking for doesn't exist or was removed."}</p>
          </div>
          <button
            onClick={() => navigate('/projects')}
            className="w-full bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] text-white py-3.5 rounded-xl font-bold hover:opacity-90 transition shadow-lg flex items-center justify-center gap-2"
          >
            <FiArrowLeft /> Back to Projects
          </button>
        </div>
      </div>
    );
  }

  // Determine fallback image if none are available
  const allImages = project.images && project.images.length > 0
    ? project.images
    : project.image_url 
      ? [{ id: 'main', image_url: project.image_url }]
      : [];

  return (
    <div className="min-h-screen bg-gray-50/50 pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Breadcrumbs and back button */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-gray-900 transition bg-white px-4 py-2.5 rounded-xl shadow-sm border border-gray-150 w-fit"
          >
            <FiArrowLeft size={16} /> Back
          </button>
          
          <div className="text-xs font-semibold text-gray-400 flex items-center gap-2">
            <Link to="/" className="hover:text-gray-600">Home</Link>
            <span>/</span>
            <Link to="/projects" className="hover:text-gray-600">Projects</Link>
            <span>/</span>
            <span className="text-gray-600 truncate max-w-[200px]">{project.title}</span>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Images (7 Cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-3xl p-3 border border-gray-150 shadow-sm overflow-hidden">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-gray-100">
                <img
                  src={activeImage ? `http://localhost:5000${activeImage}` : 'https://placehold.co/800x600?text=No+Image+Available'}
                  alt={project.title}
                  className="w-full h-full object-cover transition-all duration-300"
                  onError={(e) => {
                    e.target.src = 'https://placehold.co/800x600?text=Image+Load+Error';
                  }}
                />
              </div>
            </div>

            {/* Thumbnail Gallery */}
            {allImages.length > 1 && (
              <div className="grid grid-cols-5 gap-3">
                {allImages.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    onClick={() => setActiveImage(img.image_url)}
                    className={`aspect-[4/3] rounded-xl overflow-hidden border bg-white p-1 transition ${
                      activeImage === img.image_url
                        ? 'ring-2 ring-orange-500 border-transparent scale-95'
                        : 'border-gray-200 hover:border-gray-400 hover:scale-102'
                    }`}
                  >
                    <img
                      src={`http://localhost:5000${img.image_url}`}
                      alt={`${project.title} thumb ${idx + 1}`}
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => {
                        e.target.src = 'https://placehold.co/200x150?text=Error';
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Details & Specs (5 Cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Project Base Card */}
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-gray-150 shadow-sm space-y-6">
              
              {/* Category Badges & Title */}
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {project.categories && project.categories.map(cat => (
                    <span key={cat.id} className="bg-orange-50 text-orange-600 font-bold text-[10px] tracking-wider uppercase px-2.5 py-1 rounded-md border border-orange-100">
                      {cat.name}
                    </span>
                  ))}
                  {project.style && (
                    <span className="bg-slate-50 text-slate-600 font-bold text-[10px] tracking-wider uppercase px-2.5 py-1 rounded-md border border-slate-150">
                      {project.style} Style
                    </span>
                  )}
                </div>
                
                <h1 className="text-2xl md:text-3xl font-black text-gray-900 leading-tight">
                  {project.title}
                </h1>
              </div>

              {/* Specs & Highlights */}
              <div className="grid grid-cols-2 gap-4 border-y border-gray-100 py-6">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-gray-400 flex items-center gap-1.5">
                    <FiDollarSign className="text-orange-500" /> Project Budget
                  </span>
                  <p className="text-base font-black text-gray-900">
                    {formatCurrency(project.budget)}
                  </p>
                </div>
                
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-gray-400 flex items-center gap-1.5">
                    <FiUser className="text-orange-500" /> Designer
                  </span>
                  <p className="text-base font-bold text-gray-900">
                    {project.designer || 'DecorLK Studio'}
                  </p>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider">Project Overview</h3>
                <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-line font-medium">
                  {project.description || 'No description provided for this project. Experience contemporary space design tailored to luxury living and modern aesthetics.'}
                </p>
              </div>
            </div>

            {/* Premium CTA Card */}
            <div className="bg-gradient-to-br from-[#0A0F1F] to-[#16223F] text-white rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden border border-white/10">
              {/* Subtle design element */}
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-orange-500/10 rounded-full blur-3xl"></div>
              
              <div className="relative space-y-5">
                <div className="bg-orange-500/10 text-orange-400 border border-orange-500/30 rounded-xl px-3.5 py-1.5 text-[10px] font-bold tracking-wider uppercase w-fit">
                  Estimate Your Budget
                </div>
                
                <h3 className="text-lg md:text-xl font-extrabold leading-snug">
                  Want a similar design for your home?
                </h3>
                
                <p className="text-white/70 text-xs font-medium leading-relaxed">
                  Take our interactive Style Quiz to discover your interior aesthetic preference and get an immediate, itemized budget calculation.
                </p>
                
                <Link
                  to="/StartProjectIntro"
                  className="w-full bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] text-white py-3.5 rounded-xl font-bold hover:opacity-95 transition shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 group active:scale-98"
                >
                  Start Style Quiz <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}

export default ProjectDetails;
