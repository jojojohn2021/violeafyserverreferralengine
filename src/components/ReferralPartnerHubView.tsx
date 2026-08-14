import React, { useState, useEffect } from 'react';
import { useCRM } from '../store';
import { 
  TrendingUp, Coins, BarChart3, Users, Briefcase, Gift, AlertCircle, 
  ArrowUpRight, Loader2, Sparkles, Calendar, Award, ChevronDown, Check, 
  Search, Building, CheckCircle2, Target, ShieldCheck, ShieldAlert, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function ReferralPartnerHubView() {
  const { 
    currentUser, 
    referrals, 
    salesOrders, 
    products, 
    customers
  } = useCRM();

  const isAdminOrSupport = currentUser?.role === 'Admin' || currentUser?.role === 'Support';
  
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [comboboxOpen, setComboboxOpen] = useState(false);
  const [partnerSearchKeyword, setPartnerSearchKeyword] = useState('');

  // Handle default selection for Admin/Support
  useEffect(() => {
    if (isAdminOrSupport && referrals.length > 0 && !selectedPartnerId) {
      setSelectedPartnerId(referrals[0].id);
    }
  }, [isAdminOrSupport, referrals, selectedPartnerId]);

  // Find the exact Referral Partner record (linked or selected)
  const partner = isAdminOrSupport
    ? referrals.find(r => r.id === selectedPartnerId)
    : referrals.find(r => 
        r.mobileNumber === currentUser?.mobileNumber || 
        r.id === currentUser?.id?.replace('user-ref-', '')
      );

  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [summaryTab, setSummaryTab] = useState<'chain' | 'products' | 'combined'>('chain');
  const [chainSearch, setChainSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [expandedPartnerId, setExpandedPartnerId] = useState<string | null>(null);

  // Local states for Wallet Payout Request form and validation
  const [payoutAmount, setPayoutAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque'>('Bank Transfer');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [ifsCode, setIfsCode] = useState('');
  const [payoutError, setPayoutError] = useState('');
  const [payoutSuccess, setPayoutSuccess] = useState('');

  // Auto-fill bank and UPI details from active partner profile
  useEffect(() => {
    if (partner) {
      setBankName(partner.bankName || '');
      setBankAccountName(partner.bankAccountName || '');
      setBankAccountNumber(partner.bankAccountNumber || '');
      setIfsCode(partner.ifsCode || '');
      setUpiId(partner.upiId || '');
    }
  }, [partner]);

  const partnerWallet = null;

  const handleRequestPayout = (e: React.FormEvent) => {
    e.preventDefault();
  };

  // Core KPIs & Targets calculation variables
  const orders = partner ? salesOrders.filter(o => o.referralCode === partner.referralId) : [];
  const totalSales = orders.reduce((sum, o) => sum + o.totalValue, 0);
  const currentMonthSales = orders
    .filter(o => o.createdAt && o.createdAt.startsWith('2026-06'))
    .reduce((sum, o) => sum + o.totalValue, 0);
  const ytdSales = orders
    .filter(o => o.createdAt && o.createdAt.startsWith('2026'))
    .reduce((sum, o) => sum + o.totalValue, 0);

  const txs: any[] = [];
  const totalCommission = 0;
  const currentMonthCommission = 0;
  const ytdCommission = 0;

  // Helper function to extract exact commission contributions per product from a given order
  const getProductCommissionContributionsForTx = (tx: any, order: any) => {
    return [];
  };

  const chainList: any[] = [];
  const productList: any[] = [];
  const activePeriodTargets: any[] = [];
  const activeProductTargets: any[] = [];

  // 4. Fetch dynamic suggestions from Server Side Gemini API using our endpoint
  const fetchAISuggestions = async () => {
    if (!partner) return;
    setLoadingSuggestions(true);
    try {
      const periodGaps = activePeriodTargets.map(tgt => ({
        tier: tgt.levelName,
        period: tgt.periodType,
        target: tgt.targetAmount,
        achieved: tgt.actualSalesValue,
        gap: tgt.remains,
        status: tgt.isAchieved ? "Achieved" : "Pending"
      }));

      const productGaps = activeProductTargets.map(tgt => ({
        product: tgt.productName,
        target: tgt.targetAmount,
        achieved: tgt.actualSalesValue,
        gap: tgt.remains,
        status: tgt.isAchieved ? "Achieved" : "Pending"
      }));

      const response = await fetch('/api/referral-ai-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          partnerId: partner.id,
          partnerName: partner.name,
          kpis: {
            totalSales,
            currentMonthSales,
            ytdSales,
            totalCommission,
            currentMonthCommission
          },
          periodGaps,
          productGaps
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.suggestions && data.suggestions.length > 0) {
          setAiSuggestions(data.suggestions);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  useEffect(() => {
    // Disabled in compliance with hiding Gemini AI Sales Strategy
  }, [partner?.id, totalSales]);

  if (!partner) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center space-y-6 bg-white border border-lime-100 rounded-3xl shadow-sm" id="no-partner-bound-view">
        <div className="w-20 h-20 bg-rose-50 border border-rose-200 rounded-full flex items-center justify-center mx-auto text-rose-600 shadow-sm">
          <ShieldAlert className="w-10 h-10" />
        </div>
        <div className="space-y-2 text-slate-900">
          <h2 className="text-xl font-extrabold tracking-tight">Referral Profile Required</h2>
          <p className="text-slate-600 text-sm max-w-md mx-auto leading-relaxed">
            Your login account ({currentUser?.name}) does not have an active associated referral partner record. 
            Kindly speak with your administrator or register on our landing interface with your phone signature.
          </p>
        </div>
        <div className="inline-block bg-lime-50/50 border border-lime-100 p-4 rounded-2xl text-left text-xs font-mono max-w-sm w-full space-y-1.5 text-slate-700">
          <p className="font-bold text-lime-800 uppercase mb-2">Technical Profile Signature</p>
          <p><span className="text-slate-500 font-bold">Authorized Name:</span> {currentUser?.name}</p>
          <p><span className="text-slate-500 font-bold">Role:</span> {currentUser?.role}</p>
          <p><span className="text-slate-500 font-bold">Mobile Handshake:</span> {currentUser?.mobileNumber || 'None set'}</p>
        </div>
      </div>
    );
  }

  // Filter lists based on searches
  const filteredChainList = chainList.filter(item => 
    item.partnerName.toLowerCase().includes(chainSearch.toLowerCase()) ||
    item.referralCode.toLowerCase().includes(chainSearch.toLowerCase())
  );

  const filteredProductList = productList.filter(item => 
    item.productName.toLowerCase().includes(productSearch.toLowerCase())
  );

  return (
    <div className="space-y-8 font-sans bg-lime-50 text-slate-900 p-6 md:p-8 rounded-3xl border border-lime-100 shadow-sm" id="referral-partner-hub-root">

      {/* Admin / Support Partner Selector Combobox */}
      {isAdminOrSupport && (
        <div className="bg-white border border-lime-100 p-4 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm" id="admin-partner-selector-bar">
          <div className="space-y-1 block">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-lime-600 animate-pulse shadow-[0_0_8px_#65a30d]" />
              <h3 className="text-[10px] font-black text-lime-700 uppercase tracking-widest font-mono">Impersonation & Support Service Mode</h3>
            </div>
            <p className="text-xs text-slate-650 max-w-xl leading-normal mt-1">
              Currently analyzing live performance metrics for partner: <span className="text-lime-700 font-bold">{partner?.name || 'Loading...'}</span>. Query any other member via the searchable combobox.
            </p>
          </div>

          <div className="relative shrink-0 w-full md:w-80">
            <button
              onClick={() => setComboboxOpen(!comboboxOpen)}
              className="w-full bg-lime-50 hover:bg-lime-100/60 border border-lime-200 transition-all text-xs font-bold py-2.5 px-4 rounded-2xl flex items-center justify-between gap-2.5 text-slate-800 shadow-inner cursor-pointer"
              id="partner-combobox-btn"
            >
              <div className="flex items-center gap-2 truncate">
                <Users className="w-4 h-4 text-lime-600 shrink-0" />
                <span className="truncate">
                  {partner ? (
                    `${partner.name} #${partner.referralId}`
                  ) : (
                    <span className="text-slate-400 italic">No partner selected</span>
                  )}
                </span>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${comboboxOpen ? 'rotate-180 text-lime-600' : ''}`} />
            </button>

            {/* Dropdown panel with search filter input */}
            <AnimatePresence>
              {comboboxOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute z-50 mt-2 left-0 right-0 bg-white border border-lime-100 rounded-2xl shadow-xl p-3 space-y-2 max-h-72 flex flex-col"
                  id="partner-combobox-dropdown"
                >
                  <div className="relative shrink-0">
                    <Search className="absolute left-3 top-3.5 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search partner by name, ID, or mobile..."
                      value={partnerSearchKeyword}
                      onChange={(e) => setPartnerSearchKeyword(e.target.value)}
                      className="w-full bg-lime-50 text-slate-900 text-xs pl-9 pr-4 py-2.5 rounded-xl border border-lime-150 focus:border-lime-500 focus:outline-none placeholder:text-slate-405 font-medium font-sans"
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                    />
                  </div>

                  <div className="overflow-y-auto flex-1 space-y-1 divide-y divide-lime-50 pr-1 select-none max-h-48">
                    {(() => {
                      const query = partnerSearchKeyword.toLowerCase().trim();
                      const filtered = referrals.filter(r => 
                        (r.name || '').toLowerCase().includes(query) ||
                        (r.referralId || '').toLowerCase().includes(query) ||
                        (r.mobileNumber || '').includes(query)
                      );

                      if (filtered.length === 0) {
                        return (
                          <div className="text-center py-4 text-xs text-slate-500 italic">
                            No partners match search
                          </div>
                        );
                      }

                      return filtered.map(r => {
                        const isSelected = r.id === partner?.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              setSelectedPartnerId(r.id);
                              setPartnerSearchKeyword('');
                              setComboboxOpen(false);
                            }}
                            className={`w-full text-left p-2.5 rounded-xl text-xs transition duration-150 flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected 
                                ? 'bg-lime-100 text-lime-800 font-bold' 
                                : 'text-slate-700 hover:bg-lime-50/50'
                            }`}
                          >
                            <div className="truncate pr-2">
                              <p className="font-bold text-slate-900 text-xs truncate">{r.name}</p>
                              <p className="text-[10px] text-slate-500 font-mono mt-0.5">Code: #{r.referralId} | {r.mobileNumber}</p>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-green-600 shrink-0" />
                            )}
                          </button>
                        );
                      });
                    })()}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
      
      {/* 1. Header Hero Panel (Styled with Primary: lime-600 & Secondary: green-500) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-lime-600 to-green-500 border border-lime-500 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-md" id="hub-hero">
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="space-y-2.5 relative z-10 text-white">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              Active Partner Status
            </span>
            <span className="text-xs text-lime-100 font-mono tracking-tight">Code: #{partner.referralId}</span>
            <span className="text-xs text-lime-50/95 font-mono tracking-tight bg-lime-700/30 px-2 py-0.5 rounded-lg border border-lime-400/20">Mobile: {partner.mobileNumber}</span>
          </div>
          {/* 
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Referral Partner Hub
          </h1>
          <p className="text-xs text-lime-50 leading-relaxed max-w-xl">
            Welcome back, <span className="text-white font-extrabold">{partner.name}</span>! Track your referral tree, 
            view product commissions in real-time, audit incentive goals, and review client outreach logs.
          </p>
          */}
        </div>
      </div>

      {/* 3. KPI Index Display Panel (Cards: bg-white, Primary Accent, Secondary Accent) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="hub-kpi-grids">
        {/* Sales Index Card */}
        <div className="bg-white border border-lime-100 rounded-3xl p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-lime-50 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-lime-50 text-lime-600 border border-lime-100 rounded-2xl">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-950 text-sm tracking-tight">Sales Achievements</h3>
                <p className="text-[9px] text-slate-500 font-mono">Sales generated under your code</p>
              </div>
            </div>
            <span className="text-[9px] font-mono text-lime-700 bg-lime-100/50 px-2 py-0.5 rounded border border-lime-200/50 font-bold uppercase">Volume</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Total Sales</span>
              <p className="text-lg md:text-xl font-black text-slate-905">₹{(totalSales ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div className="space-y-1 border-l border-lime-100 pl-3">
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Current Month</span>
              <p className="text-lg md:text-xl font-black text-green-600">₹{(currentMonthSales ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div className="space-y-1 border-l border-lime-100 pl-3">
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Year To Date</span>
              <p className="text-lg md:text-xl font-black text-lime-600">₹{(ytdSales ?? 0).toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>

        {/* Commission Index Card (Accent themed) */}
        <div className="bg-white border border-lime-100 rounded-3xl p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-lime-50 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-amber-50 text-amber-600 border border-amber-100 rounded-2xl">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-950 text-sm tracking-tight">Commissions Earned</h3>
                <p className="text-[9px] text-slate-500 font-mono">Commission summary by transaction date</p>
              </div>
            </div>
            <span className="text-[9px] font-mono text-amber-700 bg-amber-100/30 px-2 py-0.5 rounded border border-amber-200/40 font-bold uppercase">Earnings</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Total Reward</span>
              <p className="text-lg md:text-xl font-black text-slate-905">₹{(totalCommission ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div className="space-y-1 border-l border-lime-100 pl-3">
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Current Month</span>
              <p className="text-lg md:text-xl font-black text-amber-600">₹{(currentMonthCommission ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div className="space-y-1 border-l border-lime-100 pl-3">
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Year To Date</span>
              <p className="text-lg md:text-xl font-black text-lime-600">₹{(ytdCommission ?? 0).toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>
      </div>



      {/* 4. Active Performance Incentives (Tiers & Gaps) */}
      <div className="bg-white border border-lime-100 rounded-3xl p-6 space-y-6 shadow-sm" id="perf-incentives-module">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lime-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-lime-50 text-lime-600 border border-lime-100 rounded-2xl">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-950 text-sm tracking-tight">Achievement Gaps & Incentives</h3>
              <p className="text-[10px] text-slate-600 font-mono">Your progress toward monthly tiers & product-specific active targets</p>
            </div>
          </div>
          <span className="text-[8px] font-mono bg-lime-50 px-3 py-1 border border-lime-150 rounded-xl text-lime-700 font-extrabold uppercase tracking-widest leading-none">TARGET STATUS ENGAGED</span>
        </div>

        {/* 2-column layout for period tiers versus product targets */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Column A: By Period Targets */}
          <div className="space-y-4">
            <h4 className="text-xs font-extrabold text-slate-450 uppercase tracking-wider flex items-center gap-2 font-mono">
              <Calendar className="w-3.5 h-3.5 text-lime-600" />
              Period Target Thresholds
            </h4>

            {activePeriodTargets.length === 0 ? (
              <div className="p-6 bg-lime-50/30 border border-lime-100 rounded-2xl text-center text-xs text-slate-500 italic">
                No active periodic targets loaded in the database.
              </div>
            ) : (
              <div className="space-y-3">
                {activePeriodTargets.map((tier) => (
                  <div 
                    key={tier.id}
                    className={`p-4 border rounded-2xl space-y-3.5 transition-all ${
                      tier.isAchieved 
                        ? 'bg-green-50/50 border-green-200' 
                        : 'bg-lime-50/20 border-lime-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-black ${tier.isAchieved ? 'text-green-700' : 'text-slate-900'}`}>
                            {tier.levelName} Tier
                          </span>
                          <span className="text-[8px] font-mono px-1.5 py-0.2 bg-white border border-lime-150 rounded-md text-lime-700 font-bold uppercase">
                            {tier.periodType}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-mono">Target Sales: ₹{(tier.targetAmount ?? 0).toLocaleString('en-IN')}</p>
                      </div>

                      {tier.isAchieved ? (
                        <span className="text-[10px] font-bold font-mono text-white bg-green-500 px-2 py-0.5 rounded-lg flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Achieved
                        </span>
                      ) : (
                        <div className="text-right">
                          <span className="text-[10px] font-black uppercase text-amber-600 font-mono">
                            Gap: <span className="text-slate-900">₹{(tier.remains ?? 0).toLocaleString('en-IN')}</span>
                          </span>
                          <p className="text-[8px] text-slate-500 italic mt-0.5 font-mono">To secure +{tier.additionalCommissionPercent}% bonus</p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[8px] text-slate-550 font-mono font-bold">
                        <span>Achieved: ₹{(tier.actualSalesValue ?? 0).toLocaleString('en-IN')}</span>
                        <span>{Math.round(tier.progressPercent)}%</span>
                      </div>
                      <div className="h-1.5 bg-lime-100/40 rounded-full overflow-hidden border border-lime-150">
                        <div 
                           className={`h-full rounded-full transition-all duration-500 ${
                            tier.isAchieved ? 'bg-green-500' : 'bg-lime-600'
                          }`}
                          style={{ width: `${tier.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Column B: By Product Targets */}
          <div className="space-y-4">
            <h4 className="text-xs font-extrabold text-slate-450 uppercase tracking-wider flex items-center gap-2 font-mono">
              <Award className="w-3.5 h-3.5 text-lime-600" />
              Product-Specific Gaps
            </h4>

            {activeProductTargets.length === 0 ? (
              <div className="p-6 bg-lime-50/30 border border-lime-100 rounded-2xl text-center text-xs text-slate-500 italic">
                No active product performance targets mapped. Customize targets in administration settings if required.
              </div>
            ) : (
              <div className="space-y-3">
                {activeProductTargets.map((pTarget, idx) => (
                  <div 
                    key={idx}
                    className={`p-4 border rounded-2xl space-y-3.5 transition-all ${
                      pTarget.isAchieved 
                        ? 'bg-green-50/50 border-green-200' 
                        : 'bg-lime-50/20 border-lime-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-black ${pTarget.isAchieved ? 'text-green-700' : 'text-slate-900'} truncate max-w-[150px]`} title={pTarget.productName}>
                            {pTarget.productName}
                          </span>
                          <span className="text-[8px] font-mono px-1 bg-white border border-lime-150 rounded text-lime-700 uppercase truncate max-w-[80px]" title={pTarget.levelName}>
                            {pTarget.levelName}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-550 font-mono">Target Volume: ₹{(pTarget.targetAmount ?? 0).toLocaleString('en-IN')}</p>
                      </div>

                      {pTarget.isAchieved ? (
                        <span className="text-[10px] font-semibold font-mono text-white bg-green-500 px-2 py-0.5 rounded-lg flex items-center gap-1 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          Met
                        </span>
                      ) : (
                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-black uppercase text-amber-600 font-mono leading-none">
                            Gap: <span className="text-slate-900 font-bold">₹{(pTarget.remains ?? 0).toLocaleString('en-IN')}</span>
                          </span>
                          <p className="text-[8px] text-slate-500 font-mono mt-0.5 font-semibold">Bonus: +{pTarget.bonusPercent}%</p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[8px] text-slate-550 font-mono">
                        <span>Achieved: ₹{(pTarget.actualSalesValue ?? 0).toLocaleString('en-IN')}</span>
                        <span>{Math.round(pTarget.progressPercent)}%</span>
                      </div>
                      <div className="h-1.5 bg-lime-100/40 rounded-full overflow-hidden border border-lime-150">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            pTarget.isAchieved ? 'bg-green-500' : 'bg-lime-600'
                          }`}
                          style={{ width: `${pTarget.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Grouped Commission Summaries Section */}
      <div className="bg-white border border-lime-100 rounded-3xl p-6 space-y-6 shadow-sm" id="commission-breakdown-panel">
        
        {/* Toggle headers and search block */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-lime-100 pb-4">
          <div className="space-y-1">
            <h3 className="font-extrabold text-slate-950 text-base tracking-tight">Commission Summary breakdown</h3>
            <p className="text-[10px] text-slate-500 font-mono">Granular grouping audit: by multi-level chains, products profiles, or combining both together</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-lime-50/70 border border-lime-150 rounded-2xl self-start w-full md:w-auto overflow-x-auto shrink-0">
            <button
              onClick={() => setSummaryTab('chain')}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase font-mono tracking-tight transition cursor-pointer whitespace-nowrap ${
                summaryTab === 'chain' 
                  ? 'bg-lime-600 text-white shadow-sm' 
                  : 'text-slate-600 hover:text-slate-900 hover:bg-lime-100/50'
              }`}
            >
              By Referral Chain
            </button>
            <button
              onClick={() => setSummaryTab('products')}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase font-mono tracking-tight transition cursor-pointer whitespace-nowrap ${
                summaryTab === 'products' 
                  ? 'bg-lime-600 text-white shadow-sm' 
                  : 'text-slate-600 hover:text-slate-900 hover:bg-lime-100/50'
              }`}
            >
              By Products
            </button>
            <button
              onClick={() => setSummaryTab('combined')}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase font-mono tracking-tight transition cursor-pointer whitespace-nowrap ${
                summaryTab === 'combined' 
                  ? 'bg-lime-600 text-white shadow-sm' 
                  : 'text-slate-600 hover:text-slate-900 hover:bg-lime-100/50'
              }`}
            >
              Chain & Products
            </button>
          </div>
        </div>

        {/* Tab content display panels */}
        <div>
          {summaryTab === 'chain' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex items-center gap-2 max-w-sm bg-lime-50 border border-lime-200 px-3 py-1.5 rounded-xl">
                <Search className="w-4 h-4 text-slate-500" />
                <input 
                  type="text"
                  placeholder="Search referred partner or code..."
                  value={chainSearch}
                  onChange={(e) => setChainSearch(e.target.value)}
                  className="bg-transparent border-none text-xs text-slate-900 focus:outline-none w-full font-sans placeholder:text-slate-400"
                />
              </div>

              {filteredChainList.length === 0 ? (
                <div className="p-10 text-center bg-lime-50/20 border border-lime-100 rounded-2xl text-xs text-slate-500 italic">
                  {chainSearch ? 'No matching partners found matching search term.' : 'No multi-level chain commissions recorded yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto border border-lime-150 rounded-2xl bg-white">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-lime-150 bg-lime-50/55 text-slate-600 font-mono font-bold uppercase tracking-wider text-[9px]">
                        <th className="p-4">Partner Name</th>
                        <th className="p-4">Relationship Level</th>
                        <th className="p-4 text-right">Orders Driven</th>
                        <th className="p-4 text-right">Driven Sales (Total)</th>
                        <th className="p-4 text-right text-lime-700">Commission Earned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-lime-50 font-sans text-slate-700">
                      {filteredChainList.map((item) => (
                        <tr key={item.partnerId} className="hover:bg-lime-50/20 transition-all text-slate-800">
                          <td className="p-4 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-lime-50 border border-lime-200 text-lime-700 flex items-center justify-center font-black uppercase text-xs">
                              {item.partnerName?.[0]}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 text-xs">{item.partnerName}</p>
                              <p className="text-[10px] text-slate-500 font-mono">Code: #{item.referralCode}</p>
                            </div>
                          </td>
                          <td className="p-4 font-mono">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                              item.levelNo === 1 
                                ? 'bg-lime-105 bg-lime-100 text-lime-800 border border-lime-200' 
                                : 'bg-slate-100 text-slate-650 border border-slate-200'
                            }`}>
                              {item.relationText}
                            </span>
                          </td>
                          <td className="p-4 text-right font-mono text-slate-600 font-semibold">{item.ordersCount} SO</td>
                          <td className="p-4 text-right font-mono font-semibold text-slate-900">₹{(item.totalSalesDrove ?? 0).toLocaleString('en-IN')}</td>
                          <td className="p-4 text-right font-mono font-bold text-lime-700 text-xs">₹{(item.totalCommissionEarned ?? 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {summaryTab === 'products' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex items-center gap-2 max-w-sm bg-lime-50 border border-lime-200 px-3 py-1.5 rounded-xl">
                <Search className="w-4 h-4 text-slate-500" />
                <input 
                  type="text"
                  placeholder="Search product profile name..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="bg-transparent border-none text-xs text-slate-900 focus:outline-none w-full font-sans placeholder:text-slate-400"
                />
              </div>

              {filteredProductList.length === 0 ? (
                <div className="p-10 text-center bg-lime-50/20 border border-lime-100 rounded-2xl text-xs text-slate-500 italic">
                  {productSearch ? 'No product contributions match search term.' : 'No product sales recorded yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto border border-lime-150 rounded-2xl bg-white animate-fadeIn">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-lime-150 bg-lime-50/55 text-slate-600 font-mono font-bold uppercase tracking-wider text-[9px]">
                        <th className="p-4">Product Outline Name</th>
                        <th className="p-4 text-right">Units Registered</th>
                        <th className="p-4 text-right">Accumulated orders count</th>
                        <th className="p-4 text-right">Invoice value sum</th>
                        <th className="p-4 text-right text-lime-700">Reward contribution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-lime-50 font-sans text-slate-700">
                      {filteredProductList.map((item) => (
                        <tr key={item.productId} className="hover:bg-lime-50/20 transition-all text-slate-800">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="p-1.5 bg-lime-50 border border-lime-150 rounded-lg text-lime-700">
                                <Building className="w-3.5 h-3.5" />
                              </div>
                              <p className="font-bold text-slate-905 text-xs text-pretty max-w-sm">{item.productName}</p>
                            </div>
                          </td>
                          <td className="p-4 text-right font-mono font-semibold text-slate-500">{item.qtySold} units</td>
                          <td className="p-4 text-right font-mono text-slate-400">{item.ordersCount} times</td>
                          <td className="p-4 text-right font-mono font-semibold text-slate-900">₹{(item.totalSalesValue ?? 0).toLocaleString('en-IN')}</td>
                          <td className="p-4 text-right font-mono font-bold text-lime-700 space-y-0.5">
                            <p className="text-xs">₹{(item.totalCommission ?? 0).toLocaleString('en-IN')}</p>
                            <p className="text-[9px] text-slate-500 font-mono font-semibold">Avg: {item.totalSalesValue ? Math.round((item.totalCommission / item.totalSalesValue) * 1000) / 10 : 0}%</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {summaryTab === 'combined' && (
            <div className="space-y-4 animate-fadeIn" id="acc-chain-products-summary">
              <p className="text-[11px] text-slate-500 font-mono max-w-xl">
                Collapsible client tree hierarchy: Expand any level member referred partner in your tree below to view exact products they sold and commission yield weights.
              </p>

              {chainList.length === 0 ? (
                <div className="p-10 text-center bg-lime-50/20 border border-lime-100 rounded-2xl text-xs text-slate-500 italic">
                  No referred tree transactions recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {chainList.map((seller) => {
                    const isExpanded = expandedPartnerId === seller.partnerId;
                    const prodSells = Object.values(seller.productsSold);

                    return (
                      <div 
                        key={seller.partnerId} 
                        className="border border-lime-150 rounded-2xl bg-white overflow-hidden shadow-sm"
                      >
                        {/* Header bar */}
                        <div 
                          onClick={() => setExpandedPartnerId(isExpanded ? null : seller.partnerId)}
                          className="p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-lime-50/10 transition-all select-none"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-lime-50 border border-lime-150 text-lime-700 flex items-center justify-center font-bold font-mono text-xs">
                              {seller.partnerName?.[0]}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 text-xs">{seller.partnerName}</span>
                                <span className="text-[8px] font-mono font-bold bg-lime-100 px-1.5 py-0.2 border border-lime-200 rounded text-lime-800 uppercase">
                                  {seller.relationText}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 font-mono mt-0.5">Partner Code: #{seller.referralCode} | Orders: {seller.ordersCount}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="text-[9px] uppercase font-bold text-slate-400 font-mono leading-tight">Your Comm.</p>
                              <p className="text-xs font-bold text-lime-700">₹{(seller.totalCommissionEarned ?? 0).toLocaleString('en-IN')}</p>
                            </div>
                            <div className="text-right hidden sm:block">
                              <p className="text-[9px] uppercase font-bold text-slate-400 font-mono leading-tight">Total Sales</p>
                              <p className="text-xs font-semibold text-slate-900">₹{(seller.totalSalesDrove ?? 0).toLocaleString('en-IN')}</p>
                            </div>
                            <ChevronDown className={`w-4 h-4 text-slate-450 transition-transform duration-300 ${isExpanded ? 'rotate-180 text-lime-600' : ''}`} />
                          </div>
                        </div>

                        {/* Collapsible expanded detail */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: 'auto' }}
                              exit={{ height: 0 }}
                              className="overflow-hidden border-t border-lime-100 bg-lime-50/30"
                            >
                              <div className="p-4 space-y-3.5">
                                <p className="text-[9px] font-black uppercase text-lime-805 tracking-wider font-mono text-lime-705">Product sales & commissions generated by {seller.partnerName}:</p>

                                {prodSells.length === 0 ? (
                                  <p className="text-[11px] text-slate-500 italic pb-1">No products registered with commission outputs.</p>
                                ) : (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {prodSells.map((prod: any, pIdx) => (
                                      <div 
                                        key={pIdx}
                                        className="p-3 bg-white border border-lime-100 rounded-xl space-y-2 flex items-center justify-between shadow-xs"
                                      >
                                        <div className="space-y-0.5 pr-3 truncate">
                                          <p className="text-xs font-bold text-slate-800 truncate max-w-[200px]" title={prod.name}>{prod.name}</p>
                                          <p className="text-[10px] text-slate-500 font-mono">
                                            Qty: <span className="text-slate-700">{prod.qty} units</span> | Sales: <span className="text-slate-700">₹{(prod.sales ?? 0).toLocaleString('en-IN')}</span>
                                          </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                          <span className="text-[9px] uppercase font-bold text-lime-600 font-mono block">Your Comm.</span>
                                          <span className="text-xs font-bold text-slate-900">₹{(prod.commission ?? 0).toLocaleString('en-IN')}</span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
