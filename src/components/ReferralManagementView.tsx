import React, { useState, useEffect } from 'react';
import { useCRM } from '../store';
import { Referral, User, ReferralChain, ChainHistory, CommissionTransaction, CustomerPerformance } from '../types';
import { 
  Gift, UserPlus, UserCheck, Phone, MapPin, Mail, Trash2, CheckCircle2, Search, Activity, 
  Coins, Calculator, Plus, ArrowRight, ShieldCheck, RefreshCw, Sliders, Eye, Award, Edit, HelpCircle, ChevronDown, X, Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ReferralManagementViewProps {
  viewMode?: 'directory' | 'ledger' | 'all';
}

export default function ReferralManagementView({ viewMode = 'all' }: ReferralManagementViewProps) {
  const { 
    hasAccess, 
    referrals, 
    addReferral, 
    deleteReferral, 
    salesOrders, 
    addSalesOrder,
    customers, 
    referralChains, 
    chainHistories, 
    commissionTransactions,
    payouts,
    wallets,
    currentUser,
    addCustomAuditLog,
    updateReferral,
    products,
    productLevelCommissions,
    updateProductLevelCommission,
    deleteProductLevelCommission,
    performanceLevels,
    updatePerformanceLevel,
    addPerformanceLevel,
    deletePerformanceLevel,
    partnerPerformances,
    recalculatePartnerPerformances,
    defaultFallbackRates,
    updateDefaultFallbackRates
  } = useCRM();

  // Tab State: directory, ledger, product_commissions, performance
  const [activeTab, setActiveTab] = useState<'directory' | 'ledger' | 'product_commissions' | 'performance'>(() => {
    if (viewMode === 'directory') return 'directory';
    if (viewMode === 'ledger') return 'ledger';
    return 'directory';
  });

  // State for performance levels admin
  const [isAddingLvl, setIsAddingLvl] = useState(true);
  const [newLvlName, setNewLvlName] = useState('Bronze');
  const [newLvlTarget, setNewLvlTarget] = useState<number>(50000);
  const [newLvlPercent, setNewLvlPercent] = useState<number>(2);
  const [newLvlPeriod, setNewLvlPeriod] = useState<'Monthly' | 'Quarterly' | 'Yearly'>('Monthly');
  const [newLvlTargetType, setNewLvlTargetType] = useState<'Period' | 'Product'>('Period');
  const [newLvlProductTargets, setNewLvlProductTargets] = useState<{ [productId: string]: { targetAmount: number; bonusPercent: number } }>({});
  const [editingLvlId, setEditingLvlId] = useState<string | null>(null);
  const [editLvlName, setEditLvlName] = useState('Bronze');
  const [editLvlTarget, setEditLvlTarget] = useState<number>(0);
  const [editLvlPercent, setEditLvlPercent] = useState<number>(0);
  const [editLvlPeriod, setEditLvlPeriod] = useState<'Monthly' | 'Quarterly' | 'Yearly'>('Monthly');
  const [editLvlActive, setEditLvlActive] = useState<'Active' | 'Inactive'>('Active');
  const [editLvlTargetType, setEditLvlTargetType] = useState<'Period' | 'Product'>('Period');
  const [editLvlProductTargets, setEditLvlProductTargets] = useState<{ [productId: string]: { targetAmount: number; bonusPercent: number } }>({});
  const [newLvlPartnerId, setNewLvlPartnerId] = useState<string>('All');
  const [editLvlPartnerId, setEditLvlPartnerId] = useState<string>('All');

  const [perfSearch, setPerfSearch] = useState('');
  const [perfPeriodFilter, setPerfPeriodFilter] = useState<'All' | 'Monthly' | 'Quarterly' | 'Yearly'>('All');
  const [selectedPerfPartnerId, setSelectedPerfPartnerId] = useState<string>('All');
  const [perfSubTab, setPerfSubTab] = useState<'configure' | 'active_tiers' | 'progress'>('configure');
  const [perfLevelPartnerFilter, setPerfLevelPartnerFilter] = useState<string>('All');
  const [newLvlPartnerSearch, setNewLvlPartnerSearch] = useState('');
  const [editLvlPartnerSearch, setEditLvlPartnerSearch] = useState('');
  const [newLvlProductSearch, setNewLvlProductSearch] = useState('');
  const [editLvlProductSearch, setEditLvlProductSearch] = useState('');

  // States for searchable combo boxes in Active Performance Tiers and Progress
  const [activeTiersPartnerOpen, setActiveTiersPartnerOpen] = useState(false);
  const [activeTiersPartnerSearch, setActiveTiersPartnerSearch] = useState('');
  const [progressPartnerOpen, setProgressPartnerOpen] = useState(false);
  const [progressPartnerSearch, setProgressPartnerSearch] = useState('');

  // Filter helper for partner searches (by mobile number, partner/referral ID, name)
  const getFilteredReferrals = (searchTerm: string) => {
    if (!searchTerm) return referrals;
    const search = searchTerm.toLowerCase();
    return referrals.filter(r => {
      const nameMatch = (r.name || '').toLowerCase().includes(search);
      const mobileMatch = (r.mobileNumber || '').replace(/\D/g, '').includes(search) || (r.mobileNumber || '').toLowerCase().includes(search);
      const idMatch = (r.id || '').toLowerCase().includes(search) || (r.referralId || '').toLowerCase().includes(search);
      return nameMatch || mobileMatch || idMatch;
    });
  };

  const filteredReferralsNewLvl = getFilteredReferrals(newLvlPartnerSearch);
  const filteredReferralsEditLvl = getFilteredReferrals(editLvlPartnerSearch);
  const filteredReferralsGrid = getFilteredReferrals(activeTiersPartnerSearch);

  const filteredNewLvlProducts = products.filter(p => {
    const search = newLvlProductSearch.toLowerCase();
    return p.name.toLowerCase().includes(search) || (p.sku || '').toLowerCase().includes(search);
  });
  const filteredEditLvlProducts = products.filter(p => {
    const search = editLvlProductSearch.toLowerCase();
    return p.name.toLowerCase().includes(search) || (p.sku || '').toLowerCase().includes(search);
  });

  const isPeriodTarget = editingLvlId ? editLvlTargetType === 'Period' : newLvlTargetType === 'Period';

  // Confirmation dialog state for saving levels
  const [showSaveLvlConfirm, setShowSaveLvlConfirm] = useState(false);
  const [pendingLvlData, setPendingLvlData] = useState<any | null>(null);
  const [pendingLvlType, setPendingLvlType] = useState<'create' | 'edit' | null>(null);
  const [successToastMsg, setSuccessToastMsg] = useState<string | null>(null);

  // Filters & Selected states
  const [searchMobile, setSearchMobile] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');

  // States for Password & Email edit in Registered Partner Directory
  const [editingPasswordPartnerId, setEditingPasswordPartnerId] = useState<string | null>(null);
  const [editingEmailPartnerId, setEditingEmailPartnerId] = useState<string | null>(null);
  const [tempPasswordVal, setTempPasswordVal] = useState('');
  const [tempEmailVal, setTempEmailVal] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmTargetPartnerId, setConfirmTargetPartnerId] = useState<string | null>(null);
  const [confirmTargetField, setConfirmTargetField] = useState<'password' | 'email' | null>(null);
  const [confirmTargetVal, setConfirmTargetVal] = useState('');
  const [chainViewMode, setChainViewMode] = useState<'upward' | 'downward' | 'both'>('both');
  const [showAddForm, setShowAddForm] = useState(false);

  // New Partner Form Fields
  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [sponsorCode, setSponsorCode] = useState('');
  const [password, setPassword] = useState('1234');
  const [formError, setFormError] = useState<string | null>(null);

  // Dynamic Product levels commission editing states
  const [selectedProdId, setSelectedProdId] = useState('');
  const [selectedCommissionPartnerId, setSelectedCommissionPartnerId] = useState('');
  const [matrixMode, setMatrixMode] = useState<'allocations' | 'catalog'>('allocations');
  const [inputL1, setInputL1] = useState(() => defaultFallbackRates[0]);
  const [inputL2, setInputL2] = useState(() => defaultFallbackRates[1]);
  const [inputL3, setInputL3] = useState(() => defaultFallbackRates[2]);
  const [inputL4, setInputL4] = useState(() => defaultFallbackRates[3]);
  const [inputL5, setInputL5] = useState(() => defaultFallbackRates[4]);
  const [commissionFeedback, setCommissionFeedback] = useState<string | null>(null);

  const [defL1Input, setDefL1Input] = useState(() => defaultFallbackRates[0]);
  const [defL2Input, setDefL2Input] = useState(() => defaultFallbackRates[1]);
  const [defL3Input, setDefL3Input] = useState(() => defaultFallbackRates[2]);
  const [defL4Input, setDefL4Input] = useState(() => defaultFallbackRates[3]);
  const [defL5Input, setDefL5Input] = useState(() => defaultFallbackRates[4]);

  useEffect(() => {
    setDefL1Input(defaultFallbackRates[0]);
    setDefL2Input(defaultFallbackRates[1]);
    setDefL3Input(defaultFallbackRates[2]);
    setDefL4Input(defaultFallbackRates[3]);
    setDefL5Input(defaultFallbackRates[4]);
  }, [defaultFallbackRates]);

  useEffect(() => {
    if (!selectedProdId || !selectedCommissionPartnerId) {
      setInputL1(defaultFallbackRates[0]);
      setInputL2(defaultFallbackRates[1]);
      setInputL3(defaultFallbackRates[2]);
      setInputL4(defaultFallbackRates[3]);
      setInputL5(defaultFallbackRates[4]);
    }
  }, [defaultFallbackRates, selectedProdId, selectedCommissionPartnerId]);

  // States for searchable combo boxes in Configure Product Rules
  const [partnerSelectSearch, setPartnerSelectSearch] = useState('');
  const [partnerSelectOpen, setPartnerSelectOpen] = useState(false);
  const [productSelectSearch, setProductSelectSearch] = useState('');
  const [productSelectOpen, setProductSelectOpen] = useState(false);

  // Modal confirmations
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerLevelFilter, setLedgerLevelFilter] = useState<string>('All');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<string>('All');
  const [saveDefaultConfirmOpen, setSaveDefaultConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteRule, setPendingDeleteRule] = useState<{ productId: string, partnerId: string } | null>(null);
  const [showDeletePerfLvlConfirm, setShowDeletePerfLvlConfirm] = useState(false);
  const [perfLvlIdToDelete, setPerfLvlIdToDelete] = useState<string | null>(null);
  const [perfLvlNameToDelete, setPerfLvlNameToDelete] = useState<string>('');

  const loadExistingCommissionRule = (prodId: string, partnerId: string) => {
    if (!prodId || !partnerId) {
      setInputL1(defaultFallbackRates[0]);
      setInputL2(defaultFallbackRates[1]);
      setInputL3(defaultFallbackRates[2]);
      setInputL4(defaultFallbackRates[3]);
      setInputL5(defaultFallbackRates[4]);
      return;
    }
    const rule = productLevelCommissions.find(r => r.productId === prodId && r.partnerId === partnerId);
    if (rule) {
      setInputL1(rule.level1);
      setInputL2(rule.level2);
      setInputL3(rule.level3);
      setInputL4(rule.level4);
      setInputL5(rule.level5);
    } else {
      setInputL1(defaultFallbackRates[0]);
      setInputL2(defaultFallbackRates[1]);
      setInputL3(defaultFallbackRates[2]);
      setInputL4(defaultFallbackRates[3]);
      setInputL5(defaultFallbackRates[4]);
    }
  };

  const handleProductSelect = (prodId: string) => {
    setSelectedProdId(prodId);
    loadExistingCommissionRule(prodId, selectedCommissionPartnerId);
  };

  const handlePartnerSelectForComm = (partnerId: string) => {
    setSelectedCommissionPartnerId(partnerId);
    loadExistingCommissionRule(selectedProdId, partnerId);
  };

  const saveProductCommission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProdId) {
      alert('Please select a product first');
      return;
    }
    if (!selectedCommissionPartnerId) {
      alert('Mandatory: Please select a referral partner to link this product commission allocated to selected partner.');
      return;
    }
    setSaveConfirmOpen(true);
  };

  const confirmAndSaveProductCommission = () => {
    updateProductLevelCommission(selectedProdId, selectedCommissionPartnerId, {
      level1: Number(inputL1) || 0,
      level2: Number(inputL2) || 0,
      level3: Number(inputL3) || 0,
      level4: Number(inputL4) || 0,
      level5: Number(inputL5) || 0
    });
    setCommissionFeedback('Product commission successfully allocated to selected partner!');
    const prodName = products.find(p => p.id === selectedProdId)?.name || selectedProdId;
    const partnerName = referrals.find(r => r.id === selectedCommissionPartnerId)?.name || selectedCommissionPartnerId;
    setTimeout(() => setCommissionFeedback(null), 4000);
    setSaveConfirmOpen(false);
  };

  const triggerDeleteProductCommission = (productId: string, partnerId: string) => {
    setPendingDeleteRule({ productId, partnerId });
    setDeleteConfirmOpen(true);
  };

  const executeDeleteProductCommission = () => {
    if (pendingDeleteRule) {
      deleteProductLevelCommission(pendingDeleteRule.productId, pendingDeleteRule.partnerId);
      if (selectedProdId === pendingDeleteRule.productId && selectedCommissionPartnerId === pendingDeleteRule.partnerId) {
        setSelectedProdId('');
        setSelectedCommissionPartnerId('');
      }
      setPendingDeleteRule(null);
    }
    setDeleteConfirmOpen(false);
  };

  // Filter customers who can convert to partner
  const convertingCustomers = customers.filter(c => {
    // Has referral code or partner name, but not registered as partner yet (by phone number matching)
    const phoneClean = (c.mobileNumber || '').replace(/\D/g, '').slice(-10);
    const isAlreadyReferral = referrals.some(r => (r.mobileNumber || '').replace(/\D/g, '').slice(-10) === phoneClean);
    return !isAlreadyReferral;
  });

  // Handle direct partner self-registration or admin addition
  const handleOnboardFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !mobileNumber.trim()) {
      setFormError('Name and Mobile Number are required.');
      return;
    }

    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length !== 10) {
      setFormError('Mobile number must be exactly 10 digits.');
      return;
    }

    // Check unique mobile in referrals
    const isDup = referrals.some(r => r.mobileNumber.replace(/\D/g, '').slice(-10) === digits.slice(-10));
    if (isDup) {
      setFormError('This partner mobile number is already registered.');
      return;
    }

    // Search helper for sponsor
    let sponsorRef: Referral | undefined = undefined;
    if (sponsorCode.trim()) {
      sponsorRef = referrals.find(r => r.referralId === sponsorCode.trim() || r.id === sponsorCode.trim());
      if (!sponsorRef) {
        setFormError(`Sponsor with Code/ID "${sponsorCode}" not found.`);
        return;
      }
    }

    // Add referral via store
    addReferral({
      name: name.trim(),
      mobileNumber: mobileNumber.trim(),
      email: email.trim() || undefined,
      address: address.trim() || 'Not specified',
      password: password,
      securityRoleProfile: 'Referral Team',
      parentId: sponsorRef ? sponsorRef.id : undefined,
      referredById: sponsorRef ? sponsorRef.id : undefined
    }, true);

    // Reset Form
    setName('');
    setMobileNumber('');
    setEmail('');
    setAddress('');
    setSponsorCode('');
    setPassword('1234');
    setShowAddForm(false);
  };

  // Convert customer to partner directly
  const handleConvertCustomer = (cust: CustomerPerformance) => {
    let sponsorRef: Referral | undefined = undefined;
    if (cust.referralCode) {
      sponsorRef = referrals.find(r => r.referralId === cust.referralCode || r.id === cust.referralCode);
    }
    if (!sponsorRef && cust.partnerName) {
      sponsorRef = referrals.find(r => r.name.toLowerCase() === cust.partnerName?.toLowerCase());
    }

    addReferral({
      name: cust.name,
      mobileNumber: cust.mobileNumber,
      email: cust.email || undefined,
      address: cust.address || 'Not specified',
      password: '1234',
      parentId: sponsorRef ? sponsorRef.id : undefined,
      referredById: sponsorRef ? sponsorRef.id : undefined
    }, true);

    addCustomAuditLog(
      'CUSTOMER_CONVERTED', 
      `Converted Customer ${cust.name} (${cust.mobileNumber}) referred by ${sponsorRef ? sponsorRef.name : 'None'} to a referral partner successfully.`
    );
  };

  // Fetch partner wallet balance dynamically from direct transactions and payouts
  const getPartnerWallet = (partnerId: string) => {
    const totalEarned = commissionTransactions
      .filter(tx => tx.partnerId === partnerId)
      .reduce((sum, tx) => sum + tx.commissionAmount, 0);

    const totalPaid = payouts
      .filter(p => p.partnerId === partnerId && (!p.status || p.status === 'Settled'))
      .reduce((sum, p) => sum + p.amount, 0);

    return totalEarned - totalPaid;
  };

  // Get filtered partners (all partners since search options are removed)
  const filteredReferrals = referrals;

  return (
    <div className="p-6 bg-[#fffdfa] min-h-screen font-sans" id="referral-chain-root">
      
      {/* Visual Identity & Aesthetic Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-[#e3d3be] pb-6 mb-6">
        <div>
          <div className="flex items-center gap-2 text-teal-700 font-mono text-xs uppercase font-black tracking-widest">
            <Gift className="w-4.5 h-4.5" />
            <span>Referral Network Engine</span>
          </div>
          <h1 className="text-3xl font-black text-[#2b251a] font-sans tracking-tight mt-1">
            Referral Chain & Override Commissions
          </h1>
          <p className="text-xs text-[#6b5d49] mt-1 pr-6 max-w-2xl font-medium leading-relaxed">
            Automatic 5-Level sequential chain generation, customer-to-partner conversion mechanics, and lifetime commission overrides for pushed-out members.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-2 mt-4 md:mt-0 bg-[#f7f2ea] p-1.5 rounded-xl border border-[#e3d3be]">
          <button 
            onClick={() => setActiveTab('directory')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${activeTab === 'directory' ? 'bg-[#2b251a] text-white shadow-sm' : 'text-[#6b5d49] hover:bg-white/50'}`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Partners & Chains</span>
          </button>
          <button 
            onClick={() => setActiveTab('ledger')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${activeTab === 'ledger' ? 'bg-[#2b251a] text-white shadow-sm' : 'text-[#6b5d49] hover:bg-white/50'}`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Commission Ledger</span>
          </button>
          <button 
            onClick={() => setActiveTab('product_commissions')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${activeTab === 'product_commissions' ? 'bg-[#2b251a] text-white shadow-sm' : 'text-[#6b5d49] hover:bg-white/50'}`}
            id="tab-product-commissions"
          >
            <Coins className="w-3.5 h-3.5 text-amber-600" />
            <span>Product Commissions</span>
          </button>
          <button 
            onClick={() => setActiveTab('performance')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${activeTab === 'performance' ? 'bg-[#2b251a] text-white shadow-sm' : 'text-[#6b5d49] hover:bg-white/50'}`}
            id="tab-performance"
          >
            <Award className="w-3.5 h-3.5 text-rose-600" />
            <span>Performance Incentives</span>
          </button>
        </div>
      </div>

      {/* RENDER VIEW ACCORDING TO SELECTED TAB */}
      <AnimatePresence mode="wait">
        {activeTab === 'directory' && (
          <motion.div 
            key="directory"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex flex-col gap-6"
          >
            {/* Prominent Search Section specifically for finding partner chain by mobile number */}
            <div className="bg-white border border-[#e3d3be] p-5 rounded-2xl shadow-sm">
              <label className="block text-xs font-black text-teal-800 uppercase tracking-widest font-mono mb-2">
                Search Referral Chain by Partner Mobile Number
              </label>
              <div className="relative">
                <Phone className="absolute left-4 top-3.5 w-5 h-5 text-teal-600" />
                <input 
                  type="text" 
                  placeholder="Type a 10-digit registered mobile number (e.g., 9900112233)..." 
                  value={searchMobile}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchMobile(val);
                    const cleaned = val.replace(/\D/g, '');
                    // If user types/pastes partial digits, try to find matching partner
                    if (cleaned.length >= 4) {
                      const matched = referrals.find(r => r.mobileNumber.replace(/\D/g, '').includes(cleaned));
                      if (matched) {
                        setSelectedPartnerId(matched.id);
                      }
                    } else if (cleaned.length === 0) {
                      setSelectedPartnerId('');
                    }
                  }}
                  className="w-full bg-[#FAF7F2] border-2 border-[#e3d3be] focus:border-teal-600 text-[#2b251a] font-mono font-bold text-sm pl-11 pr-4 py-3 rounded-xl focus:outline-none focus:bg-white transition-all shadow-inner"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left/Middle Columns: Registered Partners List Container */}
              <div className="lg:col-span-8 bg-[#FAF7F2] border border-[#e3d3be] rounded-2xl overflow-hidden shadow-sm flex flex-col">
                <div className="p-4 border-b border-[#e3d3be] flex items-center justify-between bg-white/40">
                  <div>
                    <h3 className="text-xs font-black text-teal-800 uppercase tracking-wider font-mono">Registered Partner Directory</h3>
                    <p className="text-[10px] text-gray-500 mt-0.5">Below is a list of registered referral partners in the system. Click to view their chain details.</p>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2.5 py-1 bg-white border border-[#e3d3be] text-[#2b251a] rounded-lg">
                    Total: {referrals.length}
                  </span>
                </div>

                {/* Partners Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#f2ebe1] border-b border-[#e3d3be] text-[#6b5d49] font-mono text-[10px] tracking-wider uppercase">
                        <th className="px-4 py-3">Partner Name</th>
                        <th className="px-4 py-3">Referral ID</th>
                        <th className="px-4 py-3">Mobile Phone</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Password</th>
                        <th className="px-4 py-3 text-right">Total Commission</th>
                        <th className="px-4 py-3 text-right">Requested Payout</th>
                        <th className="px-4 py-3 text-right">Approved Payout</th>
                        <th className="px-4 py-3 text-right">Wallet Balance</th>
                        <th className="px-4 py-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e3d3be]/40 text-xs font-semibold text-[#2b251a]">
                      {filteredReferrals.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="text-center py-8 text-gray-500 font-mono">
                            No Referral Partners Registered Yet.
                          </td>
                        </tr>
                      ) : (
                        filteredReferrals.map(r => {
                          const isSelected = selectedPartnerId === r.id;
                          
                          // Compute columns dynamically from high-fidelity state
                          const partnerWallet = wallets.find(w => w.partnerId === r.id);
                          const totalCommission = partnerWallet?.totalBalance ?? 0;
                          const payoutRequested = partnerWallet?.pendingApprovalAmount ?? 0;
                          const payoutApproved = (partnerWallet?.paidAmount ?? 0) + (partnerWallet?.processingAmount ?? 0);
                          const walletBalance = partnerWallet?.availableBalance ?? 0;

                          return (
                            <tr 
                              key={r.id}
                              onClick={() => {
                                setSelectedPartnerId(r.id);
                                setSearchMobile(r.mobileNumber);
                              }}
                              className={`cursor-pointer transition-colors hover:bg-white/40 ${isSelected ? 'bg-teal-50/70 border-l-4 border-l-teal-700' : ''}`}
                            >
                              <td className="px-4 py-3">
                                <div>
                                  <span className="font-bold">{r.name}</span>
                                  {r.parentId && (
                                    <div className="text-[10px] text-gray-400 font-medium">
                                      Parent: {referrals.find(p => p.id === r.parentId)?.name || 'Unknown'}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono text-teal-800">{r.referralId}</td>
                              <td className="px-4 py-3 font-mono">{r.mobileNumber}</td>
                              <td className="px-4 py-3">
                                {editingEmailPartnerId === r.id ? (
                                  <div className="flex items-center gap-1.5 animate-fadeIn" onClick={e => e.stopPropagation()}>
                                    <input
                                      type="email"
                                      value={tempEmailVal}
                                      onChange={e => setTempEmailVal(e.target.value)}
                                      className="px-2 py-1 text-xs bg-white border border-[#e3d3be] rounded w-32 focus:outline-none focus:ring-1 focus:ring-teal-500 font-sans font-medium text-gray-950"
                                      placeholder="Email Address"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmTargetPartnerId(r.id);
                                        setConfirmTargetField('email');
                                        setConfirmTargetVal(tempEmailVal);
                                        setShowConfirmModal(true);
                                      }}
                                      className="p-1 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded border border-teal-200 transition-colors cursor-pointer shrink-0"
                                      title="Save Email"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingEmailPartnerId(null);
                                      }}
                                      className="p-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded border border-rose-200 transition-colors cursor-pointer shrink-0"
                                      title="Cancel"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="group flex items-center gap-1.5 min-w-[120px]" onClick={e => e.stopPropagation()}>
                                    <span className="truncate max-w-[110px] text-gray-600 font-medium font-sans" title={r.email}>
                                      {r.email || 'N/A'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingEmailPartnerId(r.id);
                                        setTempEmailVal(r.email || '');
                                      }}
                                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-[#f2ebe1] rounded text-teal-700 hover:text-teal-900 transition-all cursor-pointer"
                                      title="Edit Email"
                                    >
                                      <Edit className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {editingPasswordPartnerId === r.id ? (
                                  <div className="flex items-center gap-1.5 animate-fadeIn" onClick={e => e.stopPropagation()}>
                                    <input
                                      type="text"
                                      value={tempPasswordVal}
                                      onChange={e => setTempPasswordVal(e.target.value)}
                                      className="px-2 py-1 text-xs bg-white border border-[#e3d3be] rounded w-20 focus:outline-none focus:ring-1 focus:ring-teal-500 font-mono font-bold text-gray-950"
                                      placeholder="Password"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!tempPasswordVal.trim()) return;
                                        setConfirmTargetPartnerId(r.id);
                                        setConfirmTargetField('password');
                                        setConfirmTargetVal(tempPasswordVal);
                                        setShowConfirmModal(true);
                                      }}
                                      className="p-1 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded border border-teal-200 transition-colors cursor-pointer shrink-0"
                                      title="Save Password"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPasswordPartnerId(null);
                                      }}
                                      className="p-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded border border-rose-200 transition-colors cursor-pointer shrink-0"
                                      title="Cancel"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="group flex items-center gap-1.5 min-w-[100px]" onClick={e => e.stopPropagation()}>
                                    <span className="font-mono bg-amber-50 text-[#8b5a2b] border border-amber-200/50 px-1.5 py-0.5 rounded text-[11px] font-bold">
                                      {r.password || '1234'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPasswordPartnerId(r.id);
                                        setTempPasswordVal(r.password || '1234');
                                      }}
                                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-[#f2ebe1] rounded text-teal-700 hover:text-teal-900 transition-all cursor-pointer"
                                      title="Edit Password"
                                    >
                                      <Edit className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-[#2b251a]">
                                ₹{(totalCommission ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-[#b33a3a]">
                                ₹{(payoutRequested ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-emerald-700">
                                ₹{(payoutApproved ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-teal-800 bg-teal-50/40">
                                ₹{(walletBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-green-100 text-green-800">
                                  {r.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column: Hierarchy & Sequence Chain representation */}
              <div className="lg:col-span-4 bg-white border border-[#e3d3be] rounded-2xl p-5 shadow-sm">
                <h3 className="text-xs font-black text-[#6b5d49] uppercase tracking-widest font-mono border-b border-[#e3d3be] pb-3 mb-4 flex items-center gap-1.5 font-sans">
                  <Sliders className="w-4 h-4" />
                  Referral Chain & Levels Display
                </h3>

              {selectedPartnerId ? (() => {
                const activeRef = referrals.find(r => r.id === selectedPartnerId);
                let activeChain = referralChains
                  .filter(c => c.chainId === selectedPartnerId && c.activeFlag)
                  .sort((a, b) => a.levelNo - b.levelNo);
                
                // If there are no explicitly stored sequential level records, construct dynamically from parent-sponsor hierarchy recursively
                if (activeChain.length === 0 && activeRef) {
                  const chainIds: string[] = [selectedPartnerId];
                  let currParent = activeRef.parentId;
                  const visited = new Set<string>([selectedPartnerId]);
                  while (currParent && chainIds.length < 5) {
                    if (visited.has(currParent)) break;
                    visited.add(currParent);
                    chainIds.unshift(currParent); // older uplines at the start (e.g. Level 1)
                    const pRef = referrals.find(r => r.id === currParent);
                    currParent = pRef?.parentId;
                  }
                  activeChain = chainIds.map((pId, idx) => ({
                    id: `virtual_${selectedPartnerId}_${pId}`,
                    chainId: selectedPartnerId,
                    partnerId: pId,
                    levelNo: idx + 1,
                    activeFlag: true
                  }));
                }

                // Calculate downward team
                const downwardTeam: { partner: Referral; levelNo: number }[] = [];
                if (activeRef) {
                  const visitedDown = new Set<string>();
                  const traverse = (parentId: string, currentLevel: number) => {
                    if (currentLevel > 5) return;
                    const directChildren = referrals.filter(r => r.parentId === parentId || r.referredById === parentId);
                    directChildren.forEach(child => {
                      if (!visitedDown.has(child.id)) {
                        visitedDown.add(child.id);
                        downwardTeam.push({ partner: child, levelNo: currentLevel });
                        traverse(child.id, currentLevel + 1);
                      }
                    });
                  };
                  traverse(activeRef.id, 1);
                }
                
                const historyList = chainHistories
                  .filter(h => h.chainId === selectedPartnerId)
                  .sort((a, b) => a.removalOrder - b.removalOrder);

                return (
                  <div>
                    {/* Selected Partner Header */}
                    <div className="p-3 bg-[#fbf9f5] border border-[#e3d3be] rounded-xl mb-4 shadow-xs">
                      <p className="text-[10px] font-black uppercase text-gray-500 font-mono">Viewing Profile Chain</p>
                      <h4 className="text-base font-black text-teal-800">{activeRef?.name}</h4>
                      <p className="text-xs text-[#2b251a] mt-0.5 font-medium">Mobile: <span className="font-mono font-bold">{activeRef?.mobileNumber}</span></p>
                      <p className="text-xs text-[#2b251a] font-medium">Referral ID: <span className="font-mono font-bold text-teal-700">{activeRef?.referralId}</span></p>
                      <p className="text-[10px] text-gray-400 font-mono mt-1 select-all">Database ID: {activeRef?.id}</p>
                    </div>

                    {/* VIEW LEVEL DIRECTION DIRECTION SELECTION BAR */}
                    <div className="flex items-center gap-1.5 p-1 bg-[#FAF7F2] border border-[#e3d3be] rounded-xl mb-5 shadow-xs">
                      <button
                        type="button"
                        onClick={() => setChainViewMode('upward')}
                        className={`flex-grow text-center py-1.5 px-2 rounded-lg text-[10px] uppercase font-black tracking-wider transition-all ${chainViewMode === 'upward' ? 'bg-teal-700 text-white shadow-xs' : 'text-[#6b5d49] hover:bg-white/40 hover:text-teal-700'}`}
                        id="btn-view-upward"
                      >
                        Upward Chain
                      </button>
                      <button
                        type="button"
                        onClick={() => setChainViewMode('downward')}
                        className={`flex-grow text-center py-1.5 px-2 rounded-lg text-[10px] uppercase font-black tracking-wider transition-all ${chainViewMode === 'downward' ? 'bg-teal-700 text-white shadow-xs' : 'text-[#6b5d49] hover:bg-white/40 hover:text-teal-700'}`}
                        id="btn-view-downward"
                      >
                        Downward Team
                      </button>
                      <button
                        type="button"
                        onClick={() => setChainViewMode('both')}
                        className={`flex-grow text-center py-1.5 px-2 rounded-lg text-[10px] uppercase font-black tracking-wider transition-all ${chainViewMode === 'both' ? 'bg-teal-700 text-white shadow-xs' : 'text-[#6b5d49] hover:bg-white/40 hover:text-teal-700'}`}
                        id="btn-view-both"
                      >
                        Both Views
                      </button>
                    </div>

                    {/* Rendering Active Sequential Levels (Upward Sponsor Network) */}
                    {(chainViewMode === 'upward' || chainViewMode === 'both') && (
                      <div className="mb-6 animate-fadeIn">
                        <div className="flex items-center justify-between border-b border-[#e3d3be]/60 pb-1.5 mb-3">
                          <h5 className="text-[10px] font-black uppercase tracking-wider text-[#6b5d49] font-mono flex items-center gap-1.5">
                            <Sliders className="w-3.5 h-3.5 text-teal-700" />
                            Upward Sponsor Chain (Upline Level Payees)
                          </h5>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-teal-50 text-teal-800 rounded uppercase font-mono">
                            {activeChain.length} Levels
                          </span>
                        </div>
                        {activeChain.length === 0 ? (
                          <p className="text-xs text-gray-500 font-mono italic p-2.5 bg-gray-50 rounded-lg">
                            No sponsor chain recorded. This partner behaves as root entity.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {activeChain.map((lvl, idx) => {
                              const partnerInChain = referrals.find(r => r.id === lvl.partnerId);
                              const rates = [10, 5, 3, 2];
                              const rate = rates[lvl.levelNo - 1] || 0;
                              const isCurrentSelect = lvl.partnerId === selectedPartnerId;

                              return (
                                <React.Fragment key={lvl.id}>
                                  {idx > 0 && (
                                    <div className="flex justify-start pl-8 -my-1">
                                      <div className="h-4 w-0.5 bg-dashed border-l border-teal-600/50 font-black text-[13px] text-teal-600">&#8595;</div>
                                      <span className="text-[8px] text-[#8c7b65] font-mono ml-2 italic">Ref. Sponsor Level</span>
                                    </div>
                                  )}
                                  <div className={`p-2.5 border rounded-xl flex items-center justify-between text-xs transition-colors shadow-xs ${isCurrentSelect ? 'bg-teal-50 border-teal-300' : 'bg-[#FAF7F2] hover:bg-teal-50/50 border-[#e3d3be]'}`}>
                                    <span className={`w-14 font-mono font-bold px-2 py-0.5 rounded text-[9px] text-center ${lvl.levelNo <= 4 ? 'bg-teal-100 text-teal-800' : 'bg-gray-100 text-[#6d6252]'}`}>
                                      Level {lvl.levelNo}
                                    </span>
                                    <div className="flex-1 px-3">
                                      <p className="font-bold text-[#2b251a] flex items-center gap-1">
                                        <span>{partnerInChain?.name || lvl.partnerId}</span>
                                        {isCurrentSelect && (
                                          <span className="text-[8px] font-black px-1 bg-teal-600 text-white rounded font-mono uppercase tracking-wide">Self</span>
                                        )}
                                      </p>
                                      <p className="text-[10px] text-[#6b5d49] font-mono">{partnerInChain?.mobileNumber}</p>
                                    </div>
                                    <div className="text-right">
                                      <span className="font-mono font-black text-teal-800 text-xs block">{rate > 0 ? `${rate}%` : '0%'}</span>
                                      <span className="text-[8px] text-[#6b5d49] font-medium block uppercase tracking-wide">Override</span>
                                    </div>
                                  </div>
                                </React.Fragment>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Rendering Downward Referral Generation Levels */}
                    {(chainViewMode === 'downward' || chainViewMode === 'both') && (
                      <div className="mb-6 animate-fadeIn">
                        <div className="flex items-center justify-between border-b border-[#e3d3be]/60 pb-1.5 mb-3">
                          <h5 className="text-[10px] font-black uppercase tracking-wider text-[#6b5d49] font-mono flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-indigo-700" />
                            Downward Referral Team (Direct & Sub-Branches)
                          </h5>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-indigo-50 text-indigo-800 rounded uppercase font-mono">
                            {downwardTeam.length} members
                          </span>
                        </div>
                        {downwardTeam.length === 0 ? (
                          <div className="text-center py-6 px-3 bg-[#FAF7F2]/50 border border-dashed border-[#e3d3be] rounded-xl text-[#6b5d49]">
                            <p className="text-xs font-mono italic">No downline team registered yet.</p>
                            <p className="text-[9px] text-gray-400 mt-1">Direct recruits registered under this partner's sponsor code will assemble here.</p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {downwardTeam.map((item, idx) => {
                              const pInTeam = item.partner;
                              return (
                                <React.Fragment key={pInTeam.id}>
                                  {idx > 0 && (
                                    <div className="flex justify-start pl-8 -my-1">
                                      <div className="h-4 w-0.5 bg-dashed border-l border-indigo-500/50 font-black text-[13px] text-indigo-500">&#8595;</div>
                                      <span className="text-[8px] text-[#8c7b65] font-mono ml-2 italic">Ref. team downline</span>
                                    </div>
                                  )}
                                  <div className="p-2.5 bg-indigo-50/10 hover:bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-between text-xs transition-colors shadow-xs">
                                    <span className="w-20 font-mono font-bold px-1.5 py-0.5 rounded text-[9px] text-center bg-indigo-100 text-indigo-800">
                                      Gen {item.levelNo} Downline
                                    </span>
                                    <div className="flex-1 px-3">
                                      <p className="font-bold text-[#2b251a]">{pInTeam.name}</p>
                                      <p className="text-[10px] text-[#6b5d49] font-mono">{pInTeam.mobileNumber}</p>
                                    </div>
                                    <div className="text-right">
                                      <span className="text-[8px] text-[#6b5d49] font-medium block uppercase tracking-wide">ID Code</span>
                                      <span className="font-mono font-bold text-indigo-800 text-xs block">{pInTeam.referralId}</span>
                                    </div>
                                  </div>
                                </React.Fragment>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Override Commissions / Chain History */}
                    <div className="pt-2 border-t border-[#e3d3be]/40">
                      <h5 className="text-[10px] font-black uppercase tracking-wider text-[#6b5d49] mb-2 font-mono flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5 text-amber-600" />
                        Lifetime Override Comm. Entitlements
                      </h5>
                      {historyList.length === 0 ? (
                        <p className="text-xs text-gray-500 font-mono italic p-2 bg-gray-50 rounded-lg">
                          No push-outs recorded yet. Entitlements are created when the chain exceeds 5 layers.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {historyList.map(hist => {
                            const partnerRemoved = referrals.find(r => r.id === hist.partnerId);
                            return (
                              <div key={hist.id} className="p-2 bg-white border border-[#e3d3be] rounded-lg border-l-4 border-l-amber-600 flex items-center justify-between text-xs">
                                <div>
                                  <p className="font-bold text-[#2b251a]">{partnerRemoved?.name || hist.partnerId}</p>
                                  <p className="text-[10px] font-mono text-gray-500">
                                    Removal Order: <span className="font-bold text-amber-700">{hist.removalOrder === 1 ? '1st Removed' : hist.removalOrder === 2 ? '2nd Removed' : hist.removalOrder === 3 ? '3rd Removed' : `${hist.removalOrder}th`}</span>
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="font-mono font-black text-amber-700">{hist.overridePercent}%</p>
                                  <p className="text-[9px] text-gray-400">Override</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })() : (
                <div className="text-center py-16 text-gray-400 font-mono flex flex-col items-center justify-center">
                  <Eye className="w-8 h-8 opacity-40 mb-2 text-[#6b5d49]" />
                  <p className="text-xs font-semibold">Select a Partner to View Complete Chain Hierarchy & Level Maps</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}

        {/* Tab 2: Ledger of Commission Transactions */}
        {activeTab === 'ledger' && (() => {
          // Filtered list of transactions
          const enrichedTxs = commissionTransactions.map(tx => {
            const recPartner = referrals.find(r => r.id === tx.partnerId);
            const order = salesOrders.find(o => o.id === tx.saleId);
            
            // Resolve sponsorId of the sale precisely matching core engine
            let sponsorId: string | undefined = undefined;
            if (order) {
              if (order.referralCode) {
                const found = referrals.find(r => r.referralId === order.referralCode || r.id === order.referralCode);
                if (found) sponsorId = found.id;
              }
              if (!sponsorId && order.customerId) {
                const customerObj = customers.find(c => c.id === order.customerId);
                if (customerObj) {
                  if (customerObj.referralCode) {
                    const found = referrals.find(r => r.referralId === customerObj.referralCode || r.id === customerObj.referralCode);
                    if (found) sponsorId = found.id;
                  } else if (customerObj.partnerName) {
                    const found = referrals.find(r => (r.name || '').toLowerCase() === (customerObj.partnerName || '').toLowerCase());
                    if (found) sponsorId = found.id;
                  }
                }
              }
            }

            // Precisely map level number
            let txLevel = 'N/A';
            if (tx.id.includes('-notallocated')) {
              txLevel = 'Not Allocated';
            } else if (sponsorId) {
              const activePartnerIds: string[] = [];
              let currentId: string | undefined = sponsorId;
              const visited = new Set<string>();
              while (currentId && activePartnerIds.length < 5) {
                if (visited.has(currentId)) break;
                visited.add(currentId);
                activePartnerIds.push(currentId);
                const currentRef = referrals.find(r => r.id === currentId);
                currentId = currentRef?.parentId;
              }
              const partnerIdx = activePartnerIds.indexOf(tx.partnerId);
              if (partnerIdx !== -1) {
                txLevel = `Level ${partnerIdx + 1}`;
              }
            }

            if (txLevel === 'N/A') {
              const parts = tx.id.split('-');
              const probableLevel = parts[parts.length - 2];
              if (/^[1-5]$/.test(probableLevel)) {
                if (tx.id.includes('override')) {
                  txLevel = `Override L${probableLevel}`;
                } else {
                  txLevel = `Level ${probableLevel}`;
                }
              } else if (tx.id.includes('override')) {
                txLevel = 'Override';
              }
            }

            if (txLevel === 'N/A') {
              txLevel = tx.commissionType === 'Override Commission' || tx.commissionType === 'Override' ? 'Override' : 'Level 1';
            }

            const sponsorPartner = referrals.find(r => r.id === sponsorId);
            const chainLevelsId = sponsorPartner?.referralId || sponsorId || 'N/A';

            return {
              ...tx,
              recPartner,
              order,
              sponsorId,
              sponsorPartner,
              chainLevelsId,
              txLevel
            };
          });

          // Apply searches and filters
          const filteredTxs = enrichedTxs.filter(tx => {
            // Search filter
            if (ledgerSearch.trim()) {
              const query = ledgerSearch.toLowerCase();
              const mId = tx.id.toLowerCase().includes(query);
              const mSale = tx.saleId.toLowerCase().includes(query);
              const mPartnerName = tx.recPartner ? tx.recPartner.name.toLowerCase().includes(query) : false;
              const mPartnerRef = tx.recPartner ? tx.recPartner.referralId.toLowerCase().includes(query) : false;
              const mPartnerId = tx.partnerId.toLowerCase().includes(query);
              const mChain = tx.chainLevelsId.toLowerCase().includes(query);
              if (!mId && !mSale && !mPartnerName && !mPartnerRef && !mPartnerId && !mChain) {
                return false;
              }
            }

            // Level filter
            if (ledgerLevelFilter !== 'All') {
              if (ledgerLevelFilter === 'Override') {
                if (!tx.txLevel.includes('Override')) return false;
              } else {
                if (tx.txLevel !== ledgerLevelFilter) return false;
              }
            }

            // Type filter
            if (ledgerTypeFilter !== 'All') {
              if (tx.commissionType !== ledgerTypeFilter) return false;
            }

            return true;
          });

          // Metrics calculation
          const totalFilteredAmount = filteredTxs.reduce((sum, tx) => sum + tx.commissionAmount, 0);
          const totalDistinctRewardees = new Set(filteredTxs.map(tx => tx.partnerId)).size;

          return (
            <motion.div 
              key="ledger"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* Filter controls and metric cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#FAF7F2] border border-[#e3d3be] p-4 rounded-2xl flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-mono text-slate-500 font-bold">Total Disbursed (Filtered)</span>
                    <h3 className="text-xl font-black text-teal-850 font-mono mt-1">₹{(totalFilteredAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center text-teal-700">
                    <Coins className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-[#FAF7F2] border border-[#e3d3be] p-4 rounded-2xl flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-mono text-slate-500 font-bold">Audit Transactions (Filtered)</span>
                    <h3 className="text-xl font-black text-rose-800 font-mono mt-1">{filteredTxs.length}</h3>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-700">
                    <Activity className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-[#FAF7F2] border border-[#e3d3be] p-4 rounded-2xl flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-mono text-slate-500 font-bold">Distinct Partners Rewarded</span>
                    <h3 className="text-xl font-black text-amber-800 font-mono mt-1">{totalDistinctRewardees}</h3>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-700">
                    <UserCheck className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Advanced Search & Filtering Bar */}
              <div className="bg-white border border-[#e3d3be] rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-4 justify-between">
                <div className="flex-1 relative">
                  <span className="absolute left-3top-3 text-slate-400">
                    <Search className="w-4 h-4 ml-3 mt-3" />
                  </span>
                  <input
                    type="text"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Search by Transaction ID, Sale/Invoice ID, or Partner..."
                    className="w-full pl-10 pr-4 py-2 border border-[#e3d3be] rounded-xl text-xs font-semibold focus:outline-none focus:border-teal-600 bg-[#FAF7F2]/40"
                  />
                  {ledgerSearch && (
                    <button
                      onClick={() => setLedgerSearch('')}
                      className="absolute right-3.5 top-2.5 text-xs text-slate-400 hover:text-slate-600 font-bold"
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase text-slate-500 font-bold">Level:</span>
                    <select
                      value={ledgerLevelFilter}
                      onChange={(e) => setLedgerLevelFilter(e.target.value)}
                      className="border border-[#e3d3be] bg-[#FAF7F2] rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
                    >
                      <option value="All">All Levels</option>
                      <option value="Level 1">Level 1 (Direct)</option>
                      <option value="Level 2">Level 2</option>
                      <option value="Level 3">Level 3</option>
                      <option value="Level 4">Level 4</option>
                      <option value="Level 5">Level 5</option>
                      <option value="Override">Overrides</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase text-slate-500 font-bold">Type:</span>
                    <select
                      value={ledgerTypeFilter}
                      onChange={(e) => setLedgerTypeFilter(e.target.value)}
                      className="border border-[#e3d3be] bg-[#FAF7F2] rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none"
                    >
                      <option value="All">All Types</option>
                      <option value="Referral Commission">Referral Commission</option>
                      <option value="Performance Commission">Performance Commission</option>
                      <option value="Override Commission">Override Commission</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Table ledger view */}
              <div className="bg-[#FAF7F2] border border-[#e3d3be] rounded-2xl overflow-hidden shadow-sm">
                <div className="p-4 border-b border-[#e3d3be] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white/40">
                  <div>
                    <h3 className="text-xs font-black text-teal-800 uppercase tracking-widest font-mono">Complete Commission Audit Trail</h3>
                    <p className="text-[9px] text-[#6b5d49] font-medium mt-0.5">Real-time un-editable decentralized sales ledger tracking partner level rewards securely.</p>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-[10px] text-[#6b5d49] font-mono uppercase bg-white px-2.5 py-1 rounded-lg border border-[#e3d3be]">
                      Showing: {filteredTxs.length} / {commissionTransactions.length}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#f2ebe1] border-b border-[#e3d3be] text-[#6b5d49] font-mono text-[10px] tracking-wider uppercase">
                        <th className="px-4 py-3">Transaction ID</th>
                        <th className="px-4 py-3">Referral Chain Levels ID</th>
                        <th className="px-4 py-3">Receiver Partner</th>
                        <th className="px-4 py-3">Partner Ref ID</th>
                        <th className="px-4 py-3 text-center">Referral Level</th>
                        <th className="px-4 py-3 text-right">Commission Amount</th>
                        <th className="px-4 py-3 text-right">Transaction Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e3d3be]/40 text-xs font-semibold text-[#2b251a]">
                      {filteredTxs.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-12 text-gray-500 font-mono">
                            No Commission transactions matched your search criteria.
                          </td>
                        </tr>
                      ) : (
                        filteredTxs.map(tx => {
                          const isExpanded = expandedTxId === tx.id;
                          const sponsorId = tx.sponsorId;
                          
                          // Resolve Level 1 to 5 cascade partner positions & actual amounts
                          const levelsData = [1, 2, 3, 4, 5].map(levelNo => {
                            if (!sponsorId) return { levelNo, partner: null, amount: 0, isAllocated: false };
                            
                            const activePartnerIds: string[] = [];
                            let currentId: string | undefined = sponsorId;
                            const visited = new Set<string>();
                            while (currentId && activePartnerIds.length < 5) {
                              if (visited.has(currentId)) break;
                              visited.add(currentId);
                              activePartnerIds.push(currentId);
                              const currentRef = referrals.find(r => r.id === currentId);
                              currentId = currentRef?.parentId;
                            }
                            
                            const partnerId = activePartnerIds[levelNo - 1];
                            if (!partnerId) return { levelNo, partner: null, amount: 0, isAllocated: false };
                            
                            const partner = referrals.find(r => r.id === partnerId);
                            if (!partner) return { levelNo, partner: null, amount: 0, isAllocated: false };
                            
                            // Query the exact posted commission for this partner & order
                            const levelTx = commissionTransactions.find(t => 
                              t.saleId === tx.saleId && 
                              t.partnerId === partnerId && 
                              (t.commissionType === 'Referral Commission' || t.commissionType === 'Direct' || t.commissionType === 'Level')
                            );
                            
                            return {
                              levelNo,
                              partner,
                              amount: levelTx ? levelTx.commissionAmount : 0,
                              isAllocated: levelTx ? !levelTx.id.includes('-notallocated') : false
                            };
                          });

                          return (
                            <React.Fragment key={tx.id}>
                              <tr 
                                onClick={() => setExpandedTxId(isExpanded ? null : tx.id)}
                                className="hover:bg-white/50 cursor-pointer transition-colors"
                              >
                                <td className="px-4 py-3 font-mono text-[10px] text-gray-500">
                                  <span className="flex items-center gap-1.5 select-none text-left">
                                    <ChevronDown className={`w-3.5 h-3.5 text-teal-800 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                    {tx.id}
                                  </span>
                                </td>
                                <td className="px-4 py-3 font-mono text-xs font-bold text-teal-900">{tx.chainLevelsId}</td>
                                <td className="px-4 py-3">
                                  <span className="font-bold">{tx.recPartner ? tx.recPartner.name : tx.partnerId}</span>
                                  </td><td className="px-4 py-3 font-mono text-xs text-teal-900 font-bold">{tx.recPartner?.referralId || tx.partnerId}
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <div className="flex flex-col items-center gap-1 justify-center">
                                    <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                      tx.txLevel.includes('Level 1') ? 'bg-indigo-50 text-indigo-800 border border-indigo-200/50' :
                                      tx.txLevel.includes('Level 2') ? 'bg-blue-50 text-blue-800 border border-blue-200/50' :
                                      tx.txLevel.includes('Level 3') ? 'bg-violet-50 text-violet-800 border border-violet-200/50' :
                                      tx.txLevel.includes('Level 4') ? 'bg-purple-50 text-purple-700 border border-purple-200/50' :
                                      tx.txLevel.includes('Level 5') ? 'bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200/50' :
                                      tx.txLevel.includes('Not Allocated') ? 'bg-rose-50 text-rose-800 border border-rose-200/50 font-black' :
                                      'bg-amber-50 text-amber-850 border border-amber-200'
                                    }`}>
                                      {tx.txLevel}
                                    </span>
                                    <span className={`text-[9px] font-mono text-slate-500 font-medium`}>
                                      {tx.commissionType}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-black text-rose-700">
                                  ₹{(tx.commissionAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-gray-500">
                                  {new Date(tx.transactionDate || '').toLocaleDateString()} {new Date(tx.transactionDate || '').toLocaleTimeString()}
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-[#FAF8F5]">
                                  <td colSpan={7} className="px-5 py-4 border-t border-b border-[#e3d3be]/40">
                                    <div className="space-y-4 text-left">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e3d3be]/20 pb-2">
                                        <div>
                                          <h4 className="text-[11px] font-black text-teal-900 uppercase tracking-wider flex items-center gap-1.5">
                                            🔗 Complete Multi-Level Commission Cascade
                                          </h4>
                                          <p className="text-[9px] text-[#6b5d49] font-mono">
                                            Audit record for Sale/Invoice {tx.saleId}
                                          </p>
                                        </div>
                                        <div className="text-[10px] text-gray-400 font-mono">
                                          Sponsor Link Target: <span className="text-[#2b251a] font-bold">{sponsorId || 'Direct Root'}</span>
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                                        {levelsData.map(lvl => (
                                          <div 
                                            key={lvl.levelNo}
                                            className={`p-3 rounded-xl border transition-all ${
                                              lvl.partner 
                                                ? lvl.isAllocated
                                                  ? 'bg-white border-[#e3d3be] hover:border-teal-300 shadow-xs'
                                                  : 'bg-rose-50/40 border-rose-200 text-rose-900 shadow-xs'
                                                : 'bg-gray-100/40 border-dashed border-gray-200 text-gray-400'
                                            }`}
                                          >
                                            <div className="flex items-center justify-between border-b border-gray-100 pb-1.5 mb-2">
                                              <span className="text-[9px] font-black uppercase tracking-wider text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded">
                                                Level {lvl.levelNo} {lvl.levelNo === 1 ? '(Direct)' : ''}
                                              </span>
                                              {lvl.partner && (
                                                <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-sm uppercase font-mono ${
                                                  lvl.isAllocated 
                                                    ? 'text-teal-600 bg-teal-50' 
                                                    : 'text-rose-600 bg-rose-50 border border-rose-100'
                                                }`}>
                                                  {lvl.isAllocated ? 'Allocated' : 'Not Allocated'}
                                                </span>
                                              )}
                                            </div>

                                            {lvl.partner ? (
                                              <div className="space-y-2">
                                                <div>
                                                  <p className="text-xs font-bold text-[#2b251a] truncate">{lvl.partner.name}</p>
                                                  <p className="text-[9px] font-mono text-gray-400">ID: {lvl.partner.referralId || lvl.partner.id}</p>
                                                </div>
                                                <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                                                  <span className="text-[9px] text-[#6b5d49] font-mono uppercase">Payout</span>
                                                  <span className="text-xs font-black font-mono text-rose-700">
                                                    ₹{(lvl.amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                  </span>
                                                </div>
                                              </div>
                                            ) : (
                                              <div className="py-3 text-center space-y-1">
                                                <p className="text-[10px] font-mono italic text-gray-400">Not Assigned</p>
                                                <p className="text-[8px] text-gray-400 uppercase tracking-wider">Level Empty</p>
                                              </div>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          );
        })()}

        {activeTab === 'product_commissions' && (
          <motion.div 
            key="product_commissions"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn"
          >
            {/* Left Column: Product Selector & Percentage inputs */}
            <div className="lg:col-span-1 bg-white border border-[#e3d3be] rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-[#e3d3be]/60 pb-3 text-left">
                <Sliders className="w-5 h-5 text-teal-700" />
                <div>
                  <h3 className="font-sans font-black text-sm text-[#2b251a]">Configure Product Rules</h3>
                  <p className="text-[10px] text-gray-500 font-mono">Dynamic Multi-Level Commission settings</p>
                </div>
              </div>

              {currentUser.role !== 'Admin' && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs space-y-1 text-left">
                  <p className="font-bold">⚠️ View-Only Access Warning</p>
                  <p className="font-mono text-[10px]">Your current role profile ({currentUser.role}) does not possess authorization to submit or edit commission structures. Only system Administrators can save product structures.</p>
                </div>
              )}

              {selectedProdId && selectedCommissionPartnerId && (
                (() => {
                  const ruleExists = productLevelCommissions.some(r => r.productId === selectedProdId && r.partnerId === selectedCommissionPartnerId);
                  return (
                    <div className={`p-2.5 rounded-xl border text-[11px] font-semibold text-left flex items-center justify-between gap-2 ${
                      ruleExists 
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900' 
                        : 'bg-teal-50/70 border-teal-200 text-teal-900'
                    }`}>
                      <span className="flex items-center gap-1.5 font-sans">
                        <span className={`w-2 h-2 rounded-full ${ruleExists ? 'bg-amber-500 animate-pulse' : 'bg-teal-500'}`}></span>
                        {ruleExists ? 'Editing Existing Rule (Will Overwrite)' : 'Creating New Custom Rule'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProdId('');
                          setSelectedCommissionPartnerId('');
                          setInputL1(defaultFallbackRates[0]);
                          setInputL2(defaultFallbackRates[1]);
                          setInputL3(defaultFallbackRates[2]);
                          setInputL4(defaultFallbackRates[3]);
                          setInputL5(defaultFallbackRates[4]);
                          setPartnerSelectSearch('');
                          setPartnerSelectOpen(false);
                          setProductSelectSearch('');
                          setProductSelectOpen(false);
                        }}
                        className="text-[9px] uppercase font-bold text-gray-700 bg-white px-2 py-0.5 border border-gray-300 rounded hover:bg-gray-100 transition-colors"
                      >
                        Reset / Clear
                      </button>
                    </div>
                  );
                })()
              )}

              <form onSubmit={saveProductCommission} className="space-y-4 text-left">
                <div className="relative">
                  <label className="block text-[10px] uppercase font-black text-[#e3a39e] mb-1 font-mono font-bold">Select Referral Partner * (Mandatory)</label>
                  
                  {/* Click overlay to close menu */}
                  {partnerSelectOpen && (
                    <div 
                      className="fixed inset-0 z-30 cursor-default" 
                      onClick={() => setPartnerSelectOpen(false)} 
                    />
                  )}

                  {/* Trigger button */}
                  <button
                    type="button"
                    onClick={() => {
                      setPartnerSelectOpen(!partnerSelectOpen);
                      setProductSelectOpen(false);
                    }}
                    className="w-full flex items-center justify-between p-2.5 border border-rose-300 bg-white rounded-xl text-xs font-semibold text-[#2b251a] focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 text-left"
                    id="select-partner-comm-btn"
                  >
                    <span className="truncate">
                      {selectedCommissionPartnerId ? (
                        (() => {
                          const matched = referrals.find(r => r.id === selectedCommissionPartnerId);
                          return matched ? `${matched.name} (${matched.referralId})` : selectedCommissionPartnerId;
                        })()
                      ) : (
                        <span className="text-gray-400 font-normal">- Choose Referral Partner to Link -</span>
                      )}
                    </span>
                    <ChevronDown className="w-4 h-4 ml-2 text-rose-450 shrink-0" />
                  </button>

                  {/* Dropdown list with Search Input */}
                  {partnerSelectOpen && (
                    <div className="absolute z-40 left-0 right-0 mt-1 max-h-64 overflow-y-auto bg-white border border-rose-300 rounded-xl shadow-xl p-2.5 space-y-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Search partner by name, ID or mobile..."
                          value={partnerSelectSearch}
                          onChange={(e) => setPartnerSelectSearch(e.target.value)}
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-rose-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-400 bg-slate-50 font-medium"
                          onClick={(e) => e.stopPropagation()}
                          autoFocus
                        />
                      </div>

                      <div className="max-h-48 overflow-y-auto space-y-0.5">
                        {(() => {
                          const filtered = referrals.filter(r => {
                            const s = partnerSelectSearch.toLowerCase().trim();
                            if (!s) return true;
                            return (r.name || '').toLowerCase().includes(s) || 
                                   (r.referralId || '').toLowerCase().includes(s) ||
                                   (r.mobileNumber || '').includes(s);
                          });

                          if (filtered.length === 0) {
                            return <div className="text-center py-3 text-[11px] text-gray-400 italic">No partners found matching search</div>;
                          }

                          return filtered.map(r => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                handlePartnerSelectForComm(r.id);
                                setPartnerSelectSearch('');
                                setPartnerSelectOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                selectedCommissionPartnerId === r.id
                                  ? 'bg-rose-50 text-rose-900 border border-rose-200 font-bold'
                                  : 'text-slate-800 hover:bg-slate-100 bg-white'
                              }`}
                            >
                              <span className="truncate mr-2 font-medium">{r.name}</span>
                              <span className="text-[10px] text-gray-500 font-mono shrink-0">({r.referralId})</span>
                            </button>
                          ));
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Hidden field for form validity validation constraints */}
                  <input
                    type="hidden"
                    required
                    value={selectedCommissionPartnerId}
                  />
                </div>

                <div className="relative">
                  <label className="block text-[10px] uppercase font-black text-[#6b5d49] mb-1 font-mono">Select Target Product *</label>

                  {/* Click overlay to close menu */}
                  {productSelectOpen && (
                    <div 
                      className="fixed inset-0 z-30 cursor-default" 
                      onClick={() => setProductSelectOpen(false)} 
                    />
                  )}

                  {/* Trigger button */}
                  <button
                    type="button"
                    onClick={() => {
                      setProductSelectOpen(!productSelectOpen);
                      setPartnerSelectOpen(false);
                    }}
                    className="w-full flex items-center justify-between p-2.5 border border-[#e3d3be] bg-white rounded-xl text-xs font-semibold text-[#2b251a] focus:outline-none focus:border-lime-500 focus:ring-1 focus:ring-lime-500 text-left"
                    id="select-product-comm-btn"
                  >
                    <span className="truncate">
                      {selectedProdId ? (
                        (() => {
                          const matched = products.find(p => p.id === selectedProdId) || (selectedProdId === 'prod-sim' ? { name: 'Simulation High-Yield Unit', sku: 'prod-sim' } : null);
                          return matched ? `${matched.name} [${matched.sku}]` : selectedProdId;
                        })()
                      ) : (
                        <span className="text-gray-400 font-normal">- Select a product to edit -</span>
                      )}
                    </span>
                    <ChevronDown className="w-4 h-4 ml-2 text-slate-450 shrink-0" />
                  </button>

                  {/* Dropdown list with Search Input */}
                  {productSelectOpen && (
                    <div className="absolute z-40 left-0 right-0 mt-1 max-h-64 overflow-y-auto bg-white border border-[#e3d3be] rounded-xl shadow-xl p-2.5 space-y-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Search product by name or SKU..."
                          value={productSelectSearch}
                          onChange={(e) => setProductSelectSearch(e.target.value)}
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-lime-400 bg-slate-50 font-medium"
                          onClick={(e) => e.stopPropagation()}
                          autoFocus
                        />
                      </div>

                      <div className="max-h-48 overflow-y-auto space-y-0.5">
                        {(() => {
                          const filtered = products.filter(p => {
                            if (selectedCommissionPartnerId) {
                              const hasExistingRule = productLevelCommissions.some(
                                rule => rule.productId === p.id && rule.partnerId === selectedCommissionPartnerId
                              );
                              if (hasExistingRule && p.id !== selectedProdId) {
                                return false;
                              }
                            }
                            const s = productSelectSearch.toLowerCase().trim();
                            if (!s) return true;
                            return (p.name || '').toLowerCase().includes(s) || (p.sku || '').toLowerCase().includes(s);
                          });

                          if (filtered.length === 0 && products.length > 0) {
                            return <div className="text-center py-3 text-[11px] text-gray-400 italic">No products found matching search</div>;
                          }

                          return (
                            <>
                              {filtered.map(p => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    handleProductSelect(p.id);
                                    setProductSelectSearch('');
                                    setProductSelectOpen(false);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                    selectedProdId === p.id
                                      ? 'bg-lime-50 text-lime-900 border border-lime-200 font-bold'
                                      : 'text-slate-800 hover:bg-slate-100 bg-white'
                                  }`}
                                >
                                  <span className="truncate mr-2 font-medium">{p.name}</span>
                                  <span className="text-[10px] text-gray-400 font-mono font-medium shrink-0">[{p.sku}]</span>
                                </button>
                              ))}

                              {/* If general list is empty, offer Simulation High-Yield Unit */}
                              {products.length === 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleProductSelect('prod-sim');
                                    setProductSelectSearch('');
                                    setProductSelectOpen(false);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                    selectedProdId === 'prod-sim'
                                      ? 'bg-lime-50 text-lime-900 border border-lime-200 font-bold'
                                      : 'text-slate-800 hover:bg-slate-100 bg-white'
                                  }`}
                                >
                                  <span className="truncate mr-2 font-medium">Simulation High-Yield Unit</span>
                                  <span className="text-[10px] text-gray-400 font-mono font-medium shrink-0">[prod-sim]</span>
                                </button>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Hidden field for form validity validation constraints */}
                  <input
                    type="hidden"
                    required
                    value={selectedProdId}
                  />
                </div>

                {selectedProdId && selectedCommissionPartnerId && (
                  <div className="space-y-3 p-3.5 bg-[#fbf9f5] border border-[#e3d3be] rounded-xl">
                    <h4 className="text-[10px] font-black uppercase text-gray-500 font-mono">Percentage Rate Settings</h4>

                    {/* Level 1 */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-mono font-bold text-gray-700">Level 1 Sponsor (Direct)</label>
                        <span className="text-[10px] font-mono font-black text-teal-700">{inputL1}%</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL1}
                          onChange={(e) => setInputL1(Number(e.target.value))}
                          disabled={currentUser.role !== 'Admin'}
                          className="flex-grow accent-teal-700"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL1}
                          onChange={(e) => setInputL1(Number(e.target.value) || 0)}
                          disabled={currentUser.role !== 'Admin'}
                          className="w-16 p-1 text-center bg-white border border-[#e3d3be] rounded font-mono text-xs"
                        />
                      </div>
                    </div>

                    {/* Level 2 */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-mono font-bold text-gray-700">Level 2 Sponsor</label>
                        <span className="text-[10px] font-mono font-black text-teal-700">{inputL2}%</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL2}
                          onChange={(e) => setInputL2(Number(e.target.value))}
                          disabled={currentUser.role !== 'Admin'}
                          className="flex-grow accent-teal-700"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL2}
                          onChange={(e) => setInputL2(Number(e.target.value) || 0)}
                          disabled={currentUser.role !== 'Admin'}
                          className="w-16 p-1 text-center bg-white border border-[#e3d3be] rounded font-mono text-xs"
                        />
                      </div>
                    </div>

                    {/* Level 3 */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-mono font-bold text-gray-700">Level 3 Sponsor</label>
                        <span className="text-[10px] font-mono font-black text-teal-700">{inputL3}%</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL3}
                          onChange={(e) => setInputL3(Number(e.target.value))}
                          disabled={currentUser.role !== 'Admin'}
                          className="flex-grow accent-teal-700"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL3}
                          onChange={(e) => setInputL3(Number(e.target.value) || 0)}
                          disabled={currentUser.role !== 'Admin'}
                          className="w-16 p-1 text-center bg-white border border-[#e3d3be] rounded font-mono text-xs"
                        />
                      </div>
                    </div>

                    {/* Level 4 */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-mono font-bold text-gray-700">Level 4 Sponsor</label>
                        <span className="text-[10px] font-mono font-black text-teal-700">{inputL4}%</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL4}
                          onChange={(e) => setInputL4(Number(e.target.value))}
                          disabled={currentUser.role !== 'Admin'}
                          className="flex-grow accent-teal-700"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL4}
                          onChange={(e) => setInputL4(Number(e.target.value) || 0)}
                          disabled={currentUser.role !== 'Admin'}
                          className="w-16 p-1 text-center bg-white border border-[#e3d3be] rounded font-mono text-xs"
                        />
                      </div>
                    </div>

                    {/* Level 5 */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-mono font-bold text-gray-700">Level 5 Sponsor</label>
                        <span className="text-[10px] font-mono font-black text-teal-700">{inputL5}%</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL5}
                          onChange={(e) => setInputL5(Number(e.target.value))}
                          disabled={currentUser.role !== 'Admin'}
                          className="flex-grow accent-teal-700"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={inputL5}
                          onChange={(e) => setInputL5(Number(e.target.value) || 0)}
                          disabled={currentUser.role !== 'Admin'}
                          className="w-16 p-1 text-center bg-white border border-[#e3d3be] rounded font-mono text-xs"
                        />
                      </div>
                    </div>

                    {currentUser.role === 'Admin' && (
                      <button
                        type="submit"
                        className="w-full mt-2 py-2.5 bg-[#2b251a] hover:bg-black text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        id="btn-save-comm-rules"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span>Save Commission Rule</span>
                      </button>
                    )}
                  </div>
                )}

                {(!selectedProdId || !selectedCommissionPartnerId) && (
                  <div className="text-center p-8 bg-[#FAF7F2] border border-dashed border-rose-250 rounded-xl text-[#2b251a]">
                    <Coins className="w-8 h-8 opacity-50 mx-auto mb-2 text-rose-600 animate-pulse" />
                    <p className="text-xs font-black uppercase text-rose-950">Mandatory Selection Details</p>
                    <p className="text-[10px] text-gray-500 font-sans mt-1">Please select both a Product * and a Referral partner * to configure custom commission levels.</p>
                  </div>
                )}

                {commissionFeedback && (
                  <div className="p-3 bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold rounded-xl animate-fadeIn text-left">
                    ✓ {commissionFeedback}
                  </div>
                )}
              </form>

              {/* Quick Presets for ease of administration */}
              {currentUser.role === 'Admin' && selectedProdId && selectedCommissionPartnerId && (
                <div className="pt-3 border-t border-[#e3d3be]/40 space-y-2 text-left">
                  <h4 className="text-[10px] font-black uppercase text-[#6b5d49] font-mono">Admin Quality Presets</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInputL1(15); setInputL2(8); setInputL3(5); setInputL4(3); setInputL5(1);
                      }}
                      className="p-1.5 bg-[#fbf9f5] border border-[#e3d3be] hover:bg-teal-50 hover:border-teal-300 rounded-lg text-[9px] font-bold text-gray-700 transition-all font-mono text-center cursor-pointer"
                    >
                      High Margins (15%-1%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInputL1(defaultFallbackRates[0]); setInputL2(defaultFallbackRates[1]); setInputL3(defaultFallbackRates[2]); setInputL4(defaultFallbackRates[3]); setInputL5(defaultFallbackRates[4]);
                      }}
                      className="p-1.5 bg-[#fbf9f5] border border-[#e3d3be] hover:bg-teal-50 hover:border-teal-300 rounded-lg text-[9px] font-bold text-gray-700 transition-all font-mono text-center cursor-pointer"
                    >
                      Standard ({defaultFallbackRates[0]}%-{defaultFallbackRates[4]}%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInputL1(5); setInputL2(2.5); setInputL3(1.5); setInputL4(1); setInputL5(0.5);
                      }}
                      className="p-1.5 bg-[#fbf9f5] border border-[#e3d3be] hover:bg-teal-50 hover:border-teal-300 rounded-lg text-[9px] font-bold text-gray-700 transition-all font-mono text-center cursor-pointer"
                    >
                      Low Margins (5%-0.5%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInputL1(0); setInputL2(0); setInputL3(0); setInputL4(0); setInputL5(0);
                      }}
                      className="p-1.5 bg-[#fbf9f5] border border-[#e3d3be] hover:bg-amber-50 hover:border-amber-300 rounded-lg text-[9px] font-bold text-amber-800 transition-all font-mono text-center cursor-pointer"
                    >
                      Zero Commission
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Columns: Active configurations table / fallback overview */}
            <div className="lg:col-span-2 bg-white border border-[#e3d3be] rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#e3d3be]/60 pb-3 text-left gap-2">
                <div className="flex items-center gap-2">
                  <Coins className="w-5 h-5 text-amber-600" />
                  <div>
                    <h3 className="font-sans font-black text-sm text-[#2b251a]">Active Commission Ledger Matrix</h3>
                    <p className="text-[10px] text-gray-500 font-mono">View the mandatory partner-allocated configurations</p>
                  </div>
                </div>

                <div className="flex bg-[#F6F1E9] p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setMatrixMode('allocations')}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap cursor-pointer ${
                      matrixMode === 'allocations' ? 'bg-[#2b251a] text-white shadow-xs' : 'text-[#6b5d49] hover:text-black'
                    }`}
                  >
                    Custom Allocations ({selectedCommissionPartnerId ? productLevelCommissions.filter(c => c.partnerId === selectedCommissionPartnerId).length : productLevelCommissions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixMode('catalog')}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all whitespace-nowrap cursor-pointer ${
                      matrixMode === 'catalog' ? 'bg-[#2b251a] text-white shadow-xs' : 'text-[#6b5d49] hover:text-black'
                    }`}
                  >
                    Standard Products ({products.length || 1})
                  </button>
                </div>
              </div>

              {/* Partner Filter Dropdown Bar */}
              {matrixMode === 'allocations' && (
                <div className="bg-[#FAF7F2] p-3 border border-[#e3d3be]/60 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-left animate-fadeIn">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <select
                        value={selectedCommissionPartnerId}
                        onChange={(e) => handlePartnerSelectForComm(e.target.value)}
                        className="p-1.5 border border-[#e3d3be] bg-white rounded-lg text-xs font-semibold text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-teal-500"
                        id="matrix-partner-filter"
                      >
                        <option value="">- Show All Active Partners ({Array.from(new Set(productLevelCommissions.map(r => r.partnerId))).length}) -</option>
                        {referrals.map(r => {
                          const ruleCount = productLevelCommissions.filter(c => c.partnerId === r.id).length;
                          return (
                            <option key={r.id} value={r.id}>
                              {r.name} ({ruleCount} custom rules)
                            </option>
                          );
                        })}
                      </select>
                      {selectedCommissionPartnerId && (
                        <span className="px-2 py-0.5 bg-teal-50 border border-teal-200 rounded text-[10px] text-teal-800 font-semibold font-mono animate-pulse">
                          Active Filter Linked
                        </span>
                      )}
                    </div>
                  </div>

                  {selectedCommissionPartnerId && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCommissionPartnerId('');
                        setSelectedProdId('');
                        setInputL1(defaultFallbackRates[0]);
                        setInputL2(defaultFallbackRates[1]);
                        setInputL3(defaultFallbackRates[2]);
                        setInputL4(defaultFallbackRates[3]);
                        setInputL5(defaultFallbackRates[4]);
                      }}
                      className="text-[9px] uppercase font-bold text-teal-800 bg-white hover:bg-teal-50 px-2 py-1.5 border border-teal-200 rounded-lg transition-all cursor-pointer shadow-xs self-start sm:self-center"
                    >
                      Clear Filter / View All
                    </button>
                  )}
                </div>
              )}

              {/* Matrix Table */}
              {matrixMode === 'catalog' && (
                <div className="bg-[#FAF7F2] p-4 rounded-xl border border-[#e3d3be] space-y-3 text-left animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e3d3be]/40 pb-2">
                    <div>
                      <h4 className="text-xs font-black text-[#6b5d49] uppercase tracking-wide flex items-center gap-1.5">
                        ⚙️ Configure Default Standard Payout Rates
                      </h4>
                      <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                        Adjust standard fallback commission percentages representing global payout rules for all standard list products.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-600 mb-0.5 font-mono">L1 (Direct)</label>
                      <input 
                        type="number" 
                        min="0"
                        max="100"
                        step="0.1"
                        value={defL1Input}
                        onChange={(e) => setDefL1Input(Number(e.target.value) || 0)}
                        className="w-full bg-white border border-[#e3d3be] px-2 py-1 rounded-lg text-xs font-bold text-center text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-600 mb-0.5 font-mono">L2</label>
                      <input 
                        type="number" 
                        min="0"
                        max="100"
                        step="0.1"
                        value={defL2Input}
                        onChange={(e) => setDefL2Input(Number(e.target.value) || 0)}
                        className="w-full bg-white border border-[#e3d3be] px-2 py-1 rounded-lg text-xs font-bold text-center text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-600 mb-0.5 font-mono">L3</label>
                      <input 
                        type="number" 
                        min="0"
                        max="100"
                        step="0.1"
                        value={defL3Input}
                        onChange={(e) => setDefL3Input(Number(e.target.value) || 0)}
                        className="w-full bg-white border border-[#e3d3be] px-2 py-1 rounded-lg text-xs font-bold text-center text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-600 mb-0.5 font-mono">L4</label>
                      <input 
                        type="number" 
                        min="0"
                        max="100"
                        step="0.1"
                        value={defL4Input}
                        onChange={(e) => setDefL4Input(Number(e.target.value) || 0)}
                        className="w-full bg-white border border-[#e3d3be] px-2 py-1 rounded-lg text-xs font-bold text-center text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black uppercase text-gray-600 mb-0.5 font-mono">L5</label>
                      <input 
                        type="number" 
                        min="0"
                        max="100"
                        step="0.1"
                        value={defL5Input}
                        onChange={(e) => setDefL5Input(Number(e.target.value) || 0)}
                        className="w-full bg-white border border-[#e3d3be] px-2 py-1 rounded-lg text-xs font-bold text-center text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSaveDefaultConfirmOpen(true);
                      }}
                      className="bg-[#2b251a] hover:bg-black text-white text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg shadow-xs cursor-pointer transition-colors"
                    >
                      Save New Standard Default Rates
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto border border-[#e3d3be] rounded-xl text-left">
                {matrixMode === 'allocations' ? (
                  <table className="w-full text-left text-xs text-[#2b251a] font-sans">
                    <thead className="bg-[#FAF7F2] font-mono text-[10px] font-black uppercase text-[#6b5d49] border-b border-[#e3d3be]">
                      <tr>
                        <th className="p-3">Product Name</th>
                        <th className="p-3">Allocated Partner *</th>
                        <th className="p-3 text-center">L1</th>
                        <th className="p-3 text-center">L2</th>
                        <th className="p-3 text-center">L3</th>
                        <th className="p-3 text-center">L4</th>
                        <th className="p-3 text-center">L5</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white animate-fadeIn">
                      {productLevelCommissions
                        .filter(rule => !selectedCommissionPartnerId || rule.partnerId === selectedCommissionPartnerId)
                        .map(rule => {
                          const product = products.find(p => p.id === rule.productId);
                          const partner = referrals.find(r => r.id === rule.partnerId);
                          const isSelected = selectedProdId === rule.productId && selectedCommissionPartnerId === rule.partnerId;

                          return (
                            <tr
                              key={rule.id}
                              onClick={() => {
                                setSelectedProdId(rule.productId);
                                setSelectedCommissionPartnerId(rule.partnerId || '');
                                setInputL1(rule.level1);
                                setInputL2(rule.level2);
                                setInputL3(rule.level3);
                                setInputL4(rule.level4);
                                setInputL5(rule.level5);
                              }}
                              className={`hover:bg-teal-50/40 cursor-pointer transition-colors ${
                                isSelected ? 'bg-teal-50/70 font-semibold' : ''
                              }`}
                            >
                              <td className="p-3">
                                <p className="font-bold text-[#2b251a]">{product?.name || (rule.productId === 'prod-sim' ? 'Simulation High-Yield Unit' : rule.productId)}</p>
                                <p className="text-[10px] text-gray-400 font-mono">SKU: {product?.sku || 'SIM'}</p>
                              </td>
                              <td className="p-3">
                                <p className="font-black text-rose-800">{partner?.name || 'Unknown Partner'}</p>
                                <p className="text-[10px] text-gray-400 font-mono font-bold">Code: {partner?.referralId || rule.partnerId}</p>
                              </td>
                              <td className="p-3 text-center font-mono font-bold text-teal-800">{rule.level1}%</td>
                              <td className="p-3 text-center font-mono font-bold text-teal-800">{rule.level2}%</td>
                              <td className="p-3 text-center font-mono font-bold text-teal-800">{rule.level3}%</td>
                              <td className="p-3 text-center font-mono font-bold text-teal-800">{rule.level4}%</td>
                              <td className="p-3 text-center font-mono font-bold text-teal-800">{rule.level5}%</td>
                              <td className="p-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedProdId(rule.productId);
                                      setSelectedCommissionPartnerId(rule.partnerId || '');
                                      setInputL1(rule.level1);
                                      setInputL2(rule.level2);
                                      setInputL3(rule.level3);
                                      setInputL4(rule.level4);
                                      setInputL5(rule.level5);
                                      
                                      const selectElement = document.getElementById('select-product-comm');
                                      if (selectElement) {
                                        selectElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        selectElement.classList.add('ring-2', 'ring-teal-500');
                                        setTimeout(() => {
                                          selectElement.classList.remove('ring-2', 'ring-teal-500');
                                        }, 1500);
                                      }
                                    }}
                                    className="p-1.5 bg-teal-50 hover:bg-teal-100 rounded-lg text-teal-800 border border-teal-200 transition-all cursor-pointer"
                                    title="Edit Custom Allocation"
                                  >
                                    <Edit className="w-3.5 h-3.5 text-teal-700" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerDeleteProductCommission(rule.productId, rule.partnerId);
                                    }}
                                    className="p-1.5 bg-rose-50 hover:bg-rose-100 rounded-lg text-rose-800 border border-rose-200 transition-all cursor-pointer"
                                    title="Delete Custom Allocation"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                      {productLevelCommissions.filter(rule => !selectedCommissionPartnerId || rule.partnerId === selectedCommissionPartnerId).length === 0 && (
                        <tr>
                          <td colSpan={8} className="p-8 text-center text-gray-400 font-mono text-[10px] italic">
                            {selectedCommissionPartnerId 
                              ? "No custom commission rules configured for this selected referral partner. Create one using the form on the left!" 
                              : "No custom partner-allocated product commission structures configured. Create one using the form on the left!"}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left text-xs text-[#2b251a] font-sans">
                    <thead className="bg-[#FAF7F2] font-mono text-[10px] font-black uppercase text-[#6b5d49] border-b border-[#e3d3be]">
                      <tr>
                        <th className="p-3">Product Name & SKU</th>
                        <th className="p-3 text-center">L1 (Direct)</th>
                        <th className="p-3 text-center">L2</th>
                        <th className="p-3 text-center">L3</th>
                        <th className="p-3 text-center">L4</th>
                        <th className="p-3 text-center">L5</th>
                        <th className="p-3 text-right">Default State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white animate-fadeIn">
                      {products.map(p => {
                        return (
                          <tr 
                            key={p.id} 
                            onClick={() => {
                              setSelectedProdId(p.id);
                              loadExistingCommissionRule(p.id, selectedCommissionPartnerId);
                            }}
                            className="hover:bg-amber-50/40 cursor-pointer transition-colors"
                          >
                            <td className="p-3">
                              <p className="font-bold text-[#2b251a]">{p.name}</p>
                              <p className="text-[10px] text-gray-400 font-mono">SKU: {p.sku} | Unit Price: ₹{p.onlinePrice}</p>
                            </td>
                            <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[0]}%</td>
                            <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[1]}%</td>
                            <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[2]}%</td>
                            <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[3]}%</td>
                            <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[4]}%</td>
                            <td className="p-3 text-right">
                              <span className="text-[9px] font-black font-mono px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded uppercase">Standard Fallback</span>
                            </td>
                          </tr>
                        );
                      })}

                      {/* Simulation Mock setup option if list is clean */}
                      {products.length === 0 && (
                        <tr 
                          onClick={() => {
                            setSelectedProdId('prod-sim');
                            loadExistingCommissionRule('prod-sim', selectedCommissionPartnerId);
                          }}
                          className="hover:bg-amber-50/40 cursor-pointer transition-colors"
                        >
                          <td className="p-3">
                            <p className="font-bold text-[#2b251a]">Simulation High-Yield Unit</p>
                            <p className="text-[10px] text-gray-400 font-mono">SKU: SIM-PROD | Unit Price: ₹10,000</p>
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[0]}%</td>
                          <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[1]}%</td>
                          <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[2]}%</td>
                          <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[3]}%</td>
                          <td className="p-3 text-center font-mono font-bold text-gray-700">{defaultFallbackRates[4]}%</td>
                          <td className="p-3 text-right">
                            <span className="text-[9px] font-black font-mono px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded uppercase">Standard Fallback</span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Informative Guidance Panel */}
              <div className="p-4 bg-amber-50/50 border border-[#e3d3be] rounded-xl space-y-2 text-left animate-fadeIn">
                <h4 className="text-[11px] font-black text-amber-950 uppercase tracking-tight font-sans">💡 Partner-Linked Dynamic Commission Architecture</h4>
                <ul className="text-[11px] text-[#6b5d49] space-y-1 list-disc list-inside leading-relaxed pb-1">
                  <li><strong>Allocated rules:</strong> Each custom policy is explicitly mapped to a specific partner. Standard generic fallbacks apply to unassigned partners.</li>
                  <li>When an invoice is created, the engine processes each line item to verify if a partner-specific product commission rule is active for that specific chain recipient.</li>
                  <li>Use the <strong>allocations</strong> listing above to track customized configurations or instantly clear individual rules to revert to default catalog levels.</li>
                </ul>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'performance' && (
          <motion.div 
            key="performance"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6 text-left"
          >
            {/* Elegant Subtab Selector for Performance Module */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e3d3be]/35 pb-4 animate-fadeIn">
              <div className="space-y-1">
                <h3 className="font-sans font-black text-sm text-[#2b251a] uppercase tracking-wider flex items-center gap-2">
                  <Award className="w-5 h-5 text-rose-600 animate-pulse" />
                  <span>Performance Incentives Dashboard</span>
                </h3>
                <p className="text-[10px] text-gray-500 font-mono">Configure bonus tier achievements & monitor real-time partner milestones</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 bg-[#f5efe4] p-1.5 rounded-xl border border-[#e3d3be] self-start sm:self-center font-sans shadow-2xs">
                <button
                  type="button"
                  onClick={() => setPerfSubTab('configure')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
                    perfSubTab === 'configure'
                      ? 'bg-[#2b251a] text-white shadow-xs font-black'
                      : 'text-[#6b5d49] hover:bg-white/50 hover:text-rose-950'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 text-rose-600" />
                  <span>Configure Performance Levels</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPerfSubTab('active_tiers')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
                    perfSubTab === 'active_tiers'
                      ? 'bg-[#2b251a] text-white shadow-xs font-black'
                      : 'text-[#6b5d49] hover:bg-white/50 hover:text-rose-950'
                  }`}
                >
                  <Award className="w-3.5 h-3.5 text-rose-600" />
                  <span>Active Performance Tiers</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPerfSubTab('progress');
                    setTimeout(() => recalculatePartnerPerformances(), 50);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
                    perfSubTab === 'progress'
                      ? 'bg-[#2b251a] text-white shadow-xs font-black'
                      : 'text-[#6b5d49] hover:bg-white/50 hover:text-rose-950'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5 text-rose-600" />
                  <span>Partner Achievement Progress Status</span>
                </button>
              </div>
            </div>

            {perfSubTab === 'configure' ? (
              <div className="w-full space-y-6 animate-fadeIn font-sans">
                {editingLvlId && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3.5 text-xs font-bold leading-relaxed flex items-center justify-between gap-3 animate-fadeIn">
                      <div>
                        <p className="font-extrabold text-amber-950">✏️ Active Editing Session</p>
                        <p className="text-[11px] font-medium text-amber-800">You are modifying settings for <strong className="font-black text-amber-950">{editLvlName}</strong>. Save or Cancel below.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLvlId(null);
                          setEditLvlPartnerId('All');
                        }}
                        className="px-2.5 py-1 bg-amber-200/50 hover:bg-amber-200 border border-amber-300 rounded text-[10px] text-amber-900 font-extrabold transition-all cursor-pointer whitespace-nowrap"
                      >
                        Exit Edit Mode
                      </button>
                    </div>
                  )}
                  <div className="bg-white border border-[#e3d3be] rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-[#e3d3be]/40 pb-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-rose-600 animate-pulse" />
                    <div>
                      <h3 className="font-sans font-black text-sm text-[#2b251a]">Configure Performance Levels</h3>
                      <p className="text-[10px] text-gray-500 font-mono">Create target thresholds & additional percentages</p>
                    </div>
                  </div>
                </div>

                 {!editingLvlId && (
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newLvlName.trim()) return;
                      setPendingLvlType('create');
                      setPendingLvlData({
                        levelName: newLvlName.trim(),
                        targetAmount: newLvlTargetType === 'Period' ? (Number(newLvlTarget) || 0) : 0,
                        additionalCommissionPercent: Number(newLvlPercent) || 0,
                        periodType: newLvlPeriod,
                        activeFlag: 'Active',
                        targetType: newLvlTargetType,
                        productTargets: newLvlTargetType === 'Product' ? newLvlProductTargets : undefined,
                        partnerId: newLvlPartnerId === 'All' ? undefined : newLvlPartnerId
                      });
                      setShowSaveLvlConfirm(true);
                    }}
                    className="bg-[#faf8f5] p-4.5 border border-[#e3d3be] rounded-xl space-y-3.5"
                  >
                    <h4 className="text-xs font-black uppercase text-[#2b251a] font-mono border-b border-[#e3d3be]/40 pb-1.5 flex items-center justify-between">
                      <span>New Performance Level</span>
                      <span className="text-[9px] px-1.5 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 rounded uppercase tracking-wide">
                        {newLvlTargetType} Based
                      </span>
                    </h4>
                    
                    <div className="space-y-3">
                      {/* Option button group to select either Period or Product */}
                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-400 mb-1 font-mono">Target Sales Configuration Type *</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setNewLvlTargetType('Period')}
                            className={`px-3 py-1.5 text-xs font-black rounded-lg border transition-all cursor-pointer ${
                              newLvlTargetType === 'Period'
                                ? 'bg-[#2b251a] text-white border-[#2b251a] shadow-xs'
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            Period Target (Global)
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewLvlTargetType('Product')}
                            className={`px-3 py-1.5 text-xs font-black rounded-lg border transition-all cursor-pointer ${
                              newLvlTargetType === 'Product'
                                ? 'bg-[#2b251a] text-white border-[#2b251a] shadow-xs'
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            Product Target (Specific)
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Level Name *</label>
                        <select
                          required
                          value={newLvlName}
                          onChange={(e) => setNewLvlName(e.target.value)}
                          className="w-full bg-white border border-[#e3d3be] px-3 py-1.5 rounded-lg text-xs font-bold text-[#2b251a] focus:outline-none focus:border-teal-600 cursor-pointer"
                        >
                          <option value="Bronze">Bronze</option>
                          <option value="Silver">Silver</option>
                          <option value="Gold">Gold</option>
                          <option value="Platinum">Platinum</option>
                          <option value="Diamond">Diamond</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {newLvlTargetType === 'Period' ? (
                          <div>
                            <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Sales Target (₹)</label>
                            <input
                              type="number"
                              required
                              min="0"
                              placeholder="100000"
                              value={newLvlTarget}
                              onChange={(e) => setNewLvlTarget(Number(e.target.value))}
                              className="w-full bg-white border border-[#e3d3be] px-3 py-1.5 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-teal-600"
                            />
                          </div>
                        ) : (
                          <div className="bg-amber-50/50 px-2 py-1.5 rounded-lg border border-amber-200/40 text-[9px] text-amber-900 leading-normal font-sans">
                            <span className="font-bold uppercase font-mono block mb-0.5 text-amber-950">📦 Product Specific:</span>
                            Target is set per-product for the cycle. Configure below!
                          </div>
                        )}
                        <div>
                          <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Bonus Rate (%)</label>
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            step="0.01"
                            placeholder="2.5"
                            value={newLvlPercent}
                            onChange={(e) => setNewLvlPercent(Number(e.target.value))}
                            className="w-full bg-white border border-[#e3d3be] px-3 py-1.5 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-teal-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Target Sales Period</label>
                        <select
                          value={newLvlPeriod}
                          onChange={(e: any) => setNewLvlPeriod(e.target.value)}
                          className="w-full bg-white border border-[#e3d3be] px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#2b251a] focus:outline-none focus:border-teal-600 cursor-pointer"
                        >
                          <option value="Monthly">Monthly Target</option>
                          <option value="Quarterly">Quarterly Target</option>
                          <option value="Yearly">Yearly Target</option>
                        </select>
                      </div>

                      {/* Product Target specific configuration overrides list inside New Performance Levels Form */}
                      {newLvlTargetType === 'Product' && (
                        <div className="space-y-3 p-3 bg-white border border-rose-200/50 rounded-xl" id="new-lvl-prod-targets-container">
                          <label className="block text-[10px] font-black uppercase text-rose-950 font-mono tracking-wide">
                            Fix Target Sales Value (₹) Per Product for {newLvlPeriod}
                          </label>
                          
                          {/* Search Input */}
                          <div className="relative">
                            <input
                              type="text"
                              placeholder="🔍 Search products by name/SKU..."
                              value={newLvlProductSearch}
                              onChange={(e) => setNewLvlProductSearch(e.target.value)}
                              className="w-full bg-[#fcfbfa] border border-[#e3d3be] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-500 shadow-3xs"
                            />
                            {newLvlProductSearch && (
                              <button
                                type="button"
                                onClick={() => setNewLvlProductSearch('')}
                                className="absolute right-2 top-1.5 text-gray-400 hover:text-gray-600 text-xs font-bold"
                              >
                                ×
                              </button>
                            )}
                          </div>

                          <div className="max-h-64 overflow-y-auto space-y-2 pr-1 divide-y divide-gray-150 border border-[#e3d3be]/40 rounded-xl p-2.5 bg-[#fbfaf8]">
                            {filteredNewLvlProducts.map(p => {
                              const prodCfg = newLvlProductTargets[p.id];
                              const isObj = typeof prodCfg === 'object' && prodCfg !== null;
                              const targetVal = isObj ? (prodCfg as any).targetAmount : (prodCfg as number || 0);
                              const bonusPercentVal = isObj ? (prodCfg as any).bonusPercent : newLvlPercent;
                              const isSelected = targetVal > 0;
                              return (
                                <div key={p.id} className="flex items-center gap-2 pt-2 first:pt-0 pb-1 align-middle">
                                  <input 
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      setNewLvlProductTargets(prev => {
                                        const copy = { ...prev };
                                        if (checked) {
                                          copy[p.id] = { targetAmount: 10000, bonusPercent: newLvlPercent }; // default ₹10k target, fall back to current form level general bonus %
                                        } else {
                                          delete copy[p.id];
                                        }
                                        return copy;
                                      });
                                    }}
                                    className="w-3.5 h-3.5 text-rose-600 border-gray-350 rounded focus:ring-rose-500 cursor-pointer text-xs"
                                  />
                                  <div className="flex-1 min-w-0 text-left">
                                    <p className="text-[11px] font-bold text-[#2b251a] truncate">{p.name}</p>
                                    <p className="text-[9px] text-gray-400 font-mono">SKU: {p.sku || 'N/A'}</p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <div className="w-24">
                                      <div className="relative">
                                        <span className="absolute left-1.5 top-1 text-[9px] text-gray-400 font-bold">₹</span>
                                        <input
                                          type="number"
                                          min="0"
                                          disabled={!isSelected}
                                          placeholder="Target ₹"
                                          value={targetVal > 0 ? targetVal : ''}
                                          onChange={(e) => {
                                            const val = Number(e.target.value) || 0;
                                            setNewLvlProductTargets(prev => {
                                              const current = prev[p.id] || { targetAmount: 0, bonusPercent: newLvlPercent };
                                              return {
                                                ...prev,
                                                [p.id]: { ...current, targetAmount: val }
                                              };
                                            });
                                          }}
                                          className={`w-full text-right bg-white border px-1.5 pl-4 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-rose-600 ${
                                            isSelected ? 'border-[#e3d3be] text-[#2b251a] shadow-inset-sm' : 'border-gray-200 text-gray-300 bg-gray-50'
                                          }`}
                                        />
                                      </div>
                                    </div>
                                    <div className="w-18">
                                      <div className="relative">
                                        <input
                                          type="number"
                                          min="0"
                                          max="100"
                                          step="0.01"
                                          disabled={!isSelected}
                                          placeholder="Bonus %"
                                          value={isSelected ? bonusPercentVal : ''}
                                          onChange={(e) => {
                                            const val = Number(e.target.value) || 0;
                                            setNewLvlProductTargets(prev => {
                                              const current = prev[p.id] || { targetAmount: 10000, bonusPercent: 0 };
                                              return {
                                                ...prev,
                                                [p.id]: { ...current, bonusPercent: val }
                                              };
                                            });
                                          }}
                                          className={`w-full text-center bg-white border px-1 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-rose-600 ${
                                            isSelected ? 'border-[#e3d3be] text-teal-800 shadow-inset-sm' : 'border-gray-200 text-gray-300 bg-gray-50'
                                          }`}
                                        />
                                        <span className="absolute right-1 top-1 text-[9px] text-[#2b251a]/60 font-bold">%</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}

                            {filteredNewLvlProducts.length === 0 && (
                              <p className="text-center text-[10px] text-gray-400 py-4 font-mono">No matching products found.</p>
                            )}

                            {/* Simulation Product unit */}
                            <div className="flex items-center gap-2 pt-2 pb-1 align-middle">
                              <input 
                                type="checkbox"
                                checked={!!newLvlProductTargets['prod-sim']}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setNewLvlProductTargets(prev => {
                                    const copy = { ...prev };
                                    if (checked) {
                                      copy['prod-sim'] = { targetAmount: 10000, bonusPercent: newLvlPercent };
                                    } else {
                                      delete copy['prod-sim'];
                                    }
                                    return copy;
                                  });
                                }}
                                className="w-3.5 h-3.5 text-rose-600 border-[#e3d3be] rounded focus:ring-rose-500 cursor-pointer"
                              />
                              <div className="flex-1 min-w-0 text-left">
                                <p className="text-[11px] font-bold text-rose-800 truncate">Simulation Unit</p>
                                <p className="text-[9px] text-gray-400 font-mono">SKU: SIM-PROD</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <div className="w-24">
                                  <div className="relative">
                                    <span className="absolute left-1.5 top-1 text-[9px] text-gray-400 font-bold">₹</span>
                                    <input
                                      type="number"
                                      min="0"
                                      disabled={!newLvlProductTargets['prod-sim']}
                                      placeholder="Target ₹"
                                      value={newLvlProductTargets['prod-sim'] ? (typeof newLvlProductTargets['prod-sim'] === 'object' ? (newLvlProductTargets['prod-sim'] as any).targetAmount : newLvlProductTargets['prod-sim']) : ''}
                                      onChange={(e) => {
                                        const val = Number(e.target.value) || 0;
                                        setNewLvlProductTargets(prev => {
                                          const current = prev['prod-sim'] || { targetAmount: 0, bonusPercent: newLvlPercent };
                                          return {
                                            ...prev,
                                            'prod-sim': { ...current, targetAmount: val }
                                          };
                                        });
                                      }}
                                      className={`w-full text-right bg-white border px-1.5 pl-4 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-rose-600 ${
                                        newLvlProductTargets['prod-sim'] ? 'border-[#e3d3be] text-[#2b251a]' : 'border-gray-200 text-gray-300 bg-gray-50'
                                      }`}
                                    />
                                  </div>
                                </div>
                                <div className="w-18">
                                  <div className="relative">
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      step="0.01"
                                      disabled={!newLvlProductTargets['prod-sim']}
                                      placeholder="Bonus %"
                                      value={newLvlProductTargets['prod-sim'] ? (typeof newLvlProductTargets['prod-sim'] === 'object' ? (newLvlProductTargets['prod-sim'] as any).bonusPercent : newLvlPercent) : ''}
                                      onChange={(e) => {
                                        const val = Number(e.target.value) || 0;
                                        setNewLvlProductTargets(prev => {
                                          const current = prev['prod-sim'] || { targetAmount: 10000, bonusPercent: 0 };
                                          return {
                                            ...prev,
                                            'prod-sim': { ...current, bonusPercent: val }
                                          };
                                        });
                                      }}
                                      className={`w-full text-center bg-white border px-1 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-rose-600 ${
                                        newLvlProductTargets['prod-sim'] ? 'border-[#e3d3be] text-[#2b251a]' : 'border-gray-200 text-gray-300 bg-gray-50'
                                      }`}
                                    />
                                    <span className="absolute right-1 top-1 text-[9px] text-[#2b251a]/60 font-bold">%</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsAddingLvl(false)}
                        className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 text-xs font-bold rounded-lg border border-gray-200 transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-[#2b251a] hover:bg-black text-white text-xs font-bold rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Save Level</span>
                      </button>
                    </div>
                  </form>
                )}

                {editingLvlId && (
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editLvlName.trim()) return;
                      setPendingLvlType('edit');
                      setPendingLvlData({
                        id: editingLvlId,
                        levelName: editLvlName.trim(),
                        targetAmount: editLvlTargetType === 'Period' ? (Number(editLvlTarget) || 0) : 0,
                        additionalCommissionPercent: Number(editLvlPercent) || 0,
                        periodType: editLvlPeriod,
                        activeFlag: editLvlActive,
                        targetType: editLvlTargetType,
                        productTargets: editLvlTargetType === 'Product' ? editLvlProductTargets : undefined,
                        partnerId: editLvlPartnerId === 'All' ? undefined : editLvlPartnerId
                      });
                      setShowSaveLvlConfirm(true);
                    }}
                    className="bg-amber-50/50 p-4.5 border border-amber-200 rounded-xl space-y-3.5"
                  >
                    <h4 className="text-xs font-black uppercase text-amber-800 font-mono border-b border-amber-200/50 pb-1.5 flex items-center justify-between">
                      <span>Edit Performance Level</span>
                      <span className="text-[9px] px-1.5 py-0.5 bg-amber-105 border border-amber-300 text-amber-900 rounded uppercase tracking-wide">
                        {editLvlTargetType} Based
                      </span>
                    </h4>
                    
                    <div className="space-y-3">
                      {/* Option button group to select either Period or Product */}
                      <div>
                        <label className="block text-[10px] font-black uppercase text-amber-900 mb-1 font-mono">Target Sales Configuration Type *</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setEditLvlTargetType('Period')}
                            className={`px-3 py-1.5 text-xs font-black rounded-lg border transition-all cursor-pointer ${
                              editLvlTargetType === 'Period'
                                ? 'bg-amber-800 text-white border-amber-900 shadow-xs'
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            Period Target (Global)
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditLvlTargetType('Product')}
                            className={`px-3 py-1.5 text-xs font-black rounded-lg border transition-all cursor-pointer ${
                              editLvlTargetType === 'Product'
                                ? 'bg-amber-800 text-white border-amber-900 shadow-xs'
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            Product Target (Specific)
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-[#5c4f3d] mb-1">Level Name *</label>
                        <select
                          required
                          value={editLvlName}
                          onChange={(e) => setEditLvlName(e.target.value)}
                          className="w-full bg-white border border-[#e3d3be] px-3 py-1.5 rounded-lg text-xs font-black text-[#2b251a] focus:outline-none focus:border-amber-700 cursor-pointer"
                        >
                          <option value="Bronze">Bronze</option>
                          <option value="Silver">Silver</option>
                          <option value="Gold">Gold</option>
                          <option value="Platinum">Platinum</option>
                          <option value="Diamond">Diamond</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {editLvlTargetType === 'Period' ? (
                          <div>
                            <label className="block text-[10px] font-black uppercase text-[#5c4f3d] mb-1">Sales Target (₹)</label>
                            <input
                              type="number"
                              required
                              min="0"
                              value={editLvlTarget}
                              onChange={(e) => setEditLvlTarget(Number(e.target.value))}
                              className="w-full bg-white border border-[#e3d3be] px-3 py-1.5 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-amber-700"
                            />
                          </div>
                        ) : (
                          <div className="bg-amber-100/30 px-2 py-1.5 rounded-lg border border-amber-200/60 text-[9px] text-amber-900 leading-normal font-sans">
                            <span className="font-bold uppercase font-mono block mb-0.5 text-amber-950">📦 Product Specific:</span>
                            Configured per product. Modify settings below.
                          </div>
                        )}
                        <div>
                          <label className="block text-[10px] font-black uppercase text-[#5c4f3d] mb-1">Bonus Rate (%)</label>
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            step="0.01"
                            value={editLvlPercent}
                            onChange={(e) => setEditLvlPercent(Number(e.target.value))}
                            className="w-full bg-white border border-[#e3d3be] px-3 py-1.5 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-amber-700"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-black uppercase text-[#5c4f3d] mb-1">Target Sales Period</label>
                          <select
                            value={editLvlPeriod}
                            onChange={(e: any) => setEditLvlPeriod(e.target.value)}
                            className="w-full bg-white border border-[#e3d3be] px-2 py-1.5 rounded-lg text-xs font-black text-[#2b251a] focus:outline-none cursor-pointer"
                          >
                            <option value="Monthly">Monthly</option>
                            <option value="Quarterly">Quarterly</option>
                            <option value="Yearly">Yearly</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-black uppercase text-[#5c4f3d] mb-1">Active Status</label>
                          <select
                            value={editLvlActive}
                            onChange={(e: any) => setEditLvlActive(e.target.value)}
                            className="w-full bg-white border border-[#e3d3be] px-2 py-1.5 rounded-lg text-xs font-black text-[#2b251a] focus:outline-none cursor-pointer"
                          >
                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>
                          </select>
                        </div>
                      </div>

                      {/* Product Target specific configuration overrides list inside Edit Performance Level Form */}
                      {editLvlTargetType === 'Product' && (
                        <div className="space-y-3 p-3 bg-white border border-amber-200/65 rounded-xl" id="edit-lvl-prod-targets-container">
                          <label className="block text-[10px] font-black uppercase text-amber-950 font-mono tracking-wide">
                            Fix Target Sales Value (₹) Per Product for {editLvlPeriod}
                          </label>
                          
                          {/* Search Input */}
                          <div className="relative">
                            <input
                              type="text"
                              placeholder="🔍 Search products..."
                              value={editLvlProductSearch}
                              onChange={(e) => setEditLvlProductSearch(e.target.value)}
                              className="w-full bg-[#fcfbfa] border border-[#e3d3be] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold focus:outline-none focus:border-amber-700 font-sans"
                            />
                            {editLvlProductSearch && (
                              <button
                                type="button"
                                onClick={() => setEditLvlProductSearch('')}
                                className="absolute right-2 top-1.5 text-gray-400 hover:text-gray-600 text-xs font-bold"
                              >
                                ×
                              </button>
                            )}
                          </div>

                          <div className="max-h-64 overflow-y-auto space-y-2 pr-1 divide-y divide-gray-150 border border-[#e3d3be]/40 rounded-xl p-2.5 bg-[#fbfaf8]">
                            {filteredEditLvlProducts.map(p => {
                              const prodCfg = editLvlProductTargets[p.id];
                              const isObj = typeof prodCfg === 'object' && prodCfg !== null;
                              const targetVal = isObj ? (prodCfg as any).targetAmount : (prodCfg as number || 0);
                              const bonusPercentVal = isObj ? (prodCfg as any).bonusPercent : editLvlPercent;
                              const isSelected = targetVal > 0;
                              return (
                                <div key={p.id} className="flex items-center gap-2 pt-2 first:pt-0 pb-1 align-middle">
                                  <input 
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={(e) => {
                                      const checked = e.target.checked;
                                      setEditLvlProductTargets(prev => {
                                        const copy = { ...prev };
                                        if (checked) {
                                          copy[p.id] = { targetAmount: 10000, bonusPercent: editLvlPercent }; // default ₹10k
                                        } else {
                                          delete copy[p.id];
                                        }
                                        return copy;
                                      });
                                    }}
                                    className="w-3.5 h-3.5 text-amber-600 border-gray-350 rounded focus:ring-amber-500 cursor-pointer"
                                  />
                                  <div className="flex-1 min-w-0 text-left">
                                    <p className="text-[11px] font-bold text-[#2b251a] truncate">{p.name}</p>
                                    <p className="text-[9px] text-gray-400 font-mono font-bold">SKU: {p.sku || 'N/A'}</p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <div className="w-24">
                                      <div className="relative">
                                        <span className="absolute left-1.5 top-1 text-[9px] text-gray-450 font-bold">₹</span>
                                        <input
                                          type="number"
                                          min="0"
                                          disabled={!isSelected}
                                          placeholder="Target ₹"
                                          value={targetVal > 0 ? targetVal : ''}
                                          onChange={(e) => {
                                            const val = Number(e.target.value) || 0;
                                            setEditLvlProductTargets(prev => {
                                              const current = prev[p.id] || { targetAmount: 0, bonusPercent: editLvlPercent };
                                              return {
                                                ...prev,
                                                [p.id]: { ...current, targetAmount: val }
                                              };
                                            });
                                          }}
                                          className={`w-full text-right bg-white border px-1.5 pl-4 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-amber-700 ${
                                            isSelected ? 'border-[#e3d3be] text-[#2b251a]' : 'border-gray-200 text-gray-300 bg-gray-50'
                                          }`}
                                        />
                                      </div>
                                    </div>
                                    <div className="w-18">
                                      <div className="relative">
                                        <input
                                          type="number"
                                          min="0"
                                          max="100"
                                          step="0.01"
                                          disabled={!isSelected}
                                          placeholder="Bonus %"
                                          value={isSelected ? bonusPercentVal : ''}
                                          onChange={(e) => {
                                            const val = Number(e.target.value) || 0;
                                            setEditLvlProductTargets(prev => {
                                              const current = prev[p.id] || { targetAmount: 10000, bonusPercent: 0 };
                                              return {
                                                ...prev,
                                                [p.id]: { ...current, bonusPercent: val }
                                              };
                                            });
                                          }}
                                          className={`w-full text-center bg-white border px-1 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-amber-700 ${
                                            isSelected ? 'border-[#e3d3be] text-teal-850 shadow-inset-sm' : 'border-gray-200 text-gray-305 bg-gray-50'
                                          }`}
                                        />
                                        <span className="absolute right-1 top-1 text-[9px] text-[#2b251a]/60 font-bold">%</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}

                            {filteredEditLvlProducts.length === 0 && (
                              <p className="text-center text-[10px] text-gray-400 py-4 font-mono">No matching products found.</p>
                            )}

                            {/* Simulation Product unit */}
                            <div className="flex items-center gap-2 pt-2 pb-1 align-middle">
                              <input 
                                type="checkbox"
                                checked={!!editLvlProductTargets['prod-sim']}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setEditLvlProductTargets(prev => {
                                    const copy = { ...prev };
                                    if (checked) {
                                      copy['prod-sim'] = { targetAmount: 10000, bonusPercent: editLvlPercent };
                                    } else {
                                      delete copy['prod-sim'];
                                    }
                                    return copy;
                                  });
                                }}
                                className="w-3.5 h-3.5 text-amber-600 border-[#e3d3be] rounded focus:ring-amber-500 cursor-pointer"
                              />
                              <div className="flex-1 min-w-0 text-left">
                                <p className="text-[11px] font-bold text-rose-800 truncate">Simulation Unit</p>
                                <p className="text-[9px] text-gray-400 font-mono font-bold">SKU: SIM-PROD</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <div className="w-24">
                                  <div className="relative">
                                    <span className="absolute left-1.5 top-1 text-[9px] text-gray-450 font-bold">₹</span>
                                    <input
                                      type="number"
                                      min="0"
                                      disabled={!editLvlProductTargets['prod-sim']}
                                      placeholder="Target ₹"
                                      value={editLvlProductTargets['prod-sim'] ? (typeof editLvlProductTargets['prod-sim'] === 'object' ? (editLvlProductTargets['prod-sim'] as any).targetAmount : editLvlProductTargets['prod-sim']) : ''}
                                      onChange={(e) => {
                                        const val = Number(e.target.value) || 0;
                                        setEditLvlProductTargets(prev => {
                                          const current = prev['prod-sim'] || { targetAmount: 0, bonusPercent: editLvlPercent };
                                          return {
                                            ...prev,
                                            'prod-sim': { ...current, targetAmount: val }
                                          };
                                        });
                                      }}
                                      className={`w-full text-right bg-white border px-1.5 pl-4 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-amber-700 ${
                                        editLvlProductTargets['prod-sim'] ? 'border-[#e3d3be] text-[#2b251a]' : 'border-gray-200 text-gray-300 bg-gray-50'
                                      }`}
                                    />
                                  </div>
                                </div>
                                <div className="w-18">
                                  <div className="relative">
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      step="0.01"
                                      disabled={!editLvlProductTargets['prod-sim']}
                                      placeholder="Bonus %"
                                      value={editLvlProductTargets['prod-sim'] ? (typeof editLvlProductTargets['prod-sim'] === 'object' ? (editLvlProductTargets['prod-sim'] as any).bonusPercent : editLvlPercent) : ''}
                                      onChange={(e) => {
                                        const val = Number(e.target.value) || 0;
                                        setEditLvlProductTargets(prev => {
                                          const current = prev['prod-sim'] || { targetAmount: 10000, bonusPercent: 0 };
                                          return {
                                            ...prev,
                                            'prod-sim': { ...current, bonusPercent: val }
                                          };
                                        });
                                      }}
                                      className={`w-full text-center bg-white border px-1 py-0.5 rounded-md text-[11px] font-mono font-bold focus:outline-none focus:border-amber-700 ${
                                        editLvlProductTargets['prod-sim'] ? 'border-[#e3d3be] text-[#2b251a]' : 'border-gray-200 text-gray-300 bg-gray-50'
                                      }`}
                                    />
                                    <span className="absolute right-1 top-1 text-[9px] text-[#2b251a]/60 font-bold">%</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingLvlId(null)}
                        className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 text-xs font-bold rounded-lg border border-gray-200 transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-lg flex items-center gap-1 transition-all cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Update Rules</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
        ) : perfSubTab === 'active_tiers' ? (
          <div className="w-full space-y-6 animate-fadeIn font-sans">
              {(() => {
                const filteredLevelsForPeriod = performanceLevels.filter(lvl => {
                  if (lvl.targetType === 'Product') return false;
                  if (perfLevelPartnerFilter === 'All') return true;
                  if (perfLevelPartnerFilter === 'GlobalOnly') return !lvl.partnerId;
                  return lvl.partnerId === perfLevelPartnerFilter;
                });

                const filteredLevelsForProduct = performanceLevels.filter(lvl => {
                  if (lvl.targetType !== 'Product') return false;
                  if (perfLevelPartnerFilter === 'All') return true;
                  if (perfLevelPartnerFilter === 'GlobalOnly') return !lvl.partnerId;
                  return lvl.partnerId === perfLevelPartnerFilter;
                });

                return (
                  <div className="bg-white border border-[#e3d3be] rounded-2xl p-5 shadow-sm space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e3d3be]/40 pb-3">
                      <div className="flex items-center gap-2">
                        <Sliders className="w-5 h-5 text-rose-600 animate-pulse" />
                        <div>
                          <h3 className="font-sans font-black text-sm text-[#2b251a]">Active Performance Tiers</h3>
                          <p className="text-[10px] text-gray-500 font-mono">Live targets and bonus rates configured within your network</p>
                        </div>
                      </div>

                      {/* Filter dropdown selection for restricting records to selected partner */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#FAF7F2] border border-[#e3d3be] p-2 rounded-xl shadow-2xs relative">
                        <span className="text-[10px] font-black uppercase text-[#6b5d49] font-mono tracking-tight whitespace-nowrap pl-1 animate-pulse">
                          Filter Partner:
                        </span>

                        <div className="relative w-full sm:w-64">
                          {/* Click outside overlay to close */}
                          {activeTiersPartnerOpen && (
                            <div 
                              className="fixed inset-0 z-35 cursor-default" 
                              onClick={() => {
                                setActiveTiersPartnerOpen(false);
                                setActiveTiersPartnerSearch('');
                              }} 
                            />
                          )}

                          {/* Trigger Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTiersPartnerOpen(!activeTiersPartnerOpen);
                            }}
                            className="w-full flex items-center justify-between px-3 py-1.5 border border-[#e3d3be] bg-white rounded-lg text-xs font-black text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-rose-500 text-left cursor-pointer shadow-3xs"
                          >
                            <span className="truncate">
                              {perfLevelPartnerFilter === 'All' ? '✨ All Partners (Show All Tiers)' :
                               perfLevelPartnerFilter === 'GlobalOnly' ? '🌍 Global Tiers Only' :
                               (() => {
                                 const matched = referrals.find(r => r.id === perfLevelPartnerFilter);
                                 return matched ? `👤 ${matched.name} (${matched.referralId || matched.id})` : perfLevelPartnerFilter;
                               })()
                              }
                            </span>
                            <ChevronDown className="w-4 h-4 ml-2 text-slate-450 shrink-0" />
                          </button>

                          {/* Dropdown Menu */}
                          {activeTiersPartnerOpen && (
                            <div className="absolute z-40 left-0 right-0 mt-1 max-h-64 overflow-y-auto bg-white border border-[#e3d3be] rounded-xl shadow-xl p-2.5 space-y-2">
                              <div className="relative">
                                <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                                <input
                                  type="text"
                                  placeholder="Search partner..."
                                  value={activeTiersPartnerSearch}
                                  onChange={(e) => setActiveTiersPartnerSearch(e.target.value)}
                                  className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-rose-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-400 bg-slate-50 font-semibold"
                                  onClick={(e) => e.stopPropagation()}
                                  autoFocus
                                />
                              </div>

                              <div className="max-h-48 overflow-y-auto space-y-0.5" id="active-tiers-partner-combobox-list">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPerfLevelPartnerFilter('All');
                                    setActiveTiersPartnerSearch('');
                                    setActiveTiersPartnerOpen(false);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                    perfLevelPartnerFilter === 'All'
                                      ? 'bg-rose-50 text-rose-900 border border-rose-200 font-bold'
                                      : 'text-slate-800 hover:bg-slate-100 bg-white'
                                  }`}
                                >
                                  <span>✨ All Partners (Show All Tiers)</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setPerfLevelPartnerFilter('GlobalOnly');
                                    setActiveTiersPartnerSearch('');
                                    setActiveTiersPartnerOpen(false);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                    perfLevelPartnerFilter === 'GlobalOnly'
                                      ? 'bg-rose-50 text-rose-900 border border-rose-200 font-bold'
                                      : 'text-slate-800 hover:bg-slate-100 bg-white'
                                  }`}
                                >
                                  <span>🌍 Global Tiers Only</span>
                                </button>

                                {filteredReferralsGrid.map(r => (
                                  <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => {
                                      setPerfLevelPartnerFilter(r.id);
                                      setActiveTiersPartnerSearch('');
                                      setActiveTiersPartnerOpen(false);
                                    }}
                                    className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                      perfLevelPartnerFilter === r.id
                                        ? 'bg-rose-50 text-rose-900 border border-rose-200 font-bold'
                                        : 'text-slate-800 hover:bg-slate-100 bg-white'
                                    }`}
                                  >
                                    <span className="truncate mr-2 font-medium">{r.name}</span>
                                    <span className="text-[10px] text-gray-500 font-mono shrink-0">({r.referralId || r.id})</span>
                                  </button>
                                ))}

                                {filteredReferralsGrid.length === 0 && (
                                  <div className="text-center py-3 text-[11px] text-gray-400 italic">No matching partners found</div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Sub-section 1: Period-Based Performance levels */}
                    <div className="space-y-3">
                      <h4 className="text-[11px] font-black uppercase font-sans text-amber-900 tracking-wider flex items-center gap-1.5">
                        <span>📅 Period-Based Performance levels</span>
                        <span className="text-[9px] bg-amber-50 border border-amber-200 text-amber-800 px-1.5 py-0.5 rounded-full font-mono">
                          {filteredLevelsForPeriod.length} active
                        </span>
                      </h4>

                      <div className="border border-[#e3d3be]/70 rounded-xl overflow-hidden shadow-inner font-sans">
                        <table className="w-full text-left text-xs text-[#2b251a]">
                          <thead className="bg-[#FAF7F2] font-mono text-[9px] uppercase tracking-wider text-[#6b5d49] font-black border-b border-[#e3d3be]/70">
                            <tr>
                              <th className="p-3">Level Name</th>
                              <th className="p-3 text-right">Target (Cash Threshold)</th>
                              <th className="p-3 text-center">Bonus %</th>
                              <th className="p-3 text-center">Period</th>
                              <th className="p-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 bg-white text-[11px]">
                            {filteredLevelsForPeriod.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="p-8 text-center text-gray-400 font-mono text-[10px] italic bg-[#faf7f2]/50">
                                  No active period-based tiers match the filter criteria.
                                </td>
                              </tr>
                            ) : (
                              filteredLevelsForPeriod.map(lvl => (
                                <tr key={lvl.id} className="hover:bg-gray-50/55 transition-all">
                                  <td className="p-3 font-bold text-left">
                                    <div className="flex items-center gap-1.5">
                                      <span className={`w-1.5 h-1.5 rounded-full ${lvl.activeFlag === 'Active' ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                                      <span className="font-extrabold text-[#2b251a]Html">{lvl.levelName}</span>
                                    </div>
                                    {lvl.partnerId ? (
                                      <div className="mt-1">
                                        <span className="bg-amber-100/40 text-amber-900 border border-amber-200/50 rounded text-[9px] px-1.5 py-0.5 font-bold font-mono">
                                          👤 {referrals.find(r => r.id === lvl.partnerId)?.name || 'Custom Partner'} Only
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="mt-1">
                                        <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/50 rounded text-[9px] px-1.5 py-0.5 font-bold font-mono">
                                          🌍 Global (All Partners)
                                        </span>
                                      </div>
                                    )}
                                  </td>
                                  <td className="p-3 text-right font-mono text-gray-600 font-bold">
                                    ₹{(lvl.targetAmount ?? 0).toLocaleString()}
                                  </td>
                                  <td className="p-3 text-center font-mono text-teal-800 font-bold">+{lvl.additionalCommissionPercent}%</td>
                                  <td className="p-3 text-center text-gray-500 font-mono font-bold">{lvl.periodType}</td>
                                  <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPerfSubTab('configure');
                                        setEditingLvlId(lvl.id);
                                        setEditLvlName(lvl.levelName);
                                        setEditLvlTarget(lvl.targetAmount);
                                        setEditLvlPercent(lvl.additionalCommissionPercent);
                                        setEditLvlPeriod(lvl.periodType);
                                        setEditLvlActive(lvl.activeFlag);
                                        setEditLvlTargetType(lvl.targetType || 'Period');
                                        const normalized: { [productId: string]: { targetAmount: number; bonusPercent: number } } = {};
                                        if (lvl.productTargets) {
                                          Object.entries(lvl.productTargets).forEach(([prodId, val]) => {
                                            if (typeof val === 'object' && val !== null) {
                                              normalized[prodId] = val as any;
                                            } else if (typeof val === 'number') {
                                              normalized[prodId] = { targetAmount: val, bonusPercent: lvl.additionalCommissionPercent };
                                            }
                                          });
                                        }
                                        setEditLvlProductTargets(normalized);
                                        setEditLvlPartnerId(lvl.partnerId || 'All');
                                        setIsAddingLvl(false);
                                      }}
                                      className="p-1 px-2 bg-amber-50 hover:bg-amber-100 rounded border border-amber-200 text-amber-800 transition-all cursor-pointer text-[10px] font-bold"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPerfLvlIdToDelete(lvl.id);
                                        setPerfLvlNameToDelete(lvl.levelName);
                                        setShowDeletePerfLvlConfirm(true);
                                      }}
                                      className="p-1 px-2 bg-rose-50 hover:bg-rose-100 rounded border border-rose-200 text-rose-800 transition-all cursor-pointer text-[10px] font-bold"
                                    >
                                      Delete
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Sub-section 2: Product-Based Tiers Grid */}
                    <div className="space-y-3 pt-5 border-t border-dashed border-[#e3d3be]/50">
                      <h4 className="text-[11px] font-black uppercase font-sans text-rose-900 tracking-wider flex items-center gap-1.5">
                        <span>📦 Product-Specific Sales Targets</span>
                        <span className="text-[9px] bg-rose-50 border border-rose-200 text-rose-800 px-1.5 py-0.5 rounded-full font-mono">
                          {filteredLevelsForProduct.length} active
                        </span>
                      </h4>

                      <div className="border border-[#e3d3be]/70 rounded-xl overflow-hidden shadow-inner font-sans">
                        <table className="w-full text-left text-xs text-[#2b251a]">
                          <thead className="bg-[#FAF7F2] font-mono text-[9px] uppercase tracking-wider text-[#6b5d49] font-black border-b border-[#e3d3be]/70">
                            <tr>
                              <th className="p-3 w-1/4">Level Name</th>
                              <th className="p-3 w-2/5">Minimum Required Sales (₹) Per Product</th>
                              <th className="p-3 text-center">Bonus %</th>
                              <th className="p-3 text-center">Period</th>
                              <th className="p-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 bg-white text-[11px] align-top">
                            {filteredLevelsForProduct.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="p-8 text-center text-gray-400 font-mono text-[10px] italic bg-[#faf7f2]/50">
                                  No active product-specific tiers match the filter criteria.
                                </td>
                              </tr>
                            ) : (
                              filteredLevelsForProduct.map(lvl => (
                                <tr key={lvl.id} className="hover:bg-gray-50/55 transition-all">
                                  <td className="p-3 font-bold text-left">
                                    <div className="flex items-center gap-1.5">
                                      <span className={`w-1.5 h-1.5 rounded-full ${lvl.activeFlag === 'Active' ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                                      <span className="font-extrabold text-[#2b251a] font-sans">{lvl.levelName}</span>
                                    </div>
                                    {lvl.partnerId ? (
                                      <div className="mt-1">
                                        <span className="bg-amber-100/40 text-amber-900 border border-amber-200/50 rounded text-[9px] px-1.5 py-0.5 font-bold font-mono">
                                          👤 {referrals.find(r => r.id === lvl.partnerId)?.name || 'Custom Partner'} Only
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="mt-1">
                                        <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/50 rounded text-[9px] px-1.5 py-0.5 font-bold font-mono">
                                          🌍 Global (All Partners)
                                        </span>
                                      </div>
                                    )}
                                  </td>
                                  <td className="p-3">
                                    {lvl.productTargets && Object.keys(lvl.productTargets).length > 0 ? (
                                      <div className="grid grid-cols-1 gap-1 max-h-36 overflow-y-auto">
                                        {Object.entries(lvl.productTargets).map(([prodId, val]) => {
                                          if (!val) return null;
                                          const isObj = typeof val === 'object' && val !== null;
                                          const targetAmt = isObj ? (val as any).targetAmount : (val as number);
                                          const bonusPct = isObj ? (val as any).bonusPercent : lvl.additionalCommissionPercent;
                                          const prodName = prodId === 'prod-sim' ? 'Simulation Unit' : (products.find(p => p.id === prodId)?.name || prodId);
                                          return (
                                            <div key={prodId} className="flex items-center justify-between text-[11px] py-1 font-mono bg-amber-50/15 px-2 rounded border border-amber-100/30">
                                              <span className="text-gray-600 truncate pr-3">{prodName}</span>
                                              <span className="font-extrabold text-[#2b251a] shrink-0">
                                                ₹{(Number(targetAmt) || 0).toLocaleString()} <span className="text-emerald-700 font-bold">(+{bonusPct}%)</span>
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <span className="text-gray-450 italic text-[10px]">No specific products configured</span>
                                    )}
                                  </td>
                                  <td className="p-3 text-center font-mono text-teal-800 font-bold">+{lvl.additionalCommissionPercent}%</td>
                                  <td className="p-3 text-center text-gray-500 font-mono font-bold">{lvl.periodType}</td>
                                  <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPerfSubTab('configure');
                                        setEditingLvlId(lvl.id);
                                        setEditLvlName(lvl.levelName);
                                        setEditLvlTarget(lvl.targetAmount);
                                        setEditLvlPercent(lvl.additionalCommissionPercent);
                                        setEditLvlPeriod(lvl.periodType);
                                        setEditLvlActive(lvl.activeFlag);
                                        setEditLvlTargetType(lvl.targetType || 'Period');
                                        const normalized: { [productId: string]: { targetAmount: number; bonusPercent: number } } = {};
                                        if (lvl.productTargets) {
                                          Object.entries(lvl.productTargets).forEach(([prodId, val]) => {
                                            if (typeof val === 'object' && val !== null) {
                                              normalized[prodId] = val as any;
                                            } else if (typeof val === 'number') {
                                              normalized[prodId] = { targetAmount: val, bonusPercent: lvl.additionalCommissionPercent };
                                            }
                                          });
                                        }
                                        setEditLvlProductTargets(normalized);
                                        setEditLvlPartnerId(lvl.partnerId || 'All');
                                        setIsAddingLvl(false);
                                      }}
                                      className="p-1 px-2 bg-amber-50 hover:bg-amber-100 rounded border border-amber-200 text-amber-800 transition-all cursor-pointer text-[10px] font-bold"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPerfLvlIdToDelete(lvl.id);
                                        setPerfLvlNameToDelete(lvl.levelName);
                                        setShowDeletePerfLvlConfirm(true);
                                      }}
                                      className="p-1 px-2 bg-rose-50 hover:bg-rose-100 rounded border border-rose-200 text-rose-800 transition-all cursor-pointer text-[10px] font-bold"
                                    >
                                      Delete
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
            ) : (
              /* PARTNER ACHIEVEMENTS DETAILS AND PROGRESS METER: Now full-width for spacious elegant metering */
          <div className="w-full space-y-6 animate-fadeIn">
              <div className="bg-white border border-[#e3d3be] rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#e3d3be]/40 pb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-rose-600 animate-pulse" />
                    <div>
                      <h3 className="font-sans font-black text-sm text-[#2b251a]">Partner Achievement Progress Status</h3>
                      <p className="text-[10px] text-gray-500 font-mono">Real-time target progress tracker and verified bonus eligibility</p>
                    </div>
                  </div>
                </div>

                {/* Main Selection/Calibration block */}
                <div className="bg-rose-50/40 p-4 rounded-xl border border-rose-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 flex-1 relative">
                    <label className="block text-[10px] font-black uppercase text-rose-950 font-mono tracking-wide">
                      🎯 Select Referral Partner to Set / Calculate Performance Incentive
                    </label>
                    <div className="relative w-full">
                      {/* Click outside overlay to close */}
                      {progressPartnerOpen && (
                        <div 
                          className="fixed inset-0 z-35 cursor-default" 
                          onClick={() => {
                            setProgressPartnerOpen(false);
                            setProgressPartnerSearch('');
                          }} 
                        />
                      )}

                      {/* Trigger Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setProgressPartnerOpen(!progressPartnerOpen);
                        }}
                        className="w-full flex items-center justify-between px-3.5 py-2 border border-[#e3d3be] bg-white rounded-xl text-xs font-black text-[#2b251a] focus:outline-none focus:ring-1 focus:ring-rose-500 text-left cursor-pointer shadow-3xs"
                      >
                        <span className="truncate">
                          {selectedPerfPartnerId === 'All' ? '✨ All Partners (Calculate & Show List)' :
                           (() => {
                             const matched = referrals.find(r => r.id === selectedPerfPartnerId);
                             return matched ? `👤 ${matched.name} (${matched.referralId || matched.id})` : selectedPerfPartnerId;
                           })()
                          }
                        </span>
                        <ChevronDown className="w-4 h-4 ml-2 text-slate-450 shrink-0" />
                      </button>

                      {/* Dropdown Menu */}
                      {progressPartnerOpen && (
                        <div className="absolute z-40 left-0 right-0 mt-1 max-h-64 overflow-y-auto bg-white border border-[#e3d3be] rounded-xl shadow-xl p-2.5 space-y-2 text-left">
                          <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                            <input
                              type="text"
                              placeholder="Search partner by name/code..."
                              value={progressPartnerSearch}
                              onChange={(e) => setProgressPartnerSearch(e.target.value)}
                              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-rose-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-rose-400 bg-slate-50 font-semibold"
                              onClick={(e) => e.stopPropagation()}
                              autoFocus
                            />
                          </div>

                          <div className="max-h-48 overflow-y-auto space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPerfPartnerId('All');
                                setProgressPartnerSearch('');
                                setProgressPartnerOpen(false);
                                setTimeout(() => recalculatePartnerPerformances(), 50);
                              }}
                              className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                selectedPerfPartnerId === 'All'
                                  ? 'bg-rose-50 text-rose-900 border border-rose-200 font-bold'
                                  : 'text-slate-800 hover:bg-slate-100 bg-white'
                              }`}
                            >
                              <span>✨ All Partners (Calculate & Show List)</span>
                            </button>

                            {(() => {
                              const filtered = referrals.filter(r => {
                                const s = progressPartnerSearch.toLowerCase().trim();
                                if (!s) return true;
                                return (r.name || '').toLowerCase().includes(s) || 
                                       (r.referralId || '').toLowerCase().includes(s) ||
                                       (r.mobileNumber || '').includes(s);
                              });

                              if (filtered.length === 0) {
                                return <div className="text-center py-3 text-[11px] text-gray-400 italic">No matching partners found</div>;
                              }

                              return filtered.map(r => (
                                <button
                                  key={r.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedPerfPartnerId(r.id);
                                    setProgressPartnerSearch('');
                                    setProgressPartnerOpen(false);
                                    setTimeout(() => recalculatePartnerPerformances(), 50);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 text-xs rounded-lg transition-colors flex items-center justify-between ${
                                    selectedPerfPartnerId === r.id
                                      ? 'bg-rose-50 text-rose-900 border border-rose-200 font-bold'
                                      : 'text-slate-800 hover:bg-slate-100 bg-white'
                                  }`}
                                >
                                  <span className="truncate mr-2 font-medium">{r.name}</span>
                                  <span className="text-[10px] text-gray-500 font-mono shrink-0">({r.referralId || r.id})</span>
                                </button>
                              ));
                            })()}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-4 md:pt-0 self-end md:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        recalculatePartnerPerformances();
                        addCustomAuditLog('PERFORMANCE_RECALCULATED', 'Recalculated sales metrics and bonuses manually from dashboard.');
                        alert('Sales achievements and performance bonus percentages updated successfully!');
                      }}
                      className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white font-black rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-all shadow-md active:scale-95"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Calculate Performance Incentive</span>
                    </button>
                  </div>
                </div>

                {/* Period Filter */}
                <div className="flex justify-end pt-1">
                  <div className="w-full md:w-56">
                    <select
                      value={perfPeriodFilter}
                      onChange={(e: any) => setPerfPeriodFilter(e.target.value)}
                      className="w-full bg-[#fcfbf9] border border-[#e3d3be] px-3 py-2 rounded-xl text-xs font-black text-[#2b251a] focus:outline-none cursor-pointer shadow-3xs"
                    >
                      <option value="All">All Intervals (Monthly / Quarterly / Yearly)</option>
                      <option value="Monthly">Monthly Cycle</option>
                      <option value="Quarterly">Quarterly Cycle</option>
                      <option value="Yearly">Yearly Cycle</option>
                    </select>
                  </div>
                </div>

                {/* Grid list or detailed rows of partner performance */}
                <div className="space-y-4">
                  {referrals
                    .filter(partner => {
                      if (selectedPerfPartnerId !== 'All' && partner.id !== selectedPerfPartnerId) {
                        return false;
                      }
                      return true;
                    })
                    .map(partner => {
                    // Match partnerPerformances for this partner
                    const matchedPerfList = partnerPerformances.filter(p => p.partnerId === partner.id);

                    return (
                      <div key={partner.id} className="border border-[#e3d3be]/60 p-5 rounded-2xl bg-white/70 shadow-sm hover:border-rose-400/40 hover:bg-white transition-all space-y-4">
                        <div className="flex items-center justify-between gap-2.5">
                          <div>
                            <h4 className="text-sm font-black text-[#2b251a] font-sans">{partner.name}</h4>
                            <p className="text-[10px] text-gray-500 font-mono">Sponsor code: {partner.referralId} | {partner.mobileNumber}</p>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            {matchedPerfList.some(p => p.additionalCommissionPercent > 0) ? (
                              <span className="text-[10px] font-black font-mono border border-rose-200 bg-rose-50 text-rose-800 px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
                                <Award className="w-3.5 h-3.5" />
                                Achieved
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono border border-gray-100 bg-gray-50 text-gray-500 px-2 py-0.5 rounded-full">
                                Standard Level
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Cycles status progress blocks */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {['Monthly', 'Quarterly', 'Yearly']
                            .filter(period => perfPeriodFilter === 'All' || perfPeriodFilter === period)
                            .map(period => {
                              // Find existing calculation tracker
                              const track = matchedPerfList.find(p => p.id === `perf-track-${partner.id}-${period}`);
                              const currentSales = track ? track.totalSales : 0;
                              
                              // Find all level configurations matching this period
                              const levelsForPeriod = performanceLevels
                                .filter(l => l.periodType === period && l.activeFlag === 'Active' && (!l.partnerId || l.partnerId === partner.id))
                                .sort((a, b) => a.targetAmount - b.targetAmount);

                              const currentLevelSetup = track && track.performanceLevelId !== 'None'
                                ? performanceLevels.find(l => l.id === track.performanceLevelId)
                                : null;

                              // Next target logic
                              const nextLevelSetup = levelsForPeriod.find(l => l.targetAmount > currentSales);
                              const targetAmount = nextLevelSetup ? nextLevelSetup.targetAmount : 0;
                              const progressPercent = targetAmount > 0 
                                ? Math.min(100, Math.round((currentSales / targetAmount) * 100)) 
                                : 100;

                              // Filter orders for this partner in the dates of period
                              const getPeriodDatesHelper = (pType: string) => {
                                const now = new Date();
                                let startD = new Date();
                                let endD = new Date();
                                if (pType === 'Yearly') {
                                  startD = new Date(now.getFullYear(), 0, 1);
                                  endD = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
                                } else if (pType === 'Quarterly') {
                                  const currentQuarter = Math.floor(now.getMonth() / 3);
                                  startD = new Date(now.getFullYear(), currentQuarter * 3, 1);
                                  endD = new Date(now.getFullYear(), (currentQuarter + 1) * 3, 0, 23, 59, 59, 999);
                                } else {
                                  startD = new Date(now.getFullYear(), now.getMonth(), 1);
                                  endD = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
                                }
                                return {
                                  startStr: startD.toISOString().split('T')[0],
                                  endStr: endD.toISOString().split('T')[0]
                                };
                              };

                              const { startStr, endStr } = getPeriodDatesHelper(period);

                              const partnerOrdersInPeriod = salesOrders.filter(o => {
                                let sponsorId: string | undefined = undefined;
                                if (o.referralCode) {
                                  const found = referrals.find(r => r.referralId === o.referralCode || r.id === o.referralCode);
                                  if (found) sponsorId = found.id;
                                }
                                if (!sponsorId && o.customerId) {
                                  const customerObj = customers.find(c => c.id === o.customerId);
                                  if (customerObj) {
                                    if (customerObj.referralCode) {
                                      const found = referrals.find(r => r.referralId === customerObj.referralCode || r.id === customerObj.referralCode);
                                      if (found) sponsorId = found.id;
                                    } else if (customerObj.partnerName) {
                                      const found = referrals.find(r => (r.name || '').toLowerCase() === (customerObj.partnerName || '').toLowerCase());
                                      if (found) sponsorId = found.id;
                                    }
                                  }
                                }
                                if (sponsorId !== partner.id) return false;

                                const orderDateStr = o.createdAt.split('T')[0];
                                return orderDateStr >= startStr && orderDateStr <= endStr;
                              });

                              // Summarize quantities sold
                              const productQuantities: { [productId: string]: number } = {};
                              partnerOrdersInPeriod.forEach(o => {
                                (o.products || []).forEach(p => {
                                  productQuantities[p.productId] = (productQuantities[p.productId] || 0) + p.quantity;
                                });
                              });

                              const productLevelsForPeriod = performanceLevels
                                .filter(l => l.periodType === period && l.activeFlag === 'Active' && l.targetType === 'Product' && (!l.partnerId || l.partnerId === partner.id));

                              return (
                                <div key={period} className="bg-[#FAF7F5]/50 border border-[#e3d3be]/40 p-3.5 rounded-xl flex flex-col justify-between space-y-2 text-left">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[9px] font-black uppercase text-gray-400 font-mono tracking-wider">{period}</span>
                                    {currentLevelSetup && (
                                      <span className="text-[9px] font-black px-1.5 py-0.5 bg-rose-50 border border-rose-200 text-rose-800 rounded uppercase font-mono">
                                        {currentLevelSetup.levelName} (+{currentLevelSetup.additionalCommissionPercent}%)
                                      </span>
                                    )}
                                  </div>

                                  <div>
                                    <p className="text-[9px] text-gray-400 font-mono">Sales Volume</p>
                                    <p className="text-base font-black text-rose-900 font-mono font-bold">₹{(currentSales ?? 0).toLocaleString()}</p>
                                  </div>

                                  {nextLevelSetup ? (
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between text-[9px] text-gray-500 font-mono">
                                        <span className="truncate">Next: {nextLevelSetup.levelName}</span>
                                        <span>{progressPercent}%</span>
                                      </div>
                                      <div className="w-full bg-gray-100 h-1 rounded-full overflow-hidden">
                                        <div 
                                          style={{ width: `${progressPercent}%` }}
                                          className="bg-rose-600 h-full rounded-full transition-all duration-500"
                                        />
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="text-[9px] text-emerald-600 font-black font-mono">✓ Max Level Confirmed!</p>
                                  )}

                                  {/* If there are any product-specific target levels */}
                                  {productLevelsForPeriod.length > 0 && (
                                    <div className="mt-2.5 pt-2 border-t border-[#e3d3be]/40 space-y-2">
                                      <p className="text-[9px] font-black uppercase text-rose-950 font-mono tracking-wide">📦 Product Targets:</p>
                                      {productLevelsForPeriod.map(lvl => {
                                        let achievedCount = 0;
                                        const targetsList = Object.entries(lvl.productTargets || {}).map(([pId, val]) => {
                                          const isObject = typeof val === 'object' && val !== null;
                                          const targetAmount = isObject ? (val as any).targetAmount : (val as number || 0);
                                          const bonusPercent = isObject ? (val as any).bonusPercent : lvl.additionalCommissionPercent;
                                          return { pId, targetAmount, bonusPercent };
                                        }).filter(t => t.targetAmount > 0);
                                        
                                        const totalRequired = targetsList.length;

                                        targetsList.forEach(({ pId, targetAmount }) => {
                                          const actualQty = productQuantities[pId] || 0;
                                          if (actualQty >= targetAmount) {
                                            achievedCount++;
                                          }
                                        });

                                        return (
                                          <div key={lvl.id} className="bg-white/80 p-2 border border-gray-100/50 rounded-lg space-y-1 shadow-2xs">
                                            <div className="flex items-center justify-between text-[8.5px]">
                                              <span className="font-extrabold text-[#2b251a] truncate">{lvl.levelName}</span>
                                              <span className="font-bold font-mono text-gray-500 shrink-0 pl-1 text-[8px]">
                                                {achievedCount}/{totalRequired}
                                              </span>
                                            </div>

                                            <div className="space-y-1 pl-0.5 pt-0.5">
                                              {targetsList.map(({ pId, targetAmount, bonusPercent }) => {
                                                const actualQty = productQuantities[pId] || 0;
                                                const achieved = actualQty >= targetAmount;
                                                const itemPercent = targetAmount > 0 ? Math.min(100, Math.round((actualQty / targetAmount) * 100)) : 100;
                                                const prodName = pId === 'prod-sim' ? 'Simulation Unit' : (products.find(p => p.id === pId)?.name || pId);

                                                return (
                                                  <div key={pId} className="text-[8px] leading-tight">
                                                    <div className="flex justify-between items-center text-gray-500 font-mono">
                                                      <span className="truncate pr-1">• {prodName} <span className="text-teal-700 font-bold">(+{bonusPercent}%)</span></span>
                                                      <span className={`font-bold shrink-0 ${achieved ? 'text-emerald-600' : 'text-rose-650'}`}>
                                                        {actualQty}/{targetAmount}
                                                      </span>
                                                    </div>
                                                    <div className="w-full bg-gray-105 h-0.5 rounded-full overflow-hidden mt-0.5">
                                                      <div 
                                                        style={{ width: `${itemPercent}%` }}
                                                        className={`h-full rounded-full transition-all duration-355 ${achieved ? 'bg-emerald-500' : 'bg-rose-400'}`}
                                                      />
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    );
                  })}

                  {referrals.length === 0 && (
                    <div className="text-center p-12 bg-gray-50/50 border border-dashed border-[#e3d3be] rounded-2xl text-gray-400">
                      <Award className="w-10 h-10 opacity-30 mx-auto mb-2" />
                      <p className="text-xs font-mono">No referral partners active in the system.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}</motion.div>
        )}
      </AnimatePresence>

      {/* Custom Save/Delete Confirmation Overlays */}
      <AnimatePresence>
          {saveConfirmOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
              onClick={() => setSaveConfirmOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-[#faf8f5] border border-[#e3d3be] rounded-2xl p-6 max-w-sm w-full shadow-2xl text-left space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-50 rounded-xl text-amber-700 border border-amber-150">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-sans font-black text-sm text-[#2b251a] uppercase tracking-wider">Confirm Commission Settings</h3>
                    <p className="text-[10px] text-gray-500 font-mono">Product & Partner Dynamic Lockout</p>
                  </div>
                </div>

                <div className="text-xs text-gray-700 space-y-1.5 leading-relaxed font-sans">
                  <p>Do you want to save this customized multinode commission percentage allocation rulesheet?</p>
                  <div className="bg-white p-2.5 border border-[#e3d3be]/60 rounded-xl text-[11px] font-semibold text-amber-900 font-mono space-y-1 mt-2">
                    <p>• Product: <span className="font-black text-[#2b251a]">{products.find(p => p.id === selectedProdId)?.name || selectedProdId}</span></p>
                    <p>• Partner: <span className="font-black text-[#2b251a] font-bold">{referrals.find(r => r.id === selectedCommissionPartnerId)?.name || selectedCommissionPartnerId}</span></p>
                    <p className="pt-1 border-t border-amber-50 mt-1">L1: {inputL1}% | L2: {inputL2}% | L3: {inputL3}% | L4: {inputL4}% | L5: {inputL5}%</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSaveConfirmOpen(false)}
                    className="w-full py-2 bg-white hover:bg-gray-50 border border-[#e3d3be] text-[#6b5d49] text-xs font-bold rounded-xl cursor-pointer transition-all"
                  >
                    No, Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmAndSaveProductCommission}
                    className="w-full py-2 bg-[#2b251a] hover:bg-black text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-sm"
                  >
                    Yes, Save Rule
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {saveDefaultConfirmOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
              onClick={() => setSaveDefaultConfirmOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-[#faf8f5] border border-[#e3d3be] rounded-2xl p-6 max-w-sm w-full shadow-2xl text-left space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-50 rounded-xl text-amber-700 border border-amber-150">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-sans font-black text-sm text-[#2b251a] uppercase tracking-wider">Confirm Default Rates</h3>
                    <p className="text-[10px] text-gray-500 font-mono">Standard Fallback Commission Matrix</p>
                  </div>
                </div>

                <div className="text-xs text-gray-700 space-y-1.5 leading-relaxed font-sans">
                  <p>Do you want to save these customized global fallback commission rates representing standard payout rules?</p>
                  <div className="bg-white p-3 border border-[#e3d3be]/60 rounded-xl text-[11px] font-semibold text-amber-900 font-mono space-y-1.5 mt-2">
                    <p>• L1 (Direct): <span className="font-black text-[#2b251a] font-bold">{defL1Input}%</span></p>
                    <p>• L2 (Level 2): <span className="font-black text-[#2b251a] font-bold">{defL2Input}%</span></p>
                    <p>• L3 (Level 3): <span className="font-black text-[#2b251a] font-bold">{defL3Input}%</span></p>
                    <p>• L4 (Level 4): <span className="font-black text-[#2b251a] font-bold">{defL4Input}%</span></p>
                    <p>• L5 (Level 5): <span className="font-black text-[#2b251a] font-bold">{defL5Input}%</span></p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSaveDefaultConfirmOpen(false)}
                    className="w-full py-2 bg-white hover:bg-gray-50 border border-[#e3d3be] text-[#6b5d49] text-xs font-bold rounded-xl cursor-pointer transition-all"
                  >
                    No, Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateDefaultFallbackRates([defL1Input, defL2Input, defL3Input, defL4Input, defL5Input]);
                      addCustomAuditLog('DEFAULT_COMMISSION_UPDATED', `Admin updated default fallback rates to L1: ${defL1Input}%, L2: ${defL2Input}%, L3: ${defL3Input}%, L4: ${defL4Input}%, L5: ${defL5Input}%`, 'success');
                      setSaveDefaultConfirmOpen(false);
                    }}
                    className="w-full py-2 bg-[#2b251a] hover:bg-black text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-sm"
                  >
                    Yes, Save Rates
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {deleteConfirmOpen && pendingDeleteRule && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
              onClick={() => {
                setDeleteConfirmOpen(false);
                setPendingDeleteRule(null);
              }}
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-[#faf8f5] border border-rose-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-left space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-rose-50 rounded-xl text-rose-700 border border-rose-100">
                    <Trash2 className="w-6 h-6 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="font-sans font-black text-sm text-[#2b251a] uppercase tracking-wider">Delete Commission Rule?</h3>
                    <p className="text-[10px] text-gray-500 font-mono">Irreversible Ledger Adjustment</p>
                  </div>
                </div>

                <div className="text-xs text-gray-700 space-y-1.5 leading-relaxed font-sans">
                  <p>Are you sure you want to permanently delete this custom dynamic level commission percentage rule allocation?</p>
                  <div className="bg-white p-2.5 border border-rose-100/60 rounded-xl text-[11px] font-semibold text-rose-900 font-mono space-y-1 mt-2">
                    <p>• Product: <span className="font-black text-[#2b251a]">{products.find(p => p.id === pendingDeleteRule.productId)?.name || pendingDeleteRule.productId}</span></p>
                    <p>• Partner: <span className="font-black text-[#2b251a] font-bold">{referrals.find(r => r.id === pendingDeleteRule.partnerId)?.name || pendingDeleteRule.partnerId}</span></p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmOpen(false);
                      setPendingDeleteRule(null);
                    }}
                    className="w-full py-2 bg-white hover:bg-gray-50 border border-rose-200 text-gray-500 text-xs font-bold rounded-xl cursor-pointer transition-all"
                  >
                    No, Cancel
                  </button>
                  <button
                    type="button"
                    onClick={executeDeleteProductCommission}
                    className="w-full py-2 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-sm"
                  >
                    Yes, Delete Rule
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {showDeletePerfLvlConfirm && perfLvlIdToDelete && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
              onClick={() => {
                setShowDeletePerfLvlConfirm(false);
                setPerfLvlIdToDelete(null);
                setPerfLvlNameToDelete('');
              }}
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-white border border-[#bef264] rounded-2xl p-6 max-w-md w-full shadow-2xl text-left space-y-4 shadow-rose-950/20"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-rose-50 rounded-xl text-rose-700 border border-rose-200">
                    <Trash2 className="w-6 h-6 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="font-sans font-black text-sm text-slate-900 uppercase tracking-wider">
                      Delete Performance Level?
                    </h3>
                    <p className="text-[10px] text-slate-500 font-mono">This action cannot be undone</p>
                  </div>
                </div>

                <div className="text-xs text-slate-700 space-y-3 leading-relaxed font-sans">
                  <p className="font-medium">
                    Are you sure you want to permanently delete the active performance level <strong className="text-rose-700 font-extrabold font-mono">"{perfLvlNameToDelete}"</strong>?
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Partners currently assigned to this tier will be re-evaluated and their bonus incentive commissions dynamically adjusted to matching tier baselines immediately.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeletePerfLvlConfirm(false);
                      setPerfLvlIdToDelete(null);
                      setPerfLvlNameToDelete('');
                    }}
                    className="w-full py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 text-xs font-bold rounded-xl cursor-pointer transition-all text-center"
                  >
                    No, Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deletePerformanceLevel(perfLvlIdToDelete);
                      setTimeout(() => recalculatePartnerPerformances(), 100);
                      setSuccessToastMsg(`✨ Level "${perfLvlNameToDelete}" deleted successfully!`);
                      setTimeout(() => setSuccessToastMsg(null), 3000);
                      
                      setShowDeletePerfLvlConfirm(false);
                      setPerfLvlIdToDelete(null);
                      setPerfLvlNameToDelete('');
                    }}
                    className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-sm text-center font-sans"
                  >
                    Yes, Delete Level
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {showSaveLvlConfirm && pendingLvlData && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
              onClick={() => {
                setShowSaveLvlConfirm(false);
                setPendingLvlData(null);
                setPendingLvlType(null);
              }}
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-[#faf8f5] border border-[#e3d3be] rounded-2xl p-6 max-w-md w-full shadow-2xl text-left space-y-4 shadow-rose-950/20"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-rose-50 rounded-xl text-rose-700 border border-rose-100">
                    <HelpCircle className="w-6 h-6 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="font-sans font-black text-sm text-[#2b251a] uppercase tracking-wider">
                      {pendingLvlType === 'create' ? 'Save New Performance Level?' : 'Save Level Settings?'}
                    </h3>
                    <p className="text-[10px] text-gray-500 font-mono">Verify target parameters before saving</p>
                  </div>
                </div>

                <div className="text-xs text-gray-700 space-y-3 leading-relaxed font-sans">
                  <p className="font-medium">Are you sure you want to save this performance level configuration?</p>
                  
                  <div className="bg-white p-3 border border-[#e3d3be]/60 rounded-xl text-[11px] font-mono space-y-1.5 text-gray-800">
                    <p className="flex justify-between border-b border-gray-100 pb-1">
                      <span>• Name:</span>
                      <span className="font-bold text-[#2b251a]">{pendingLvlData.levelName}</span>
                    </p>
                    <p className="flex justify-between border-b border-gray-100 pb-1">
                      <span>• Partner:</span>
                      <span className="font-bold text-[#2b251a]">
                        {pendingLvlData.partnerId 
                          ? referrals.find(r => r.id === pendingLvlData.partnerId)?.name || 'Custom Partner'
                          : '✨ Global (All Partners)'}
                      </span>
                    </p>
                    <p className="flex justify-between border-b border-gray-100 pb-1">
                      <span>• Target Type:</span>
                      <span className="font-bold text-[#2b251a]">{pendingLvlData.targetType} Based</span>
                    </p>
                    {pendingLvlData.targetType === 'Period' ? (
                      <p className="flex justify-between border-b border-gray-100 pb-1">
                        <span>• Target Sales:</span>
                        <span className="font-bold text-rose-800">₹{(pendingLvlData.targetAmount ?? 0).toLocaleString()}</span>
                      </p>
                    ) : (
                      <div className="border-b border-gray-100 pb-1 py-0.5">
                        <span className="block mb-1">• Target Product Value (Sales):</span>
                        <div className="pl-3 space-y-0.5 text-[10px] text-gray-600 font-sans">
                          {Object.entries(pendingLvlData.productTargets || {}).map(([pId, qty]: any) => {
                            const p = products.find(prod => prod.id === pId);
                            return (
                              <div key={pId} className="flex justify-between">
                                <span className="truncate max-w-[150px]">{p ? p.name : pId === 'prod-sim' ? 'Simulation Unit' : pId}:</span>
                                <span className="font-bold font-mono">
                                  {Number(qty) >= 500 ? `₹${(Number(qty) || 0).toLocaleString()}` : `${qty} units`}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <p className="flex justify-between">
                      <span>• Bonus %:</span>
                      <span className="font-bold text-emerald-700">+{pendingLvlData.additionalCommissionPercent}%</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSaveLvlConfirm(false);
                      setPendingLvlData(null);
                      setPendingLvlType(null);
                    }}
                    className="w-full py-2 bg-white hover:bg-gray-50 border border-[#e3d3be] text-gray-500 text-xs font-bold rounded-xl cursor-pointer transition-all text-center"
                  >
                    No, Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (pendingLvlType === 'create') {
                        addPerformanceLevel(pendingLvlData);
                        setSuccessToastMsg('✨ Performance level added successfully!');
                        // Auto-filter Active Performance Tiers grid to view only added partner's levels
                        const filterVal = pendingLvlData.partnerId || 'GlobalOnly';
                        setPerfLevelPartnerFilter(filterVal);
                        setActiveTiersPartnerSearch(''); // clear grid partner search keyword to guarantee display

                        // Reset forms
                        setNewLvlName('Bronze');
                        setNewLvlTarget(50000);
                        setNewLvlPercent(2);
                        setNewLvlPeriod('Monthly');
                        setNewLvlTargetType('Period');
                        setNewLvlProductTargets({});
                        setNewLvlPartnerId('All');
                        setNewLvlPartnerSearch('');
                      } else if (pendingLvlType === 'edit' && pendingLvlData.id) {
                        updatePerformanceLevel(pendingLvlData.id, {
                          levelName: pendingLvlData.levelName,
                          targetAmount: pendingLvlData.targetAmount,
                          additionalCommissionPercent: pendingLvlData.additionalCommissionPercent,
                          periodType: pendingLvlData.periodType,
                          activeFlag: pendingLvlData.activeFlag,
                          targetType: pendingLvlData.targetType,
                          productTargets: pendingLvlData.productTargets,
                          partnerId: pendingLvlData.partnerId
                        });
                        setSuccessToastMsg('✨ Performance level rules updated successfully!');
                        setEditingLvlId(null);
                        setEditLvlPartnerId('All');
                      }
                      
                      setShowSaveLvlConfirm(false);
                      setPendingLvlData(null);
                      setPendingLvlType(null);
                      setTimeout(() => recalculatePartnerPerformances(), 100);
                      
                      // Auto dismiss success toast after 3 seconds
                      setTimeout(() => {
                        setSuccessToastMsg(null);
                      }, 3000);
                    }}
                    className="w-full py-2 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-sm text-center"
                  >
                    Yes, Save Level
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {showConfirmModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => {
                setShowConfirmModal(false);
                setConfirmTargetPartnerId(null);
                setConfirmTargetField(null);
                setConfirmTargetVal('');
              }}
            >
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="bg-[#faf8f5] border border-[#e3d3be] rounded-2xl p-6 max-w-md w-full shadow-2xl text-left space-y-4 shadow-rose-950/20"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-50 rounded-xl text-amber-700 border border-amber-100">
                    <Lock className="w-6 h-6 text-amber-600" />
                  </div>
                  <div>
                    <h3 className="font-sans font-black text-sm text-[#2b251a] uppercase tracking-wider">
                      Confirm Security Update?
                    </h3>
                    <p className="text-[10px] text-gray-500 font-mono">Verify access credentials changes</p>
                  </div>
                </div>

                <div className="text-xs text-gray-700 space-y-3 leading-relaxed font-sans">
                  <p className="font-medium">
                    Are you sure you want to update the <span className="font-bold capitalize text-teal-800">{confirmTargetField}</span> for{' '}
                    <span className="font-bold text-[#2b251a]">
                      {referrals.find(p => p.id === confirmTargetPartnerId)?.name || 'Unknown Partner'}
                    </span>?
                  </p>
                  
                  <div className="bg-white p-3 border border-[#e3d3be]/60 rounded-xl text-[11px] font-mono space-y-1.5 text-gray-800">
                    <p className="flex justify-between border-b border-gray-100 pb-1">
                      <span>• Target Field:</span>
                      <span className="font-bold uppercase text-gray-600">{confirmTargetField}</span>
                    </p>
                    <p className="flex justify-between">
                      <span>• New Value:</span>
                      <span className="font-bold text-teal-800 break-all">{confirmTargetVal}</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 font-mono text-xs uppercase font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setShowConfirmModal(false);
                      setConfirmTargetPartnerId(null);
                      setConfirmTargetField(null);
                      setConfirmTargetVal('');
                    }}
                    className="w-full py-2 border border-[#e3d3be] hover:bg-gray-50 text-gray-700 text-xs font-bold rounded-xl cursor-pointer transition-all text-center"
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmTargetPartnerId && confirmTargetField) {
                        updateReferral(confirmTargetPartnerId, {
                          [confirmTargetField]: confirmTargetVal.trim(),
                        }, true);
                        
                        // Add audit log for security update
                        addCustomAuditLog(
                          confirmTargetField === 'password' ? 'PASSWORD_RESET' : 'EMAIL_UPDATED',
                          `Updated partner ID ${confirmTargetPartnerId}'s ${confirmTargetField} to: ${confirmTargetVal}`,
                          'warning'
                        );

                        // Show success feedback
                        setSuccessToastMsg(`${confirmTargetField === 'password' ? 'Password' : 'Email'} updated successfully!`);
                        setTimeout(() => setSuccessToastMsg(null), 3000);
                      }
                      
                      // Reset states
                      setEditingPasswordPartnerId(null);
                      setEditingEmailPartnerId(null);
                      setShowConfirmModal(false);
                      setConfirmTargetPartnerId(null);
                      setConfirmTargetField(null);
                      setConfirmTargetVal('');
                    }}
                    className="w-full py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-sm text-center"
                  >
                    Yes, Update
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}

          {successToastMsg && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed bottom-5 right-5 z-50 bg-[#2b251a] text-white px-4 py-3 rounded-xl shadow-2xl border border-[#e3d3be]/20 flex items-center gap-2 max-w-sm"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="text-xs font-sans">
                <p className="font-bold">{successToastMsg}</p>
              </div>
              <button 
                onClick={() => setSuccessToastMsg(null)}
                className="ml-auto text-gray-400 hover:text-white font-mono text-xs font-black cursor-pointer px-1"
              >
                ×
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
  );
}
