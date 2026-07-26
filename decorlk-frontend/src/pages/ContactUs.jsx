import { useState } from 'react';
import { FiPhone, FiMail, FiMapPin, FiSend, FiCheck, FiClock } from 'react-icons/fi';
import axios from 'axios';

function ContactUs() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post('http://localhost:5000/api/leads', form);
      setSubmitted(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
      setTimeout(() => setSubmitted(false), 5000);
    } catch (err) {
      alert('Failed to send message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 bg-gradient-to-br from-gray-100 via-white to-[#FFF0E6] relative overflow-hidden">
      {/* Decorative Blobs */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-orange-200 rounded-full blur-3xl -z-0 opacity-30"></div>
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-orange-200 rounded-full blur-3xl -z-0 opacity-30"></div>
      <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-orange-200 rounded-full blur-3xl -z-0 opacity-30"></div>

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Hero Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-20 items-center">
          <div>
            <h1 className="text-5xl md:text-7xl font-bold text-gray-900 mb-4 leading-tight">
              Get In <span className="bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] bg-clip-text text-transparent">Touch</span>
            </h1>
            <p className="text-gray-600 text-lg mb-8 leading-relaxed">
              Have a project in mind? Let's discuss how we can bring your vision to life.
              From concept to completion, we transform spaces into masterpieces.
            </p>
            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 bg-orange-100 rounded-xl flex items-center justify-center">
                  <FiClock className="text-[#FF8C42] text-2xl" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">24h</p>
                  <p className="text-gray-600 text-sm">Quick Response</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative">
            <img
              src="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=2000"
              alt="Interior Design"
              className="rounded-3xl shadow-2xl w-full h-[500px] object-cover"
            />
            <div className="absolute -bottom-6 -left-6 w-32 h-32 bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] rounded-2xl -z-10"></div>
            <div className="absolute -top-6 -right-6 w-24 h-24 bg-orange-100 rounded-2xl -z-10"></div>
          </div>
        </div>

        {/* Contact Cards + Form */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
          {/* Contact Info Cards */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-xl border-2 border-orange-50 hover:border-[#FF8C42] hover:shadow-2xl hover:shadow-[#FF8C42]/20 hover:scale-105 transition-all duration-300">
              <div className="w-14 h-14 bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] rounded-xl flex items-center justify-center mb-4 shadow-lg shadow-[#FF8C42]/30">
                <FiPhone className="text-white text-2xl" />
              </div>
              <h3 className="text-gray-900 font-bold text-lg mb-2">Phone</h3>
              <p className="text-gray-600">+94 77 123 4567</p>
              <p className="text-gray-600">+94 11 234 5678</p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xl border-2 border-orange-50 hover:border-[#FF8C42] hover:shadow-2xl hover:shadow-[#FF8C42]/20 hover:scale-105 transition-all duration-300">
              <div className="w-14 h-14 bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] rounded-xl flex items-center justify-center mb-4 shadow-lg shadow-[#FF8C42]/30">
                <FiMail className="text-white text-2xl" />
              </div>
              <h3 className="text-gray-900 font-bold text-lg mb-2">Email</h3>
              <p className="text-gray-600">hello@decorlk.com</p>
              <p className="text-gray-600">support@decorlk.com</p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-xl border-2 border-orange-50 hover:border-[#FF8C42] hover:shadow-2xl hover:shadow-[#FF8C42]/20 hover:scale-105 transition-all duration-300">
              <div className="w-14 h-14 bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] rounded-xl flex items-center justify-center mb-4 shadow-lg shadow-[#FF8C42]/30">
                <FiMapPin className="text-white text-2xl" />
              </div>
              <h3 className="text-gray-900 font-bold text-lg mb-2">Location</h3>
              <p className="text-gray-600">123 Galle Road,</p>
              <p className="text-gray-600">Colombo 03, Sri Lanka</p>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl p-8 shadow-2xl border-2 border-orange-50">
              <h2 className="text-3xl font-bold text-gray-900 mb-6">Send Us a Message</h2>

              {submitted? (
                <div className="text-center py-12">
                  <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
                    <FiCheck className="text-green-600 text-4xl" />
                  </div>
                  <h3 className="text-gray-900 text-2xl font-bold mb-2">Message Sent!</h3>
                  <p className="text-gray-600">We'll get back to you within 24 hours.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-gray-700 text-sm font-semibold mb-2">Full Name *</label>
                      <input type="text" value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="w-full bg-gray-50 text-gray-900 p-4 rounded-lg outline-none focus:ring-2 focus:ring-[#FF8C42] transition border border-gray-200 focus:bg-white focus:border-[#FF8C42] placeholder:text-gray-400" placeholder="John Doe" required />
                    </div>
                    <div>
                      <label className="block text-gray-700 text-sm font-semibold mb-2">Email Address *</label>
                      <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full bg-gray-50 text-gray-900 p-4 rounded-lg outline-none focus:ring-2 focus:ring-[#FF8C42] transition border border-gray-200 focus:bg-white focus:border-[#FF8C42] placeholder:text-gray-400" placeholder="john@example.com" required />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-gray-700 text-sm font-semibold mb-2">Phone Number</label>
                      <input type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="w-full bg-gray-50 text-gray-900 p-4 rounded-lg outline-none focus:ring-2 focus:ring-[#FF8C42] transition border border-gray-200 focus:bg-white focus:border-[#FF8C42] placeholder:text-gray-400" placeholder="+94 77 123 4567" />
                    </div>
                    <div>
                      <label className="block text-gray-700 text-sm font-semibold mb-2">Subject</label>
                      <input type="text" value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} className="w-full bg-gray-50 text-gray-900 p-4 rounded-lg outline-none focus:ring-2 focus:ring-[#FF8C42] transition border border-gray-200 focus:bg-white focus:border-[#FF8C42] placeholder:text-gray-400" placeholder="Project Inquiry" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-gray-700 text-sm font-semibold mb-2">Message *</label>
                    <textarea value={form.message} onChange={e => setForm({...form, message: e.target.value})} className="w-full bg-gray-50 text-gray-900 p-4 rounded-lg outline-none focus:ring-2 focus:ring-[#FF8C42] transition h-40 resize-none border border-gray-200 focus:bg-white focus:border-[#FF8C42] placeholder:text-gray-400" placeholder="Tell us about your project..." required />
                  </div>

                  <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] text-white py-4 rounded-lg font-bold text-lg hover:opacity-90 hover:scale-[1.02] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-[#FF8C42]/40">
                    {loading? (
                      <>
                        <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                        </svg>
                        Sending...
                      </>
                    ) : (
                      <>
                        <FiSend /> Send Message
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Map Section */}
        <div className="bg-white rounded-2xl p-2 border-2 border-orange-50 overflow-hidden shadow-2xl">
          <iframe
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3960.798511757686!2d79.85094967499722!3d6.927079593069266!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ae2593b1a1a1a1b%3A0x1a1a!2sGalle%20Rd%2C%20Colombo!5e0!3m2!1sen!2slk!4v1700000000000!5m2!1sen!2slk"
            width="100%"
            height="450"
            style={{ border: 0, borderRadius: '14px' }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="DecorLK Location"
          ></iframe>
        </div>
      </div>
    </div>
  );
}

export default ContactUs;