import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { FiHome, FiMail } from 'react-icons/fi';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await axios.post('http://localhost:5000/api/forgot-password', { email });
      setMessage(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl overflow-hidden max-w-md w-full p-8 md:p-12">
        <Link to="/" className="flex items-center gap-2 text-2xl font-bold text-decor-navy mb-8">
          <FiHome className="text-decor-orange" />
          DecorLK
        </Link>

        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-r from-decor-orange to-decor-yellow rounded-full flex items-center justify-center mx-auto mb-4">
            <FiMail className="text-white" size={32} />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Forgot Password?</h1>
          <p className="text-gray-600">Enter your email and we'll send you a reset link.</p>
        </div>

        {message && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-6 text-sm">
            {message}
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Email address *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-decor-orange focus:border-transparent outline-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-decor-orange to-decor-yellow text-white py-3.5 rounded-lg font-bold hover:opacity-90 transition shadow-lg disabled:opacity-50"
          >
            {loading? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        <p className="text-center text-gray-600 mt-6">
          Remember your password?{' '}
          <Link to="/login" className="text-decor-orange font-semibold hover:text-decor-yellow">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPassword;