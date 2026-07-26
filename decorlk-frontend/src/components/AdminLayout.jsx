import { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  FiFolder, FiUsers, FiMessageSquare, FiLogOut,
  FiMenu, FiX, FiBarChart2, FiDollarSign, FiPackage, FiStar, FiAward, FiCalendar, FiCheckSquare, FiHome, FiShield
} from 'react-icons/fi';

function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    const user = userStr ? JSON.parse(userStr) : null;
    if (!token || !user || user.role !== 'admin') {
      navigate('/login');
    }
  }, [navigate]);

  // Price settings states
  const [roomPrices, setRoomPrices] = useState([]);
  const [editValues, setEditValues] = useState({});

  // Budget multipliers states
  const [multipliers, setMultipliers] = useState([]);
  const [editMult, setEditMult] = useState({});

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const menuItems = [
    { name: 'Dashboard', icon: FiBarChart2, tab: 'dashboard' },
    { name: 'Projects', icon: FiFolder, tab: 'projects' },
    { name: 'Users', icon: FiUsers, tab: 'users' },
    { name: 'Designers', icon: FiAward, tab: 'designers' },
    { name: 'Consultations', icon: FiCalendar, tab: 'meetings' },
    { name: 'Tasks', icon: FiCheckSquare, tab: 'tasks' },
    { name: 'Leads', icon: FiMessageSquare, tab: 'leads' },
    
    { name: 'Materials', icon: FiPackage, tab: 'materials' },
    { name: 'Price Settings', icon: FiDollarSign, tab: 'pricing' },
    { name: 'Online Payments', icon: FiDollarSign, tab: 'payments' },
    { name: 'Reviews', icon: FiStar, tab: 'reviews' }
  ];

  // Fetch room prices
  const fetchRoomPrices = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('http://localhost:5000/api/settings/room-pricing', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setRoomPrices(data);
        const initial = {};
        data.forEach(rp => initial[rp.room_type] = rp.price_per_room);
        setEditValues(initial);
      }
    } catch(e) {}
  };

  // Update room price
  const handleUpdateRoomPrice = async (roomType, price) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`http://localhost:5000/api/settings/room-pricing/${roomType}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ price_per_room: price })
    });

    if (res.ok) {
      setSuccessMsg('Room pricing updated!');
      setErrorMsg('');
      fetchRoomPrices();
      setTimeout(() => setSuccessMsg(''), 2500);
    } else {
      setErrorMsg('Update failed');
      setSuccessMsg('');
      setTimeout(() => setErrorMsg(''), 2500);
    }
  };

  // Fetch multipliers
  const fetchMultipliers = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('http://localhost:5000/api/settings/multipliers', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setMultipliers(data);
        const initial = {};
        data.forEach(m => {
          initial[m.level] = { multiplier: m.multiplier, label: m.label };
        });
        setEditMult(initial);
      }
    } catch(e) {}
  };

  // Update multiplier
  const handleUpdateMultiplier = async (level) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`http://localhost:5000/api/settings/multipliers/${level}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(editMult[level])
    });

    if (res.ok) {
      setSuccessMsg('Budget multiplier updated!');
      setErrorMsg('');
      fetchMultipliers();
      setTimeout(() => setSuccessMsg(''), 2500);
    } else {
      setErrorMsg('Update failed');
      setSuccessMsg('');
      setTimeout(() => setErrorMsg(''), 2500);
    }
  };

  useEffect(() => {
    if (activeTab === 'pricing') {
      fetchRoomPrices();
      fetchMultipliers();
    }
  }, [activeTab]);

  return (
    <div className="flex h-screen bg-[#FAF9F5] font-sans">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-72' : 'w-20'} bg-[#1F1E1B] text-gray-300 transition-all duration-300 fixed h-full z-40 flex flex-col justify-between`}>
        <div>
          {/* Logo */}
          <div className="h-20 flex items-center px-6 border-b border-gray-800 justify-between">
            {sidebarOpen ? (
              <div className="flex items-center gap-2">
                <FiHome className="text-orange-500 text-2xl" />
                <span className="font-black text-white text-xl tracking-wide">DecorLK</span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-red-600 text-white leading-none">ADMIN</span>
              </div>
            ) : (
              <FiHome className="text-orange-500 text-2xl mx-auto" />
            )}
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-400 hover:text-white transition">
              <FiMenu size={20} />
            </button>
          </div>

          {/* Admin Badge */}
          {sidebarOpen && (
            <div className="p-4 mx-4 my-3 rounded-2xl bg-[#292724] border border-gray-800 flex items-center gap-3">
              
            </div>
          )}

          {/* Nav Items */}
          <nav className="py-2 px-3 space-y-1 overflow-y-auto max-h-[calc(100vh-220px)]">
            {menuItems.map(item => (
              <button
                key={item.name}
                onClick={() => setActiveTab(item.tab)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition font-semibold text-xs ${
                  activeTab === item.tab
                    ? 'bg-orange-500 text-white font-bold shadow-lg shadow-orange-500/10'
                    : 'text-gray-400 hover:bg-[#292724] hover:text-white'
                }`}
              >
                <item.icon size={18} />
                {sidebarOpen && <span>{item.name}</span>}
              </button>
            ))}
          </nav>
        </div>

        {/* Logout */}
        <div className="p-4 border-t border-gray-800">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3.5 w-full text-gray-400 hover:bg-red-900/30 hover:text-red-500 rounded-xl transition font-bold text-xs"
          >
            <FiLogOut size={18} />
            {sidebarOpen && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Container */}
      <div className={`flex-1 flex flex-col transition-all duration-300 ${sidebarOpen ? 'ml-72' : 'ml-20'}`}>

        {/* Topbar sticky header */}
        <header className="h-20 bg-white border-b border-gray-200 flex items-center justify-between px-8 sticky top-0 z-30">
          <div>
            <h2 className="text-2xl font-black text-gray-900 capitalize">{activeTab.replace('-', ' ')}</h2>
            <p className="text-xs font-semibold text-gray-500 mt-0.5">DecorLK Central Administration & Control Portal</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs bg-red-50 text-red-700 font-bold border border-red-200 px-3 py-1.5 rounded-full uppercase tracking-wider flex items-center gap-1.5">
             
            </span>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-8 overflow-y-auto flex-1 max-w-7xl w-full mx-auto space-y-6">

          {/* Success/Error Messages */}
          {successMsg && (
            <div className="bg-emerald-50 text-emerald-800 p-4 rounded-2xl border border-emerald-200 font-semibold text-sm shadow-sm">
              {successMsg}
            </div>
          )}

          {errorMsg && (
            <div className="bg-red-50 text-red-800 p-4 rounded-2xl border border-red-200 font-semibold text-sm shadow-sm">
              {errorMsg}
            </div>
          )}

          {/* Price Settings Tab */}
          {activeTab === 'pricing' && (
            <div className="space-y-8 max-w-5xl">

              {/* Room Price Settings */}
              <div className="bg-white p-8 rounded-3xl border border-gray-150 shadow-sm space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                    <FiDollarSign className="text-orange-500" /> Base Room Price Settings
                  </h2>
                  <p className="text-xs font-semibold text-gray-500 mt-0.5">Per room estimation base cost calculation</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {roomPrices.map(rp => (
                    <div key={rp.room_type} className="bg-gray-50 p-5 rounded-2xl border border-gray-200 space-y-3">
                      <h4 className="font-extrabold text-gray-900 text-sm capitalize">{rp.room_type}</h4>
                      <div className="space-y-1">
                        <label className="text-[11px] text-gray-400 font-bold uppercase tracking-wide">Base Price (LKR)</label>
                        <input
                          type="number"
                          value={editValues[rp.room_type] !== undefined ? editValues[rp.room_type] : rp.price_per_room}
                          onChange={(e) => setEditValues({
                            ...editValues,
                            [rp.room_type]: e.target.value
                          })}
                          className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <button
                        onClick={() => handleUpdateRoomPrice(rp.room_type, editValues[rp.room_type])}
                        className="w-full bg-orange-500 text-white font-bold text-xs py-2.5 rounded-xl hover:bg-orange-600 transition"
                      >
                        Save Price
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Budget Multipliers */}
              <div className="bg-white p-8 rounded-3xl border border-gray-150 shadow-sm space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                    <FiDollarSign className="text-orange-500" /> Budget Level Multipliers
                  </h2>
                  <p className="text-xs font-semibold text-gray-500 mt-0.5">Finish quality & luxury multipliers used in final calculation</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {multipliers.map(m => (
                    <div key={m.level} className="bg-gray-50 p-5 rounded-2xl border border-gray-200 space-y-3">
                      <h4 className="font-extrabold text-gray-900 text-sm capitalize">{m.level} Level</h4>

                      <div className="space-y-1">
                        <label className="text-[11px] text-gray-400 font-bold uppercase tracking-wide">Display Label</label>
                        <input
                          type="text"
                          value={editMult[m.level]?.label !== undefined ? editMult[m.level]?.label : m.label}
                          onChange={(e) => setEditMult({
                            ...editMult,
                            [m.level]: { ...editMult[m.level], label: e.target.value }
                          })}
                          className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-orange-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] text-gray-400 font-bold uppercase tracking-wide">Multiplier Rate</label>
                        <input
                          type="number"
                          step="0.05"
                          value={editMult[m.level]?.multiplier !== undefined ? editMult[m.level]?.multiplier : m.multiplier}
                          onChange={(e) => setEditMult({
                            ...editMult,
                            [m.level]: { ...editMult[m.level], multiplier: e.target.value }
                          })}
                          className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold focus:outline-none focus:border-orange-500"
                        />
                      </div>

                      <button
                        onClick={() => handleUpdateMultiplier(m.level)}
                        className="w-full bg-orange-500 text-white font-bold text-xs py-2.5 rounded-xl hover:bg-orange-600 transition"
                      >
                        Save Multiplier
                      </button>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* Other tabs use Outlet */}
          {activeTab !== 'pricing' && <Outlet context={{ activeTab, setActiveTab }} />}

        </main>
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}
    </div>
  );
}

export default AdminLayout;