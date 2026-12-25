import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, Users, Package, AlertCircle, CreditCard, LogOut, ShieldCheck, Truck, List, X, MapPin, User, Sparkles } from 'lucide-react';

const navItems = [
  { path: '/dashboard', label: 'Dashboard Overview', icon: BarChart3 },
  { path: '/transactions', label: 'Ration Dispatched', icon: List },
  { path: '/grains', label: 'Warehouse Stock', icon: Package },
  { path: '/ration-cards', label: 'Ration Cards Master', icon: CreditCard },
  { path: '/logistics', label: 'Depot Logistics', icon: Truck },
  { path: '/users', label: 'User Management', icon: Users },
  { path: '/distributors', label: 'Distributor Directory', icon: Users },
  { path: '/complaints', label: 'Citizen Grievances', icon: AlertCircle },
];

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [showProfile, setShowProfile] = useState(false);

  let user = {};
  try {
    user = JSON.parse(localStorage.getItem('adminUser') || '{}');
  } catch {
    user = {};
  }

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    navigate('/login');
  };

  return (
    <>
      <aside className="w-[270px] bg-slate-950 border-r border-slate-800 hidden md:flex flex-col m-4 rounded-3xl shadow-2xl flex-shrink-0 text-white">
        {/* Brand Header */}
        <div className="p-6 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-400 flex items-center justify-center text-white shadow-lg shadow-blue-500/25">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-white font-extrabold text-base tracking-tight leading-tight">State Command</h1>
              <p className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider">Karnataka Anna Bhagya</p>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3 px-2.5 py-1.5 bg-slate-900 rounded-xl border border-slate-800 text-xs text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-medium text-[11px]">Central Command Active</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ path, label, icon: Icon }) => {
            const active = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl transition-all font-medium text-xs sm:text-sm ${
                  active 
                    ? 'bg-gradient-to-r from-blue-600/25 to-blue-600/5 text-blue-300 font-bold border-l-4 border-blue-400 shadow-sm' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                }`}
              >
                <Icon className={`w-4 h-4 flex-shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Profile & Logout */}
        <div className="p-4 border-t border-slate-800/80">
          <button
            onClick={() => setShowProfile(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-slate-900/80 hover:bg-slate-900 border border-slate-800 transition-colors mb-2 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-sm border border-blue-400/30 flex-shrink-0">
              {(user.name || user.username || 'A')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-slate-200 text-xs truncate">{user.name || user.username || 'Admin'}</p>
              <p className="text-[10px] text-slate-400 uppercase truncate font-medium">
                {user.role?.toLowerCase().replace('_', ' ') || 'admin'}
              </p>
            </div>
            <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
          </button>
          
          <button
            onClick={handleLogout}
            className="flex items-center gap-2.5 w-full px-3.5 py-2.5 text-red-400 hover:bg-red-500/10 rounded-2xl transition-colors font-semibold text-xs"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout Session</span>
          </button>
        </div>
      </aside>

      {/* Profile Modal */}
      {showProfile && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowProfile(false)}>
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 text-slate-900 border border-slate-200" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-bold text-slate-900">Admin Identity</h2>
              <button onClick={() => setShowProfile(false)} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-900">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex flex-col items-center mb-5">
              <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-black shadow-lg shadow-blue-500/25">
                {(user.name || user.username || 'A')[0].toUpperCase()}
              </div>
              <h3 className="font-bold text-slate-900 mt-2">{user.name || user.username}</h3>
              <p className="text-xs text-blue-600 font-semibold uppercase">{user.role}</p>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Role Level', value: user.role || 'STATE_ADMIN' },
                { label: 'Session Status', value: 'Active (24h JWT)' },
                { label: 'Master DB Mode', value: 'Persistent Local / CouchDB' },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-semibold text-slate-900">{value}</span>
                </div>
              ))}
            </div>

            <button
              onClick={handleLogout}
              className="w-full mt-6 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-2xl text-xs transition-colors flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
