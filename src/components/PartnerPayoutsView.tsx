import React, { useState, useMemo } from 'react';
import { useCRM } from '../store';
import { Referral, SalesOrder, PartnerPayout } from '../types';
import { 
  Coins, Search, Wallet, TrendingUp, Calendar, Plus, 
  CheckCircle2, DollarSign, History, User, Phone, 
  ArrowRight, ShieldAlert, CreditCard, Receipt, Building2,
  Check, ChevronDown, CheckSquare, Sparkles, LogIn, FileText, Trash2
} from 'lucide-react';

export default function PartnerPayoutsView() {
  const { 
    referrals, 
    salesOrders, 
    payouts, 
    addPayout, 
    updatePayout,
    clearAllPayouts,
    currentUser,
    hasAccess,
    products,
    commissionTransactions
  } = useCRM();

  // Search and Select Partner Combobox states
  const [partnerSearch, setPartnerSearch] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<Referral | null>(null);

  // Form states
  const [payoutAmount, setPayoutAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque'>('UPI');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [filterPartnerId, setFilterPartnerId] = useState<string>('all');
  const [payoutListTab, setPayoutListTab] = useState<'pending' | 'ready' | 'settled'>('pending');

  // Success indicator
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);
  const [lastPayoutSummary, setLastPayoutSummary] = useState<{ amount: number; partnerName: string } | null>(null);

  // Clear confirmation modal state
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);

  // Custom Form Feedback & Confirmation Modal State
  const [payoutFormError, setPayoutFormError] = useState<string | null>(null);
  const [showOverdraftModal, setShowOverdraftModal] = useState(false);
  const [pendingOverdraftAmount, setPendingOverdraftAmount] = useState<number>(0);

  // Filter partners based on search query (name or mobile)
  const filteredPartnersList = useMemo(() => {
    const query = partnerSearch.toLowerCase().trim();
    if (!query) return referrals;
    return referrals.filter(r => 
      r.name.toLowerCase().includes(query) || 
      r.mobileNumber.includes(query) ||
      r.referralId.includes(query)
    );
  }, [referrals, partnerSearch]);

  // Calculate order commission using the system formula
  const getOrderCommission = (order: SalesOrder, partner: Referral) => {
    let orderCom = 0;
    for (const item of order.products) {
      const rule = (partner.commissions || []).find(c => c.productId === item.productId);
      if (!rule) continue;
      
      const isOnline = order.orderType === 'Online' || !order.orderType;
      const slab = isOnline ? rule.onlineSlab : rule.shopSlab;
      if (!slab) continue;
      
      if (slab.type === 'percentage') {
        const prod = products.find(p => p.id === item.productId);
        const gstPercentage = item.gstPercentage !== undefined ? item.gstPercentage : (prod?.gstPercentage !== undefined ? prod.gstPercentage : 18);
        const priceExclGst = item.price - (item.price * (gstPercentage / (100 + gstPercentage)));
        orderCom += (priceExclGst * (slab.value / 100)) * item.quantity;
      } else {
        orderCom += slab.value * item.quantity;
      }
    }
    return Math.round(orderCom * 100) / 100;
  };

  // Find all active sales orders belonging to the selected partner
  const partnerSalesOrders = useMemo(() => {
    if (!selectedPartner) return [];
    return salesOrders.filter(order => {
      if (order.deliveryStatus === 'Cancelled' || order.paymentStatus === 'Refunded') {
        return false;
      }
      return order.referralCode && (
        order.referralCode === selectedPartner.referralId || 
        order.referralCode.toLowerCase() === selectedPartner.name.toLowerCase()
      );
    });
  }, [salesOrders, selectedPartner]);

  // Find all commission transactions belonging to the selected partner
  const partnerTxs = useMemo(() => {
    if (!selectedPartner) return [];
    return commissionTransactions.filter(tx => tx.partnerId === selectedPartner.id);
  }, [commissionTransactions, selectedPartner]);

  // Financial calculations for the selected partner
  const financeMetrics = useMemo(() => {
    if (!selectedPartner) return { totalSales: 0, totalCommission: 0, totalPaid: 0, balance: 0, pendingApproval: 0, readyToDisburse: 0 };

    const totalSales = partnerSalesOrders.reduce((sum, o) => sum + o.totalValue, 0);
    const totalCommission = partnerTxs.reduce((sum, tx) => sum + tx.commissionAmount, 0);
    
    const partnerPayouts = payouts.filter(p => p.partnerId === selectedPartner.id);
    const settledPayouts = partnerPayouts.filter(p => !p.status || p.status === 'Settled');
    const totalPaid = settledPayouts.reduce((sum, p) => sum + p.amount, 0);

    const pendingPayouts = partnerPayouts.filter(p => p.status === 'Pending Approval');
    const pendingApproval = pendingPayouts.reduce((sum, p) => sum + p.amount, 0);

    const readyPayouts = partnerPayouts.filter(p => p.status === 'Ready for disburse');
    const readyToDisburse = readyPayouts.reduce((sum, p) => sum + p.amount, 0);

    const balance = totalCommission - totalPaid;

    return { totalSales, totalCommission, totalPaid, balance, pendingApproval, readyToDisburse };
  }, [partnerSalesOrders, partnerTxs, selectedPartner, payouts]);

  // Last paid details for the selected partner
  const lastPaidDetails = useMemo(() => {
    if (!selectedPartner) return null;
    const partnerPayouts = payouts.filter(p => p.partnerId === selectedPartner.id && (!p.status || p.status === 'Settled'));
    if (partnerPayouts.length === 0) return null;
    
    // Sort by date or id fallback
    return partnerPayouts[0]; // because we list payouts unshifting at the beginning 
  }, [payouts, selectedPartner]);

  const handleSelectPartner = (partner: Referral) => {
    setSelectedPartner(partner);
    setPartnerSearch(`${partner.name} (${partner.mobileNumber})`);
    setIsDropdownOpen(false);
    // Reset amount
    setPayoutAmount('');
    setReferenceNumber('');
    setNotes('');
  };

  const executePayoutAction = (amount: number) => {
    if (!selectedPartner) return;
    
    // Call state action with default 'Pending Approval' status
    addPayout({
      partnerId: selectedPartner.id,
      partnerName: selectedPartner.name,
      partnerMobile: selectedPartner.mobileNumber,
      amount,
      paymentMethod,
      referenceNumber: referenceNumber.trim() || undefined,
      notes: notes.trim() || undefined,
      status: 'Pending Approval'
    });

    // Reset inputs & trigger success view
    setLastPayoutSummary({ amount, partnerName: selectedPartner.name });
    setShowSuccessBanner(true);
    setPayoutAmount('');
    setReferenceNumber('');
    setNotes('');
    setPayoutFormError(null);

    // Auto-dim banner
    setTimeout(() => {
      setShowSuccessBanner(false);
    }, 6000);
  };

  const handleCreatePayoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartner) return;

    if (!hasAccess('Referral Hub', 'create')) {
      setPayoutFormError("Permission Denied: You do not have permission to disburse payouts.");
      return;
    }

    const amount = parseFloat(payoutAmount);
    if (isNaN(amount) || amount <= 0) {
      setPayoutFormError("Please enter a valid payout amount greater than zero.");
      return;
    }

    if (amount > financeMetrics.balance) {
      setPendingOverdraftAmount(amount);
      setShowOverdraftModal(true);
      return;
    }

    executePayoutAction(amount);
  };

  // Filter overall payouts list
  const filteredPayouts = useMemo(() => {
    let list = payouts;
    if (filterPartnerId !== 'all') {
      list = payouts.filter(p => p.partnerId === filterPartnerId);
    }
    
    if (payoutListTab === 'pending') {
      return list.filter(p => p.status === 'Pending Approval');
    } else if (payoutListTab === 'ready') {
      return list.filter(p => p.status === 'Ready for disburse');
    } else {
      return list.filter(p => !p.status || p.status === 'Settled');
    }
  }, [payouts, filterPartnerId, payoutListTab]);

  return (
    <div className="space-y-6" id="payouts-module-view">
      
      {/* Dynamic Success Toast */}
      {showSuccessBanner && lastPayoutSummary && (
        <div className="bg-emerald-950/80 border border-emerald-500/40 text-emerald-250 p-4 rounded-xl flex items-center justify-between gap-4 shadow-xl animate-fadeIn" id="success-payout-banner">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-950/50 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Check className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <p className="text-xs font-bold font-mono uppercase tracking-wider text-emerald-400">APPROVAL REQUEST REGISTERED</p>
              <p className="text-sm">Payout request of <strong className="font-extrabold text-white">₹{(lastPayoutSummary.amount ?? 0).toLocaleString()}</strong> for <span className="font-bold text-emerald-100">{lastPayoutSummary.partnerName}</span> has been submitted to the admin approval queue successfully.</p>
            </div>
          </div>
          <button 
            onClick={() => setShowSuccessBanner(false)} 
            className="text-xs text-emerald-400 underline hover:text-white cursor-pointer hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header section with brand metrics */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-[#101014] border border-slate-800/80 p-5 rounded-2xl relative overflow-hidden">
        <div className="space-y-1 z-10">
          <div className="flex items-center gap-2 text-violet-400">
            <Coins className="w-5 h-5" />
            <span className="text-[10px] font-bold tracking-widest font-mono uppercase">VioneX REFERRAL HUB ENGINE</span>
          </div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">Partner Commissions & Payouts</h2>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Audit referring transactions, track dual-slab product revenues, compute outstanding commission balances, and safely register financial disbursements to partner ledger books.
          </p>
        </div>

        {/* Floating statistics counter */}
        <div className="grid grid-cols-2 gap-4 xl:w-80 shrink-0">
          <div className="bg-[#141418] border border-slate-800 p-3.5 rounded-xl">
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider font-mono block">Total Paid-out</span>
            <span className="text-sm font-black text-white mt-1 block">₹{payouts.reduce((sum, p) => sum + (p.amount || 0), 0).toLocaleString()}</span>
          </div>
          <div className="bg-[#141418] border border-slate-800 p-3.5 rounded-xl">
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider font-mono block">Formulated Transactions</span>
            <span className="text-sm font-black text-rose-400 mt-1 block">{payouts.length} Payments</span>
          </div>
        </div>
        <div className="absolute right-0 top-0 w-44 h-44 bg-violet-600/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Two Column Layout: Partner Selection & Calculator | Ledger Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (5 Cols) - Selector and Calculator */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Card: Partner Selection Combo Box */}
          <div className="bg-[#101014] border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center gap-2 font-mono">
                <User className="w-3.5 h-3.5 text-violet-400" />
                Select Partner Account
              </h3>
              {selectedPartner && (
                <button 
                  onClick={() => {
                    setSelectedPartner(null);
                    setPartnerSearch('');
                    setIsDropdownOpen(false);
                  }}
                  className="text-[10px] text-rose-400 hover:text-rose-300 hover:underline cursor-pointer"
                >
                  Clear Selection
                </button>
              )}
            </div>

            {/* Custom Search Selection Dropdown Combobox */}
            <div className="relative">
              <label className="block text-[9px] font-bold text-slate-450 uppercase tracking-widest font-mono mb-1.5">
                Search Name or Mobile Number
              </label>
              <div className="relative">
                <input 
                  type="text" 
                  value={partnerSearch}
                  onChange={(e) => {
                    setPartnerSearch(e.target.value);
                    setIsDropdownOpen(true);
                  }}
                  onFocus={() => setIsDropdownOpen(true)}
                  placeholder="Type name or phone pattern..."
                  className="w-full bg-[#141418] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-550 focus:outline-none focus:ring-1 focus:ring-violet-500 focus:border-violet-500 font-semibold"
                />
                <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-slate-500">
                  <ChevronDown className="w-4 h-4" />
                </div>
              </div>

              {/* Suggestions dropdown matches */}
              {isDropdownOpen && filteredPartnersList.length > 0 && (
                <div className="absolute w-full mt-1.5 bg-[#141418] border border-slate-800 rounded-xl max-h-56 overflow-y-auto z-30 shadow-2xl divide-y divide-slate-800/60 animate-fadeIn" id="partner-dropdown">
                  {filteredPartnersList.map((partner) => (
                    <button
                      key={partner.id}
                      type="button"
                      onClick={() => handleSelectPartner(partner)}
                      className="w-full text-left px-4 py-3 hover:bg-[#1b1b22] transition flex items-center justify-between group cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-white group-hover:text-violet-400 transition">{partner.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono flex items-center gap-2">
                          <span>{partner.mobileNumber}</span>
                          <span className="text-slate-650">•</span>
                          <span>ID: {partner.referralId}</span>
                        </p>
                      </div>
                      <span className="text-[9px] bg-slate-900 border border-slate-850 text-slate-400 px-2 py-0.5 rounded group-hover:border-violet-500 group-hover:text-violet-300 transition uppercase font-black tracking-wider">
                        Select
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {isDropdownOpen && filteredPartnersList.length === 0 && (
                <div className="absolute w-full mt-1.5 bg-[#141418] border border-slate-800 rounded-xl p-4 text-center z-30 text-xs text-slate-500">
                  No partners found matching "{partnerSearch}"
                </div>
              )}
            </div>

            {/* Selected Partner Profile Briefing Summary */}
            {selectedPartner ? (
              <div className="bg-[#141418] border border-slate-800 rounded-xl p-4 space-y-2 animate-fadeIn" id="partner-briefing-box">
                <div className="flex items-center gap-3.5">
                  <img 
                    src={selectedPartner.photo || `https://api.dicebear.com/7.x/bottts/svg?seed=${selectedPartner.name}`} 
                    alt={selectedPartner.name}
                    className="w-10 h-10 rounded-full border border-violet-900/40 bg-slate-900 object-cover"
                  />
                  <div>
                    <h4 className="text-xs font-black text-white">{selectedPartner.name}</h4>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">{selectedPartner.email}</p>
                    <p className="text-[10px] text-slate-400 font-mono">{selectedPartner.mobileNumber}</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-[10px] font-mono leading-relaxed text-slate-400">
                  <div>
                    <span className="text-slate-505 uppercase block text-[9px] tracking-wider">Referral Code</span>
                    <strong className="text-violet-400 font-extrabold">{selectedPartner.referralId}</strong>
                  </div>
                  <div>
                    <span className="text-slate-505 uppercase block text-[9px] tracking-wider">Status Record</span>
                    <strong className="text-emerald-400 inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      {selectedPartner.status}
                    </strong>
                  </div>
                </div>

                {/* Bank account details check */}
                {(selectedPartner.bankName || selectedPartner.bankAccountNumber) && (
                  <div className="mt-3 bg-[#0c0c0f] border border-slate-800/60 p-2.5 rounded-lg text-[10px] font-mono text-slate-450 space-y-1">
                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1 border-b border-slate-800/40 pb-1">
                      <Building2 className="w-3 h-3 text-slate-500" /> Bank Beneficiary details
                    </p>
                    <p>Bank Name: <span className="text-slate-200">{selectedPartner.bankName || 'N/A'}</span></p>
                    <p>Account No: <span className="text-slate-200">{selectedPartner.bankAccountNumber || 'N/A'}</span></p>
                    <p>IFSC: <span className="text-slate-200 uppercase">{selectedPartner.ifscCode || 'N/A'}</span></p>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#141418]/50 border border-slate-800/40 rounded-xl p-6 text-center text-slate-500 text-xs">
                Please search and select a referral partner above to load financial commission sheets and disburse values.
              </div>
            )}
          </div>

          {/* Card: New Payout Request Form */}
          {selectedPartner && (
            <div className="bg-[#101014] border border-slate-800/80 rounded-2xl p-5 space-y-4 animate-scaleIn" id="payout-calculator-form">
              <h3 className="text-xs font-black text-slate-250 uppercase tracking-wider flex items-center gap-2 border-b border-slate-800 pb-3 font-mono">
                <Wallet className="w-3.5 h-3.5 text-amber-500" />
                Submit Payout for Approval
              </h3>

              {/* Outstanding outstanding balance briefing block */}
              <div className="bg-[#141418] border border-slate-800 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest font-mono">Net Commission Outstanding</span>
                    <span className="text-lg font-black text-white mt-1 block">₹{(financeMetrics.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] uppercase font-bold text-slate-505 tracking-widest block font-mono">Calculated Earnings</span>
                    <span className="text-xs font-bold text-emerald-400">Total: ₹{(financeMetrics.totalCommission ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>

                {(financeMetrics.pendingApproval > 0 || financeMetrics.readyToDisburse > 0) && (
                  <div className="pt-2 border-t border-slate-800/60 grid grid-cols-2 gap-2 text-[9px] font-mono">
                    {financeMetrics.pendingApproval > 0 && (
                      <div className="bg-amber-950/20 border border-amber-900/30 rounded-lg p-1.5 flex flex-col">
                        <span className="text-slate-500 uppercase text-[8px] font-bold">In Approval Queue</span>
                        <span className="text-amber-400 font-extrabold text-[10px] mt-0.5">₹{(financeMetrics.pendingApproval ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    {financeMetrics.readyToDisburse > 0 && (
                      <div className="bg-indigo-950/20 border border-indigo-900/30 rounded-lg p-1.5 flex flex-col">
                        <span className="text-slate-500 uppercase text-[8px] font-bold">Approved Ready</span>
                        <span className="text-indigo-400 font-extrabold text-[10px] mt-0.5">₹{(financeMetrics.readyToDisburse ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Ledger Summary Checkbox */}
              <form onSubmit={handleCreatePayoutSubmit} className="space-y-4">
                
                {payoutFormError && (
                  <div className="bg-rose-950/35 border border-rose-900/60 rounded-xl p-3 text-[11px] text-rose-300 font-medium flex items-center gap-2 animate-fadeIn" id="payout-error-msg">
                    <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>{payoutFormError}</span>
                  </div>
                )}
                
                {/* Payout Amount */}
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                    Payout Amount (INR) *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 font-extrabold text-xs">
                      ₹
                    </div>
                    <input 
                      type="number"
                      step="any"
                      required
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      placeholder="e.g. 5000"
                      className="w-full bg-[#141418] border border-slate-800 rounded-xl pl-8 pr-4 py-2.5 text-xs text-white placeholder-slate-550 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 font-mono font-bold"
                    />
                  </div>
                  {financeMetrics.balance > 0 && (
                    <div className="flex justify-end gap-1.5 mt-1.5">
                      <button
                        type="button"
                        onClick={() => setPayoutAmount((financeMetrics.balance / 2).toString())}
                        className="text-[9px] font-mono text-slate-455 hover:text-white bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800 cursor-pointer"
                      >
                        50% (₹{((financeMetrics.balance || 0) / 2).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayoutAmount(financeMetrics.balance.toString())}
                        className="text-[9px] font-mono text-slate-455 hover:text-white bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800 cursor-pointer"
                      >
                        Full (₹{(financeMetrics.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                      </button>
                    </div>
                  )}
                </div>

                {/* Payment Method */}
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                    Payment Method *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full bg-[#141418] border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 font-semibold"
                  >
                    <option value="UPI">UPI (Unified Payment Interface)</option>
                    <option value="Bank Transfer">Bank Neft/IMPS Transfer</option>
                    <option value="Cash">Cash Ledger Settlement</option>
                    <option value="Cheque">Physical Bank Cheque</option>
                  </select>
                </div>

                {/* Reference Number */}
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                    Transaction ID / Reference Number (Optional)
                  </label>
                  <input 
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    placeholder="e.g. TXN98327192837 or CHEQUE#00135"
                    className="w-full bg-[#141418] border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-550 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 font-mono"
                  />
                </div>

                {/* Notes */}
                <div className="space-y-1">
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                    Remittance Notes (Optional)
                  </label>
                  <textarea 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter context, settlement months or description details..."
                    className="w-full bg-[#141418] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-550 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 h-16 min-h-16"
                  />
                </div>

                {/* Submit Action */}
                <button
                  type="submit"
                  className="w-full py-3 px-4 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-950/20 hover:shadow-amber-600/10 cursor-pointer text-center flex items-center justify-center gap-2 mt-4"
                >
                  <CheckSquare className="w-4 h-4" />
                  <span>Submit Payout for Approval</span>
                </button>
              </form>
            </div>
          )}

        </div>

        {/* Right Column (7 Cols) - Ledger Ledger Details */}
        <div className="lg:col-span-7 space-y-6">
          
          {selectedPartner ? (
            <div className="space-y-6 animate-fadeIn">
              
              {/* Financial Dashboard Bento Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" id="ledger-stats-cards">
                <div className="bg-[#101014] border border-slate-800 p-4 rounded-xl">
                  <div className="flex items-center gap-2 text-slate-400">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-bold uppercase tracking-widest block font-mono">Total Sales referred</span>
                  </div>
                  <span className="text-md font-black text-white mt-1.5 block">₹{(financeMetrics.totalSales ?? 0).toLocaleString()}</span>
                  <span className="text-[9px] uppercase font-bold text-slate-500 font-mono block mt-0.5">{partnerSalesOrders.length} Completed Orders</span>
                </div>

                <div className="bg-[#101014] border border-slate-800 p-4 rounded-xl">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <DollarSign className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-bold uppercase tracking-widest block font-mono">Commission Earned</span>
                  </div>
                  <span className="text-md font-black text-emerald-400 mt-1.5 block">₹{(financeMetrics.totalCommission ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  <span className="text-[9px] uppercase font-bold text-slate-500 font-mono block mt-0.5">Formulated Ledger Total</span>
                </div>

                <div className="bg-[#101014] border border-slate-800 p-4 rounded-xl">
                  <div className="flex items-center gap-2 text-violet-400">
                    <History className="w-3.5 h-3.5" />
                    <span className="text-[9px] font-bold uppercase tracking-widest block font-mono">Total Paid Settled</span>
                  </div>
                  <span className="text-md font-black text-violet-400 mt-1.5 block">₹{(financeMetrics.totalPaid ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  <span className="text-[9px] uppercase font-bold text-slate-500 font-mono block mt-0.5">
                    {payouts.filter(p => p.partnerId === selectedPartner.id).length} Prior Receipts
                  </span>
                </div>
              </div>

              {/* Card Section: Last Paid Details Briefing */}
              <div className="bg-[#101014] border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-violet-950/30 border border-violet-900/40 flex items-center justify-center text-violet-400">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Last Paid Details</h4>
                    {lastPaidDetails ? (
                      <p className="text-xs text-white">
                        <strong className="text-violet-400">₹{(lastPaidDetails.amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> via <span className="font-semibold text-slate-300">{lastPaidDetails.paymentMethod}</span> on <span className="font-mono text-slate-400 text-[11px]">{new Date(lastPaidDetails.payoutDate).toLocaleDateString()}</span>
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 italic mt-0.5">No disbursements registered yet in ledger books.</p>
                    )}
                  </div>
                </div>

                {lastPaidDetails && lastPaidDetails.referenceNumber && (
                  <div className="bg-[#141418] border border-slate-800 px-3 py-1.5 rounded-lg text-right">
                    <span className="text-[9px] text-slate-550 uppercase font-bold font-mono block">Reference</span>
                    <span className="text-[10px] font-mono text-slate-300 font-bold uppercase">{lastPaidDetails.referenceNumber}</span>
                  </div>
                )}
              </div>

              {/* Navigation Tab Panel for Transactions vs prior payouts */}
              <div className="bg-[#101014] border border-slate-800/80 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-800">
                  <h3 className="text-xs font-black text-slate-250 uppercase tracking-wider font-mono flex items-center gap-2">
                    <Receipt className="w-3.5 h-3.5 text-violet-400" />
                    Ledger Statement Sheets ({partnerTxs.length} entries)
                  </h3>
                  <span className="text-[9px] uppercase font-bold text-slate-450 bg-slate-900/60 border border-slate-850 px-2 py-0.5 rounded font-mono">
                    Referral ID: {selectedPartner.referralId}
                  </span>
                </div>

                {partnerTxs.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse divide-y divide-slate-800/60" id="ledger-orders-table">
                      <thead>
                        <tr className="text-slate-500 text-[9px] uppercase font-mono tracking-widest font-black">
                          <th className="py-3">Transaction details</th>
                          <th className="py-3">Created</th>
                          <th className="py-3 text-right">Billed Amount</th>
                          <th className="py-3 text-right text-emerald-450">Commission</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-850 text-slate-300 font-medium">
                        {partnerTxs.map((tx) => {
                          const order = salesOrders.find(o => o.id === tx.saleId);
                          return (
                            <tr key={tx.id} className="hover:bg-slate-900/40 transition">
                              <td className="py-3.5">
                                <p className="font-bold text-white font-mono">{order ? order.orderNumber : 'N/A'}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className={`text-[8px] font-bold uppercase px-1 rounded ${
                                    tx.commissionType === 'Performance Commission'
                                      ? 'bg-amber-950/60 text-amber-400 border border-amber-900/40'
                                      : tx.commissionType === 'Override Commission'
                                      ? 'bg-rose-950/60 text-rose-400 border border-rose-900/40'
                                      : 'bg-violet-950/60 text-violet-400 border border-violet-900/40'
                                  }`}>
                                    {tx.commissionType}
                                  </span>
                                  {order && (
                                    <span className="text-[10px] text-slate-500 font-mono truncate max-w-36">{order.customerName}</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 font-mono text-[10px] text-slate-450">
                                {new Date(tx.transactionDate || order?.createdAt || '').toLocaleDateString()}
                              </td>
                              <td className="py-3.5 text-right font-mono font-bold text-white text-xs">
                                {order ? `₹${(order.totalValue ?? 0).toLocaleString()}` : '—'}
                              </td>
                              <td className="py-3 text-right font-mono text-xs font-black text-emerald-400">
                                ₹{(tx.commissionAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="bg-[#141418] border border-slate-850 p-6 rounded-xl text-center text-slate-550 text-xs py-10 space-y-2">
                    <p>No referred sales invoice records discovered for this partner code yet.</p>
                    <p className="text-[10px] text-slate-600">Ensure incoming customer orders mention the referral code <strong className="text-violet-400 font-mono uppercase">"{selectedPartner.referralId}"</strong> or the partner's name in invoice registers.</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#101014] border border-slate-800/80 rounded-2xl p-10 text-center text-slate-500 text-xs py-32 space-y-3">
              <div className="w-14 h-14 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
                <Coins className="w-6 h-6" />
              </div>
              <p className="font-extrabold text-white text-sm">No Active Ledger Loaded</p>
              <p className="max-w-md mx-auto text-slate-500 leading-relaxed text-[11px]">
                Search for referral partners on the left-side combobox panel to audit outstanding commission balances, generate vouchers, and track individual ledgers safely.
              </p>
            </div>
          )}

          {/* Card Component: Dynamic Payouts history logs ledger */}
          <div className="bg-[#101014] border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-1 border-b border-slate-800 whitespace-nowrap">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-violet-400" />
                <h3 className="text-xs font-black text-slate-200 uppercase tracking-wider font-mono">
                  Commission Payout Registry
                </h3>
              </div>

              {/* Filter and Clear Actions */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-505 font-bold uppercase">Account:</span>
                  <select
                    value={filterPartnerId}
                    onChange={(e) => setFilterPartnerId(e.target.value)}
                    className="bg-[#141418] border border-slate-800 rounded-lg px-2.5 py-1 text-[10px] text-slate-300 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  >
                    <option value="all">All Partners</option>
                    {referrals.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>

                {payouts.length > 0 && hasAccess('Referral Hub', 'delete') && (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirmModal(true)}
                    className="flex items-center gap-1 text-[10px] bg-red-950/40 text-red-400 border border-red-900/40 px-2.5 py-1 rounded-lg hover:bg-red-900/30 hover:text-white transition cursor-pointer font-bold font-mono"
                    id="clear-all-payouts-button"
                  >
                    <Trash2 className="w-3 h-3 text-red-400" />
                    <span>Delete All Payouts</span>
                  </button>
                )}
              </div>
            </div>

            {/* Pipeline Tabs with counts */}
            <div className="flex border-b border-slate-800/60 pb-1" id="payout-pipeline-tabs">
              <button
                type="button"
                onClick={() => setPayoutListTab('pending')}
                className={`flex-1 pb-3 text-[10px] font-mono font-bold tracking-wider uppercase border-b-2 transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  payoutListTab === 'pending'
                    ? 'border-amber-500 text-amber-400 font-black'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <span>Approval Queue</span>
                <span className="bg-amber-955/50 text-amber-400 border border-amber-900/40 px-2 py-0.2 rounded-full text-[9px] font-extrabold font-mono">
                  {payouts.filter(p => p.status === 'Pending Approval').length}
                </span>
              </button>
              
              <button
                type="button"
                onClick={() => setPayoutListTab('ready')}
                className={`flex-1 pb-3 text-[10px] font-mono font-bold tracking-wider uppercase border-b-2 transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  payoutListTab === 'ready'
                    ? 'border-indigo-500 text-indigo-400 font-black'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <span>Ready for Disburse</span>
                <span className="bg-indigo-955/50 text-indigo-400 border border-indigo-900/40 px-2 py-0.2 rounded-full text-[9px] font-extrabold font-mono">
                  {payouts.filter(p => p.status === 'Ready for disburse').length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPayoutListTab('settled')}
                className={`flex-1 pb-3 text-[10px] font-mono font-bold tracking-wider uppercase border-b-2 transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  payoutListTab === 'settled'
                    ? 'border-emerald-500 text-emerald-400 font-black'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <span>Paid Settled</span>
                <span className="bg-emerald-955/50 text-emerald-450 border border-emerald-900/40 px-2 py-0.2 rounded-full text-[9px] font-extrabold font-mono">
                  {payouts.filter(p => !p.status || p.status === 'Settled').length}
                </span>
              </button>
            </div>

            {filteredPayouts.length > 0 ? (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {filteredPayouts.map((pay) => (
                  <div key={pay.id} className="bg-[#141418] border border-slate-855 p-4 rounded-xl space-y-3 hover:border-slate-800 transition" id={`payout-log-card-${pay.id}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-extrabold text-white">{pay.partnerName}</h4>
                          <span className="text-slate-655 font-mono text-[9px]">•</span>
                          <span className="text-[8px] font-mono font-bold bg-[#1d1d24] border border-slate-800 px-1.5 py-0.2 rounded text-slate-455">
                            {pay.partnerMobile}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-semibold flex items-center gap-2">
                          <Calendar className="w-3 h-3 text-slate-550" />
                          <span>{new Date(pay.payoutDate).toLocaleString()}</span>
                          <span className="text-slate-705">•</span>
                          <span className="font-bold text-violet-400">{pay.paymentMethod}</span>
                        </p>
                      </div>
                      <div className="text-right flex flex-col items-end gap-1 shrink-0">
                        <span className="text-xs font-black text-emerald-405 font-mono text-[13px]">₹{(pay.amount ?? 0).toLocaleString()}</span>
                        
                        {/* Payout individual Status tags */}
                        {pay.status === 'Pending Approval' && (
                          <span className="bg-amber-955/60 text-amber-400 border border-amber-900/40 px-2 py-0.5 mt-0.5 rounded text-[8px] font-extrabold uppercase font-mono tracking-wider">
                            Pending Approval
                          </span>
                        )}
                        {pay.status === 'Ready for disburse' && (
                          <span className="bg-indigo-950/60 text-indigo-400 border border-indigo-900/40 px-2 py-0.5 mt-0.5 rounded text-[8px] font-extrabold uppercase font-mono tracking-wider animate-pulse">
                            Ready to Disburse
                          </span>
                        )}
                        {(!pay.status || pay.status === 'Settled') && (
                          <span className="bg-emerald-950/60 text-emerald-400 border border-emerald-900/40 px-2 py-0.5 mt-0.5 rounded text-[8px] font-extrabold uppercase font-mono tracking-wider">
                            Paid Settled
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Meta Reference info / Transfer receipt details */}
                    {(pay.referenceNumber || pay.notes) && (
                      <div className="p-2.5 bg-[#0e0e12] rounded-lg border border-slate-850/60 text-[10px] space-y-1 text-slate-400">
                        {pay.referenceNumber && (
                          <p className="font-mono">
                            Ref/Txn No: <strong className="text-slate-200 select-all uppercase">{pay.referenceNumber}</strong>
                          </p>
                        )}
                        {pay.notes && (
                          <p className="italic text-slate-450 leading-normal">
                            "{pay.notes}"
                          </p>
                        )}
                      </div>
                    )}

                    {/* Interactive Action Blocks for approval queue pipeline */}
                    {pay.status === 'Pending Approval' && (
                      <div className="pt-2 border-t border-slate-855/80">
                        {currentUser?.role === 'Admin' ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                updatePayout(pay.id, { status: 'Ready for disburse' });
                              }}
                              className="flex-1 py-1.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-black tracking-wider uppercase transition cursor-pointer flex items-center justify-center gap-1 active:scale-95"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Authorize & Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Are you sure you want to reject this payout of ₹${(pay.amount ?? 0).toLocaleString()} for ${pay.partnerName}?`)) {
                                  updatePayout(pay.id, { notes: 'REJECTED: ' + (pay.notes || '') , status: 'Settled', amount: 0 });
                                }
                              }}
                              className="py-1.5 px-2.5 bg-[#1b1c20] hover:bg-slate-850 border border-slate-800 text-red-400 hover:text-red-300 rounded-lg text-[10px] font-bold transition cursor-pointer active:scale-95"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <div className="bg-amber-950/20 border border-amber-900/30 w-full p-2.5 rounded-lg flex items-center gap-2 text-[9px] text-amber-405 leading-snug">
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>Awaiting Administrative Approval. Only Administrative team members are authorized to approve commission payments.</span>
                          </div>
                        )}
                      </div>
                    )}

                    {pay.status === 'Ready for disburse' && (
                      <div className="pt-2 border-t border-slate-855/80 flex flex-col gap-2">
                        <div className="bg-indigo-950/10 border border-indigo-900/20 p-2 rounded-lg text-[10px] text-indigo-400 font-mono">
                          ℹ️ Approved by administrator. Trigger banking disburse before settling.
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const newRef = prompt("Enter reference transaction receipt number if any (or click OK to confirm settlement):", pay.referenceNumber || "");
                            if (newRef !== null) {
                              updatePayout(pay.id, { 
                                status: 'Settled', 
                                payoutDate: new Date().toISOString(),
                                referenceNumber: newRef.trim() || pay.referenceNumber 
                              });
                            }
                          }}
                          className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-black tracking-wider uppercase transition cursor-pointer flex items-center justify-center gap-1 border border-emerald-500/20 active:scale-95"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>Release & Mark as Disbursed</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-[#141418]/50 border border-slate-800/40 p-10 rounded-xl text-center text-slate-555 text-xs font-mono py-16">
                No vouchers found in {payoutListTab === 'pending' ? 'the Approval Queue' : payoutListTab === 'ready' ? 'the Disbursement pipeline' : 'the Paid Ledger logs'} yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete All Payouts Confirmation Modal */}
      {showClearConfirmModal && (
        <div className="fixed inset-0 bg-[#08080a]/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn" id="delete-payouts-dialog">
          <div className="bg-[#101014] border border-red-900/30 max-w-md w-full rounded-2xl p-6 space-y-6 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-red-950/60 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white uppercase tracking-wider font-mono">Purge All Payout Records?</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Are you absolutely certain you want to permanently clear all partner payout transaction history logs from the database? 
                </p>
                <p className="text-xs text-red-400 font-semibold leading-relaxed bg-red-950/20 border border-red-900/30 p-2.5 rounded-lg mt-2 font-mono">
                  This action is irreversible. It will wipe all {payouts.length} payout history entries and reset the outstanding balances for all referral partners.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
              <button 
                type="button"
                onClick={() => setShowClearConfirmModal(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-[#1b1b22] hover:text-white border border-slate-800 text-slate-350 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Cancel, Keep Data
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAllPayouts();
                  setShowClearConfirmModal(false);
                }}
                className="px-4 py-2 bg-red-650 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-red-600/35"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Yes, Delete All</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showOverdraftModal && (
        <div className="fixed inset-0 bg-[#08080a]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn" id="overdraft-warning-dialog">
          <div className="bg-[#101014] border border-amber-900/40 max-w-md w-full rounded-2xl p-6 space-y-6 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-amber-950/60 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white uppercase tracking-wider font-mono">Confirm Overdraft Payout?</h4>
                <p className="text-xs text-slate-350 leading-relaxed">
                  The requested payout amount of <strong className="text-white">₹{(pendingOverdraftAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> exceeds the partner's net outstanding commission balance of <strong className="text-white">₹{(financeMetrics.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>.
                </p>
                <div className="bg-amber-950/20 border border-amber-900/35 rounded-xl p-3 text-[10px] text-amber-300 leading-normal">
                  ⚠️ Proceeding will disburse funds beyond their calculated referrals credit, placing the partner account into a negative balance or debit state.
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
              <button 
                type="button"
                onClick={() => {
                  setShowOverdraftModal(false);
                  setPendingOverdraftAmount(0);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-[#1b1b22] hover:text-white border border-slate-800 text-slate-350 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Cancel, Trim Amount
              </button>
              <button
                type="button"
                onClick={() => {
                  executePayoutAction(pendingOverdraftAmount);
                  setShowOverdraftModal(false);
                  setPendingOverdraftAmount(0);
                }}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-amber-600/35"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Override & Proceed</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
