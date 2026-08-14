import React, { useState } from 'react';
import { useCRM } from '../store';
import { Lead } from '../types';
import { INDIAN_STATES_AND_DISTRICTS, INDIAN_STATES_LIST } from '../data/indianStatesAndDistricts';
import { 
  Users, UserPlus, Filter, Phone, Mail, Award, ArrowUpRight, 
  Trash2, Edit, Check, Settings, Send, Calendar, Shuffle,
  Copy, ExternalLink, Package
} from 'lucide-react';

const isPhoneMatch = (phoneA?: string, phoneB?: string) => {
  if (!phoneA || !phoneB) return false;
  const cleanA = phoneA.replace(/\D/g, '').slice(-10);
  const cleanB = phoneB.replace(/\D/g, '').slice(-10);
  return cleanA.length === 10 && cleanA === cleanB;
};

export default function LeadManagementView() {
  const { 
    hasAccess, leads, addLead, updateLead, deleteLead, sendWhatsAppMessage, currentUser, referrals, products, addCustomer,
    productLevelCommissions, defaultFallbackRates
  } = useCRM();

  const rawCommissions = productLevelCommissions || [];
  const rawFallbackRates = defaultFallbackRates || [0, 0, 0, 0, 0];

  // Search and Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [scoreFilter, setScoreFilter] = useState<'all' | 'hot' | 'warm' | 'cold'>('all');
  const [pendingStatuses, setPendingStatuses] = useState<{[leadId: string]: Lead['status']}>({});

  // Input states for Add Lead form
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPincode, setNewPincode] = useState('');
  const [newSource, setNewSource] = useState('Amazon');
  const [newValue, setNewValue] = useState<number>(10000);
  const [newAssigned, setNewAssigned] = useState('Tony Stark');

  // Lead Intake Referral States
  const [newReferralPartner, setNewReferralPartner] = useState(() => {
    if (currentUser?.role === 'Referral Team') {
      return currentUser.name || '';
    }
    return '';
  });

  const [newReferralCode, setNewReferralCode] = useState(() => {
    if (currentUser?.role === 'Referral Team') {
      const partner = referrals.find(r => 
        (r.email && currentUser?.email && r.email.toLowerCase() === currentUser.email.toLowerCase()) || 
        (r.mobileNumber && currentUser?.mobileNumber && isPhoneMatch(r.mobileNumber, currentUser.mobileNumber)) ||
        (r.name && currentUser?.name && r.name.toLowerCase() === currentUser.name.toLowerCase())
      );
      return partner?.referralId || '';
    }
    return '';
  });

  // Automatically keep Referral Team partner and code synced
  React.useEffect(() => {
    if (currentUser?.role === 'Referral Team') {
      const partner = referrals.find(r => 
        (r.email && currentUser?.email && r.email.toLowerCase() === currentUser.email.toLowerCase()) || 
        (r.mobileNumber && currentUser?.mobileNumber && isPhoneMatch(r.mobileNumber, currentUser.mobileNumber)) ||
        (r.name && currentUser?.name && r.name.toLowerCase() === currentUser.name.toLowerCase())
      );
      setNewReferralPartner(currentUser.name || '');
      setNewReferralCode(partner?.referralId || '');
    }
  }, [currentUser, referrals]);

  // Selected Lead for details
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'leads' | 'products'>('leads');
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null);

  // Toast notifications / direct link triggers
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'amber' | 'error' } | null>(null);
  const [waLinkPhone, setWaLinkPhone] = useState<string>('');
  const [waLinkText, setWaLinkText] = useState<string>('');

  // Security Verification
  if (!hasAccess('Leads', 'read')) {
    return (
      <div className="bg-rose-950/40 border border-[#4c1d24]/60 rounded-2xl p-8 text-center text-rose-205" id="access-denied-leads">
        <h3 className="font-bold text-lg mb-2 text-white">Security Authorization Required</h3>
        <p className="text-sm opacity-90">Your active role profile does not grant access to the Leads Database. Please change your perspective above to Admins, Sales Reps, or Marketers to read leads.</p>
      </div>
    );
  }

  // Handle addition
  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAccess('Leads', 'create')) return;

    if (!newName || !newCompany || !newPhone) {
      setToastMessage({ text: 'Please fill out all mandatory fields.', type: 'error' });
      setTimeout(() => setToastMessage(null), 4000);
      return;
    }

    const cleanedPhone = newPhone.replace(/\D/g, '');
    if (cleanedPhone.length !== 10) {
      setToastMessage({ text: 'Validation Error: WhatsApp Mobile Phone is mandatory and must be exactly 10 digits.', type: 'error' });
      setTimeout(() => setToastMessage(null), 4000);
      return;
    }

    const isDuplicatePhone = leads.some(l => (l.phone || '').replace(/\D/g, '') === cleanedPhone);
    if (isDuplicatePhone) {
      setToastMessage({ text: 'Duplicate Lead: A lead with this WhatsApp mobile number is already registered in the system.', type: 'error' });
      setTimeout(() => setToastMessage(null), 4000);
      return;
    }

    // Dynamic initial lead score calculation based on budget, company size indicators, and source
    const calculatedScore = Math.min(
      Math.floor((newValue / 500) + (newSource === 'Amazon' || newSource === 'Flipkart' ? 25 : 15) + (Math.random() * 20)), 
      100
    );

    addLead({
      name: newName,
      company: newCompany,
      email: newEmail,
      phone: newPhone,
      status: 'New',
      score: calculatedScore,
      source: newSource,
      assignedTo: newAssigned,
      value: newValue,
      referralPartner: newReferralPartner,
      referralCode: newReferralCode,
      pincode: newPincode
    });

    // Reset fields
    setNewName('');
    setNewCompany('');
    setNewEmail('');
    setNewPhone('');
    setNewPincode('');
    setNewValue(10000);
    if (currentUser?.role !== 'Referral Team') {
      setNewReferralPartner('');
      setNewReferralCode('');
    }
    setIsAdding(false);
  };

  const isUserAuthorizedToUpdate = currentUser && (
    currentUser.role === 'Admin' ||
    currentUser.role === 'Sales' ||
    currentUser.role === 'Support'
  );

  const handleCommitStatus = async (leadId: string) => {
    const nextStatus = pendingStatuses[leadId];
    if (!nextStatus) return;

    if (!isUserAuthorizedToUpdate) {
      setToastMessage({ text: 'Unauthorized department login: update is disabled.', type: 'error' });
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    updateLead(leadId, { status: nextStatus });

    if (nextStatus === 'Qualified') {
      const lead = leads.find(item => item.id === leadId);
      if (lead) {
        let resolvedState = 'State/UT';
        let resolvedDistrict = 'District';

        const rawPincode = (lead.pincode || '').trim();
        if (rawPincode && rawPincode.length === 6) {
          // Attempt postal API fetch lookup
          try {
            const response = await fetch(`https://api.postalpincode.in/pincode/${rawPincode}`);
            if (response.ok) {
              const data = await response.json();
              if (Array.isArray(data) && data[0]?.Status === 'Success' && data[0]?.PostOffice?.length > 0) {
                const postOffice = data[0].PostOffice[0];
                const apiState = postOffice.State || '';
                const apiDistrict = postOffice.District || '';

                const matchedState = INDIAN_STATES_LIST.find(st => 
                  st.toLowerCase().replace(/[^a-z]/g, '') === apiState.toLowerCase().replace(/[^a-z]/g, '') ||
                  st.toLowerCase() === apiState.toLowerCase()
                );

                if (matchedState) {
                  resolvedState = matchedState;
                  const districtsList = INDIAN_STATES_AND_DISTRICTS[matchedState] || [];
                  const matchedDistrict = districtsList.find(dst => 
                    dst.toLowerCase().replace(/[^a-z]/g, '') === apiDistrict.toLowerCase().replace(/[^a-z]/g, '') ||
                    dst.toLowerCase() === apiDistrict.toLowerCase()
                  ) || districtsList[0];

                  if (matchedDistrict) {
                    resolvedDistrict = matchedDistrict;
                  }
                }
              }
            }
          } catch (error) {
            console.warn('Pincode fetch error during lead qualification:', error);
          }

          // Local fallback matching
          if (resolvedState === 'State/UT') {
            const firstDigit = rawPincode[0];
            let fallbackState = '';
            let fallbackDistrict = '';

            if (rawPincode === '110001') {
              fallbackState = 'Delhi';
              fallbackDistrict = 'New Delhi';
            } else if (rawPincode === '400001') {
              fallbackState = 'Maharashtra';
              fallbackDistrict = 'Mumbai';
            } else if (rawPincode === '682011') {
              fallbackState = 'Kerala';
              fallbackDistrict = 'Ernakulam';
            } else if (rawPincode === '600001') {
              fallbackState = 'Tamil Nadu';
              fallbackDistrict = 'Chennai';
            } else if (rawPincode === '560001') {
              fallbackState = 'Karnataka';
              fallbackDistrict = 'Bengaluru Urban';
            } else {
              if (firstDigit === '6') {
                fallbackState = 'Kerala';
                fallbackDistrict = 'Ernakulam';
              } else if (firstDigit === '5') {
                fallbackState = 'Karnataka';
                fallbackDistrict = 'Bengaluru Urban';
              } else if (firstDigit === '4') {
                fallbackState = 'Maharashtra';
                fallbackDistrict = 'Mumbai';
              } else if (firstDigit === '3') {
                fallbackState = 'Gujarat';
                fallbackDistrict = 'Ahmedabad';
              } else if (firstDigit === '2') {
                fallbackState = 'Uttar Pradesh';
                fallbackDistrict = 'Noida';
              } else if (firstDigit === '1') {
                fallbackState = 'Delhi';
                fallbackDistrict = 'New Delhi';
              } else if (firstDigit === '8') {
                fallbackState = 'Bihar';
                fallbackDistrict = 'Patna';
              } else if (firstDigit === '7') {
                fallbackState = 'West Bengal';
                fallbackDistrict = 'Kolkata';
              }
            }

            if (fallbackState) {
              const matchedState = INDIAN_STATES_LIST.find(st => st.toLowerCase() === fallbackState.toLowerCase());
              if (matchedState) {
                resolvedState = matchedState;
                const districtsList = INDIAN_STATES_AND_DISTRICTS[matchedState] || [];
                const matchedDistrict = districtsList.find(dst => dst.toLowerCase() === fallbackDistrict.toLowerCase()) || districtsList[0];
                if (matchedDistrict) {
                  resolvedDistrict = matchedDistrict;
                }
              }
            }
          }
        }

        addCustomer({
          name: lead.company || lead.name || 'Converted Customer',
          company: lead.company || 'Individual',
          email: lead.email || 'n/a',
          mobileNumber: lead.phone,
          address: lead.name, // Lead name holds the Address
          state: resolvedState,
          district: resolvedDistrict,
          pincode: lead.pincode || '000000',
          totalSpent: lead.value || 0,
          dealsClosed: 1,
          satisfactionScore: 5.0,
          lastOrderDate: new Date().toISOString().split('T')[0],
          tier: 'Silver',
          partnerName: lead.referralPartner || undefined,
          isFromLead: true,
          leadId: lead.id,
          referralCode: lead.referralCode || undefined
        });
        setToastMessage({ text: `Lead "${lead.company}" status committed to "Qualified" and successfully added to Customers and mapped location details!`, type: 'success' });
      }
    } else {
      setToastMessage({ text: `Lead status updated to ${nextStatus}!`, type: 'success' });
    }

    setPendingStatuses(prev => {
      const copy = { ...prev };
      delete copy[leadId];
      return copy;
    });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleUpdateStatus = (id: string, nextStatus: Lead['status']) => {
    updateLead(id, { status: nextStatus });
  };

  // Re-scoring lead dynamically
  const triggerManualRepScore = (id: string, originalScore: number) => {
    const updated = Math.min(originalScore + 10, 100);
    updateLead(id, { score: updated });
  };

  const handleSendWhatsAppPrompt = (lead: Lead) => {
    const defaultText = `Hello ${lead.name}, Natasha here from VioneX! I have customized a secure sales dashboard for the team at ${lead.company}. Are you tomorrow at 10 AM free for a brief 10 min setup sync?`;
    sendWhatsAppMessage(lead.phone, defaultText, lead.id, 'initial_lead_welcome');
    setWaLinkPhone(lead.phone);
    setWaLinkText(defaultText);
    setToastMessage({
      text: `WhatsApp message registered in CRM logs for ${lead.name}! Click below to instantly launch official WhatsApp Web/App and send it.`,
      type: 'success'
    });
    setTimeout(() => setToastMessage(null), 12050);
  };

  // Processing filters
  const filteredLeads = leads.filter(l => {
    // If logged in under Referral Team, strictly filter leads to ONLY match their partner's referral code or referral name
    if (currentUser?.role === 'Referral Team') {
      const partner = referrals.find(r => 
        (r.email && currentUser?.email && r.email.toLowerCase() === currentUser.email.toLowerCase()) || 
        (r.mobileNumber && currentUser?.mobileNumber && isPhoneMatch(r.mobileNumber, currentUser.mobileNumber)) ||
        (r.name && currentUser?.name && r.name.toLowerCase() === currentUser.name.toLowerCase())
      );
      const myCode = partner?.referralId || '';
      const myName = currentUser?.name || '';
      
      const codeMatches = l.referralCode && myCode && (l.referralCode || '').toLowerCase() === myCode.toLowerCase();
      const nameMatches = l.referralPartner && myName && (l.referralPartner || '').toLowerCase() === myName.toLowerCase();
      
      if (!codeMatches && !nameMatches) {
        return false;
      }
    }

    const matchesSearch = 
      (l.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.company || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.phone || '').includes(searchTerm);

    const matchesStatus = statusFilter === 'all' || (l.status || '').toLowerCase() === statusFilter.toLowerCase();
    
    let matchesScore = true;
    if (scoreFilter === 'hot') matchesScore = l.score >= 80;
    else if (scoreFilter === 'warm') matchesScore = l.score >= 50 && l.score < 80;
    else if (scoreFilter === 'cold') matchesScore = l.score < 50;

    return matchesSearch && matchesStatus && matchesScore;
  });

  const rawProducts = products || [];

  const activeProducts = React.useMemo(() => {
    if (currentUser?.role === 'Referral Team') {
      const partner = referrals.find(r => 
        (r.email && currentUser?.email && r.email.toLowerCase() === currentUser.email.toLowerCase()) || 
        (r.mobileNumber && currentUser?.mobileNumber && isPhoneMatch(r.mobileNumber, currentUser.mobileNumber)) ||
        (r.name && currentUser?.name && r.name.toLowerCase() === currentUser.name.toLowerCase())
      );
      if (!partner) return [];
      
      const allowedIdsLegacy = (partner.commissions || []).map(c => c.productId);
      const allowedIdsMatrix = (rawCommissions || [])
        .filter(c => c.partnerId === partner.id)
        .map(c => c.productId);
      
      const allAllowedIds = new Set([...allowedIdsLegacy, ...allowedIdsMatrix]);
      return rawProducts.filter(p => allAllowedIds.has(p.id));
    }
    return rawProducts;
  }, [rawProducts, referrals, currentUser, rawCommissions]);

  const handleCopyLink = (url: string, platformName: string) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setToastMessage({ text: `Successfully copied ${platformName} link to clipboard!`, type: 'success' });
    setTimeout(() => setToastMessage(null), 3000);
  };

  return (
    <div className="space-y-6" id="leads-container">
      {/* Header and Add button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5.5 h-5.5 text-indigo-400" />
            Lead Intake & Scoring Directory
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Qualify incoming customer registrations and view interactive AI Scores
          </p>
        </div>

        {activeTab === 'leads' && hasAccess('Leads', 'create') && (
          <button
            onClick={() => setIsAdding(!isAdding)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ml-auto sm:ml-0"
            id="add-lead-btn"
          >
            <UserPlus className="w-4 h-4" />
            {isAdding ? 'Show Directory' : 'Capture New Lead'}
          </button>
        )}
      </div>

      {/* Dynamic Tab Switcher Bar */}
      <div className="flex bg-[#0d0d10] p-1 rounded-xl border border-slate-800 self-start inline-flex" id="leads-directory-tabs">
        <button
          onClick={() => {
            setActiveTab('leads');
            setIsAdding(false);
          }}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'leads'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5 animate-pulse" />
          <span>Blossom Leads ({filteredLeads.length})</span>
        </button>
        <button
          onClick={() => {
            setActiveTab('products');
            setIsAdding(false);
          }}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'products'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Products Literature ({activeProducts.length})</span>
        </button>
      </div>

      {/* Leads Tab Contents */}
      {activeTab === 'leads' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Adding collapsible panel */}
          {isAdding && (
        <form onSubmit={handleCreateLead} className="bg-[#0d0d10] border border-slate-800 rounded-3xl p-5 shadow-inner max-w-4xl animate-fadeIn" id="add-lead-form">
          <h3 className="text-sm font-bold text-white mb-3.5 flex items-center gap-1.5">
            <Settings className="w-4 h-4 text-indigo-400" />
            Outbound Lead Acquisition Profiler
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Company Account Name:</label>
              <input 
                type="text" 
                placeholder="e.g. Wayne Enterprises" 
                className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                value={newCompany}
                onChange={e => setNewCompany(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Address:</label>
              <input 
                type="text" 
                placeholder="e.g. 123 Wayne Tower, Gotham City" 
                className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-205 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-505"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Pincode (Optional):</label>
              <input 
                type="text" 
                placeholder="e.g. 110001" 
                className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                value={newPincode}
                onChange={e => setNewPincode(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Email Coordinates (Optional):</label>
              <input 
                type="email" 
                placeholder="e.g. bwayne@waynecorp.com" 
                className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                WhatsApp Mobile Phone <span className="text-red-400">*</span>:
              </label>
              <input 
                type="tel" 
                maxLength={10}
                placeholder="10-digit mobile number" 
                className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                value={newPhone}
                onChange={e => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setNewPhone(cleaned);
                }}
                required
              />
              <p className="text-[9px] text-slate-500 mt-1 font-medium">Mandatory. Must be exactly 10 digits without spaces or country prefix codes.</p>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Attributed Source:</label>
              <select 
                value={newSource} 
                onChange={e => setNewSource(e.target.value)}
                className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-205 rounded-lg focus:outline-none cursor-pointer"
              >
                <option value="Amazon">Amazon Platform</option>
                <option value="Flipkart">Flipkart Platform</option>
                <option value="Meesho">Meesho Platform</option>
                <option value="VAMJO">VAMJO Channel</option>
                <option value="WhatsApp">WhatsApp Channel</option>
                <option value="Counter Sale">Counter Sale</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Estimated Lead Price (₹):</label>
              <input 
                type="number" 
                min="500" 
                max="100000"
                className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                value={newValue}
                onChange={e => setNewValue(parseInt(e.target.value))}
                required
              />
            </div>

            {currentUser?.role !== 'Referral Team' ? (
              <>
                <div>
                  <label className="block text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-1.5">Referral Partner Selection:</label>
                  <select 
                    className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-205 rounded-lg focus:outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500 font-medium"
                    value={referrals.find(r => r.name === newReferralPartner && r.referralId === newReferralCode)?.id || ''}
                    onChange={e => {
                      const selectedId = e.target.value;
                      if (!selectedId) {
                        setNewReferralPartner('');
                        setNewReferralCode('');
                      } else {
                        const found = referrals.find(r => r.id === selectedId);
                        if (found) {
                          setNewReferralPartner(found.name);
                          setNewReferralCode(found.referralId);
                        }
                      }
                    }}
                  >
                    <option value="">No Referral Partner (Direct)</option>
                    {referrals.map(r => (
                      <option key={r.id} value={r.id}>{r.name} (Code: {r.referralId})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 font-mono">Referral Partner Code:</label>
                  <input 
                    type="text" 
                    placeholder="Selected via drop-down above" 
                    className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-400 rounded-lg focus:outline-none cursor-not-allowed opacity-75 font-mono"
                    value={newReferralCode}
                    disabled
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Assigned Referral Partner:</label>
                  <input 
                    type="text" 
                    className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-400 rounded-lg focus:outline-none cursor-not-allowed opacity-70"
                    value={newReferralPartner}
                    disabled
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 font-mono">Assigned Partner Code:</label>
                  <input 
                    type="text" 
                    className="w-full text-xs p-2.5 bg-[#141418] border border-slate-800 text-slate-400 rounded-lg focus:outline-none cursor-not-allowed opacity-70 font-mono"
                    value={newReferralCode}
                    disabled
                  />
                </div>
              </>
            )}
          </div>

          <div className="mt-4 flex gap-2 justify-end border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3.5 py-1.5 border border-slate-800 hover:bg-[#1c1c21] rounded-xl text-xs font-semibold text-slate-350 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              id="submit-lead-btn"
            >
              <Check className="w-4 h-4" />
              Save & Score Lead
            </button>
          </div>
        </form>
      )}

      {/* Search and Advanced filters bar */}
      <div className="bg-[#141418] border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center gap-3.5">
        <div className="relative flex-1 w-full">
          <input 
            type="text"
            placeholder="Search leads by name, company, or mobile number..."
            className="w-full text-xs bg-[#0d0d10] border border-slate-800 rounded-xl p-3 pl-9 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            id="lead-search-input"
          />
          <Filter className="absolute left-3 top-3.5 w-3.5 h-3.5 text-slate-500" />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="flex-1 md:flex-initial text-xs bg-[#0d0d10] border border-slate-800 rounded-xl p-2.5 text-slate-200 font-medium cursor-pointer focus:ring-1 focus:ring-indigo-500"
            id="lead-filter-status"
          >
            <option value="all">Every Lead Stage</option>
            <option value="new">Lane: New</option>
            <option value="contacted">Lane: Contacted</option>
            <option value="qualified">Lane: Qualified</option>
            <option value="proposal">Lane: Proposal</option>
            <option value="nurturing">Lane: Nurturing</option>
          </select>

          {/* AI Score filter */}
          <select
            value={scoreFilter}
            onChange={e => setScoreFilter(e.target.value as any)}
            className="flex-1 md:flex-initial text-xs bg-[#0d0d10] border border-slate-800 rounded-xl p-2.5 text-slate-200 font-medium cursor-pointer focus:ring-1 focus:ring-indigo-500"
            id="lead-filter-score"
          >
            <option value="all">Every Score Level</option>
            <option value="hot">Hot (Score 80+)</option>
            <option value="warm">Warm (Score 50-80)</option>
            <option value="cold">Cold (Score &lt;50)</option>
          </select>
        </div>
      </div>

      {/* Directory table/view list */}
      <div className="bg-[#141418] border border-slate-800 rounded-2xl shadow-sm overflow-hidden" id="leads-list-panel">
        <div className="overflow-x-auto font-sans">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0d0d10] text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <th className="p-4 pl-5">Lead Account</th>
                <th className="p-4">Pincode</th>
                <th className="p-4">Mobile Number</th>
                <th className="p-4">Origin Channel</th>
                <th className="p-4 text-indigo-400">Referral Details</th>
                <th className="p-4">Business Value</th>
                <th className="p-4">AI Score</th>
                <th className="p-4">Stage/Status</th>
                <th className="p-4 text-right pr-5">Quick Operations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-xs">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-500 italic">
                    No leads match current selector variables. Create one to begin outlays.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((l) => {
                  const isHot = l.score >= 80;
                  const isWarm = l.score >= 50 && l.score < 80;

                  return (
                    <tr key={l.id} className="hover:bg-[#1c1c21]/45 transition duration-150">
                      <td className="p-4 pl-5">
                        <div className="font-bold text-slate-100 leading-tight">{l.name}</div>
                        <div className="text-[10px] text-slate-400 font-medium mt-0.5">{l.company}</div>
                      </td>
                      <td className="p-4 font-mono font-medium text-slate-350">
                        {l.pincode || '—'}
                      </td>
                      <td className="p-4 font-mono font-bold text-indigo-400 whitespace-nowrap">
                        {l.phone}
                      </td>
                      <td className="p-4">
                        <span className="px-2 py-0.5 bg-[#0d0d10] border border-slate-800 rounded-full text-[10px] font-semibold text-slate-350">
                          {l.source}
                        </span>
                      </td>
                      <td className="p-4">
                        {l.referralPartner ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="font-bold text-sky-450 text-[11px] leading-tight flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                              {l.referralPartner}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono tracking-tight pl-2.5">
                              Code: <strong className="text-violet-400 font-semibold">{l.referralCode || 'N/A'}</strong>
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-500 italic pl-1">Direct (Organic)</span>
                        )}
                      </td>
                      <td className="p-4 font-bold text-white">₹{(l.value ?? 0).toLocaleString()}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                           <span className={`w-2 h-2 rounded-full ${
                            isHot ? 'bg-emerald-400 animate-pulse' :
                            isWarm ? 'bg-amber-400' :
                            'bg-slate-500'
                           }`} />
                           <span className={`font-bold font-mono text-[11px] ${
                            isHot ? 'text-emerald-400' :
                            isWarm ? 'text-amber-400' :
                            'text-slate-550'
                           }`}>
                            {l.score}
                           </span>
                        </div>
                      </td>
                      <td className="p-4">
                        {hasAccess('Leads', 'edit') ? (
                          <div className="flex items-center gap-1.5 min-w-[130px]">
                            <select
                              value={pendingStatuses[l.id] !== undefined ? pendingStatuses[l.id] : l.status}
                              disabled={l.status === 'Qualified' || !isUserAuthorizedToUpdate}
                              onChange={(e) => {
                                const val = e.target.value as Lead['status'];
                                setPendingStatuses(prev => ({ ...prev, [l.id]: val }));
                              }}
                              className={`p-1.5 bg-[#0d0d10] border rounded text-[10px] font-semibold transition-all duration-150 ${
                                l.status === 'Qualified' 
                                  ? 'text-emerald-400 border-emerald-900/40 bg-emerald-950/20 cursor-not-allowed opacity-80' 
                                  : !isUserAuthorizedToUpdate
                                    ? 'text-slate-500 border-slate-800 bg-slate-900/10 cursor-not-allowed'
                                    : 'text-slate-200 border-slate-700 hover:border-slate-600 cursor-pointer text-indigo-400 focus:ring-1 focus:ring-indigo-500'
                              }`}
                            >
                              <option value="New">New</option>
                              <option value="Contacted">Contacted</option>
                              <option value="Qualified">Qualified (Convert)</option>
                              <option value="Proposal">Proposal</option>
                              <option value="Nurturing">Nurturing</option>
                            </select>
                            
                            {/* Commit Button */}
                            {isUserAuthorizedToUpdate && l.status !== 'Qualified' && pendingStatuses[l.id] !== undefined && pendingStatuses[l.id] !== l.status && (
                              <button
                                onClick={() => handleCommitStatus(l.id)}
                                className="px-2 py-1 bg-indigo-600 hover:bg-indigo-750 hover:scale-[1.02] text-white rounded text-[10px] font-extrabold uppercase tracking-wider transition-all duration-150 cursor-pointer flex items-center gap-0.5 whitespace-nowrap shadow-sm border border-indigo-500/20"
                                title="Commit dynamic Lead Stage Conversion"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Commit</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-450 uppercase">{l.status}</span>
                        )}
                      </td>
                      <td className="p-4 text-right pr-5">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Direct WhatsApp automation click */}
                          {hasAccess('WhatsApp Integration', 'create') && (
                            <button
                              onClick={() => handleSendWhatsAppPrompt(l)}
                              className="p-1 px-2 border border-slate-800 hover:bg-[#1c1c21] hover:text-emerald-400 text-slate-350 rounded-lg transition shrink-0 cursor-pointer flex items-center gap-1 text-[10px] font-bold bg-[#0d0d10]"
                              title="Trigger welcome campaign via API"
                            >
                              <Send className="w-3 h-3 text-emerald-400" />
                              WhatsApp Welcome
                            </button>
                          )}
                          
                          {/* Manual scoring tweak */}
                          {hasAccess('Leads', 'edit') && l.status !== 'Qualified' && (
                            <button
                              onClick={() => triggerManualRepScore(l.id, l.score)}
                              className="p-1.5 text-slate-450 hover:text-indigo-400 hover:bg-indigo-950/40 rounded transition shrink-0 cursor-pointer"
                              title="Tweak lead scoring metrics"
                            >
                              <Award className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Delete capability - Restrained strictly to Administrative accounts with a double verification pop up */}
                          {currentUser?.role === 'Admin' && (
                            <button
                              onClick={() => setLeadToDelete(l)}
                              className="p-1.5 text-slate-500 hover:text-rose-450 hover:bg-rose-955/40 rounded transition shrink-0 cursor-pointer"
                              title="Secure Lead Delete option"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </div>
      )}

      {/* Products Tab Contents */}
      {activeTab === 'products' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Header row with helpful instructions */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-300">
              <strong className="text-indigo-400 font-extrabold font-sans">Instant Literature Collaterals:</strong> Choose a platform portal link to verify listings, or click copy buttons to instantly grab ready-to-share affiliate URLs for your prospect chats.
            </p>
          </div>

          {activeProducts.length === 0 ? (
            <div className="bg-[#141418] border border-slate-800 rounded-2xl p-8 text-center" id="empty-products-notice">
              <Package className="w-10 h-10 mx-auto text-amber-500/40 mb-3 animate-pulse" />
              <h4 className="text-white text-sm font-bold uppercase tracking-wider mb-1">No Active Product Literature</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                There are no active products with custom sales commission slabs assigned to your account yet. Please contact your coordinator or directory administrator to configure your mapped product links.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3" id="products-grid">
              {activeProducts.map((p) => {
                const availableLinks = {
                  'Vamjo Store': p.vamjoWeblink,
                  'Amazon Affiliate': p.amazonWeblink,
                  'Flipkart Listing': p.flipkartWeblink,
                  'Meesho Bazaar': p.meeshoWeblink
                };

                // Find custom allocations for this product
                const productCustomCommissions = rawCommissions.filter(c => c.productId === p.id);
                
                // Map to active/approved partners
                const productCustomRulesWithPartners = productCustomCommissions.map(rule => {
                  const partner = (referrals || []).find(r => r.id === rule.partnerId);
                  return { rule, partner };
                }).filter(item => item.partner && item.partner.status === 'Active');

                // Sort so that the last approved/created partner comes first
                const sortedProductRules = [...productCustomRulesWithPartners].sort((a, b) => {
                  return new Date(b.partner!.createdAt || '').getTime() - new Date(a.partner!.createdAt || '').getTime();
                });

                const lastApprovedPartnerRule = sortedProductRules[0];

                // Overall last approved/active partner in the system (fallback)
                const activePartners = (referrals || []).filter(r => r.status === 'Active');
                const sortedActivePartners = [...activePartners].sort((a, b) => {
                  return new Date(b.createdAt || '').getTime() - new Date(a.createdAt || '').getTime();
                });
                const systemLastApprovedPartner = sortedActivePartners[0];

                return (
                <div key={p.id} className="bg-[#141418] border border-slate-800/90 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700/60 transition duration-300 relative group shadow-lg overflow-hidden animate-fadeIn text-xs" id={`product-card-${p.id}`}>
                  <div>
                    {/* Premium Product Visual Banner */}
                    <div className="relative w-full h-36 rounded-xl overflow-hidden mb-3.5 bg-slate-900 border border-slate-800 flex items-center justify-center">
                      <img 
                        src={(p as any).imageUrl || 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=320&auto=format&fit=crop&q=80'} 
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      />
                      {/* Dark ambient gradient overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-60 pointer-events-none" />
                      
                      {/* Floating overlay badges */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 bg-slate-950/80 backdrop-blur-md text-indigo-300 border border-slate-800/80 rounded-md font-bold text-[9px] font-mono tracking-widest uppercase">
                          {p.sku || 'N/A'}
                        </span>
                      </div>
                      <div className="absolute top-2.5 right-2.5">
                        <span className="px-2 py-0.5 bg-slate-950/80 backdrop-blur-md text-[9px] font-semibold text-slate-300 border border-slate-800/80 rounded-md">
                          {p.packingSize || 'Std Packing'}
                        </span>
                      </div>
                    </div>

                    {/* Product Name */}
                    <h3 className="font-bold text-white text-[11.5px] leading-snug group-hover:text-indigo-300 transition duration-150 mb-3.5 flex items-start gap-1.5">
                      <Package className="w-3.5 h-3.5 shrink-0 text-indigo-400 mt-0.5" />
                      <span className="line-clamp-2" title={p.name}>{p.name}</span>
                    </h3>

                    {/* Compact Active Platforms Grid */}
                    <div className="space-y-1 my-2">
                      <span className="block text-[8px] font-black text-slate-500 uppercase tracking-wider font-mono mb-1">Available Channels:</span>
                      
                      <div className="grid grid-cols-2 gap-1.5">
                        {/* Vamjo */}
                        {p.vamjoWeblink && (
                          <div className="flex items-center justify-between px-1.5 py-1 bg-sky-950/20 rounded border border-sky-900/30 text-sky-400 hover:bg-sky-950/40 transition">
                            <span className="font-bold text-[9px] truncate max-w-[50px]">Vamjo</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <a href={p.vamjoWeblink} target="_blank" rel="noopener noreferrer" className="hover:text-sky-300 transition cursor-pointer" title="Open ↗">
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                              <button
                                onClick={() => handleCopyLink(p.vamjoWeblink!, 'Vamjo')}
                                className="hover:text-sky-300 transition cursor-pointer"
                                title="Copy Url"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Amazon */}
                        {p.amazonWeblink && (
                          <div className="flex items-center justify-between px-1.5 py-1 bg-amber-950/20 rounded border border-amber-900/30 text-amber-500 hover:bg-amber-950/40 transition">
                            <span className="font-bold text-[9px] truncate max-w-[50px]">Amazon</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <a href={p.amazonWeblink} target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition cursor-pointer" title="Open ↗">
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                              <button
                                onClick={() => handleCopyLink(p.amazonWeblink!, 'Amazon')}
                                className="hover:text-amber-400 transition cursor-pointer"
                                title="Copy Url"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Flipkart */}
                        {p.flipkartWeblink && (
                          <div className="flex items-center justify-between px-1.5 py-1 bg-blue-950/20 rounded border border-blue-900/30 text-blue-400 hover:bg-blue-950/40 transition">
                            <span className="font-bold text-[9px] truncate max-w-[55px]">Flipkart</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <a href={p.flipkartWeblink} target="_blank" rel="noopener noreferrer" className="hover:text-blue-300 transition cursor-pointer" title="Open ↗">
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                              <button
                                onClick={() => handleCopyLink(p.flipkartWeblink!, 'Flipkart')}
                                className="hover:text-blue-300 transition cursor-pointer"
                                title="Copy Url"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Meesho */}
                        {p.meeshoWeblink && (
                          <div className="flex items-center justify-between px-1.5 py-1 bg-pink-950/20 rounded border border-pink-900/30 text-pink-400 hover:bg-pink-950/40 transition">
                            <span className="font-bold text-[9px] truncate max-w-[50px]">Meesho</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <a href={p.meeshoWeblink} target="_blank" rel="noopener noreferrer" className="hover:text-pink-300 transition cursor-pointer" title="Open ↗">
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                              <button
                                onClick={() => handleCopyLink(p.meeshoWeblink!, 'Meesho')}
                                className="hover:text-pink-300 transition cursor-pointer"
                                title="Copy Url"
                              >
                                <Copy className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Commission settings & Approved partner details */}
                    <div className="mt-3.5 pt-3 border-t border-slate-800/85 space-y-2.5 bg-slate-950/20 p-2 rounded-xl border border-slate-800/50">
                      <div className="flex items-center justify-between">
                        <span className="text-[8px] font-black text-indigo-400 uppercase tracking-wider font-mono flex items-center gap-1">
                          <Award className="w-3 h-3 text-indigo-400" />
                          Commission Slabs
                        </span>
                        {lastApprovedPartnerRule ? (
                          <span className="px-1.5 py-0.5 bg-amber-950/40 text-amber-400 border border-amber-900/40 rounded-md font-mono text-[8px] uppercase tracking-wider">
                            Custom Rules
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-slate-900/40 text-slate-400 border border-slate-800 rounded-md font-mono text-[8px] uppercase tracking-wider">
                            Catalog Default
                          </span>
                        )}
                      </div>

                      {/* Multi-level Commission Settings table/grid */}
                      <div className="grid grid-cols-5 gap-1 text-center font-mono text-[9px]">
                        <div className="p-1 bg-slate-900/45 border border-slate-800/60 rounded">
                          <span className="block text-[7px] text-slate-500 uppercase font-sans font-semibold">L1</span>
                          <span className="block font-extrabold text-slate-200">
                            {lastApprovedPartnerRule ? `${lastApprovedPartnerRule.rule.level1}%` : `${rawFallbackRates[0]}%`}
                          </span>
                        </div>
                        <div className="p-1 bg-slate-900/45 border border-slate-800/60 rounded">
                          <span className="block text-[7px] text-slate-500 uppercase font-sans font-semibold">L2</span>
                          <span className="block font-extrabold text-slate-200">
                            {lastApprovedPartnerRule ? `${lastApprovedPartnerRule.rule.level2}%` : `${rawFallbackRates[1]}%`}
                          </span>
                        </div>
                        <div className="p-1 bg-slate-900/45 border border-slate-800/60 rounded">
                          <span className="block text-[7px] text-slate-500 uppercase font-sans font-semibold">L3</span>
                          <span className="block font-extrabold text-slate-200">
                            {lastApprovedPartnerRule ? `${lastApprovedPartnerRule.rule.level3}%` : `${rawFallbackRates[2]}%`}
                          </span>
                        </div>
                        <div className="p-1 bg-slate-900/45 border border-slate-800/60 rounded">
                          <span className="block text-[7px] text-slate-500 uppercase font-sans font-semibold">L4</span>
                          <span className="block font-extrabold text-slate-200">
                            {lastApprovedPartnerRule ? `${lastApprovedPartnerRule.rule.level4}%` : `${rawFallbackRates[3]}%`}
                          </span>
                        </div>
                        <div className="p-1 bg-slate-900/45 border border-slate-800/60 rounded">
                          <span className="block text-[7px] text-slate-500 uppercase font-sans font-semibold">L5</span>
                          <span className="block font-extrabold text-slate-200">
                            {lastApprovedPartnerRule ? `${lastApprovedPartnerRule.rule.level5}%` : `${rawFallbackRates[4]}%`}
                          </span>
                        </div>
                      </div>

                      {/* Partner reference details */}
                      <div className="bg-[#101013] border border-slate-800/55 rounded-xl p-2 text-[10px] space-y-1.5">
                        {lastApprovedPartnerRule ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[8px] text-slate-500 font-bold uppercase tracking-wider font-mono">
                              <span>Last Approved Partner</span>
                              <span className="text-emerald-500 font-extrabold">&bull; Approved Active</span>
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-extrabold text-indigo-300 font-sans tracking-wide truncate max-w-[120px]" title={lastApprovedPartnerRule.partner!.name}>
                                {lastApprovedPartnerRule.partner!.name}
                              </span>
                              <span className="text-[9px] text-slate-400 font-mono shrink-0">
                                {lastApprovedPartnerRule.partner!.referralId}
                              </span>
                            </div>
                            {sortedProductRules.length > 1 && (
                              <div className="text-[8.5px] text-slate-400 leading-tight pt-1 border-t border-slate-800/40">
                                <span className="font-semibold text-slate-500">Other Approved Partners ({sortedProductRules.length - 1}): </span>
                                <span className="font-mono">
                                  {sortedProductRules.slice(1).map(item => item.partner!.name).join(', ')}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[8px] text-slate-500 font-bold uppercase tracking-wider font-mono">
                              <span>Latest Approved Partner</span>
                              <span className="text-slate-400 font-semibold">(General Catalog)</span>
                            </div>
                            {systemLastApprovedPartner ? (
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-extrabold text-slate-300 font-sans tracking-wide truncate max-w-[120px]" title={systemLastApprovedPartner.name}>
                                  {systemLastApprovedPartner.name}
                                </span>
                                <span className="text-[9px] text-slate-400 font-mono shrink-0">
                                  {systemLastApprovedPartner.referralId}
                                </span>
                              </div>
                            ) : (
                              <div className="text-slate-500 italic text-[9px]">
                                No approved active partners yet
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* Floating State Toast Notification Overlay */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-[#111114] border border-emerald-900/60 p-4 rounded-2xl flex items-start gap-3 shadow-2xl animate-fadeIn animate-duration-300">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
            toastMessage.type === 'success' ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/30' :
            toastMessage.type === 'error' ? 'bg-red-950/80 text-red-400 border border-red-500/30' :
            'bg-amber-950/80 text-amber-400 border border-amber-500/30'
          }`}>
            <Check className="w-4 h-4" />
          </div>
          <div className="flex-1 space-y-2">
            <p className="text-xs text-slate-100 font-semibold leading-relaxed">
              {toastMessage.text}
            </p>
            {waLinkPhone && (
              <a
                href={`https://wa.me/${waLinkPhone.replace(/\D/g, '')}?text=${encodeURIComponent(waLinkText)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setToastMessage(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all duration-150 cursor-pointer shadow-sm shadow-emerald-950"
              >
                <Send className="w-3 h-3" />
                <span>Launch Real WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      )}

      {/* Delete Lead Confirmation Modal */}
      {leadToDelete && (
        <div className="fixed inset-0 bg-[#08080a]/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn" id="delete-lead-dialog">
          <div className="bg-[#0f0f12] border-2 border-rose-950/80 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl relative">
            <div className="flex items-center gap-3 text-rose-500 border-b border-slate-800 pb-3">
              <Trash2 className="w-6 h-6 animate-bounce" />
              <div>
                <h3 className="text-white font-extrabold text-base tracking-wide uppercase">Confirm Lead Deletion</h3>
                <span className="text-[10px] text-slate-500 font-mono">AUTHORIZED PERSONNEL ONLY</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Are you absolutely sure you want to permanently delete the lead record for <strong className="text-white">"{leadToDelete.name}"</strong>?
            </p>
            
            <div className="bg-rose-950/10 border border-rose-950/40 rounded-xl p-3 text-[11px] text-rose-400 space-y-1">
              <div>⚠️ <strong className="font-bold">This operation is irreversible.</strong></div>
              <div>This will clear associated lead statistics, status updates, and history logs from the active CRM database.</div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setLeadToDelete(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-350 hover:text-slate-200 font-bold text-xs rounded-xl uppercase tracking-wider transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteLead(leadToDelete.id);
                  setLeadToDelete(null);
                  setToastMessage({ text: `Lead "${leadToDelete.name}" deleted successfully.`, type: 'success' });
                }}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl uppercase tracking-wider shadow-lg shadow-rose-950 transition cursor-pointer"
              >
                Yes, Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
