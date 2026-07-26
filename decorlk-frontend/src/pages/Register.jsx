import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { FiHome } from 'react-icons/fi';

function Register() {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: ''
  });
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');  // add this
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!agreeTerms) {
      setError('Please agree to Terms and Privacy Policy');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      await axios.post('http://localhost:5000/api/register', {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        password: formData.password
      });
      
      
      setSuccessMsg('Registration successful! Redirecting to sign in...');
      
      
      setTimeout(() => {
        navigate('/login');
      }, 2000);

    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl overflow-hidden max-w-5xl grid w-full grid-cols-1 md:grid-cols-2">
        
        {/* Left Side - Form */}
        <div className="p-8 md:p-12 flex-col justify-center">
          <div className="mb-8">
            <Link to="/" className="flex items-center gap-2 text-2xl font-bold text-decor-navy mb-8">
              <FiHome className="text-decor-orange" />
              DecorLK
            </Link>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              Create your DecorLK account
            </h1>
            <p className="text-gray-600">Start designing your dream space today.</p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 text-sm">
              {error}
            </div>
          )}

          {/* Success Message - meka add kala */}
          {successMsg && (
            <div className="bg-green-50 border-green-200 text-green-700 px-4 py-3 rounded-lg mb-6 text-sm">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                First name *
              </label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                placeholder="How do we address you?"
                className="w-full px-4 py-3 border-gray-300 rounded-lg focus:ring-2 focus:ring-decor-orange focus:border-transparent outline-none transition"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Last name *
              </label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                placeholder="Please enter your last name"
                className="w-full px-4 py-3 border-gray-300 rounded-lg focus:ring-2 focus:ring-decor-orange focus:border-transparent outline-none transition"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Email address *
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Where should we write to you?"
                className="w-full px-4 py-3 border-gray-300 rounded-lg focus:ring-2 focus:ring-decor-orange focus:border-transparent outline-none transition"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Password *
              </label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your strongest password"
                className="w-full px-4 py-3 border-gray-300 rounded-lg focus:ring-2 focus:ring-decor-orange focus:border-transparent outline-none transition"
                required
              />
            </div>

            <div className="flex items-start gap-2 pt-2">
              <input
                type="checkbox"
                id="terms"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-1 w-4 h-4 text-decor-orange border-gray-300 rounded focus:ring-decor-orange"
              />
              <label htmlFor="terms" className="text-sm text-gray-600">
                By signing up, you agree to our{' '}
                <Link to="/terms" className="text-decor-orange hover:text-decor-yellow font-semibold">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-decor-orange hover:text-decor-yellow font-semibold">
                  Privacy Policy
                </Link>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] text-white py-3.5 rounded-lg font-bold hover:opacity-90 transition shadow-lg disabled:opacity-50 mt-6"
            >
              {loading? 'Creating Account...' : 'Sign Up'}
            </button>
          </form>

          <p className="text-center text-gray-600 mt-8">
            Already have an account?{' '}
            <Link to="/login" className="text-decor-orange font-semibold hover:text-decor-yellow">
              Sign in
            </Link>
          </p>
        </div>

        {/* Right Side - Image */}
        <div className="hidden md:block relative">
          <img
            src="login.jpg"
            alt="Interior Design"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent"></div>
        </div>

      </div>
    </div>
  );
}

export default Register;