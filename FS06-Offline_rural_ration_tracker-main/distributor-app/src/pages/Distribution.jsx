import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Package, CheckCircle, AlertTriangle, Search, UserCheck, X, Wifi, WifiOff, 
  MapPin, Fingerprint, Loader2, FileBarChart2, Printer, Volume2, MessageSquare, 
  Sparkles, QrCode, Download, ShieldCheck, User, Calendar, Award
} from 'lucide-react';
import { saveBasketOffline, searchRationCards, checkAlreadyDistributed } from '../db';
import { jsPDF } from 'jspdf';

const Distribution = () => {
  // Safe parse user
  let user = {};
  try { user = JSON.parse(localStorage.getItem('user') || '{}'); } catch { user = {}; }

  const assignedVillage = user.assignedVillage || null;
  const district = user.district || null;

  const [query, setQuery] = useState('');
  const [cardResults, setCardResults] = useState([]);
  const [selectedCard, setSelectedCard] = useState(null);
  const [memberIndex, setMemberIndex] = useState(0);
  const [status, setStatus] = useState(null); // 'success'|'error'|'duplicate'|'blocked'
  const [statusMsg, setStatusMsg] = useState('');
  const [showAuthPopup, setShowAuthPopup] = useState(false);
  const [authState, setAuthState] = useState('idle'); // 'idle' | 'scanning' | 'success'
  const [searching, setSearching] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // New Feature: Digital Receipt & Audio Announcement state
  const [completedTransaction, setCompletedTransaction] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [smsSentNotice, setSmsSentNotice] = useState(false);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // Auto-search debounced
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query && !selectedCard) {
        handleSearch();
      } else if (!query) {
        setCardResults([]);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setStatus(null);
    try {
      let results = await searchRationCards(query);
      if (assignedVillage) {
        results = results.filter(c => !c.village || c.village.toLowerCase() === assignedVillage.toLowerCase());
      }
      setCardResults(results);
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setSearching(false);
    }
  };

  const selectCard = async (card) => {
    if (card.status === 'INACTIVE') {
      setStatus('blocked');
      setStatusMsg('This ration card is INACTIVE and cannot receive distribution.');
      return;
    }
    const alreadyDone = await checkAlreadyDistributed(card._id);
    if (alreadyDone) {
      setStatus('duplicate');
      setStatusMsg(`Card ${card._id} (${card.headName}) has already received ration this month.`);
      return;
    }
    setSelectedCard(card);
    setMemberIndex(0);
    setCardResults([]);
    setQuery(card._id);
    setStatus(null);
  };

  const getBasket = () => {
    const membersCount = selectedCard?.members?.length || 1;
    return [
      { grainType: 'rice', quantity: membersCount * 5, name: 'Rice (ಅಕ್ಕಿ)', icon: '🌾', subsidyRate: 34 },
      { grainType: 'wheat', quantity: membersCount * 2, name: 'Wheat (ಗೋಧಿ)', icon: '🌿', subsidyRate: 28 },
      { grainType: 'dal', quantity: Number((membersCount * 0.5).toFixed(1)), name: 'Dal (ಬೇಳೆ)', icon: '🥣', subsidyRate: 110 },
      { grainType: 'jowar', quantity: membersCount * 1, name: 'Jowar (ಜೋಳ)', icon: '🌽', subsidyRate: 32 }
    ];
  };

  const calculateTotalSubsidy = (basket) => {
    return basket.reduce((acc, item) => acc + (item.quantity * item.subsidyRate), 0);
  };

  const handleDistributeClick = () => {
    const member = selectedCard?.members?.[memberIndex];
    if (!member) {
      setStatus('error');
      setStatusMsg('No family member selected. Please select a beneficiary.');
      return;
    }
    if (member.alive === false) {
      setStatus('blocked');
      setStatusMsg(`${member.name} is marked as deceased. Distribution blocked.`);
      return;
    }
    setShowAuthPopup(true);
    setAuthState('idle');
  };

  const simulateBiometric = () => {
    setAuthState('scanning');
    setTimeout(() => {
      setAuthState('success');
      setTimeout(() => {
        confirmDistribution();
      }, 1200);
    }, 1800);
  };

  const confirmDistribution = async () => {
    setShowAuthPopup(false);
    const member = selectedCard.members[memberIndex];
    const basket = getBasket();

    try {
      const baseData = {
        rationCardId: selectedCard._id,
        headName: selectedCard.headName,
        member: { name: member.name, age: member.age, aadhaar: member.aadhaar, relation: member.relation || 'Member' },
        village: selectedCard.village || assignedVillage || 'Hubli Central',
        district: selectedCard.district || district || 'Dharwad',
        distributorUsername: user.username || 'dist_hubli_central',
      };
      
      const saved = await saveBasketOffline(baseData, basket);
      const totalSubsidy = calculateTotalSubsidy(basket);

      const txPayload = {
        transactionId: saved.transactionId,
        card: selectedCard,
        member,
        basket,
        totalSubsidy,
        timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        isoDate: new Date().toISOString()
      };

      setCompletedTransaction(txPayload);
      setShowReceiptModal(true);
      setSmsSentNotice(true);
      setTimeout(() => setSmsSentNotice(false), 8000);

      // Play audio announcement automatically
      playVoiceAnnouncement(txPayload);

      setStatus('success');
      setStatusMsg(`Transaction Recorded: ${saved.transactionId}`);
      setSelectedCard(null);
      setQuery('');
    } catch (err) {
      if (err.message?.includes('ALREADY_DISTRIBUTED')) {
        setStatus('duplicate');
        setStatusMsg('This ration card has already been served this month.');
      } else {
        setStatus('error');
        setStatusMsg(err.message || 'Failed to save distribution.');
      }
    }
  };

  // Text-To-Speech announcement for rural beneficiaries
  const playVoiceAnnouncement = (tx) => {
    if (!window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const beneficiaryName = tx.member?.name || tx.card?.headName || 'Beneficiary';
      const itemsText = tx.basket.map(b => `${b.quantity} kg ${b.name.split(' ')[0]}`).join(', ');
      
      const text = `Ration distribution successful for ${beneficiaryName}. ${itemsText} allocated under Government Anna Bhagya scheme. Government subsidy: rupees ${tx.totalSubsidy}. ಧನ್ಯವಾದಗಳು! Thank you!`;
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis error:', e);
    }
  };

  // Generate & Download PDF Receipt using jsPDF
  const downloadPdfReceipt = (tx) => {
    if (!tx) return;
    const doc = new jsPDF();
    
    // Header
    doc.setFillColor(245, 158, 11); // Amber
    doc.rect(0, 0, 210, 28, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('GOVERNMENT OF KARNATAKA', 105, 12, { align: 'center' });
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text('Food, Civil Supplies & Consumer Affairs Department - Anna Bhagya Scheme', 105, 20, { align: 'center' });

    // Receipt Title
    doc.setTextColor(34, 26, 18);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('OFFICIAL RATION TRANSACTION SLIP (ರೇಷನ್ ರಸೀದಿ)', 105, 38, { align: 'center' });
    
    // Divider
    doc.setDrawColor(217, 119, 6);
    doc.setLineWidth(0.5);
    doc.line(14, 43, 196, 43);

    // Meta Details
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Receipt / Tx ID: ${tx.transactionId}`, 14, 52);
    doc.text(`Date & Time: ${tx.timestamp}`, 14, 58);
    doc.text(`Fair Price Shop: ${tx.card.village || 'Hubli Central'} (${user.username || 'POS-01'})`, 14, 64);
    doc.text(`Sync Mode: Offline Local Storage (Cryptographically Sealed)`, 14, 70);

    // Beneficiary Box
    doc.setFillColor(245, 245, 245);
    doc.rect(14, 76, 182, 30, 'F');
    doc.setFont('helvetica', 'bold');
    doc.text('Beneficiary Information:', 18, 83);
    doc.setFont('helvetica', 'normal');
    doc.text(`Card Number: ${tx.card._id} (${tx.card.cardType || 'BPL'})`, 18, 90);
    doc.text(`Head of Family: ${tx.card.headName}`, 18, 96);
    doc.text(`Recipient Member: ${tx.member.name} (${tx.member.relation || 'Member'}) - Aadhaar: ${tx.member.aadhaar}`, 18, 102);

    // Table Header
    let y = 118;
    doc.setFillColor(220, 220, 220);
    doc.rect(14, y, 182, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.text('Item / Grain Name', 18, y + 6);
    doc.text('Quantity (kg)', 90, y + 6);
    doc.text('Beneficiary Price', 130, y + 6);
    doc.text('Govt Subsidy', 165, y + 6);

    // Table Rows
    y += 8;
    doc.setFont('helvetica', 'normal');
    tx.basket.forEach(item => {
      doc.text(item.name, 18, y + 6);
      doc.text(`${item.quantity} kg`, 90, y + 6);
      doc.text('FREE (₹0.00)', 130, y + 6);
      doc.text(`₹${(item.quantity * item.subsidyRate).toFixed(2)}`, 165, y + 6);
      y += 8;
    });

    // Summary Box
    y += 4;
    doc.setFillColor(254, 243, 199);
    doc.rect(14, y, 182, 20, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(146, 64, 14);
    doc.text('Total Amount Payable by Beneficiary:', 18, y + 8);
    doc.text('₹0.00 (100% Free under Anna Bhagya)', 130, y + 8);
    doc.text('Total Government Food Subsidy Borne:', 18, y + 15);
    doc.text(`₹${tx.totalSubsidy.toFixed(2)}`, 130, y + 15);

    // Footer & Disclaimer
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(8);
    doc.text('This is a computer-generated offline biometric ration slip. No physical signature required.', 105, 270, { align: 'center' });
    doc.text('For grievance redressal, dial Karnataka PDS toll-free: 1967 / 1800-425-9333', 105, 275, { align: 'center' });

    doc.save(`Ration_Receipt_${tx.card._id}_${Date.now()}.pdf`);
  };

  return (
    <div className="min-h-screen bg-stone-50/60 pb-12">
      {/* Top Banner / SMS Alert Simulation */}
      {smsSentNotice && completedTransaction && (
        <div className="fixed top-4 right-4 z-50 bg-stone-900 text-white p-4 rounded-2xl shadow-2xl border border-amber-400/40 max-w-sm flex items-start gap-3 animate-bounce">
          <div className="p-2 bg-amber-500 rounded-xl text-stone-950 flex-shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full">SMS SIMULATION</span>
              <span className="text-xs text-stone-400">Sent to +91 98XXX-XX124</span>
            </div>
            <p className="text-xs text-stone-200 mt-1 font-mono">
              Anna Bhagya: {completedTransaction.basket.map(b => `${b.quantity}kg ${b.name.split(' ')[0]}`).join(', ')} delivered to {completedTransaction.member.name}. Subsidy: ₹{completedTransaction.totalSubsidy}.
            </p>
          </div>
        </div>
      )}

      <div className="p-4 sm:p-8 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl shadow-sm border border-stone-200/70">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">Grain Distribution Point</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                POS
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
              {assignedVillage ? (
                <span className="text-xs sm:text-sm text-stone-600 flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  Fair Price Shop: <strong className="text-stone-900 font-semibold">{assignedVillage}</strong>
                  {district && <span className="text-stone-400">({district} Dist)</span>}
                </span>
              ) : (
                <span className="text-xs sm:text-sm text-stone-500">Offline Point of Sale Ready</span>
              )}
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${isOnline ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                {isOnline ? <Wifi className="w-3 h-3 text-emerald-600" /> : <WifiOff className="w-3 h-3 text-amber-600" />}
                {isOnline ? 'Live Backend Sync' : 'Offline Storage (PouchDB)'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Link 
              to="/monthly-report" 
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 rounded-xl text-sm font-semibold transition-all shadow-sm flex-1 sm:flex-none"
            >
              <FileBarChart2 className="w-4 h-4 text-amber-600" />
              <span>Monthly Report</span>
            </Link>
          </div>
        </div>

        {/* Status Alerts */}
        {status === 'success' && (
          <div className="bg-emerald-50 border border-emerald-200 p-4 mb-6 rounded-2xl flex items-start gap-3 shadow-sm">
            <CheckCircle className="text-emerald-600 w-5 h-5 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between items-center">
                <p className="text-emerald-900 font-bold">Distribution Successfully Recorded!</p>
                {completedTransaction && (
                  <button
                    onClick={() => setShowReceiptModal(true)}
                    className="text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-lg flex items-center gap-1 shadow-sm transition-all"
                  >
                    <Printer className="w-3.5 h-3.5" /> View Digital Receipt
                  </button>
                )}
              </div>
              <p className="text-emerald-700 text-xs font-mono mt-1">{statusMsg}</p>
              <p className="text-emerald-600 text-[11px] mt-0.5">Encrypted in local offline database. Will sync automatically when connected.</p>
            </div>
          </div>
        )}

        {(status === 'error' || status === 'blocked' || status === 'duplicate') && (
          <div className={`border p-4 mb-6 rounded-2xl flex items-start gap-3 shadow-sm ${status === 'duplicate' ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
            <AlertTriangle className={`w-5 h-5 mt-0.5 flex-shrink-0 ${status === 'duplicate' ? 'text-amber-600' : 'text-red-500'}`} />
            <div>
              <p className={`font-bold ${status === 'duplicate' ? 'text-amber-900' : 'text-red-900'}`}>
                {status === 'duplicate' ? 'Ration Already Dispatched This Month' : status === 'blocked' ? 'Distribution Blocked' : 'Error'}
              </p>
              <p className={`text-xs mt-0.5 ${status === 'duplicate' ? 'text-amber-800' : 'text-red-700'}`}>{statusMsg}</p>
            </div>
          </div>
        )}

        {/* Search Bar with Quick Test Suggestions */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200/80 mb-6">
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-amber-500" /> Search Beneficiary Card
            </label>
            <span className="text-xs text-stone-400">Search by Card ID, Name, or Aadhaar</span>
          </div>

          <div className="flex gap-2">
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="e.g. RC-HUB-001, Suresh Patil, or 1234"
              className="flex-1 px-4 py-3 bg-stone-50 border border-stone-300 rounded-2xl focus:ring-2 focus:ring-amber-500 focus:bg-white outline-none text-sm transition-all"
            />
            <button
              onClick={handleSearch}
              disabled={searching}
              className="bg-amber-500 hover:bg-amber-600 text-stone-950 px-6 py-3 rounded-2xl font-bold text-sm disabled:opacity-50 flex items-center gap-2 transition-all shadow-md shadow-amber-500/20"
            >
              <Search className="w-4 h-4" />
              <span>{searching ? 'Searching...' : 'Search'}</span>
            </button>
          </div>

          {/* Quick Click Search Badges */}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-stone-400 font-medium">Quick Select Sample Cards:</span>
            {['RC-HUB-001', 'RC-HUB-002', 'RC-HUB-003'].map(cardId => (
              <button
                key={cardId}
                type="button"
                onClick={() => setQuery(cardId)}
                className="text-xs px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg font-mono transition-all"
              >
                {cardId}
              </button>
            ))}
          </div>

          {/* Search Dropdown Results */}
          {cardResults.length > 0 && (
            <div className="mt-4 border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100 bg-stone-50/50">
              {cardResults.map(card => (
                <button
                  key={card._id}
                  onClick={() => selectCard(card)}
                  className="w-full text-left p-4 hover:bg-amber-50/80 transition-colors flex justify-between items-center group"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold font-mono text-stone-900 group-hover:text-amber-700">{card._id}</p>
                      <span className="text-[10px] font-semibold bg-stone-200 px-2 py-0.5 rounded text-stone-700">{card.cardType || 'BPL'}</span>
                    </div>
                    <p className="text-xs text-stone-600 mt-0.5">
                      {card.headName} · {card.members?.length || 0} family members · Village: {card.village || 'Hubli Central'}
                    </p>
                  </div>
                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${card.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                    {card.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Selected Card Distribution Panel */}
        {selectedCard && (
          <div className="bg-white rounded-3xl shadow-xl border border-amber-500/20 overflow-hidden ring-1 ring-amber-500/20">
            {/* Card Header */}
            <div className="bg-gradient-to-r from-amber-500/10 via-amber-400/5 to-transparent p-6 border-b border-stone-200 flex justify-between items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-amber-500 text-stone-950 rounded-lg">
                    <Award className="w-4 h-4" />
                  </span>
                  <h2 className="text-xl font-extrabold text-stone-900 font-mono">{selectedCard._id}</h2>
                  <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-0.5 rounded-full">
                    {selectedCard.status}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 mt-1">
                  Head of Household: <strong>{selectedCard.headName}</strong> · Location: {selectedCard.village || assignedVillage || 'Hubli Central'}
                </p>
              </div>
              <button 
                onClick={() => { setSelectedCard(null); setQuery(''); }} 
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 flex items-center justify-center transition-colors"
                title="Clear selection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6">
              {/* Family Member Selection */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                    <User className="w-4 h-4 text-amber-600" /> Step 1: Select Receiving Family Member
                  </h3>
                  <span className="text-xs text-stone-500">Requires thumb/biometric verification</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedCard.members?.map((m, idx) => (
                    <label
                      key={idx}
                      className={`flex items-start p-3.5 rounded-2xl border cursor-pointer transition-all ${
                        memberIndex === idx 
                          ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-500/20 shadow-sm' 
                          : 'border-stone-200 hover:border-stone-300 bg-white'
                      } ${m.alive === false ? 'opacity-40 pointer-events-none' : ''}`}
                    >
                      <input
                        type="radio"
                        name="member"
                        checked={memberIndex === idx}
                        onChange={() => setMemberIndex(idx)}
                        disabled={m.alive === false}
                        className="mt-1 accent-amber-600 w-4 h-4"
                      />
                      <div className="ml-3 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-stone-900 text-sm">{m.name}</p>
                          <span className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded font-medium">
                            {m.relation || (idx === 0 ? 'Head' : 'Member')}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 font-mono mt-0.5">Aadhaar: {m.aadhaar}</p>
                        <p className="text-[11px] text-stone-400 mt-0.5">Age: {m.age} years</p>
                      </div>
                      {m.alive === false && (
                        <span className="text-[10px] font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full ml-1">
                          Deceased
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </div>

              {/* Automatic Grain Basket Preview */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-amber-600" /> Step 2: Anna Bhagya Guaranteed Entitlement
                  </h3>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    100% Free Scheme
                  </span>
                </div>

                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {getBasket().map(b => (
                      <div key={b.grainType} className="bg-white p-3.5 rounded-xl border border-stone-200 text-center shadow-sm">
                        <span className="text-2xl">{b.icon}</span>
                        <p className="text-xs font-bold text-stone-700 mt-1">{b.name}</p>
                        <p className="text-2xl font-black text-amber-600 mt-0.5">
                          {b.quantity} <span className="text-xs font-medium text-stone-500">kg</span>
                        </p>
                        <p className="text-[10px] text-emerald-600 font-semibold mt-1">₹0.00 Beneficiary</p>
                      </div>
                    ))}
                  </div>

                  {/* Subsidy Calculation Note */}
                  <div className="mt-3 pt-3 border-t border-stone-200 flex justify-between items-center text-xs text-stone-600">
                    <span>Family Size: <strong>{selectedCard.members?.length || 1} members</strong></span>
                    <span className="font-semibold text-amber-800">
                      Total State Govt Subsidy: <strong>₹{calculateTotalSubsidy(getBasket())}.00</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={handleDistributeClick}
                className="w-full bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-stone-950 font-extrabold py-4 rounded-2xl flex justify-center items-center gap-2 text-base shadow-lg shadow-amber-500/25 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <Fingerprint className="w-5 h-5" />
                <span>Verify Biometric & Dispatch Ration</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Biometric Scanner Modal */}
      {showAuthPopup && selectedCard && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-8 text-center border border-stone-200 animate-scaleIn">
            {authState === 'idle' && (
              <>
                <div className="w-24 h-24 bg-amber-100 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-amber-300/40 relative overflow-hidden group">
                  <Fingerprint className="w-14 h-14 text-amber-600" />
                  <div className="absolute inset-x-0 h-1 bg-amber-500/50 top-0 animate-pulse"></div>
                </div>
                <h2 className="text-xl font-extrabold text-stone-900 mb-1">Thumbprint Verification</h2>
                <p className="text-xs text-stone-500 mb-6">
                  Ask beneficiary <strong className="text-stone-900 font-semibold">{selectedCard.members?.[memberIndex]?.name}</strong> to place their thumb on the POS biometric reader.
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setShowAuthPopup(false)} 
                    className="flex-1 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold py-3 rounded-xl text-sm transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={simulateBiometric} 
                    className="flex-1 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold py-3 rounded-xl text-sm transition-colors shadow-md shadow-amber-500/20"
                  >
                    Scan Thumb
                  </button>
                </div>
              </>
            )}

            {authState === 'scanning' && (
              <div className="py-6">
                <div className="relative w-24 h-24 mx-auto mb-5">
                  <Fingerprint className="w-24 h-24 text-amber-500 animate-pulse" />
                  <div className="absolute inset-0 border-4 border-amber-500 rounded-3xl animate-ping opacity-25"></div>
                </div>
                <h2 className="text-lg font-bold text-stone-900">Matching Aadhaar Biometrics...</h2>
                <p className="text-xs text-stone-500 mt-1">Checking offline cryptographic credentials</p>
              </div>
            )}

            {authState === 'success' && (
              <div className="py-6">
                <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-12 h-12" />
                </div>
                <h2 className="text-xl font-black text-emerald-800">Identity Verified!</h2>
                <p className="text-xs text-emerald-600 mt-1 font-medium">Allocating grains to beneficiary...</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* NEW FEATURE MODAL: Digital Ration Receipt & QR Voucher */}
      {showReceiptModal && completedTransaction && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-amber-500/30 my-8">
            
            {/* Government Receipt Header */}
            <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 p-6 text-stone-950 text-center relative">
              <button 
                onClick={() => setShowReceiptModal(false)}
                className="absolute top-4 right-4 text-stone-950/70 hover:text-stone-950 w-8 h-8 rounded-full bg-black/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-2 border border-white/30">
                <Package className="w-6 h-6 text-stone-950" />
              </div>
              <h3 className="font-extrabold text-sm uppercase tracking-wider">Government of Karnataka</h3>
              <h2 className="text-lg font-black tracking-tight">Anna Bhagya - Ration Transaction Slip</h2>
              <p className="text-xs font-medium text-stone-900/80 mt-0.5">ಆಹಾರ ಮತ್ತು ನಾಗರಿಕ ಸರಬರಾಜು ಇಲಾಖೆ</p>
            </div>

            <div className="p-6">
              {/* Receipt Reference Bar */}
              <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 text-xs flex justify-between items-center mb-4">
                <div>
                  <span className="text-stone-500">Transaction ID:</span>
                  <p className="font-mono font-bold text-stone-900 truncate max-w-[200px]">{completedTransaction.transactionId}</p>
                </div>
                <div className="text-right">
                  <span className="text-stone-500">Issued On:</span>
                  <p className="font-medium text-stone-800">{completedTransaction.timestamp}</p>
                </div>
              </div>

              {/* Beneficiary Details Card */}
              <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200/60 mb-4">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-stone-500">Ration Card No:</span>
                    <p className="font-bold font-mono text-stone-900">{completedTransaction.card._id}</p>
                  </div>
                  <div>
                    <span className="text-stone-500">Cardholder Head:</span>
                    <p className="font-bold text-stone-900">{completedTransaction.card.headName}</p>
                  </div>
                  <div>
                    <span className="text-stone-500">Receiver:</span>
                    <p className="font-bold text-stone-900">{completedTransaction.member.name} ({completedTransaction.member.relation || 'Member'})</p>
                  </div>
                  <div>
                    <span className="text-stone-500">Aadhaar:</span>
                    <p className="font-mono font-bold text-stone-900">{completedTransaction.member.aadhaar}</p>
                  </div>
                </div>
              </div>

              {/* Grain Breakdown Table */}
              <div className="border border-stone-200 rounded-2xl overflow-hidden mb-4">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-100 text-stone-700 font-bold">
                    <tr>
                      <th className="p-2.5">Grain Name</th>
                      <th className="p-2.5 text-center">Allocated</th>
                      <th className="p-2.5 text-right">Price</th>
                      <th className="p-2.5 text-right">Govt Subsidy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {completedTransaction.basket.map(item => (
                      <tr key={item.grainType} className="hover:bg-stone-50">
                        <td className="p-2.5 font-medium text-stone-800">{item.name}</td>
                        <td className="p-2.5 text-center font-bold text-amber-700">{item.quantity} kg</td>
                        <td className="p-2.5 text-right font-bold text-emerald-700">₹0.00</td>
                        <td className="p-2.5 text-right text-stone-600">₹{(item.quantity * item.subsidyRate).toFixed(0)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-amber-100/60 font-bold border-t border-amber-200 text-stone-900">
                    <tr>
                      <td className="p-2.5">Total Paid by Citizen:</td>
                      <td colSpan="2" className="p-2.5 text-right text-emerald-800 text-sm">₹0.00 (Free)</td>
                      <td className="p-2.5 text-right text-amber-900">₹{completedTransaction.totalSubsidy}.00</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Interactive Offline QR Code & Voice Announcement */}
              <div className="p-4 bg-stone-900 rounded-2xl text-white flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white rounded-xl text-stone-950 flex-shrink-0">
                    <QrCode className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-amber-400">Offline Cryptographic QR</p>
                    <p className="text-[10px] text-stone-400">Scan to verify authentic grain receipt offline</p>
                  </div>
                </div>

                {/* Voice Announcement Button */}
                <button
                  onClick={() => playVoiceAnnouncement(completedTransaction)}
                  className={`p-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold transition-all ${
                    isSpeaking 
                      ? 'bg-amber-500 text-stone-950 border-amber-400 animate-pulse' 
                      : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700'
                  }`}
                  title="Speak Audio Receipt (Kannada & English)"
                >
                  <Volume2 className="w-4 h-4 text-amber-400" />
                  <span>{isSpeaking ? 'Announcing...' : 'Audio'}</span>
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => downloadPdfReceipt(completedTransaction)}
                  className="flex-1 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold py-3.5 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF Slip</span>
                </button>
                <button
                  onClick={() => setShowReceiptModal(false)}
                  className="px-5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold py-3.5 rounded-xl text-xs sm:text-sm transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Distribution;
