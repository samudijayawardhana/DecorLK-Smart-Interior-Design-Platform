import { useNavigate, Link } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { FiHome, FiSearch, FiArrowRight, FiUser, FiLogOut, FiPackage, FiSettings } from 'react-icons/fi';

const Navbar = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) setUser(JSON.parse(storedUser));

    const handleClickOutside = (e) => {
      if (dropdownRef.current &&!dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
    setDropdownOpen(false);
    navigate('/');
    window.location.reload();
  };

  
  const handleStartProject = () => {
    if (user) {
      navigate('/StartProjectIntro');
    } else {
      navigate('/login');
    }
  };

  return (
    <nav className="bg-gray-200 backdrop-blur-md sticky top-0 z-40 border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
        <div className="flex items-center gap-12">
          <div onClick={() => navigate('/')} className="flex items-center gap-2 cursor-pointer">
            <FiHome className="text-[#FF8C42] text-3xl" />
            <span className="text-4xl font-bold text-gray-900">DecorLK</span>
          </div>
          <div className="hidden md:flex gap-8 text-black-600">
            <Link to="/" className="hover:text-gray-900">Home</Link>
            <Link to="/how-it-works" className="hover:text-gray-900">How It Works</Link>
            <Link to="/about" className="hover:text-gray-900">About Us</Link>
            <Link to="/projects" className="hover:text-gray-900">Projects</Link>
            <Link to="/review" className="hover:text-gray-900">Review</Link>
            <Link to="/contact" className="hover:text-gray-900">Contact Us</Link>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button className="p-2 hover:bg-gray-100 rounded-lg">
            <FiSearch size={18} />
          </button>

          
          <button
            onClick={handleStartProject}
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-100"
          >
            Start Your Project
          </button>

          {user? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2 border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-100"
              >
                <FiUser size={16} />
                <span className="max-w-[120px] truncate">{user.name || user.email}</span>
                <svg className={`w-4 h-4 transition-transform ${dropdownOpen? 'rotate-180' : ''}`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border-gray-100 py-2 z-50">
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {user.name || 'User'}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>

                  <div className="py-1">
                    <Link
                      to={user.role === 'admin' ? '/admin' : user.role === 'designer' ? '/designer-dashboard' : '/my-projects'}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <FiPackage size={18} className="text-gray-500" />
                      {user.role === 'admin' ? 'Admin Dashboard' : user.role === 'designer' ? 'Designer Dashboard' : 'My Projects'}
                    </Link>
                    
                  </div>

                  <div className="border-t border-gray-100 py-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                    >
                      <FiLogOut size={18} />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-100"
            >
              Login <FiArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;