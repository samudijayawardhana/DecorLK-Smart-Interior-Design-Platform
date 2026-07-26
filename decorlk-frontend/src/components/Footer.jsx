import { Link } from 'react-router-dom';
import { FiHome,FiFacebook, FiInstagram, FiTwitter, FiLinkedin, FiMail, FiPhone, FiMapPin, FiArrowRight } from 'react-icons/fi';

function Footer() {
  return (
    <footer className="bg-brown-50 text-gray-700 border-t border-sky-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          
          {/* Column 1: Logo & Social */}
          <div>
            <div className="flex items-center gap-2 mb-6">
              
              
              
               <FiHome className="text-[#FF8C42] text-3xl" />
                          <span className="text-3xl font-bold text-gray-900">DecorLK</span>
              
            </div>
            <p className="text-gray-600 mb-6 leading-relaxed">
              Transform your space with professional interior design.
              We bring your dream home to life with expert designers.
            </p>
            <div className="flex gap-4">
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 bg-white hover:bg-[#FF8C42] hover:text-white text-gray-600 rounded-lg flex items-center justify-center transition shadow-sm">
                <FiFacebook />
              </a>
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 bg-white hover:bg-[#FF8C42] hover:text-white text-gray-600 rounded-lg flex items-center justify-center transition shadow-sm">
                <FiInstagram />
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 bg-white hover:bg-[#FF8C42] hover:text-white text-gray-600 rounded-lg flex items-center justify-center transition shadow-sm">
                <FiTwitter />
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 bg-white hover:bg-[#FF8C42] hover:text-white text-gray-600 rounded-lg flex items-center justify-center transition shadow-sm">
                <FiLinkedin />
              </a>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-gray-900 font-semibold mb-6">Quick Links</h3>
            <ul className="space-y-4">
              <li><Link to="/how-it-works" className="text-gray-600 hover:text-[#FF8C42] flex items-center gap-2 transition"><FiArrowRight size={14}/> How It Works</Link></li>
              <li><Link to="/projects" className="text-gray-600 hover:text-[#FF8C42] flex items-center gap-2 transition"><FiArrowRight size={14}/> Design Portfolio</Link></li>
              <li><Link to="/pricing" className="text-gray-600 hover:text-[#FF8C42] flex items-center gap-2 transition"><FiArrowRight size={14}/> Pricing Plans</Link></li>
              <li><Link to="/about" className="text-gray-600 hover:text-[#FF8C42] flex items-center gap-2 transition"><FiArrowRight size={14}/> About Us</Link></li>
              <li><Link to="/contact" className="text-gray-600 hover:text-[#FF8C42] flex items-center gap-2 transition"><FiArrowRight size={14}/> Contact Us</Link></li>
            </ul>
          </div>

          {/* Column 3: Services */}
          <div>
            <h3 className="text-gray-900 font-semibold mb-6">Our Services</h3>
            <ul className="space-y-4">
              <li className="text-gray-600">Living Room Design</li>
              <li className="text-gray-600">Bedroom Design</li>
              <li className="text-gray-600">Kitchen Design</li>
              <li className="text-gray-600">Office Design</li>
              <li className="text-gray-600">3D Visualization</li>
            </ul>
          </div>

          {/* Column 4: Contact Info */}
          <div>
            <h3 className="text-gray-900 font-semibold mb-6">Contact Info</h3>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <FiMapPin className="text-[#FF8C42] mt-1 flex-shrink-0"/>
                <span className="text-gray-600">123 Galle Road, <br/>Colombo 03, Sri Lanka</span>
              </li>
              <li className="flex items-center gap-3">
                <FiPhone className="text-[#FF8C42] flex-shrink-0"/>
                <span className="text-gray-600">+94 77 123 4567</span>
              </li>
              <li className="flex items-center gap-3">
                <FiMail className="text-[#FF8C42] flex-shrink-0"/>
                <span className="text-gray-600">hello@decorlk.com</span>
              </li>
            </ul>
            <div className="mt-8">
              <h4 className="text-gray-900 font-semibold mb-4">Newsletter</h4>
              <div className="flex">
                <input 
                  type="email" 
                  placeholder="Your email" 
                  className="bg-white text-gray-700 px-4 py-2 rounded-l-lg w-full focus:outline-none border border-gray-300"
                />
                <button className="bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] px-4 rounded-r-lg hover:opacity-90 transition">
                  <FiArrowRight className="text-white"/>
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Bottom Bar */}
        <div className="border-t border-sky-100 mt-12 pt-8 flex flex-col md:flex-row justify-between items-center">
          <p className="text-gray-500 text-sm">© 2026 DecorLK. All rights reserved.</p>
          <div className="flex gap-6 mt-4 md:mt-0">
            <Link to="/privacy" className="text-gray-500 hover:text-[#FF8C42] text-sm transition">Privacy Policy</Link>
            <Link to="/terms" className="text-gray-500 hover:text-[#FF8C42] text-sm transition">Terms of Service</Link>
            <Link to="/sitemap" className="text-gray-500 hover:text-[#FF8C42] text-sm transition">Sitemap</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;