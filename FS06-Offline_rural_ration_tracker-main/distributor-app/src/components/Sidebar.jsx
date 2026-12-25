import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Package, RefreshCw, AlertTriangle, LogOut, Truck, X, User, MapPin, Wifi, WifiOff, FileBarChart2, ShieldCheck, Sparkles } from 'lucide-react';
import { getPendingDistributions } from '../db';

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [pendingCount, setPendingCount] = useState(0);
  const [showProfile, setShowProfile] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  let user = {};
  try {
    user = JSON.parse(localStorage.getItem('user') || '{}');
  } catch {
    user = {};
  }

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  useEffect(() => {
    const loadPending = async () => {
      try {
        const pending = await getPendingDistributions();
        setPendingCount(pending.length);
      } catch { /* ignore */ }
    };
    loadPending();
    const interval = setInterval(loadPending, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: Activity },
    { path: '/distribution', label: 'Point of Sale', icon: Package },
    { path: '/shipments', label: 'Depot Shipments', icon: Truck },
    { path: '/sync', label: 'Sync Center', icon: RefreshCw },
    { path: '/monthly-report', label: 'Monthly Audit', icon: FileBarChart2 },
    { path: '/complaints', label: 'Grievance Desk', icon: AlertTriangle },
  ];

  const village = user.assignedVillage || null;
  const district = user.district || null;

  return (
    <>
      <aside className="w-[270px] bg-stone-900 border-r border-stone-800 flex-col hidden md:flex rounded-3xl shadow-2xl m-4 text-stone-100 flex-shrink-0">
        {/* Brand Header */}
        <div className="p-6 border-b border-stone-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-stone-950 font-black shadow-lg shadow-amber-500/20">
              🌾
            </div>
            <div>
              <h1 className="text-white font-extrabold text-base tracking-tight leading-tight">Anna Bhagya</h1>
              <p className="text-[10px] text-amber-400 font-semibold uppercase tracking-wider">Karnataka Ration POS</p>
            </div>
          </div>

          {village && (
            <div className="flex items-center gap-1.5 mt-3 px-2.5 py-1.5 bg-stone-800/60 rounded-xl border border-stone-700/50">
              <MapPin className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
              <p className="text-xs text-stone-300 truncate font-medium">{village}{district ? `, ${district}` : ''}</p>
            </div>
          )}

          {/* Online / Offline status badge */}
          <div className={`flex items-center gap-2 mt-2 px-2.5 py-1 rounded-xl text-xs font-semibold ${isOnline ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
            <span>{isOnline ? 'Cloud Sync Online' : 'Local Storage Mode'}</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {navItems.map(item => {
            const isActive = location.pathname.startsWith(item.path);
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center space-x-3 px-3.5 py-3 rounded-2xl transition-all ${
                  isActive 
                    ? 'bg-gradient-to-r from-amber-500/20 to-amber-500/5 text-amber-300 font-bold border-l-4 border-amber-400 shadow-sm' 
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/50 font-medium'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-amber-400' : 'text-stone-400'}`} />
                <span className="text-sm">{item.label}</span>
                {item.path === '/sync' && pendingCount > 0 && (
                  <span className="ml-auto bg-amber-500 text-stone-950 text-[11px] font-black px-2 py-0.5 rounded-full animate-bounce">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-stone-800/80">
          <button
            onClick={() => setShowProfile(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-stone-800/60 hover:bg-stone-800 border border-stone-700/40 transition-colors mb-2 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center font-bold text-sm border border-amber-400/30">
              {(user.name || user.username || 'D')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-stone-200 text-xs truncate">{user.name || user.username || 'Distributor'}</p>
              <p className="text-[10px] text-stone-400 truncate uppercase font-medium">
                {user.role?.toLowerCase().replace('_', ' ') || 'distributor'}
              </p>
            </div>
            <User className="w-4 h-4 text-stone-400 flex-shrink-0" />
          </button>

          <button
            onClick={handleLogout}
            className="flex items-center space-x-2.5 w-full px-3.5 py-2.5 text-red-400 hover:bg-red-500/10 rounded-2xl transition-colors font-semibold text-xs"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout Account</span>
          </button>
        </div>
      </aside>

      {/* Profile Modal */}
      {showProfile && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowProfile(false)}>
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 text-stone-900 border border-stone-200" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-bold text-stone-900">Operator Profile</h2>
              <button onClick={() => setShowProfile(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:text-stone-900">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex flex-col items-center mb-5">
              <div className="w-16 h-16 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center text-2xl font-black shadow-lg shadow-amber-500/20">
                {(user.name || user.username || 'D')[0].toUpperCase()}
              </div>
              <h3 className="font-bold text-stone-900 mt-2">{user.name || user.username}</h3>
              <p className="text-xs text-stone-500 font-mono">{user.role}</p>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Assigned Village', value: user.assignedVillage || 'Hubli Central' },
                { label: 'District', value: user.district || 'Dharwad' },
                { label: 'Sync Engine', value: isOnline ? '🟢 Connected' : '🟠 Local PouchDB' },
                { label: 'Unsynced Queue', value: `${pendingCount} offline transactions` },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between border-b border-stone-100 pb-2">
                  <span className="text-stone-500">{label}</span>
                  <span className="font-semibold text-stone-900">{value}</span>
                </div>
              ))}
            </div>

            <button
              onClick={handleLogout}
              className="w-full mt-6 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-2xl text-xs transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
