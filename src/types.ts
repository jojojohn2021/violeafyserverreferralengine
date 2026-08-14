export type UserRole = 'Admin' | 'Sales' | 'Marketing' | 'Support' | 'Referral Team';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  avatar: string;
  team: string;
  mobileNumber?: string;
  password?: string;
}

export interface Permission {
  module: string;
  read: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export interface RolePermissions {
  Admin: Permission[];
  Sales: Permission[];
  Marketing: Permission[];
  Support: Permission[];
  'Referral Team': Permission[];
}

export interface Lead {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  status: 'New' | 'Contacted' | 'Qualified' | 'Proposal' | 'Nurturing' | 'Unqualified';
  score: number; // 0 to 100 lead score
  source: string;
  assignedTo: string; // Sales Rep Name
  createdAt: string;
  value: number;
  referralCode?: string;
  referralPartner?: string;
  pincode?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Pending' | 'Completed';
  assignedTo: string;
  category: 'Call' | 'Email' | 'Meeting' | 'Demo' | 'Task';
  linkedTo?: {
    type: 'Lead' | 'Customer';
    id: string;
    name: string;
  };
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  start: string;
  end: string;
  type: 'Meeting' | 'Demo' | 'FollowUp' | 'CampaignRun';
  color: string;
  linkedTo?: string; // Lead or Customer name
}

export interface ProductPerformance {
  id: string;
  name: string;
  sku: string;
  packingSize: string;
  unit: string;
  onlinePrice: number;
  shopPrice: number;
  notes: string;
  unitsSold: number;
  revenue: number;
  growthRate: number; // percentage
  stock: number;
  amazonSales: number;
  flipkartSales: number;
  meeshoSales: number;
  vamjoSales: number;
  whatsappSales: number;
  countersaleSales: number;
  gstPercentage?: number;
  stockIn?: number;
  stockOut?: number;
  vamjoWeblink?: string;
  amazonWeblink?: string;
  flipkartWeblink?: string;
  meeshoWeblink?: string;
  category?: string;
  brand?: string;
  brandOwner?: string;
  // Firebase Storage - main product image
  imageUrl?: string;
  storagePath?: string;
  // Product Master fields
  images?: string[];
  description?: string;
  ingredients?: string;
  specifications?: string;
  variants?: string;
  stockAvailability?: string;
  offerPrice?: number;
  mrp?: number;
  discount?: number;
  rating?: number;
  reviewsCount?: number;
  videos?: string[];
}

export interface CustomerPerformance {
  id: string;
  name: string;
  company: string;
  email: string;
  mobileNumber: string;
  address: string;
  state: string;
  district: string;
  pincode?: string;
  totalSpent: number;
  dealsClosed: number;
  satisfactionScore: number; // 1-5
  lastOrderDate: string;
  tier: 'Platinum' | 'Gold' | 'Silver' | 'Bronze';
  partnerName?: string;
  isFromLead?: boolean;
  leadId?: string;
  referralCode?: string;
  password?: string;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: 'Google Ads' | 'Facebook' | 'LinkedIn' | 'WhatsApp Blast' | 'Email Newsletter';
  status: 'Active' | 'Paused' | 'Completed' | 'Planned';
  budget: number;
  spend: number;
  leadsGenerated: number;
  conversions: number;
  revenueGenerated: number;
  roi: number; // ROI percentage
  startDate: string;
  endDate: string;
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  category: 'Welcome' | 'FollowUp' | 'Promotion' | 'Alert';
  body: string;
  variables: string[];
}

export interface WhatsAppSequenceStep {
  id: string;
  delayHours: number;
  templateId: string;
  isActive: boolean;
}

export interface WhatsAppMessage {
  id: string;
  phone: string;
  direction: 'Incoming' | 'Outgoing';
  content: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  leadId?: string;
  templateName?: string;
}

export interface SystemAuditLog {
  id: string;
  timestamp: string;
  user: string;
  role: UserRole;
  action: string;
  details: string;
  status: 'success' | 'warning' | 'denied';
}

export interface CommissionSlab {
  type: 'percentage' | 'fixed';
  value: number;
}

export interface ReferralCommissionRule {
  productId: string;
  onlineSlab: CommissionSlab;
  shopSlab: CommissionSlab;
}

export interface Referral {
  id: string;
  referralId: string;
  name: string;
  mobileNumber: string;
  email?: string;
  address: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankName?: string;
  branch?: string;
  ifscCode?: string;
  upiId?: string;
  createdAt: string;
  status: 'Active' | 'Pending Approval' | 'Suspended';
  securityRoleProfile?: UserRole;
  photo?: string;
  password?: string;
  commissions?: ReferralCommissionRule[];
  referredById?: string;
  parentId?: string;
}

export interface SalesProduct {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  gstPercentage?: number;
  category?: string;
  brand?: string;
  brandOwner?: string;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerCompany: string;
  products: SalesProduct[];
  totalValue: number;
  paymentStatus: 'Paid' | 'Pending' | 'Overdue' | 'Refunded';
  deliveryStatus: 'Pending' | 'Shipped' | 'Delivered' | 'Cancelled';
  assignedTo: string;
  createdAt: string;
  paymentMethod: 'Cash' | 'Bank Transfer' | 'Stripe' | 'UPI' | 'Credit Card';
  invoiceDate?: string;
  pickupDate?: string;
  courierAgency?: string;
  courierCharges?: number;
  contactNo?: string;
  referralCode?: string;
  orderType?: 'Online' | 'Shop';
  salesChannel?: 'Amazon' | 'Flipkart' | 'Vamjo' | 'Meesho' | 'Shop' | 'Website' | 'Distributor' | 'Other Marketplace' | string;
}

export interface PartnerPayout {
  id: string; // RequestID
  partnerId: string; // PartnerID (references Referral.id)
  partnerName: string; // Partner Name
  partnerMobile: string;
  amount: number; // RequestAmount
  paymentMethod: 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque';
  payoutDate: string; // RequestDate
  notes?: string;
  referenceNumber?: string; // PaymentReference
  status?: 'Draft' | 'Pending Approval' | 'Approved' | 'Processing' | 'Paid' | 'Rejected' | 'Ready for disburse' | 'Settled';
  approvedBy?: string; // ApprovedBy
  approvedDate?: string; // ApprovedDate
  rejectionReason?: string; // RejectionReason
  paidDate?: string; // PaidDate
  bankAccountNumber?: string;
  upiId?: string;
}

export interface Wallet {
  id: string; // WalletID
  partnerId: string; // PartnerID
  totalBalance: number; // Total Balance
  availableBalance: number; // Available Balance
  pendingApprovalAmount: number; // Pending Approval Amount
  processingAmount: number; // Processing Amount
  paidAmount: number; // Paid Amount
}

export interface WalletLedger {
  id: string; // LedgerID
  partnerId: string; // PartnerID
  transactionType: 'Credit' | 'Debit';
  amount: number;
  referenceType: 'Commission' | 'Payout';
  referenceId: string; // ReferenceID
  createdDate: string; // CreatedDate
}

export interface PayoutNotification {
  id: string;
  partnerId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  timestamp: string;
  isRead: boolean;
}

export interface BrandConfig {
  logoType: 'fruits_flowers' | 'apps_grid' | 'initial' | 'custom_url';
  logoUrl?: string;
  imageUrl: string;
  imageType: 'preset' | 'custom_url' | 'uploaded';
  brandName: string;
  brandTagline: string;
  welcomeHeader: string;
  layoutStyle: 'split' | 'backdrop' | 'compact';
  overlayOpacity: number;
}

export interface ReferralChain {
  id: string; // unique ID ('chainId_partnerId_levelNo')
  chainId: string; // Represents the owner's partner ID
  partnerId: string; // Partner in the chain at that level
  levelNo: number; // 1 to 5
  activeFlag: boolean;
}

export interface ChainHistory {
  id: string; // HistoryID
  chainId: string; // Owner partner ID whose chain they were removed from
  partnerId: string; // Removed partner ID
  removalOrder: number; // 1 (1st), 2 (2nd), 3 (3rd), etc
  overridePercent: number; // calculated overlay %: 10, 5, 2, or 0
  removalDate: string;
}

export interface CommissionTransaction {
  id: string; // TransactionID
  saleId: string; // References SalesOrder.id
  partnerId: string; // Commission receiver ID
  commissionType: 'Referral Commission' | 'Performance Commission' | 'Override Commission' | 'Direct' | 'Level' | 'Override';
  commissionAmount: number;
  transactionDate: string;
}

export interface PerformanceLevelMaster {
  id: string; // PerformanceLevelID
  levelName: string; // Bronze / Silver / Gold / Platinum
  targetAmount: number; // Required Sales
  additionalCommissionPercent: number; // Bonus Commission %
  periodType: 'Monthly' | 'Quarterly' | 'Yearly' | 'Product' | 'Campaign Period';
  activeFlag: 'Active' | 'Inactive';
  targetType?: 'Period' | 'Product';
  productTargets?: { [productId: string]: number | { targetAmount: number; bonusPercent: number } };
  partnerId?: string; // Optional: specific to a single partner
}

export interface PartnerPerformance {
  id: string; // PartnerPerformanceID
  partnerId: string; // Referral Partner
  periodStartDate: string; // Target Period Start
  periodEndDate: string; // Target Period End
  totalSales: number; // Achieved Sales
  performanceLevelId: string; // Achieved Level (ID or 'None')
  additionalCommissionPercent: number; // Earned Bonus %
  status: 'Active' | 'Expired';
}

export interface ProductLevelCommission {
  id: string; // typically `${productId}_${partnerId}`
  productId: string;
  partnerId: string; // Mandatory referral partner linked to this commission allocation
  level1: number; // Level 1 commission percentage
  level2: number; // Level 2 commission percentage
  level3: number; // Level 3 commission percentage
  level4: number; // Level 4 commission percentage
  level5: number; // Level 5 commission percentage
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'influencer';
  text: string;
  timestamp: string; // ISO string
  imageUrl?: string;
}

// Shopping Platform Extension Interfaces
export interface ShoppingCartItem {
  id: string;
  userId: string;
  productId: string;
  quantity: number;
  savedForLater?: boolean;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
  photos?: string[];
  videos?: string[];
}

export interface CustomerAddress {
  id: string;
  userId: string;
  name: string;
  mobileNumber: string;
  addressLine: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed' | 'free_shipping';
  value: number;
  minOrderValue?: number;
  maxDiscount?: number;
  isActive: boolean;
  expiryDate: string;
  description: string;
}

export interface DeliveryCharge {
  id: string;
  pincode: string;
  charge: number;
}

export interface OrderDeliveryTracking {
  id: string;
  orderId: string;
  status: 'Order Confirmed' | 'Packed' | 'Shipped' | 'Out For Delivery' | 'Delivered' | 'Cancelled';
  updatedAt: string;
  courierName?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  history: { status: string; timestamp: string; note: string }[];
}

export interface OrderReturnRequest {
  id: string;
  orderId: string;
  type: 'Return' | 'Replacement';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Completed';
  createdAt: string;
  processedBy?: string;
  processedAt?: string;
}

export interface OrderRefund {
  id: string;
  orderId: string;
  paymentId: string;
  amount: number;
  status: 'Pending' | 'Completed' | 'Failed';
  referenceNumber?: string;
  createdAt: string;
}

export interface PaymentGatewaySetting {
  id: string;
  gateway_name: string;
  merchant_key: string;
  merchant_salt: string;
  environment: 'Test' | 'Production';
  success_url: string;
  failure_url: string;
  webhook_url?: string;
  payment_description?: string;
  currency: string;
  status: 'Enabled' | 'Disabled';
  logo_url?: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  amount: number;
  paymentMethod: 'UPI' | 'Credit Card' | 'Debit Card' | 'Net Banking' | 'Wallet' | 'COD' | string;
  gateway: 'Razorpay' | 'Cashfree' | 'PhonePe' | 'PayU' | 'CCAvenue' | 'COD' | string;
  status: 'Initiated' | 'Success' | 'Failed' | 'Refunded';
  transactionReference: string;
  environment: 'Test' | 'Live';
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  statusHistory: Array<{ status: string; timestamp: string; note: string }>;
  logs: Array<{ timestamp: string; action: string; details: string }>;
}


// Influencer Marketing Interfaces
export interface Influencer {
  id: string;
  name: string;
  handle: string;
  platform: 'Instagram' | 'YouTube' | 'TikTok' | 'Facebook' | 'Twitter';
  followers: number;
  niche: string;
  email: string;
  phone?: string;
  mobileNumber?: string;
  whatsappNumber?: string;
  contactNumber?: string;
  gpayNumber?: string;
  ratingScore: number; // 1-100 rating based on previous work
  notes?: string;
  referralCode?: string; // used to link transactions in the ERP
  chatHistory?: ChatMessage[];
  avatarUrl?: string;

  // Added directory fields
  influencerId?: string;
  instagramHandle?: string;
  facebook?: string;
  youtube?: string;
  engagementPercent?: number;
  state?: string;
  district?: string;
  city?: string;
  pincode?: string;
  language?: string;
  category?: string;
  mobile?: string;
  whatsappMobile?: string;
  amazonWishlist?: string;
  upi?: string;
  collaborationType?: string;
  productSent?: string;
  payment?: string;
  campaign?: string;
  reelLink?: string;
  storyLink?: string;
  couponCode?: string;
  salesGenerated?: number;
  leads?: number;
  roi?: number;
  status?: string;
}

export interface InfluencerCampaign {
  id: string;
  name: string;
  status: 'Planned' | 'Active' | 'Paused' | 'Completed';
  budget: number;
  startDate: string;
  endDate: string;
  targetProductIds: string[];
  goal: string;
  advertisingCost: number;
  otherExpenses: number;
}

export interface InfluencerCollaboration {
  id: string;
  campaignId: string;
  influencerId: string;
  status: 'Proposed' | 'Negotiating' | 'Signed' | 'Active' | 'Completed';
  agreedFee: number;
  notes?: string;
}

export interface InfluencerDispatch {
  id: string;
  collaborationId: string;
  productId: string;
  productCost: number;
  shippingCost: number;
  dispatchType: 'Free Sample' | 'Amazon Purchase';
  amazonOrderId?: string;
  reimbursementAmount: number;
  trackingNumber?: string;
  dispatchDate: string;
  deliveryStatus: 'Pending' | 'Shipped' | 'Delivered' | 'Reimbursed';
}

export interface InfluencerPayment {
  id: string;
  collaborationId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Stripe' | 'PayPal' | 'Cash';
  status: 'Pending' | 'Paid';
  referenceNumber?: string;
}

export interface InfluencerContent {
  id: string;
  collaborationId: string;
  deliverableType: 'Reel' | 'Post' | 'Story' | 'YouTube Video' | 'TikTok Video';
  link: string;
  liveDate?: string;
  status: 'Pending Draft' | 'Approved' | 'Live';
  views: number;
  likes: number;
  comments: number;
  engagementRate?: number; // percent
}





