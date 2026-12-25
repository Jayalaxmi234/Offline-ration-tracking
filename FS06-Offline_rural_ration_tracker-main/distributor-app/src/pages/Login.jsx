import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Lock, User, AlertCircle, Database, CheckCircle2, Sparkles, Shield, ArrowRight } from 'lucide-react';
import axios from 'axios';

const Login = () => {
  const [username, setUsername] = useState('dist_hubli_central');
  const [password, setPassword] = useState('dist123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await axios.post('http://localhost:5000/api/auth/login', {
        username,
        password
      });

      if (res.data.success) {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
        
        // Ensure they have the distributor role
        if (res.data.user.role === 'DISTRIBUTOR' || res.data.user.role === 'STATE_ADMIN') {
          navigate('/dashboard');
        } else {
          setError('Unauthorized: You must be a distributor to access this app.');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to connect to the server. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoCredentials = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div 
      className="min-h-screen flex items-center justify-center relative p-4"
      style={{
        backgroundImage: "url('/distributor_bg.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Dynamic dark gradient & blur backdrop */}
      <div className="absolute inset-0 bg-gradient-to-br from-amber-950/80 via-black/85 to-stone-950/90 backdrop-blur-sm"></div>

      <div className="relative z-10 bg-white/10 backdrop-blur-2xl p-8 sm:p-10 rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.5)] max-w-md w-full border border-white/20 ring-1 ring-amber-400/20">
        
        {/* Emblem & Brand Header */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-20 h-20 bg-gradient-to-tr from-amber-500 to-yellow-400 rounded-2xl shadow-xl shadow-amber-500/25 flex items-center justify-center border border-amber-300/40 transform hover:scale-105 transition-all">
            <Package className="w-10 h-10 text-stone-900" />
          </div>
          <span className="mt-3 px-3 py-1 bg-amber-400/20 text-amber-200 border border-amber-400/30 rounded-full text-xs font-semibold tracking-wide flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Anna Bhagya PDS Platform
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-2 tracking-tight">Distributor Portal</h1>
          <p className="text-center text-xs sm:text-sm text-stone-300 font-medium mt-1">
            Offline-First Rural Grain Point of Sale
          </p>
        </div>

        {/* Database Status Badge */}
        <div className="mb-5 px-3 py-2 bg-emerald-500/15 border border-emerald-500/30 rounded-xl flex items-center justify-between text-xs text-emerald-200 backdrop-blur-md">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Database: Zero-Setup Local Engine
          </span>
          <span className="font-mono text-[10px] bg-emerald-500/30 px-2 py-0.5 rounded text-emerald-100">Ready</span>
        </div>

        {/* Demo Fast Login Chips */}
        <div className="mb-5 bg-black/40 border border-white/10 rounded-2xl p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90 mb-2 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-amber-400" /> Quick Demo Accounts (Click to Fill):
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setDemoCredentials('dist_hubli_central', 'dist123')}
              className="px-2.5 py-1.5 bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 rounded-lg text-left text-stone-200 transition-all font-medium truncate"
            >
              🏪 Hubli Central
            </button>
            <button
              type="button"
              onClick={() => setDemoCredentials('village_dist', 'password123')}
              className="px-2.5 py-1.5 bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 rounded-lg text-left text-stone-200 transition-all font-medium truncate"
            >
              📍 Village Dist
            </button>
            <button
              type="button"
              onClick={() => setDemoCredentials('shri_admin', 'password123')}
              className="px-2.5 py-1.5 bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 rounded-lg text-left text-stone-200 transition-all font-medium truncate"
            >
              🌾 Shri Admin
            </button>
            <button
              type="button"
              onClick={() => setDemoCredentials('admin', 'admin123')}
              className="px-2.5 py-1.5 bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 rounded-lg text-left text-stone-200 transition-all font-medium truncate"
            >
              🏛️ State Admin
            </button>
          </div>
        </div>
        
        <form className="space-y-4" onSubmit={handleLogin}>
          {error && (
            <div className="bg-red-500/25 border border-red-500/50 p-3 rounded-xl flex items-center text-red-100 text-xs sm:text-sm font-medium backdrop-blur-md animate-shake">
              <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 text-red-300" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-300 mb-1 ml-1">Username / Device ID</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <User className="h-4 w-4 text-amber-300" />
              </div>
              <input 
                type="text" 
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-black/40 border border-white/15 rounded-xl focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-white text-sm placeholder-stone-400 transition-all shadow-inner" 
                placeholder="Enter username" 
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-300 mb-1 ml-1">Password</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Lock className="h-4 w-4 text-amber-300" />
              </div>
              <input 
                type="password" 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-black/40 border border-white/15 rounded-xl focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-white text-sm placeholder-stone-400 transition-all shadow-inner" 
                placeholder="Enter password" 
              />
            </div>
          </div>
          
          <button 
            type="submit" 
            disabled={loading}
            className={`w-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-stone-950 font-bold py-3.5 rounded-xl mt-6 transition-all shadow-lg shadow-amber-500/25 border border-amber-300/40 flex items-center justify-center gap-2 ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:-translate-y-0.5 active:translate-y-0'}`}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-stone-900 border-t-transparent rounded-full animate-spin"></span>
                Authenticating...
              </span>
            ) : (
              <>
                <span>Enter Distribution POS</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 text-center">
          <p className="text-stone-400 text-xs">
            Want Admin portal?{' '}
            <a href="http://localhost:5173" className="text-amber-300 font-semibold hover:underline">
              Switch to State Admin &rarr;
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
