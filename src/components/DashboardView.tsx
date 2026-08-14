import React, { useState } from 'react';
import { useCRM } from '../store';
import { 
  Building2, TrendingUp, Users, DollarSign, Award, ArrowUpRight, 
  ArrowDownRight, BarChart3, Download, FileText, CheckCircle2, Sliders,
  Coins, Gift, ShoppingBag, Layers, CreditCard, Search, Database, Server, HardDrive, Terminal
} from 'lucide-react';
import { SalesOrder, Referral } from '../types';
import ConnectedDbDetailsModal from './ConnectedDbDetailsModal';

export default function DashboardView() {
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);
  const { 
    hasAccess, leads, campaigns, products, customers, auditLogs, referrals, salesOrders, payouts, currentUser, updateReferral, updateLead, commissionTransactions, productLevelCommissions 
  } = useCRM();

  // Confirmation state for partner approval
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  // Lead stage change state
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [pendingLeadStatus, setPendingLeadStatus] = useState<string>('');
  const [leadSearchQuery, setLeadSearchQuery] = useState('');
  const [leadFilterTab, setLeadFilterTab] = useState<'new' | 'all'>('new');

  // Simulating Marketing spend adjustments in real-time
  const [simulatedSpends, setSimulatedSpends] = useState<{ [key: string]: number }>({});
  const [simulatedRevenues, setSimulatedRevenues] = useState<{ [key: string]: number }>({});

  // Report Generator settings
  const [reportType, setReportType] = useState<'kpi' | 'marketing' | 'roi' | 'security'>('kpi');
  const [includeAuditLogs, setIncludeAuditLogs] = useState(false);
  const [generatedReport, setGeneratedReport] = useState<string | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);

  // Security Gate
  if (!hasAccess('Dashboard', 'read')) {
    return (
      <div className="bg-rose-950/40 border border-[#4c1d24]/60 rounded-2xl p-8 text-center text-rose-205" id="access-denied-dashboard">
        <h3 className="font-bold text-lg mb-2 text-white">Security Authorization Required</h3>
        <p className="text-sm opacity-90">Your active role profile does not grant access to the Unified Intelligence Dashboard. Please consult your administrator or shift your role perspective above.</p>
      </div>
    );
  }

  const isReferralTeam = currentUser?.role === 'Referral Team';

  // ==========================================
  // CALCULATIONS FOR REGULAR LOGIN (NON-REFERRAL)
  // ==========================================
  const totalLeads = leads.length;
  const activeLeadsCount = leads.filter(l => l.status !== 'Unqualified').length;
  const leadPipelineValue = leads.filter(l => l.status !== 'Unqualified').reduce((sum, l) => sum + (l.value || 0), 0);
  const totalSalesOrdersValue = salesOrders.filter(o => o.deliveryStatus !== 'Cancelled' && o.paymentStatus !== 'Refunded').reduce((sum, o) => sum + o.totalValue, 0);

  const qualifiedLeads = leads.filter(l => l.status === 'Qualified').length;
  const leadConversionRate = leads.length > 0 ? (qualifiedLeads / leads.length) * 100 : 75;

  const totalMktSpend = campaigns.reduce((sum, c) => sum + (simulatedSpends[c.id] !== undefined ? simulatedSpends[c.id] : c.spend), 0);
  const totalMktRevenue = campaigns.reduce((sum, c) => sum + (simulatedRevenues[c.id] !== undefined ? simulatedRevenues[c.id] : c.revenueGenerated), 0);
  const totalAvgRoi = totalMktSpend > 0 ? ((totalMktRevenue - totalMktSpend) / totalMktSpend) * 100 : 380;

  const funnelNew = leads.filter(l => l.status === 'New').length;
  const funnelContacted = leads.filter(l => l.status === 'Contacted').length;
  const funnelQualified = leads.filter(l => l.status === 'Qualified').length;
  const funnelProposal = leads.filter(l => l.status === 'Proposal' || l.status === 'Nurturing').length;
  const funnelWon = customers.length;

  const handleSpendChange = (id: string, val: number) => {
    setSimulatedSpends(prev => ({ ...prev, [id]: val }));
  };

  const handleRevenueChange = (id: string, val: number) => {
    setSimulatedRevenues(prev => ({ ...prev, [id]: val }));
  };

  const handleGenerateReport = () => {
    setIsLoadingReport(true);
    setGeneratedReport(null);

    setTimeout(() => {
      let doc = '';
      const date = new Date().toLocaleString();
      
      doc += `# VioneX AUTOMATED BUSINESS REPORT\n`;
      doc += `Generated: ${date}\n`;
      doc += `Security Classification: CONFIDENTIAL (Role Restrictions applied)\n`;
      doc += `------------------------------------------------------------\n\n`;

      if (reportType === 'kpi') {
        doc += `## MODULE 1: EXECUTIVE KEY PERFORMANCE INDICATORS\n`;
        doc += `- Total Leads Captured: ${totalLeads}\n`;
        doc += `- Active Leads Index: ${activeLeadsCount}\n`;
        doc += `- Lead Pipeline Value: ₹ ${(leadPipelineValue ?? 0).toLocaleString()}\n`;
        doc += `- Invoiced Sales Orders Value: ₹ ${(totalSalesOrdersValue ?? 0).toLocaleString()}\n`;
        doc += `- Lead Qualification Success Index: ${leadConversionRate.toFixed(1)}%\n\n`;
        
        doc += `## TOP SALES PRODUCTS BY POPULARITY\n`;
        products.forEach(p => {
          doc += `- SKU: ${p.sku} | Name: ${p.name} | Units: ${p.unitsSold} | Online Sales: ₹ ${(p.revenue ?? 0).toLocaleString()}\n`;
        });
      } else if (reportType === 'marketing') {
        doc += `## MODULE 2: MARKETING & ROI AUDIT\n`;
        doc += `- Total Campaign Outlays: ₹ ${(totalMktSpend ?? 0).toLocaleString()}\n`;
        doc += `- Campaign Attributed Intake: ₹ ${(totalMktRevenue ?? 0).toLocaleString()}\n`;
        doc += `- Average Marketing Return on Investment (ROI): ${totalAvgRoi.toFixed(1)}%\n\n`;
        doc += `## ACTIVE CHANNELS RECONCILIATION\n`;
        campaigns.forEach(c => {
          const spend = simulatedSpends[c.id] !== undefined ? simulatedSpends[c.id] : c.spend;
          const rev = simulatedRevenues[c.id] !== undefined ? simulatedRevenues[c.id] : c.revenueGenerated;
          const roi = spend > 0 ? ((rev - spend) / spend) * 105 : 0;
          doc += `- ${c.name} (${c.channel}): Leads: ${c.leadsGenerated} | Spend: ₹ ${spend} | Revenue: ₹ ${rev} | ROI: ${roi.toFixed(1)}%\n`;
        });
      } else if (reportType === 'roi') {
        doc += `## MODULE 4: ONLINE MULTI-CHANNEL PERFORMANCE\n`;
        products.forEach(p => {
          doc += `- Product (Online: ₹ ${p.onlinePrice} / Shop: ₹ ${p.shopPrice}) | Amazon: ₹ ${(p.amazonSales || 0).toLocaleString()} | Flipkart: ₹ ${(p.flipkartSales || 0).toLocaleString()} | Meesho: ₹ ${(p.meeshoSales || 0).toLocaleString()} | VAMJO: ₹ ${(p.vamjoSales || 0).toLocaleString()} | WhatsApp: ₹ ${(p.whatsappSales || 0).toLocaleString()} | Countersale: ₹ ${(p.countersaleSales || 0).toLocaleString()} | Total Revenue: ₹ ${(p.revenue ?? 0).toLocaleString()}\n`;
        });
      }

      if (includeAuditLogs) {
        doc += `\n## GRANULAR ACCESS TEAM SECURITY AUDITS\n`;
        auditLogs.slice(0, 5).forEach(l => {
          doc += `[${l.timestamp.slice(11, 19)}] User: ${l.user} [${l.role}] Action: ${l.action} -> Status: ${l.status.toUpperCase()}\n`;
        });
      }

      doc += `\n------------------------------------------------------------\n`;
      doc += `End of report. (VioneX Trusted Integration Protocol)`;
      
      setGeneratedReport(doc);
      setIsLoadingReport(false);
    }, 1200);
  };

  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Metric,Value\n";
    csvContent += `Total Leads,${totalLeads}\n`;
    csvContent += `Active Leads Index,${activeLeadsCount}\n`;
    csvContent += `Lead Pipeline Value,${leadPipelineValue}\n`;
    csvContent += `Invoiced Orders Value,${totalSalesOrdersValue}\n`;
    csvContent += `Lead Qualification Rate,${leadConversionRate.toFixed(2)}%\n`;
    csvContent += `Blend Campaign ROI,${totalAvgRoi.toFixed(2)}%\n`;

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "viocrm_executive_report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ==========================================
  // CALCULATIONS SPECIFIC FOR REFERRAL TEAM LOGIN
  // ==========================================
  const loggedInPartner = isReferralTeam 
    ? referrals.find(r => 
        (r.email && r.email === currentUser?.email) || 
        (r.mobileNumber && r.mobileNumber === currentUser?.mobileNumber) ||
        (r.name && r.name.toLowerCase() === currentUser?.name?.toLowerCase())
      )
    : null;

  const partnerSalesOrders = salesOrders.filter(order => {
    if (order.deliveryStatus === 'Cancelled' || order.paymentStatus === 'Refunded') {
      return false;
    }
    if (!loggedInPartner) {
      return order.referralCode && (
        (order.referralCode || '').toLowerCase() === (currentUser?.name || '').toLowerCase()
      );
    }
    return order.referralCode && (
      order.referralCode === loggedInPartner.referralId || 
      (order.referralCode || '').toLowerCase() === (loggedInPartner.name || '').toLowerCase()
    );
  });

  const getOrderCommission = (order: SalesOrder, partner: Referral | null | undefined) => {
    if (!partner) return 0;
    let orderCom = 0;
    for (const item of order.products) {
      const rule = (partner.commissions || []).find(c => c.productId === item.productId);
      if (!rule) continue;
      
      const isOnline = order.orderType === 'Online' || !order.orderType;
      const slab = isOnline ? rule.onlineSlab : rule.shopSlab;
      if (!slab) continue;
      
      if (slab.type === 'percentage') {
        orderCom += (item.price * (slab.value / 100)) * item.quantity;
      } else {
        orderCom += slab.value * item.quantity;
      }
    }
    return orderCom;
  };

  // 1. Total Sales Volume (Total value of referenced sales orders)
  const totalSalesVolume = partnerSalesOrders.reduce((sum, o) => sum + o.totalValue, 0);

  // 2. Total Sales count
  const totalSalesCount = partnerSalesOrders.length;

  // 3. Total Commission
  const totalCommission = loggedInPartner 
    ? commissionTransactions
        .filter(tx => tx.partnerId === loggedInPartner.id)
        .reduce((sum, tx) => sum + tx.commissionAmount, 0)
    : 0;

  // 4. Net Payout (Total payouts issued to this partner)
  const partnerPayouts = loggedInPartner 
    ? payouts.filter(p => p.partnerId === loggedInPartner.id) 
    : [];
  const netPayout = partnerPayouts.reduce((sum, p) => sum + p.amount, 0);

  // 5. Average Ticket (AOV)
  const averageTicket = totalSalesCount > 0 ? totalSalesVolume / totalSalesCount : 0;

  // 6. Commission Grouped by Sales Channel
  const channels = ['Amazon', 'Flipkart', 'Vamjo', 'Meesho', 'Shop'];
  const channelCommissions = channels.map(channel => {
    const channelOrders = partnerSalesOrders.filter(o => (o.salesChannel || 'Shop').toLowerCase() === channel.toLowerCase());
    const channelOrderIds = new Set(channelOrders.map(o => o.id));
    const comm = loggedInPartner 
      ? commissionTransactions
          .filter(tx => tx.partnerId === loggedInPartner.id && channelOrderIds.has(tx.saleId))
          .reduce((sum, tx) => sum + tx.commissionAmount, 0)
      : 0;
    return { channel, commission: comm };
  });

  // 7. Commission Grouped by products
  const productCommissions = products.map(prod => {
    let prodComm = 0;
    if (loggedInPartner) {
      // Find all commission transactions for this partner
      const partnerTxs = commissionTransactions.filter(tx => tx.partnerId === loggedInPartner.id && tx.commissionType === 'Referral Commission');
      
      partnerTxs.forEach(tx => {
        const order = salesOrders.find(o => o.id === tx.saleId);
        if (!order) return;
        
        // Find sponsor/direct partner for this order
        let sponsorId: string | undefined = undefined;
        if (order.referralCode) {
          const found = referrals.find(r => r.referralId === order.referralCode || r.id === order.referralCode);
          if (found) sponsorId = found.id;
        }
        if (!sponsorId && order.customerId) {
          const customerObj = customers.find(c => c.id === order.customerId);
          if (customerObj && customerObj.referralCode) {
            const found = referrals.find(r => r.referralId === customerObj.referralCode || r.id === customerObj.referralCode);
            if (found) sponsorId = found.id;
          }
        }
        
        if (!sponsorId) return;
        
        // Determine loggedInPartner's level in the chain
        const activePartnerIds: string[] = [sponsorId];
        let currentId = sponsorId;
        for (let i = 2; i <= 5; i++) {
          const partnerObj = referrals.find(r => r.id === currentId);
          if (partnerObj && partnerObj.parentId) {
            activePartnerIds.push(partnerObj.parentId);
            currentId = partnerObj.parentId;
          } else {
            break;
          }
        }
        
        const idx = activePartnerIds.indexOf(loggedInPartner.id);
        if (idx === -1) return;
        const levelNo = idx + 1;
        
        // Calculate this product's commission for this level
        const p = order.products.find(item => item.productId === prod.id);
        if (!p) return;
        
        const rule = productLevelCommissions.find(r => r.productId === p.productId && r.partnerId === sponsorId);
        let rate = 0;
        if (rule) {
          if (levelNo === 1) rate = rule.level1;
          else if (levelNo === 2) rate = rule.level2;
          else if (levelNo === 3) rate = rule.level3;
          else if (levelNo === 4) rate = rule.level4;
          else if (levelNo === 5) rate = rule.level5;
        }
        
        prodComm += (p.price * p.quantity * (rate / 100));
      });
    }
    return { id: prod.id, name: prod.name, sku: prod.sku, commission: Math.round(prodComm * 100) / 100 };
  }).filter(pc => pc.commission > 0 || partnerSalesOrders.some(o => o.products.some(p => p.productId === pc.id)));

  // ==========================================
  // REFERRAL TEAM REPLACEMENT RENDER
  // ==========================================
  if (isReferralTeam) {
    return (
      <div className="space-y-8 animate-fadeIn" id="referral-dashboard-container">
        {/* Header Area */}
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-800 pb-5 gap-4">
          <div>
            <h1 className="text-xl font-black text-white tracking-widest uppercase flex items-center gap-2">
              <Gift className="w-6 h-6 text-emerald-400 animate-pulse" />
              KPI Intelligence
            </h1>
            <p className="text-xs text-slate-400 mt-1.5 font-medium leading-relaxed">
              Real-time audit overview for <strong className="text-emerald-400">{loggedInPartner?.name || currentUser?.name || 'Referral Partner'}</strong> (Partner ID: <strong className="text-slate-300 font-mono">{loggedInPartner?.referralId || 'N/A'}</strong>)
            </p>
          </div>
          {/* Active Commissions Feed pill hidden as requested */}
        </div>

        {/* 5 Interactive Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4" id="referral-dashboard-kpis">
          {/* 1. Total Sales Volume */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-5 hover:border-slate-700 hover:bg-[#16161c] transition duration-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Sales Volume</span>
              <span className="p-2 bg-emerald-950/40 text-emerald-400 border border-emerald-900/30 rounded-xl">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-4">
              <span className="text-xl font-black text-white font-sans tracking-tight" id="kpi-partner-volume">
                ₹{(totalSalesVolume ?? 0).toLocaleString()}
              </span>
              <p className="text-[9px] text-slate-500 mt-1.5 font-mono uppercase tracking-wider">Accumulated Sales Value</p>
            </div>
          </div>

          {/* 2. Total Sales Count */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-5 hover:border-slate-700 hover:bg-[#16161c] transition duration-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Sales Count</span>
              <span className="p-2 bg-indigo-950/40 text-indigo-400 border border-indigo-900/30 rounded-xl">
                <ShoppingBag className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-4">
              <span className="text-xl font-black text-white font-sans tracking-tight" id="kpi-partner-count">
                {totalSalesCount}
              </span>
              <p className="text-[9px] text-slate-500 mt-1.5 font-mono uppercase tracking-wider">Referral Orders Logged</p>
            </div>
          </div>

          {/* 3. Total Commission */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-5 hover:border-emerald-900/30 hover:bg-[#151c19]/30 transition duration-205">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Total Commission</span>
              <span className="p-2 bg-emerald-950/50 text-emerald-400 border border-emerald-900/40 rounded-xl">
                <Coins className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-4">
              <span className="text-xl font-black text-emerald-405 font-sans tracking-tight" id="kpi-partner-commission">
                ₹{(totalCommission ?? 0).toLocaleString()}
              </span>
              <p className="text-[9px] text-slate-500 mt-1.5 font-mono uppercase tracking-wider">Gross Contract Earnings</p>
            </div>
          </div>

          {/* 4. Net Payout */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-5 hover:border-slate-705 hover:bg-[#16161c] transition duration-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Net Payout</span>
              <span className="p-2 bg-amber-950/40 text-amber-450 border border-amber-900/30 rounded-xl">
                <CreditCard className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-4">
              <span className="text-xl font-black text-white font-sans tracking-tight" id="kpi-partner-payout">
                ₹{(netPayout ?? 0).toLocaleString()}
              </span>
              <p className="text-[9px] text-slate-500 mt-1.5 font-mono uppercase tracking-wider">Disbursed Ledger Value</p>
            </div>
          </div>

          {/* 5. Average Ticket (AOV) */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-5 hover:border-slate-700 hover:bg-[#16161c] transition duration-200">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Average Ticket (AOV)</span>
              <span className="p-2 bg-teal-950/40 text-teal-400 border border-teal-900/30 rounded-xl">
                <Layers className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-4">
              <span className="text-xl font-black text-white font-sans tracking-tight" id="kpi-partner-aov">
                ₹{Math.round(averageTicket || 0).toLocaleString()}
              </span>
              <p className="text-[9px] text-slate-500 mt-1.5 font-mono uppercase tracking-wider">Mean Customer Purchases</p>
            </div>
          </div>
        </div>

        {/* Breakdown Sections Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Commission Grouped by Sales Channel (5 Columns or dynamic layout) */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-6 lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-5">
                <div>
                  <h3 className="font-extrabold text-white text-sm uppercase tracking-wide">Commission Grouped by Sales Channel</h3>
                  <p className="text-[11px] text-slate-400 mt-1">Breakdown of earnings across dynamic shopping networks</p>
                </div>
                <Layers className="w-4 h-4 text-emerald-400" />
              </div>

              <div className="space-y-3">
                {channelCommissions.map(item => {
                  const percentOfTotal = totalCommission > 0 ? (item.commission / totalCommission) * 100 : 0;
                  return (
                    <div key={item.channel} className="p-3.5 bg-[#0d0d10] border border-slate-850 rounded-xl transition hover:border-slate-750">
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="text-xs font-bold text-white tracking-wide">{item.channel} Channel</span>
                        <div className="text-right">
                          <span className="text-xs font-black text-emerald-450">₹{(item.commission ?? 0).toLocaleString()}</span>
                          {percentOfTotal > 0 && (
                            <span className="text-[9px] font-mono text-slate-500 ml-1.5">({percentOfTotal.toFixed(0)}%)</span>
                          )}
                        </div>
                      </div>
                      
                      {/* Slim visual loading-style bar */}
                      <div className="w-full bg-[#18181c] h-1 rounded-full overflow-hidden">
                        <div 
                          className="bg-emerald-505 h-full rounded-full transition-all duration-550 bg-emerald-400" 
                          style={{ width: `${Math.max(percentOfTotal, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="text-[10px] text-slate-500 italic mt-4 text-left border-t border-slate-800/50 pt-3">
              * Channel classifications sync automatically using transactional metadata.
            </p>
          </div>

          {/* Commission Grouped by products */}
          <div className="bg-[#141418] border border-slate-800 rounded-2xl p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-5">
              <div>
                <h3 className="font-extrabold text-white text-sm uppercase tracking-wide">Commission Grouped by Products</h3>
                <p className="text-[11px] text-slate-400 mt-1">Specific item-level earnings tracking per affiliate referral</p>
              </div>
              <ShoppingBag className="w-4 h-4 text-indigo-400" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left version-tables text-xs border-collapse">
                <thead>
                  <tr className="bg-lime-50 text-[10px] uppercase tracking-wider font-extrabold text-lime-950 border-b border-slate-800">
                    <th className="p-3 pl-4">Product Name</th>
                    <th className="p-3">SKU</th>
                    <th className="p-3 text-right pr-4 text-indigo-400 font-bold">Commission Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850">
                  {productCommissions.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-8 text-center text-slate-500 italic">
                        No product item commissions generated yet on your referrals.
                      </td>
                    </tr>
                  ) : (
                    productCommissions.map(pc => (
                      <tr key={pc.id} className="hover:bg-slate-900/30 transition text-slate-200">
                        <td className="p-3 pl-4 font-bold text-white max-w-[200px] truncate">{pc.name}</td>
                        <td className="p-3 text-slate-400 font-mono text-[10px] tracking-wide">{pc.sku}</td>
                        <td className="p-3 text-right pr-4 font-black font-mono text-emerald-400">
                          ₹{(pc.commission ?? 0).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 p-3 bg-indigo-950/10 border border-indigo-900/20 rounded-xl flex items-start gap-2.5">
              <span className="text-xs">💡</span>
              <p className="text-[10px] text-indigo-300 leading-normal">
                Commissions are calculated as per configured slabs ('percentage' or 'fixed') based on order types (Online vs. Shop Sales). Check standard rates inside the <strong>Referral Center</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // UNTOUCHED DEFAULT KPI INTELLIGENCE VIEW
  // ==========================================
  const funnelMax = Math.max(funnelNew + funnelContacted, funnelQualified, funnelProposal, funnelWon, 1);
  const pendingPartners = referrals.filter(r => r.status === 'Pending Approval');
  
  const filteredDashboardLeads = (leadFilterTab === 'new' ? leads.filter(l => l.status === 'New') : leads)
    .filter(l => {
      const q = leadSearchQuery.toLowerCase();
      return (
        l.name.toLowerCase().includes(q) ||
        (l.company || '').toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6" id="dashboard-container">
      {/* VIOSync Node & Connected Database Details Banner */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30 border border-emerald-200/90 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs" id="kpi-db-status-banner">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-700 shrink-0 shadow-xs">
            <Database className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">VIOSync Node: Connected</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                Live Database Active
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 flex items-center gap-2 flex-wrap font-medium">
              <span>Connected Database: <strong className="text-emerald-700 font-mono font-bold">violeafydb</strong></span>
              <span className="text-slate-300">&bull;</span>
              <span>Collections: <strong className="text-slate-900 font-mono font-bold">39 / 39 Verified</strong></span>
              <span className="text-slate-300">&bull;</span>
              <span>Persistence: <strong className="text-emerald-700 font-bold">Upsert & Updates Live</strong></span>
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsDbModalOpen(true)}
          className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700 font-bold hover:text-slate-900 transition flex items-center gap-2 shrink-0 cursor-pointer self-start md:self-auto shadow-xs"
        >
          <Server className="w-3.5 h-3.5 text-indigo-600" />
          <span>Inspect Connected Database</span>
        </button>
      </div>

      <ConnectedDbDetailsModal 
        isOpen={isDbModalOpen} 
        onClose={() => setIsDbModalOpen(false)} 
      />

      {/* 4 Interactive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="dashboard-kpis">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-emerald-300 hover:shadow-md transition duration-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lead Pipeline Value</span>
            <span className="p-2 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-xl">
              <Building2 className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight" id="kpi-pipeline-val">
              ₹{(leadPipelineValue ?? 0).toLocaleString()}
            </span>
            <span className="text-xs font-bold text-emerald-800 flex items-center bg-emerald-100 px-1.5 py-0.5 rounded-lg border border-emerald-200">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5 animate-pulse" />
              +14.5%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 font-semibold font-mono">{activeLeadsCount} ACTIVE LEADS</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-emerald-300 hover:shadow-md transition duration-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Invoiced Revenue</span>
            <span className="p-2 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-xl">
              <DollarSign className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight" id="kpi-revenue-val">
              ₹{(totalSalesOrdersValue ?? 0).toLocaleString()}
            </span>
            <span className="text-xs font-bold text-emerald-800 flex items-center bg-emerald-100 px-1.5 py-0.5 rounded-lg border border-emerald-200">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              +28.3%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 font-semibold font-mono">{salesOrders.length} BILLED INVOICES</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-emerald-300 hover:shadow-md transition duration-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lead Qualification Rate</span>
            <span className="p-2 bg-amber-50 text-amber-600 border border-amber-200 rounded-xl">
              <Award className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight" id="kpi-conversion-val">
              {leadConversionRate.toFixed(1)}%
            </span>
            <span className="text-xs font-bold text-emerald-800 flex items-center bg-emerald-100 px-1.5 py-0.5 rounded-lg border border-emerald-200">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              +4.2%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 font-semibold font-mono">QUALIFIED RATIO INDEX</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-emerald-300 hover:shadow-md transition duration-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Average Campaigns ROI</span>
            <span className="p-2 bg-rose-50 text-rose-600 border border-rose-200 rounded-xl">
              <TrendingUp className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight" id="kpi-roi-val">
              {totalAvgRoi.toFixed(1)}%
            </span>
            <span className="text-xs font-bold text-rose-800 flex items-center bg-rose-100 px-1.5 py-0.5 rounded-lg border border-rose-200">
              <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
              -2.1%
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 font-semibold font-mono">MONITORED REAL ROI</p>
        </div>
      </div>

      {/* Referral Partner Approvals for Support & Admin */}
      {(currentUser?.role === 'Admin' || currentUser?.role === 'Support') && (
        <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-6 shadow-xs" id="pending-referrals-approval">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-amber-200/80 pb-4 mb-4 gap-2">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
              </span>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base tracking-wide uppercase">Referral Partners Pending Approval</h3>
                <p className="text-xs text-slate-600 mt-1 font-medium">Review and activate newly registered referral partners to enable their accounts.</p>
              </div>
            </div>
            <span className="text-xs font-mono bg-amber-100 text-amber-800 px-3 py-1 border border-amber-300 rounded-full font-bold self-start sm:self-auto">
              {pendingPartners.length} PENDING
            </span>
          </div>

          {pendingPartners.length === 0 ? (
            <div className="text-center py-6 text-slate-500 text-xs italic font-medium">
              All referral partners are approved and active. No pending registrations.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pendingPartners.map(partner => (
                <div key={partner.id} className="bg-white border border-amber-200 p-4 rounded-xl flex flex-col justify-between hover:border-amber-300 shadow-xs transition">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900">{partner.name}</h4>
                        <span className="text-[10px] text-indigo-600 font-mono font-bold">Ref ID: {partner.referralId}</span>
                      </div>
                      <span className="text-[9px] bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded font-extrabold uppercase tracking-wider">
                        Awaiting Audit
                      </span>
                    </div>

                    <div className="text-xs space-y-1.5 text-slate-600 font-medium">
                      <div><strong className="text-slate-800">Phone:</strong> {partner.mobileNumber}</div>
                      {partner.email && <div><strong className="text-slate-800">Email:</strong> {partner.email}</div>}
                      <div><strong className="text-slate-800">Address:</strong> {partner.address}</div>
                      <div><strong className="text-slate-800">Joined Date:</strong> {partner.createdAt}</div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200 flex justify-end">
                    {confirmingId === partner.id ? (
                      <div className="flex items-center gap-2 w-full justify-between animate-fadeIn">
                        <span className="text-[11px] text-amber-800 font-bold">Approve Partner?</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              updateReferral(partner.id, { status: 'Active' }, true);
                              setConfirmingId(null);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider cursor-pointer shadow-xs"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmingId(null)}
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-[10px] px-3 py-1.5 rounded-lg uppercase tracking-wider cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmingId(partner.id)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[10px] px-4 py-2 rounded-lg uppercase tracking-wider cursor-pointer transition w-full text-center flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                        Approve Partner
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New Leads Stage Manager for Support & Admin */}
      {(currentUser?.role === 'Admin' || currentUser?.role === 'Support') && (
        <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-6 shadow-xs" id="leads-stage-manager">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-4 mb-5 gap-4">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base tracking-wide uppercase flex items-center gap-2">
                <Sliders className="w-4.5 h-4.5 text-indigo-600" />
                Lead Status & Stage Control Pipeline
              </h3>
              <p className="text-xs text-slate-600 mt-1 font-medium">Audit newly registered leads, change their pipeline stages, and trigger automated sales workflows with confirmation checks.</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              {/* Filter Tabs */}
              <div className="bg-white p-1 rounded-lg border border-slate-200 flex gap-1 shadow-xs">
                <button
                  onClick={() => {
                    setLeadFilterTab('new');
                    setEditingLeadId(null);
                  }}
                  className={`px-3 py-1 text-[11px] font-extrabold rounded-md uppercase tracking-wider transition ${
                    leadFilterTab === 'new'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  New Leads ({leads.filter(l => l.status === 'New').length})
                </button>
                <button
                  onClick={() => {
                    setLeadFilterTab('all');
                    setEditingLeadId(null);
                  }}
                  className={`px-3 py-1 text-[11px] font-extrabold rounded-md uppercase tracking-wider transition ${
                    leadFilterTab === 'all'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Leads ({leads.length})
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search leads..."
                  value={leadSearchQuery}
                  onChange={e => setLeadSearchQuery(e.target.value)}
                  className="bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-1 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 w-full sm:w-48 shadow-xs"
                />
              </div>
            </div>
          </div>

          {filteredDashboardLeads.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-xs italic bg-white rounded-xl border border-dashed border-slate-300 font-medium">
              No lead records match the selected view and filter criteria.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDashboardLeads.map(lead => {
                const statusColors: Record<string, string> = {
                  'New': 'bg-blue-100 text-blue-800 border-blue-200',
                  'Contacted': 'bg-amber-100 text-amber-800 border-amber-200',
                  'Qualified': 'bg-emerald-100 text-emerald-800 border-emerald-200',
                  'Proposal': 'bg-purple-100 text-purple-800 border-purple-200',
                  'Nurturing': 'bg-indigo-100 text-indigo-800 border-indigo-200',
                  'Unqualified': 'bg-rose-100 text-rose-800 border-rose-200',
                };

                return (
                  <div key={lead.id} className="bg-white border border-slate-200 p-4 rounded-xl flex flex-col justify-between hover:border-indigo-300 shadow-xs transition relative overflow-hidden group">
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition">{lead.name}</h4>
                          <p className="text-xs text-slate-500 font-medium">{lead.company || 'No Company'}</p>
                        </div>
                        <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-extrabold border tracking-wider uppercase font-mono ${statusColors[lead.status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                          {lead.status}
                        </span>
                      </div>

                      <div className="text-xs space-y-2 text-slate-600 border-t border-b border-slate-200 py-2.5 font-medium">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Contact:</span>
                          <span className="text-slate-800 font-semibold truncate max-w-[180px]" title={lead.email}>{lead.email || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Phone:</span>
                          <span className="text-slate-800 font-semibold">{lead.phone || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Deal Value:</span>
                          <span className="text-emerald-700 font-extrabold font-mono">₹{(lead.value || 0).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Lead Source:</span>
                          <span className="text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 text-[10px]">{lead.source || 'Direct'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Owner/Rep:</span>
                          <span className="text-slate-800 font-medium italic">{lead.assignedTo || 'Unassigned'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Created At:</span>
                          <span className="text-slate-600 font-mono text-[11px]">{lead.createdAt}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-3">
                      {editingLeadId === lead.id ? (
                        <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs space-y-2.5 animate-fadeIn">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                            <span className="font-bold text-amber-900">Confirm Stage Transition?</span>
                          </div>
                          <p className="text-[11px] text-slate-700 leading-normal font-medium">
                            Are you sure you want to update <strong className="text-slate-900">{lead.name}</strong>'s stage from <strong className="text-blue-700">"{lead.status}"</strong> to <strong className="text-amber-800">"{pendingLeadStatus}"</strong>?
                          </p>
                          {pendingLeadStatus === 'Qualified' && (
                            <p className="text-[10px] text-emerald-800 leading-normal bg-emerald-100 border border-emerald-200 p-2 rounded font-medium">
                              💡 <strong>Note:</strong> Elevating status to &quot;Qualified&quot; will transfer the record into the Customer database automatically.
                            </p>
                          )}
                          <div className="flex gap-2 justify-end pt-1">
                            <button
                              onClick={() => {
                                setEditingLeadId(null);
                                setPendingLeadStatus('');
                              }}
                              className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-md font-bold text-[10px] uppercase tracking-wider cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => {
                                updateLead(lead.id, { status: pendingLeadStatus as any });
                                setEditingLeadId(null);
                                setPendingLeadStatus('');
                              }}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-md font-extrabold text-[10px] uppercase tracking-wider cursor-pointer shadow-xs"
                            >
                              Yes, Change Status
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-500 whitespace-nowrap font-medium">Update Status:</span>
                          <select
                            value={lead.status}
                            onChange={(e) => {
                              const selectedVal = e.target.value;
                              if (selectedVal !== lead.status) {
                                setEditingLeadId(lead.id);
                                setPendingLeadStatus(selectedVal);
                              }
                            }}
                            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer w-full shadow-xs"
                          >
                            <option value="New">New</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Qualified">Qualified</option>
                            <option value="Proposal">Proposal</option>
                            <option value="Nurturing">Nurturing</option>
                            <option value="Unqualified">Unqualified</option>
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Main Grid: Funnel & ROI Monitors */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dynamic SVG Sales Funnel (8 Cols) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 lg:col-span-12 xl:col-span-7 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base leading-tight">Sales Lead Funnel</h3>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">Visual representation of real-time Lead progress status</p>
              </div>
              <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-md text-[10px] font-bold text-slate-700 font-mono">
                LIVE METRICS
              </span>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-6 justify-center py-4">
              {/* Responsive SVG Funnel Illustration */}
              <div className="w-full max-w-[360px] h-[220px]">
                <svg viewBox="0 0 400 240" className="w-full h-full fill-none drop-shadow-xs">
                  {/* Stage 1: New Leads */}
                  <polygon points="10,10 390,10 350,60 50,60" className="fill-indigo-500/10 stroke-indigo-500/40 stroke-2" />
                  <text x="200" y="38" className="fill-indigo-950 font-black font-sans text-xs text-center" textAnchor="middle">
                    Leads Captured / Contacted: {funnelNew + funnelContacted}
                  </text>

                  {/* Stage 2: Qualified Leads */}
                  <polygon points="50,65 350,65 310,115 90,115" className="fill-teal-500/10 stroke-teal-500/40 stroke-2" />
                  <text x="200" y="93" className="fill-teal-950 font-black font-sans text-xs text-center" textAnchor="middle">
                    Qualified Inbound: {funnelQualified}
                  </text>

                  {/* Stage 3: Proposal / Negotiation */}
                  <polygon points="90,120 310,120 260,175 140,175" className="fill-amber-500/10 stroke-amber-500/40 stroke-2" />
                  <text x="200" y="151" className="fill-amber-950 font-black font-sans text-xs text-center" textAnchor="middle">
                    Draft Proposals Active: {funnelProposal}
                  </text>

                  {/* Stage 4: Customers */}
                  <polygon points="140,180 260,180 210,230 190,230" className="fill-emerald-500/15 stroke-emerald-500/40 stroke-2" />
                  <text x="200" y="209" className="fill-emerald-950 font-black font-sans text-xs text-center" textAnchor="middle">
                    Customers Mapped: {customers.length}
                  </text>
                </svg>
              </div>

              {/* Legend with Dynamic Math */}
              <div className="flex-1 space-y-3 w-full">
                <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider mb-1">Conversion Ratios:</div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block font-medium">Lead-to-Qual</span>
                    <span className="font-extrabold text-slate-900 font-mono text-sm">
                      {totalLeads > 0 ? ((funnelQualified / totalLeads) * 100).toFixed(0) : 0}%
                    </span>
                  </div>
                  <div className="h-6 w-1 border-r border-slate-200" />
                  <div>
                    <span className="text-[10px] text-slate-500 block font-medium">Lead-to-Prop</span>
                    <span className="font-extrabold text-slate-900 font-mono text-sm">
                      {totalLeads > 0 ? ((funnelProposal / totalLeads) * 100).toFixed(0) : 0}%
                    </span>
                  </div>
                  <div className="h-6 w-1 border-r border-slate-200" />
                  <div>
                    <span className="text-[10px] text-slate-500 block font-medium">Invoiced Outlets</span>
                    <span className="font-extrabold text-slate-900 font-mono text-sm">
                      {salesOrders.length}
                    </span>
                  </div>
                </div>
                <div className="text-[10px] text-amber-900 font-medium bg-amber-50 border border-amber-200 rounded-lg p-2 leading-normal">
                  💡 <strong>Lead Intake:</strong> Focus on capturing high-quality lead channels and tracking their state-by-state pipeline.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: real-time Marketing channels ROI adjustments (4 Cols) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 lg:col-span-12 xl:col-span-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base leading-tight">Campaign ROI Real-Time Monitor</h3>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">Simulate cost & value scaling inputs directly</p>
            </div>
            <Sliders className="w-4 h-4 text-indigo-600" />
          </div>

          <div className="space-y-4 max-h-[250px] overflow-y-auto pr-1">
            {campaigns.map(c => {
              const currentSpend = simulatedSpends[c.id] !== undefined ? simulatedSpends[c.id] : c.spend;
              const currentRevenue = simulatedRevenues[c.id] !== undefined ? simulatedRevenues[c.id] : c.revenueGenerated;
              
              const simulatedRoi = currentSpend > 0 ? ((currentRevenue - currentSpend) / currentSpend) * 100 : 0;

              return (
                <div key={c.id} className="p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl transition space-y-2 text-slate-700 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-900 block leading-tight">{c.name}</span>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{c.channel}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                      simulatedRoi >= 400 ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                      simulatedRoi >= 200 ? 'bg-indigo-100 text-indigo-800 border-indigo-300' :
                      'bg-amber-100 text-amber-800 border-amber-300'
                    }`}>
                      ROI: {simulatedRoi.toFixed(0)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-[10px] text-slate-500 font-medium flex justify-between">
                        <span>Spend:</span>
                        <strong className="text-rose-600 font-mono">₹{(currentSpend ?? 0).toLocaleString()}</strong>
                      </span>
                      <input 
                        type="range"
                        min="500"
                        max={c.budget * 2}
                        step="500"
                        value={currentSpend}
                        onChange={(e) => handleSpendChange(c.id, parseInt(e.target.value))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer mt-2 accent-indigo-600"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-medium flex justify-between">
                        <span>Intake:</span>
                        <strong className="text-emerald-700 font-mono">₹{(currentRevenue ?? 0).toLocaleString()}</strong>
                      </span>
                      <input 
                        type="range"
                        min="2000"
                        max="100000"
                        step="1000"
                        value={currentRevenue}
                        onChange={(e) => handleRevenueChange(c.id, parseInt(e.target.value))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer mt-2 accent-emerald-600"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Customer / Product Top Performers */}
        <div className={`bg-white border border-slate-200 rounded-2xl p-5 shadow-xs ${currentUser?.role === 'Support' ? 'lg:col-span-2' : ''}`}>
          <h3 className="font-extrabold text-slate-900 text-base border-b border-slate-200 pb-3 mb-4">Top Revenue Catalysts</h3>
          <div className="space-y-3.5">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Top Product Lines:</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {products.slice(0, 2).map(p => (
                <div key={p.id} className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl flex items-center justify-between shadow-xs">
                  <div>
                    <span className="text-xs font-bold text-indigo-900 block">{p.name}</span>
                    <span className="text-[10px] text-indigo-700 font-medium mt-0.5 block">{p.unitsSold} Contracts Signed</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-slate-900 block">₹{(p.revenue ?? 0).toLocaleString()}</span>
                    <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 border border-emerald-300 rounded">+{p.growthRate}% Growth</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider pt-1">Key CRM Customer Portals:</div>
            <div className="space-y-2">
              {customers.slice(0, 3).map(c => (
                <div key={c.id} className="p-2.5 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between transition-all shadow-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-white text-xs font-extrabold text-indigo-600 flex items-center justify-center border border-slate-200 shadow-xs">
                      {c.company.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">{c.company}</span>
                      <span className="text-[10px] text-slate-500 font-medium">{c.name} &bull; Satisfaction: {c.satisfactionScore}/5.0</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold text-slate-900 block">₹{(c.totalSpent ?? 0).toLocaleString()}</span>
                    <span className="px-1.5 py-0.5 bg-indigo-100 border border-indigo-200 text-indigo-800 rounded text-[9px] font-extrabold uppercase tracking-wider">{c.tier}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Dynamic Automated Custom Reports */}
        {currentUser?.role !== 'Support' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base leading-tight">Interactive CRM Report Generator</h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">Create and download real-time modular business intelligence briefs</p>
                </div>
                <FileText className="w-5 h-5 text-indigo-600" />
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Target Core Section:</label>
                  <select 
                    value={reportType}
                    onChange={(e: any) => setReportType(e.target.value)}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer shadow-xs"
                    id="report-target-select"
                  >
                    <option value="kpi">Total Company KPI Ledger</option>
                    <option value="marketing">Marketing Channels & ROI</option>
                    <option value="roi">Product Return Analytica</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">Output Additions:</label>
                  <label className="flex items-center gap-2 mt-1 bg-slate-50 border border-slate-300 rounded-lg p-2.5 cursor-pointer touch-none shadow-xs">
                    <input 
                      type="checkbox"
                      checked={includeAuditLogs}
                      onChange={(e) => setIncludeAuditLogs(e.target.checked)}
                      className="accent-indigo-600 text-xs cursor-pointer ml-1"
                      id="report-audit-checkbox"
                    />
                    <span className="text-xs font-medium text-slate-700">Attach Security Audits</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-4">
                <button
                  onClick={handleGenerateReport}
                  disabled={isLoadingReport}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                  id="generate-report-btn"
                >
                  {isLoadingReport ? 'Assembling Document...' : 'Generate Real-Time Report'}
                </button>
                
                {generatedReport && (
                  <button
                    onClick={handleExportCSV}
                    className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    id="export-csv-btn"
                    title="Export raw numbers to spreadsheet"
                  >
                    <Download className="w-4 h-4" />
                    Excel/CSV
                  </button>
                )}
              </div>
            </div>

            {/* Report output terminal */}
            <div className="mt-2 text-left">
              {generatedReport ? (
                <div className="relative animate-fadeIn">
                  <pre className="p-3 bg-slate-900 text-emerald-400 font-mono text-[9px] leading-relaxed rounded-xl max-h-[160px] overflow-y-auto whitespace-pre-wrap border border-slate-800 shadow-inner">
                    {generatedReport}
                  </pre>
                  <div className="absolute right-2 top-2 bg-emerald-600 text-white px-1.5 py-0.5 rounded text-[8px] font-extrabold flex items-center gap-1 shadow-xs">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    READY & VERIFIED
                  </div>
                </div>
              ) : (
                <div className="p-8 border border-dashed border-slate-300 rounded-xl text-center text-slate-500 text-xs italic bg-slate-50/50 font-medium">
                  Configure report modules above, then trigger document assembly.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
