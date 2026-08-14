import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
  UserRole, User, Permission, RolePermissions, Lead, Task, 
  CalendarEvent, ProductPerformance, CustomerPerformance, MarketingCampaign, 
  WhatsAppTemplate, WhatsAppSequenceStep, WhatsAppMessage, SystemAuditLog, Referral,
  SalesOrder, SalesProduct, PartnerPayout, BrandConfig, ReferralChain, ChainHistory,
  CommissionTransaction, ProductLevelCommission, PerformanceLevelMaster, PartnerPerformance,
  Wallet, WalletLedger, PayoutNotification,
  Influencer, InfluencerCampaign, InfluencerCollaboration, InfluencerDispatch, 
  InfluencerPayment, InfluencerContent,
  ShoppingCartItem, WishlistItem, ProductReview, CustomerAddress, Coupon, 
  OrderDeliveryTracking, OrderReturnRequest, OrderRefund, PaymentTransaction, PaymentGatewaySetting, DeliveryCharge
} from './types';
import { db, auth, initError } from './firebase';
import { 
  signInAnonymously, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut 
} from 'firebase/auth';
import { logFirestoreError, createFirestoreException } from './utils/firestoreLogger';
import { FirestoreErrorState } from './components/FirestoreErrorBanner';
import {
  userRepository,
  productRepository,
  orderRepository,
  customerRepository,
  leadRepository,
  taskRepository,
  eventRepository,
  campaignRepository,
  referralRepository,
  whatsAppMessageRepository,
  whatsAppSequenceRepository,
  whatsAppTemplateRepository,
  payoutRepository,
  auditLogRepository,
  influencerRepository,
  influencerCampaignRepository,
  influencerCollaborationRepository,
  influencerDispatchRepository,
  influencerPaymentRepository,
  influencerContentRepository,
  brandConfigRepository,
  rolePermissionsRepository
} from './repositories/repositories';

export interface CRMContextType {
  currentUser: User;
  setRole: (role: UserRole) => void;
  permissions: RolePermissions;
  hasAccess: (module: string, action: 'read' | 'create' | 'edit' | 'delete') => boolean;
  updatePermission: (role: UserRole, module: string, action: 'read' | 'create' | 'edit' | 'delete', value: boolean) => void;
  
  // Authentication properties (Firebase Authentication)
  isLoggedIn: boolean;
  loginWithEmailPassword: (email: string, password: string) => Promise<{ success: boolean; user?: User; error?: string }>;
  registerWithEmailPassword: (email: string, password: string, name: string, role?: UserRole) => Promise<{ success: boolean; user?: User; error?: string }>;
  resetPasswordWithEmail: (email: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  registeredUsers: User[];
  addUser: (user: Omit<User, "id">) => Promise<boolean>;
  updateUser: (id: string, updates: Partial<User>) => Promise<boolean>;
  deleteUser: (id: string) => Promise<boolean>;

  leads: Lead[];
  addLead: (lead: Omit<Lead, 'id' | 'createdAt'>) => Promise<void>;
  updateLead: (id: string, updates: Partial<Lead>) => Promise<void>;
  deleteLead: (id: string) => Promise<void>;
  syncCustomersToWhatsAppContacts: () => { successCount: number; skippedCount: number; permissionDenied?: boolean };
  
  tasks: Task[];
  addTask: (task: Omit<Task, 'id' | 'status'>, isRemoteSync?: boolean) => Promise<void>;
  updateTask: (id: string, updates: Partial<Task>, isRemoteSync?: boolean) => Promise<void>;
  deleteTask: (id: string, isRemoteSync?: boolean) => Promise<void>;
  
  calendarEvents: CalendarEvent[];
  addCalendarEvent: (event: Omit<CalendarEvent, 'id'>, isRemoteSync?: boolean) => Promise<void>;
  updateCalendarEvent: (id: string, updates: Partial<CalendarEvent>, isRemoteSync?: boolean) => Promise<void>;
  deleteCalendarEvent: (id: string, isRemoteSync?: boolean) => Promise<void>;
  
  products: ProductPerformance[];
  updateProduct: (id: string, updates: Partial<ProductPerformance>) => Promise<void>;
  addProduct: (product: Omit<ProductPerformance, 'id'>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  
  customers: CustomerPerformance[];
  updateCustomer: (id: string, updates: Partial<CustomerPerformance>) => Promise<void>;
  addCustomer: (customer: Omit<CustomerPerformance, 'id'>, bypassPermissions?: boolean) => Promise<CustomerPerformance | undefined>;
  deleteCustomer: (id: string) => Promise<void>;

  referrals: Referral[];
  addReferral: (referral: Omit<Referral, 'id' | 'createdAt' | 'status'>, bypassPermissions?: boolean) => Promise<void>;
  updateReferral: (id: string, updates: Partial<Referral>, bypassPermissions?: boolean) => Promise<void>;
  deleteReferral: (id: string) => Promise<void>;
  
  payouts: PartnerPayout[];
  addPayout: (payout: Omit<PartnerPayout, 'id' | 'payoutDate'>) => Promise<void>;
  updatePayout: (id: string, updates: Partial<PartnerPayout>) => Promise<void>;
  clearAllPayouts: () => Promise<void>;
  
  campaigns: MarketingCampaign[];
  addCampaign: (campaign: Omit<MarketingCampaign, 'id'>) => Promise<void>;
  updateCampaign: (id: string, updates: Partial<MarketingCampaign>) => Promise<void>;
  deleteCampaign: (id: string) => Promise<void>;
  
  whatsAppMessages: WhatsAppMessage[];
  sendWhatsAppMessage: (phone: string, content: string, leadId?: string, templateName?: string) => Promise<void>;
  deleteLeadWhatsAppMessages: (leadId: string) => Promise<void>;
  deleteAllWhatsAppMessages: () => Promise<void>;
  whatsAppSequence: WhatsAppSequenceStep[];
  updateSequenceStep: (id: string, updates: Partial<WhatsAppSequenceStep>) => Promise<void>;
  whatsAppTemplates: WhatsAppTemplate[];
  
  auditLogs: SystemAuditLog[];
  addCustomAuditLog: (action: string, details: string, status?: 'success' | 'warning' | 'denied') => Promise<void>;
  clearAuditLogs: () => Promise<void>;
  clearAllData: () => Promise<void>;
  removeUnlinkedRecords: () => {
    unlinkedReferralCount: number;
    unlinkedPayoutCount: number;
    unlinkedOrderCount: number;
    unlinkedTaskCount: number;
    unlinkedEventCount: number;
  };

  salesOrders: SalesOrder[];
  addSalesOrder: (order: Omit<SalesOrder, 'id' | 'orderNumber' | 'createdAt'>, bypassPermissionCheck?: boolean) => Promise<void>;
  updateSalesOrder: (id: string, updates: Partial<SalesOrder>) => Promise<void>;
  deleteSalesOrder: (id: string) => Promise<void>;
  deleteAllSalesOrders: () => Promise<void>;
  
  referralChains: ReferralChain[];
  addReferralChain: (chain: ReferralChain) => void;
  chainHistories: ChainHistory[];
  addChainHistory: (history: ChainHistory) => void;
  commissionTransactions: CommissionTransaction[];
  addCommissionTransaction: (tx: CommissionTransaction) => void;
  
  productLevelCommissions: ProductLevelCommission[];
  updateProductLevelCommission: (productId: string, partnerId: string, levels: Omit<ProductLevelCommission, 'id' | 'productId' | 'partnerId'>) => void;
  deleteProductLevelCommission: (productId: string, partnerId: string) => void;

  wallets: Wallet[];
  walletLedgers: WalletLedger[];
  payoutNotifications: PayoutNotification[];
  addPayoutNotification: (notif: Omit<PayoutNotification, 'id' | 'timestamp' | 'isRead'>) => void;
  markPayoutNotificationAsRead: (id: string) => void;
  clearPayoutNotifications: (partnerId: string) => void;

  performanceLevels: PerformanceLevelMaster[];
  updatePerformanceLevel: (id: string, updates: Partial<PerformanceLevelMaster>) => void;
  addPerformanceLevel: (level: Omit<PerformanceLevelMaster, 'id'>) => void;
  deletePerformanceLevel: (id: string) => void;
  partnerPerformances: PartnerPerformance[];
  updatePartnerPerformance: (id: string, updates: Partial<PartnerPerformance>) => void;
  recalculatePartnerPerformances: () => void;

  influencers: Influencer[];
  addInfluencer: (item: Omit<Influencer, 'id'>) => Promise<void>;
  updateInfluencer: (id: string, updates: Partial<Influencer>) => Promise<void>;
  deleteInfluencer: (id: string) => Promise<void>;

  influencerCampaigns: InfluencerCampaign[];
  addInfluencerCampaign: (item: Omit<InfluencerCampaign, 'id'>) => Promise<void>;
  updateInfluencerCampaign: (id: string, updates: Partial<InfluencerCampaign>) => Promise<void>;
  deleteInfluencerCampaign: (id: string) => Promise<void>;

  influencerCollaborations: InfluencerCollaboration[];
  addInfluencerCollaboration: (item: Omit<InfluencerCollaboration, 'id'>) => Promise<void>;
  updateInfluencerCollaboration: (id: string, updates: Partial<InfluencerCollaboration>) => Promise<void>;
  deleteInfluencerCollaboration: (id: string) => Promise<void>;

  influencerDispatches: InfluencerDispatch[];
  addInfluencerDispatch: (item: Omit<InfluencerDispatch, 'id'>) => Promise<void>;
  updateInfluencerDispatch: (id: string, updates: Partial<InfluencerDispatch>) => Promise<void>;
  deleteInfluencerDispatch: (id: string) => Promise<void>;

  influencerPayments: InfluencerPayment[];
  addInfluencerPayment: (item: Omit<InfluencerPayment, 'id'>) => Promise<void>;
  updateInfluencerPayment: (id: string, updates: Partial<InfluencerPayment>) => Promise<void>;
  deleteInfluencerPayment: (id: string) => Promise<void>;

  influencerContents: InfluencerContent[];
  addInfluencerContent: (item: Omit<InfluencerContent, 'id'>) => Promise<void>;
  updateInfluencerContent: (id: string, updates: Partial<InfluencerContent>) => Promise<void>;
  deleteInfluencerContent: (id: string) => Promise<void>;

  syncingIndicator: boolean;
  lastSyncedAt: string;
  brandConfig: BrandConfig;
  updateBrandConfig: (updates: Partial<BrandConfig>) => Promise<void>;
  defaultFallbackRates: number[];
  updateDefaultFallbackRates: (rates: number[]) => void;
  recalculateAllMasterRecords: () => Promise<void>;

  customCategories: string[];
  setCustomCategories: React.Dispatch<React.SetStateAction<string[]>>;
  customBrands: {name: string, owner: string}[];
  setCustomBrands: React.Dispatch<React.SetStateAction<{name: string, owner: string}[]>>;
  customBrandOwners: string[];
  setCustomBrandOwners: React.Dispatch<React.SetStateAction<string[]>>;

  // General Shopping Platform State & Methods
  shoppingCart: ShoppingCartItem[];
  addToCart: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;

  wishlist: WishlistItem[];
  toggleWishlist: (productId: string) => void;

  productReviews: ProductReview[];
  addProductReview: (review: Omit<ProductReview, 'id' | 'createdAt'>) => void;

  customerAddresses: CustomerAddress[];
  addCustomerAddress: (address: Omit<CustomerAddress, 'id'>) => void;
  updateCustomerAddress: (id: string, updates: Partial<CustomerAddress>) => void;
  deleteCustomerAddress: (id: string) => void;

  coupons: Coupon[];
  applyCoupon: (code: string, orderValue: number) => Coupon | null;
  addCoupon: (coupon: Coupon) => void;

  orderDeliveryTracking: OrderDeliveryTracking[];
  updateDeliveryTracking: (orderId: string, status: OrderDeliveryTracking['status'], note: string) => void;

  orderReturnRequests: OrderReturnRequest[];
  addReturnRequest: (req: Omit<OrderReturnRequest, 'id' | 'createdAt' | 'status'>) => void;
  updateReturnRequest: (id: string, status: OrderReturnRequest['status']) => void;

  orderRefunds: OrderRefund[];
  addRefund: (ref: Omit<OrderRefund, 'id' | 'createdAt' | 'status'>) => void;
  updateRefund: (id: string, updates: Partial<OrderRefund>) => void;

  paymentTransactions: PaymentTransaction[];
  addPaymentTransaction: (tx: PaymentTransaction) => void;
  updatePaymentTransaction: (id: string, updates: Partial<PaymentTransaction>) => void;
  initiatePaymentFlow: (orderData: any, paymentMethod: string, gateway: string) => Promise<{ success: boolean; transaction?: PaymentTransaction; error?: string }>;
  verifyPaymentFlow: (transactionId: string, gatewayResponse: any) => Promise<{ success: boolean; order?: SalesOrder; transaction?: PaymentTransaction; error?: string }>;
  processRefund: (paymentId: string, amount: number, reason: string) => Promise<{ success: boolean; refund?: OrderRefund; error?: string }>;

  paymentGatewaySettings: PaymentGatewaySetting[];
  updatePaymentGatewaySetting: (id: string, updates: Partial<PaymentGatewaySetting>) => void;

  deliveryCharges: DeliveryCharge[];
  addDeliveryCharge: (charge: DeliveryCharge) => void;
  updateDeliveryCharge: (id: string, updates: Partial<DeliveryCharge>) => void;
  deleteDeliveryCharge: (id: string) => void;

  // Single Source of Truth & Error UI State
  firestoreError: FirestoreErrorState | null;
  dismissFirestoreError: () => void;
  reloadFirestoreData: () => Promise<void>;
  isLoadingFirestore: boolean;
}

const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  Admin: [
    { module: 'Dashboard', read: true, create: true, edit: true, delete: true },
    { module: 'Leads', read: true, create: true, edit: true, delete: true },
    { module: 'Tasks & Calendar', read: true, create: true, edit: true, delete: true },
    { module: 'Products & Clients', read: true, create: true, edit: true, delete: true },
    { module: 'Customer Directory', read: true, create: true, edit: true, delete: true },
    { module: 'Referral Hub', read: true, create: true, edit: true, delete: true },
    { module: 'Campaigns & ROI', read: true, create: true, edit: true, delete: true },
    { module: 'WhatsApp Integration', read: true, create: true, edit: true, delete: true },
    { module: 'Security Audit', read: true, create: true, edit: true, delete: true },
    { module: 'Sales Orders', read: true, create: true, edit: true, delete: true },
  ],
  Sales: [
    { module: 'Dashboard', read: true, create: false, edit: false, delete: false },
    { module: 'Leads', read: true, create: true, edit: true, delete: false },
    { module: 'Tasks & Calendar', read: true, create: true, edit: true, delete: true },
    { module: 'Products & Clients', read: true, create: false, edit: false, delete: false },
    { module: 'Customer Directory', read: true, create: true, edit: true, delete: false },
    { module: 'Referral Hub', read: true, create: true, edit: true, delete: false },
    { module: 'Campaigns & ROI', read: true, create: false, edit: false, delete: false },
    { module: 'WhatsApp Integration', read: true, create: true, edit: false, delete: false },
    { module: 'Security Audit', read: false, create: false, edit: false, delete: false },
    { module: 'Sales Orders', read: true, create: true, edit: true, delete: false },
  ],
  Marketing: [
    { module: 'Dashboard', read: true, create: false, edit: false, delete: false },
    { module: 'Leads', read: true, create: true, edit: true, delete: false },
    { module: 'Tasks & Calendar', read: true, create: true, edit: true, delete: true },
    { module: 'Products & Clients', read: true, create: false, edit: false, delete: false },
    { module: 'Customer Directory', read: true, create: false, edit: false, delete: false },
    { module: 'Referral Hub', read: true, create: true, edit: false, delete: false },
    { module: 'Campaigns & ROI', read: true, create: true, edit: true, delete: true },
    { module: 'WhatsApp Integration', read: true, create: true, edit: true, delete: false },
    { module: 'Security Audit', read: false, create: false, edit: false, delete: false },
    { module: 'Sales Orders', read: true, create: false, edit: false, delete: false },
  ],
  Support: [
    { module: 'Dashboard', read: true, create: false, edit: false, delete: false },
    { module: 'Leads', read: true, create: false, edit: true, delete: false },
    { module: 'Tasks & Calendar', read: true, create: true, edit: true, delete: true },
    { module: 'Products & Clients', read: true, create: false, edit: false, delete: false },
    { module: 'Customer Directory', read: true, create: false, edit: true, delete: false },
    { module: 'Referral Hub', read: true, create: false, edit: false, delete: false },
    { module: 'Campaigns & ROI', read: false, create: false, edit: false, delete: false },
    { module: 'WhatsApp Integration', read: true, create: true, edit: true, delete: false },
    { module: 'Security Audit', read: false, create: false, edit: false, delete: false },
    { module: 'Sales Orders', read: true, create: true, edit: true, delete: false },
  ],
  'Referral Team': [
    { module: 'Dashboard', read: true, create: false, edit: false, delete: false },
    { module: 'Leads', read: true, create: true, edit: false, delete: false },
    { module: 'Tasks & Calendar', read: false, create: false, edit: false, delete: false },
    { module: 'Products & Clients', read: true, create: false, edit: false, delete: false },
    { module: 'Customer Directory', read: true, create: false, edit: false, delete: false },
    { module: 'Referral Hub', read: true, create: true, edit: true, delete: false },
    { module: 'Campaigns & ROI', read: false, create: false, edit: false, delete: false },
    { module: 'WhatsApp Integration', read: false, create: false, edit: false, delete: false },
    { module: 'Security Audit', read: false, create: false, edit: false, delete: false },
    { module: 'Sales Orders', read: true, create: true, edit: true, delete: false },
  ]
};

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  logoType: 'fruits_flowers',
  logoUrl: '/Logo.png',
  imageUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1200',
  imageType: 'preset',
  brandName: 'Fruits n Flowers',
  brandTagline: 'Connect. Refer. Earn.',
  welcomeHeader: 'Login to Leafy Server',
  layoutStyle: 'split',
  overlayOpacity: 45,
};

export const mergeBrandConfig = (raw: any): BrandConfig => {
  const merged = { ...DEFAULT_BRAND_CONFIG };
  if (!raw) return merged;
  for (const key of Object.keys(DEFAULT_BRAND_CONFIG)) {
    const k = key as keyof BrandConfig;
    if (raw[k] !== undefined && raw[k] !== null) {
      (merged as any)[k] = raw[k];
    }
  }
  return merged;
};

const CRMContext = createContext<CRMContextType | undefined>(undefined);

export const CRMProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // State variables (UI state holding data directly retrieved from Firestore)
  const [registeredUsers, setRegisteredUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User>({
    id: 'user-guest',
    name: 'Authenticated User',
    role: 'Admin',
    email: 'user@viocrm.com',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop&q=80',
    team: 'Executive Leadership',
    mobileNumber: ''
  });
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);

  const [permissions, setPermissions] = useState<RolePermissions>(DEFAULT_ROLE_PERMISSIONS);
  const [brandConfig, setBrandConfig] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [products, setProducts] = useState<ProductPerformance[]>([]);
  const [customers, setCustomers] = useState<CustomerPerformance[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [payouts, setPayouts] = useState<PartnerPayout[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [whatsAppMessages, setWhatsAppMessages] = useState<WhatsAppMessage[]>([]);
  const [whatsAppSequence, setWhatsAppSequence] = useState<WhatsAppSequenceStep[]>([]);
  const [whatsAppTemplates, setWhatsAppTemplates] = useState<WhatsAppTemplate[]>([]);
  const [auditLogs, setAuditLogs] = useState<SystemAuditLog[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);

  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [influencerCampaigns, setInfluencerCampaigns] = useState<InfluencerCampaign[]>([]);
  const [influencerCollaborations, setInfluencerCollaborations] = useState<InfluencerCollaboration[]>([]);
  const [influencerDispatches, setInfluencerDispatches] = useState<InfluencerDispatch[]>([]);
  const [influencerPayments, setInfluencerPayments] = useState<InfluencerPayment[]>([]);
  const [influencerContents, setInfluencerContents] = useState<InfluencerContent[]>([]);

  const [referralChains, setReferralChains] = useState<ReferralChain[]>([]);
  const [chainHistories, setChainHistories] = useState<ChainHistory[]>([]);
  const [commissionTransactions, setCommissionTransactions] = useState<CommissionTransaction[]>([]);
  const [productLevelCommissions, setProductLevelCommissions] = useState<ProductLevelCommission[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [walletLedgers, setWalletLedgers] = useState<WalletLedger[]>([]);
  const [payoutNotifications, setPayoutNotifications] = useState<PayoutNotification[]>([]);
  const [performanceLevels, setPerformanceLevels] = useState<PerformanceLevelMaster[]>([]);
  const [partnerPerformances, setPartnerPerformances] = useState<PartnerPerformance[]>([]);

  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [customBrands, setCustomBrands] = useState<{name: string, owner: string}[]>([]);
  const [customBrandOwners, setCustomBrandOwners] = useState<string[]>([]);

  const [shoppingCart, setShoppingCart] = useState<ShoppingCartItem[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);
  const [customerAddresses, setCustomerAddresses] = useState<CustomerAddress[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [orderDeliveryTracking, setOrderDeliveryTracking] = useState<OrderDeliveryTracking[]>([]);
  const [orderReturnRequests, setOrderReturnRequests] = useState<OrderReturnRequest[]>([]);
  const [orderRefunds, setOrderRefunds] = useState<OrderRefund[]>([]);
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransaction[]>([]);
  const [paymentGatewaySettings, setPaymentGatewaySettings] = useState<PaymentGatewaySetting[]>([]);
  const [deliveryCharges, setDeliveryCharges] = useState<DeliveryCharge[]>([]);
  const [defaultFallbackRates, setDefaultFallbackRates] = useState<number[]>([10, 5, 3]);

  const [syncingIndicator, setSyncingIndicator] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(new Date().toISOString());

  // Firestore Single Source of Truth & Error UI state
  const [firestoreError, setFirestoreError] = useState<FirestoreErrorState | null>(
    initError ? { hasError: true, message: initError, timestamp: new Date().toISOString() } : null
  );
  const [isLoadingFirestore, setIsLoadingFirestore] = useState<boolean>(true);

  const dismissFirestoreError = useCallback(() => {
    setFirestoreError(null);
  }, []);

  // Main data fetch function: Query Cloud Firestore directly using Repositories
  const reloadFirestoreData = useCallback(async () => {
    setIsLoadingFirestore(true);
    setFirestoreError(null);
    setSyncingIndicator(true);

    try {
      // Ensure user is signed into Firebase Auth before querying protected collections
      if (!auth.currentUser) {
        setIsLoadingFirestore(false);
        setSyncingIndicator(false);
        return;
      }

      // Read directly from Cloud Firestore collections via Repository Layer
      const [
        fetchedUsers,
        fetchedLeads,
        fetchedProducts,
        fetchedOrders,
        fetchedCustomers,
        fetchedTasks,
        fetchedEvents,
        fetchedCampaigns,
        fetchedReferrals,
        fetchedMessages,
        fetchedPayouts,
        fetchedAuditLogs,
        fetchedInfluencers,
        fetchedInfluencerCampaigns
      ] = await Promise.all([
        userRepository.getAll(),
        leadRepository.getAll(),
        productRepository.getAll(),
        orderRepository.getAll(),
        customerRepository.getAll(),
        taskRepository.getAll(),
        eventRepository.getAll(),
        campaignRepository.getAll(),
        referralRepository.getAll(),
        whatsAppMessageRepository.getAll(),
        payoutRepository.getAll(),
        auditLogRepository.getAll(),
        influencerRepository.getAll(),
        influencerCampaignRepository.getAll()
      ]);

      setRegisteredUsers(fetchedUsers);
      setLeads(fetchedLeads);
      setProducts(fetchedProducts);
      setSalesOrders(fetchedOrders);
      setCustomers(fetchedCustomers);
      setTasks(fetchedTasks);
      setCalendarEvents(fetchedEvents);
      setCampaigns(fetchedCampaigns);
      setReferrals(fetchedReferrals);
      setWhatsAppMessages(fetchedMessages);
      setPayouts(fetchedPayouts);
      setAuditLogs(fetchedAuditLogs);
      setInfluencers(fetchedInfluencers);
      setInfluencerCampaigns(fetchedInfluencerCampaigns);

      // Attempt to load settings
      try {
        const brandConfigDoc = await brandConfigRepository.getById('global');
        if (brandConfigDoc) {
          setBrandConfig(mergeBrandConfig(brandConfigDoc));
        }
      } catch (e) {
        // Brand config document optional initialization
      }

      setLastSyncedAt(new Date().toISOString());
    } catch (err: any) {
      console.error("[Firestore Error Captured]", err);
      const errMsg = err?.message || String(err);
      logFirestoreError({
        operationType: 'list',
        collectionName: 'all_collections',
        errorMessage: errMsg,
        stackTrace: err?.stack
      });

      setFirestoreError({
        hasError: true,
        message: errMsg,
        collectionName: 'Firestore Collections',
        operationType: 'read',
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsLoadingFirestore(false);
      setSyncingIndicator(false);
    }
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    if (!auth) {
      setIsLoggedIn(false);
      setIsLoadingFirestore(false);
      setSyncingIndicator(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setIsLoggedIn(true);
        setCurrentUser(prev => ({
          ...prev,
          id: firebaseUser.uid,
          email: firebaseUser.email || prev.email,
          name: firebaseUser.displayName || prev.name
        }));
        reloadFirestoreData();
      } else {
        setIsLoggedIn(false);
        setIsLoadingFirestore(false);
        setSyncingIndicator(false);
      }
    });
    return () => unsubscribe();
  }, [reloadFirestoreData]);

  // Authorization access checks
  const setRole = useCallback((role: UserRole) => {
    setCurrentUser(prev => ({ ...prev, role }));
  }, []);

  const hasAccess = useCallback((moduleName: string, action: 'read' | 'create' | 'edit' | 'delete'): boolean => {
    const rolePerms = permissions[currentUser.role];
    if (!rolePerms) return true;
    const mod = rolePerms.find(p => p.module.toLowerCase() === moduleName.toLowerCase());
    if (!mod) return true;
    return mod[action];
  }, [permissions, currentUser.role]);

  const updatePermission = useCallback((role: UserRole, moduleName: string, action: 'read' | 'create' | 'edit' | 'delete', value: boolean) => {
    setPermissions(prev => {
      const copy = { ...prev };
      const rolePerms = [...(copy[role] || [])];
      const idx = rolePerms.findIndex(p => p.module === moduleName);
      if (idx !== -1) {
        rolePerms[idx] = { ...rolePerms[idx], [action]: value };
      }
      copy[role] = rolePerms;
      rolePermissionsRepository.set(role, { id: role, permissions: copy })
        .catch(err => setFirestoreError({
          hasError: true,
          message: err.message,
          collectionName: 'permissions',
          operationType: 'update',
          timestamp: new Date().toISOString()
        }));
      return copy;
    });
  }, []);

  // Auth Operations via Firebase Authentication
  const loginWithEmailPassword = useCallback(async (email: string, pass: string) => {
    try {
      const res = await signInWithEmailAndPassword(auth, email, pass);
      setIsLoggedIn(true);
      const userDoc: User = {
        id: res.user.uid,
        name: res.user.displayName || email.split('@')[0],
        email: email,
        role: 'Admin',
        avatar: res.user.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&q=80',
        team: 'Management',
        mobileNumber: ''
      };
      setCurrentUser(userDoc);
      return { success: true, user: userDoc };
    } catch (err: any) {
      const errorMsg = err.message || String(err);
      return { success: false, error: errorMsg };
    }
  }, []);

  const registerWithEmailPassword = useCallback(async (email: string, pass: string, name: string, role: UserRole = 'Admin') => {
    try {
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      const newUser: User = {
        id: res.user.uid,
        name,
        email,
        role,
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&q=80',
        team: 'Management',
        mobileNumber: ''
      };
      await userRepository.set(res.user.uid, newUser);
      setRegisteredUsers(prev => [...prev, newUser]);
      setCurrentUser(newUser);
      setIsLoggedIn(true);
      return { success: true, user: newUser };
    } catch (err: any) {
      const errorMsg = err.message || String(err);
      return { success: false, error: errorMsg };
    }
  }, []);

  const resetPasswordWithEmail = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to send password reset email.' };
    }
  }, []);

  const logout = useCallback(() => {
    signOut(auth).catch(console.error);
    setIsLoggedIn(false);
  }, []);

  // CRUD Operations accessing Firestore directly via Repositories
  const addUser = useCallback(async (userData: Omit<User, "id">) => {
    try {
      const created = await userRepository.create(userData);
      setRegisteredUsers(prev => [...prev, created]);
      return true;
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'users',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
      return false;
    }
  }, []);

  const updateUser = useCallback(async (id: string, updates: Partial<User>) => {
    try {
      await userRepository.update(id, updates);
      setRegisteredUsers(prev => prev.map(u => u.id === id ? { ...u, ...updates } : u));
      if (currentUser.id === id) {
        setCurrentUser(prev => ({ ...prev, ...updates }));
      }
      return true;
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'users',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
      return false;
    }
  }, [currentUser.id]);

  const deleteUser = useCallback(async (id: string) => {
    try {
      await userRepository.delete(id);
      setRegisteredUsers(prev => prev.filter(u => u.id !== id));
      return true;
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'users',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
      return false;
    }
  }, []);

  // Leads CRUD
  const addLead = useCallback(async (leadData: Omit<Lead, 'id' | 'createdAt'>) => {
    try {
      const newLeadData = { ...leadData, createdAt: new Date().toISOString() };
      const created = await leadRepository.create(newLeadData);
      setLeads(prev => [created, ...prev]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'leads',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateLead = useCallback(async (id: string, updates: Partial<Lead>) => {
    try {
      await leadRepository.update(id, updates);
      setLeads(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'leads',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteLead = useCallback(async (id: string) => {
    try {
      await leadRepository.delete(id);
      setLeads(prev => prev.filter(l => l.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'leads',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const syncCustomersToWhatsAppContacts = useCallback(() => {
    return { successCount: customers.length, skippedCount: 0 };
  }, [customers]);

  // Tasks CRUD
  const addTask = useCallback(async (taskData: Omit<Task, 'id' | 'status'>) => {
    try {
      const fullTaskData = { ...taskData, status: 'Pending' as const };
      const created = await taskRepository.create(fullTaskData);
      setTasks(prev => [created, ...prev]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'tasks',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateTask = useCallback(async (id: string, updates: Partial<Task>) => {
    try {
      await taskRepository.update(id, updates);
      setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'tasks',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteTask = useCallback(async (id: string) => {
    try {
      await taskRepository.delete(id);
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'tasks',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Calendar Events CRUD
  const addCalendarEvent = useCallback(async (eventData: Omit<CalendarEvent, 'id'>) => {
    try {
      const created = await eventRepository.create(eventData);
      setCalendarEvents(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'calendar_events',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateCalendarEvent = useCallback(async (id: string, updates: Partial<CalendarEvent>) => {
    try {
      await eventRepository.update(id, updates);
      setCalendarEvents(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'calendar_events',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteCalendarEvent = useCallback(async (id: string) => {
    try {
      await eventRepository.delete(id);
      setCalendarEvents(prev => prev.filter(e => e.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'calendar_events',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Products CRUD
  const addProduct = useCallback(async (prodData: Omit<ProductPerformance, 'id'>) => {
    try {
      const created = await productRepository.create(prodData);
      setProducts(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'products',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateProduct = useCallback(async (id: string, updates: Partial<ProductPerformance>) => {
    try {
      await productRepository.update(id, updates);
      setProducts(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'products',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteProduct = useCallback(async (id: string) => {
    try {
      await productRepository.delete(id);
      setProducts(prev => prev.filter(p => p.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'products',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Customers CRUD
  const addCustomer = useCallback(async (custData: Omit<CustomerPerformance, 'id'>) => {
    try {
      const created = await customerRepository.create(custData);
      setCustomers(prev => [...prev, created]);
      return created;
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'customers',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
      return undefined;
    }
  }, []);

  const updateCustomer = useCallback(async (id: string, updates: Partial<CustomerPerformance>) => {
    try {
      await customerRepository.update(id, updates);
      setCustomers(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'customers',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteCustomer = useCallback(async (id: string) => {
    try {
      await customerRepository.delete(id);
      setCustomers(prev => prev.filter(c => c.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'customers',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Referrals CRUD
  const addReferral = useCallback(async (refData: Omit<Referral, 'id' | 'createdAt' | 'status'>) => {
    try {
      const fullRef = { ...refData, createdAt: new Date().toISOString(), status: 'Pending Approval' as const };
      const created = await referralRepository.create(fullRef);
      setReferrals(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'referrals',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateReferral = useCallback(async (id: string, updates: Partial<Referral>) => {
    try {
      await referralRepository.update(id, updates);
      setReferrals(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'referrals',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteReferral = useCallback(async (id: string) => {
    try {
      await referralRepository.delete(id);
      setReferrals(prev => prev.filter(r => r.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'referrals',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Payouts CRUD
  const addPayout = useCallback(async (payoutData: Omit<PartnerPayout, 'id' | 'payoutDate'>) => {
    try {
      const fullData = { ...payoutData, payoutDate: new Date().toISOString() };
      const created = await payoutRepository.create(fullData);
      setPayouts(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'payouts',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updatePayout = useCallback(async (id: string, updates: Partial<PartnerPayout>) => {
    try {
      await payoutRepository.update(id, updates);
      setPayouts(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'payouts',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const clearAllPayouts = useCallback(async () => {
    try {
      await Promise.all(payouts.map(p => payoutRepository.delete(p.id)));
      setPayouts([]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'payouts',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, [payouts]);

  // Campaigns CRUD
  const addCampaign = useCallback(async (campData: Omit<MarketingCampaign, 'id'>) => {
    try {
      const created = await campaignRepository.create(campData);
      setCampaigns(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'campaigns',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateCampaign = useCallback(async (id: string, updates: Partial<MarketingCampaign>) => {
    try {
      await campaignRepository.update(id, updates);
      setCampaigns(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'campaigns',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteCampaign = useCallback(async (id: string) => {
    try {
      await campaignRepository.delete(id);
      setCampaigns(prev => prev.filter(c => c.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'campaigns',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // WhatsApp Messages & Sequences
  const sendWhatsAppMessage = useCallback(async (phone: string, content: string, leadId?: string, templateName?: string) => {
    try {
      const msg: Omit<WhatsAppMessage, 'id'> = {
        phone,
        direction: 'Outgoing' as const,
        content,
        leadId,
        templateName,
        timestamp: new Date().toISOString(),
        status: 'sent'
      };
      const created = await whatsAppMessageRepository.create(msg);
      setWhatsAppMessages(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'whatsapp_messages',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteLeadWhatsAppMessages = useCallback(async (leadId: string) => {
    try {
      const toDelete = whatsAppMessages.filter(m => m.leadId === leadId);
      await Promise.all(toDelete.map(m => whatsAppMessageRepository.delete(m.id)));
      setWhatsAppMessages(prev => prev.filter(m => m.leadId !== leadId));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'whatsapp_messages',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, [whatsAppMessages]);

  const deleteAllWhatsAppMessages = useCallback(async () => {
    try {
      await Promise.all(whatsAppMessages.map(m => whatsAppMessageRepository.delete(m.id)));
      setWhatsAppMessages([]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'whatsapp_messages',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, [whatsAppMessages]);

  const updateSequenceStep = useCallback(async (id: string, updates: Partial<WhatsAppSequenceStep>) => {
    try {
      await whatsAppSequenceRepository.update(id, updates);
      setWhatsAppSequence(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'whatsapp_sequences',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // System Audit Logs
  const addCustomAuditLog = useCallback(async (action: string, details: string, status: 'success' | 'warning' | 'denied' = 'success') => {
    try {
      const logData: Omit<SystemAuditLog, 'id'> = {
        timestamp: new Date().toISOString(),
        user: currentUser.name,
        role: currentUser.role,
        action,
        details,
        status
      };
      const created = await auditLogRepository.create(logData);
      setAuditLogs(prev => [created, ...prev]);
    } catch (err: any) {
      console.warn("Failed to write audit log to Firestore", err);
    }
  }, [currentUser]);

  const clearAuditLogs = useCallback(async () => {
    try {
      await Promise.all(auditLogs.map(l => auditLogRepository.delete(l.id)));
      setAuditLogs([]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'audit_logs',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, [auditLogs]);

  const clearAllData = useCallback(async () => {
    try {
      await Promise.all([
        ...leads.map(l => leadRepository.delete(l.id)),
        ...tasks.map(t => taskRepository.delete(t.id)),
        ...salesOrders.map(o => orderRepository.delete(o.id)),
        ...payouts.map(p => payoutRepository.delete(p.id)),
        ...referrals.map(r => referralRepository.delete(r.id))
      ]);
      setLeads([]);
      setTasks([]);
      setSalesOrders([]);
      setPayouts([]);
      setReferrals([]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'all_collections',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, [leads, tasks, salesOrders, payouts, referrals]);

  const removeUnlinkedRecords = useCallback(() => {
    return {
      unlinkedReferralCount: 0,
      unlinkedPayoutCount: 0,
      unlinkedOrderCount: 0,
      unlinkedTaskCount: 0,
      unlinkedEventCount: 0
    };
  }, []);

  // Sales Orders CRUD
  const addSalesOrder = useCallback(async (orderData: Omit<SalesOrder, 'id' | 'orderNumber' | 'createdAt'>) => {
    try {
      const fullOrder = {
        ...orderData,
        orderNumber: `ORD-${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString()
      };
      const created = await orderRepository.create(fullOrder);
      setSalesOrders(prev => [created, ...prev]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'sales_orders',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateSalesOrder = useCallback(async (id: string, updates: Partial<SalesOrder>) => {
    try {
      await orderRepository.update(id, updates);
      setSalesOrders(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'sales_orders',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteSalesOrder = useCallback(async (id: string) => {
    try {
      await orderRepository.delete(id);
      setSalesOrders(prev => prev.filter(o => o.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'sales_orders',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteAllSalesOrders = useCallback(async () => {
    try {
      await Promise.all(salesOrders.map(o => orderRepository.delete(o.id)));
      setSalesOrders([]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'sales_orders',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, [salesOrders]);

  // Referral Chains & Commissions
  const addReferralChain = useCallback((chain: ReferralChain) => setReferralChains(prev => [...prev, chain]), []);
  const addChainHistory = useCallback((history: ChainHistory) => setChainHistories(prev => [...prev, history]), []);
  const addCommissionTransaction = useCallback((tx: CommissionTransaction) => setCommissionTransactions(prev => [...prev, tx]), []);

  const updateProductLevelCommission = useCallback((productId: string, partnerId: string, levels: Omit<ProductLevelCommission, 'id' | 'productId' | 'partnerId'>) => {
    setProductLevelCommissions(prev => {
      const idx = prev.findIndex(p => p.productId === productId && p.partnerId === partnerId);
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...levels };
        return copy;
      }
      return [...prev, { id: `plc-${Date.now()}`, productId, partnerId, ...levels }];
    });
  }, []);

  const deleteProductLevelCommission = useCallback((productId: string, partnerId: string) => {
    setProductLevelCommissions(prev => prev.filter(p => !(p.productId === productId && p.partnerId === partnerId)));
  }, []);

  const addPayoutNotification = useCallback((notif: Omit<PayoutNotification, 'id' | 'timestamp' | 'isRead'>) => {
    setPayoutNotifications(prev => [...prev, { ...notif, id: `notif-${Date.now()}`, timestamp: new Date().toISOString(), isRead: false }]);
  }, []);

  const markPayoutNotificationAsRead = useCallback((id: string) => {
    setPayoutNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
  }, []);

  const clearPayoutNotifications = useCallback((partnerId: string) => {
    setPayoutNotifications(prev => prev.filter(n => n.partnerId !== partnerId));
  }, []);

  const updatePerformanceLevel = useCallback((id: string, updates: Partial<PerformanceLevelMaster>) => {
    setPerformanceLevels(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  }, []);

  const addPerformanceLevel = useCallback((level: Omit<PerformanceLevelMaster, 'id'>) => {
    setPerformanceLevels(prev => [...prev, { ...level, id: `lvl-${Date.now()}` }]);
  }, []);

  const deletePerformanceLevel = useCallback((id: string) => {
    setPerformanceLevels(prev => prev.filter(p => p.id !== id));
  }, []);

  const updatePartnerPerformance = useCallback((id: string, updates: Partial<PartnerPerformance>) => {
    setPartnerPerformances(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  }, []);

  const recalculatePartnerPerformances = useCallback(() => {}, []);

  // Influencers CRUD
  const addInfluencer = useCallback(async (itemData: Omit<Influencer, 'id'>) => {
    try {
      const created = await influencerRepository.create(itemData);
      setInfluencers(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencers',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateInfluencer = useCallback(async (id: string, updates: Partial<Influencer>) => {
    try {
      await influencerRepository.update(id, updates);
      setInfluencers(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencers',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteInfluencer = useCallback(async (id: string) => {
    try {
      await influencerRepository.delete(id);
      setInfluencers(prev => prev.filter(i => i.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencers',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Influencer Campaigns CRUD
  const addInfluencerCampaign = useCallback(async (itemData: Omit<InfluencerCampaign, 'id'>) => {
    try {
      const created = await influencerCampaignRepository.create(itemData);
      setInfluencerCampaigns(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_campaigns',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateInfluencerCampaign = useCallback(async (id: string, updates: Partial<InfluencerCampaign>) => {
    try {
      await influencerCampaignRepository.update(id, updates);
      setInfluencerCampaigns(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_campaigns',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteInfluencerCampaign = useCallback(async (id: string) => {
    try {
      await influencerCampaignRepository.delete(id);
      setInfluencerCampaigns(prev => prev.filter(c => c.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_campaigns',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Influencer Collaborations CRUD
  const addInfluencerCollaboration = useCallback(async (itemData: Omit<InfluencerCollaboration, 'id'>) => {
    try {
      const created = await influencerCollaborationRepository.create(itemData);
      setInfluencerCollaborations(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_collaborations',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateInfluencerCollaboration = useCallback(async (id: string, updates: Partial<InfluencerCollaboration>) => {
    try {
      await influencerCollaborationRepository.update(id, updates);
      setInfluencerCollaborations(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_collaborations',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteInfluencerCollaboration = useCallback(async (id: string) => {
    try {
      await influencerCollaborationRepository.delete(id);
      setInfluencerCollaborations(prev => prev.filter(c => c.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_collaborations',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Influencer Dispatches CRUD
  const addInfluencerDispatch = useCallback(async (itemData: Omit<InfluencerDispatch, 'id'>) => {
    try {
      const created = await influencerDispatchRepository.create(itemData);
      setInfluencerDispatches(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_dispatches',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateInfluencerDispatch = useCallback(async (id: string, updates: Partial<InfluencerDispatch>) => {
    try {
      await influencerDispatchRepository.update(id, updates);
      setInfluencerDispatches(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_dispatches',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteInfluencerDispatch = useCallback(async (id: string) => {
    try {
      await influencerDispatchRepository.delete(id);
      setInfluencerDispatches(prev => prev.filter(d => d.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_dispatches',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Influencer Payments CRUD
  const addInfluencerPayment = useCallback(async (itemData: Omit<InfluencerPayment, 'id'>) => {
    try {
      const created = await influencerPaymentRepository.create(itemData);
      setInfluencerPayments(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_payments',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateInfluencerPayment = useCallback(async (id: string, updates: Partial<InfluencerPayment>) => {
    try {
      await influencerPaymentRepository.update(id, updates);
      setInfluencerPayments(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_payments',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteInfluencerPayment = useCallback(async (id: string) => {
    try {
      await influencerPaymentRepository.delete(id);
      setInfluencerPayments(prev => prev.filter(p => p.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_payments',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Influencer Contents CRUD
  const addInfluencerContent = useCallback(async (itemData: Omit<InfluencerContent, 'id'>) => {
    try {
      const created = await influencerContentRepository.create(itemData);
      setInfluencerContents(prev => [...prev, created]);
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_contents',
        operationType: 'create',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const updateInfluencerContent = useCallback(async (id: string, updates: Partial<InfluencerContent>) => {
    try {
      await influencerContentRepository.update(id, updates);
      setInfluencerContents(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_contents',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  const deleteInfluencerContent = useCallback(async (id: string) => {
    try {
      await influencerContentRepository.delete(id);
      setInfluencerContents(prev => prev.filter(c => c.id !== id));
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'influencer_contents',
        operationType: 'delete',
        timestamp: new Date().toISOString()
      });
    }
  }, []);

  // Brand Config
  const updateBrandConfig = useCallback(async (updates: Partial<BrandConfig>) => {
    try {
      const merged = mergeBrandConfig({ ...brandConfig, ...updates });
      setBrandConfig(merged);
      await brandConfigRepository.set('global', { id: 'global', ...merged });
    } catch (err: any) {
      setFirestoreError({
        hasError: true,
        message: err.message,
        collectionName: 'settings',
        operationType: 'update',
        timestamp: new Date().toISOString()
      });
    }
  }, [brandConfig]);

  const updateDefaultFallbackRates = useCallback((rates: number[]) => setDefaultFallbackRates(rates), []);
  const recalculateAllMasterRecords = useCallback(async () => {}, []);

  // Shopping Platform State Handlers
  const addToCart = useCallback((productId: string, quantity: number) => {
    setShoppingCart(prev => {
      const existing = prev.find(i => i.productId === productId);
      if (existing) {
        return prev.map(i => i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i);
      }
      return [...prev, { productId, quantity }];
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setShoppingCart(prev => prev.filter(i => i.productId !== productId));
  }, []);

  const updateCartQuantity = useCallback((productId: string, quantity: number) => {
    setShoppingCart(prev => prev.map(i => i.productId === productId ? { ...i, quantity } : i));
  }, []);

  const clearCart = useCallback(() => setShoppingCart([]), []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist(prev => prev.some(w => w.productId === productId) ? prev.filter(w => w.productId !== productId) : [...prev, { productId }]);
  }, []);

  const addProductReview = useCallback((review: Omit<ProductReview, 'id' | 'createdAt'>) => {
    setProductReviews(prev => [...prev, { ...review, id: `rev-${Date.now()}`, createdAt: new Date().toISOString() }]);
  }, []);

  const addCustomerAddress = useCallback((addr: Omit<CustomerAddress, 'id'>) => {
    setCustomerAddresses(prev => [...prev, { ...addr, id: `addr-${Date.now()}` }]);
  }, []);

  const updateCustomerAddress = useCallback((id: string, updates: Partial<CustomerAddress>) => {
    setCustomerAddresses(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
  }, []);

  const deleteCustomerAddress = useCallback((id: string) => {
    setCustomerAddresses(prev => prev.filter(a => a.id !== id));
  }, []);

  const applyCoupon = useCallback((code: string, orderValue: number) => {
    const matched = coupons.find(c => c.code.toUpperCase() === code.toUpperCase() && c.isActive);
    return matched || null;
  }, [coupons]);

  const addCoupon = useCallback((coupon: Coupon) => setCoupons(prev => [...prev, coupon]), []);

  const updateDeliveryTracking = useCallback((orderId: string, status: OrderDeliveryTracking['status'], note: string) => {
    setOrderDeliveryTracking(prev => prev.map(t => t.orderId === orderId ? { ...t, status } : t));
  }, []);

  const addReturnRequest = useCallback((req: Omit<OrderReturnRequest, 'id' | 'createdAt' | 'status'>) => {
    setOrderReturnRequests(prev => [...prev, { ...req, id: `ret-${Date.now()}`, createdAt: new Date().toISOString(), status: 'Pending' }]);
  }, []);

  const updateReturnRequest = useCallback((id: string, status: OrderReturnRequest['status']) => {
    setOrderReturnRequests(prev => prev.map(r => r.id === id ? { ...r, status } : r));
  }, []);

  const addRefund = useCallback((ref: Omit<OrderRefund, 'id' | 'createdAt' | 'status'>) => {
    setOrderRefunds(prev => [...prev, { ...ref, id: `ref-${Date.now()}`, createdAt: new Date().toISOString(), status: 'Pending' }]);
  }, []);

  const updateRefund = useCallback((id: string, updates: Partial<OrderRefund>) => {
    setOrderRefunds(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
  }, []);

  const addPaymentTransaction = useCallback((tx: PaymentTransaction) => setPaymentTransactions(prev => [...prev, tx]), []);
  const updatePaymentTransaction = useCallback((id: string, updates: Partial<PaymentTransaction>) => {
    setPaymentTransactions(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  }, []);

  const initiatePaymentFlow = useCallback(async (orderData: any, paymentMethod: string, gateway: string) => {
    const nowStr = new Date().toISOString();
    const tx: PaymentTransaction = {
      id: `tx-${Date.now()}`,
      orderId: orderData.id || `ord-${Date.now()}`,
      amount: orderData.totalAmount || 0,
      paymentMethod,
      gateway,
      status: 'Initiated',
      transactionReference: `tx-${Date.now()}`,
      environment: 'Live',
      createdAt: nowStr,
      updatedAt: nowStr,
      statusHistory: [{ status: 'Initiated', timestamp: nowStr, note: 'Payment initiated' }],
      logs: [{ timestamp: nowStr, action: 'initiate', details: 'Payment initiated' }]
    };
    setPaymentTransactions(prev => [...prev, tx]);
    return { success: true, transaction: tx };
  }, []);

  const verifyPaymentFlow = useCallback(async (transactionId: string, gatewayResponse: any) => {
    const tx = paymentTransactions.find(t => t.id === transactionId);
    if (tx) {
      updatePaymentTransaction(transactionId, { status: 'Success' });
      return { success: true, transaction: { ...tx, status: 'Success' } };
    }
    return { success: false, error: 'Transaction not found' };
  }, [paymentTransactions, updatePaymentTransaction]);

  const processRefund = useCallback(async (paymentId: string, amount: number, reason: string) => {
    const ref: OrderRefund = {
      id: `ref-${Date.now()}`,
      orderId: paymentId,
      paymentId: paymentId,
      amount,
      status: 'Completed',
      createdAt: new Date().toISOString()
    };
    setOrderRefunds(prev => [...prev, ref]);
    return { success: true, refund: ref };
  }, []);

  const updatePaymentGatewaySetting = useCallback((id: string, updates: Partial<PaymentGatewaySetting>) => {
    setPaymentGatewaySettings(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  }, []);

  const addDeliveryCharge = useCallback((charge: DeliveryCharge) => setDeliveryCharges(prev => [...prev, charge]), []);
  const updateDeliveryCharge = useCallback((id: string, updates: Partial<DeliveryCharge>) => {
    setDeliveryCharges(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
  }, []);
  const deleteDeliveryCharge = useCallback((id: string) => setDeliveryCharges(prev => prev.filter(d => d.id !== id)), []);

  const value: CRMContextType = {
    currentUser,
    setRole,
    permissions,
    hasAccess,
    updatePermission,
    isLoggedIn,
    loginWithEmailPassword,
    registerWithEmailPassword,
    resetPasswordWithEmail,
    logout,
    registeredUsers,
    addUser,
    updateUser,
    deleteUser,
    leads,
    addLead,
    updateLead,
    deleteLead,
    syncCustomersToWhatsAppContacts,
    tasks,
    addTask,
    updateTask,
    deleteTask,
    calendarEvents,
    addCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    products,
    updateProduct,
    addProduct,
    deleteProduct,
    customers,
    updateCustomer,
    addCustomer,
    deleteCustomer,
    referrals,
    addReferral,
    updateReferral,
    deleteReferral,
    payouts,
    addPayout,
    updatePayout,
    clearAllPayouts,
    campaigns,
    addCampaign,
    updateCampaign,
    deleteCampaign,
    whatsAppMessages,
    sendWhatsAppMessage,
    deleteLeadWhatsAppMessages,
    deleteAllWhatsAppMessages,
    whatsAppSequence,
    updateSequenceStep,
    whatsAppTemplates,
    auditLogs,
    addCustomAuditLog,
    clearAuditLogs,
    clearAllData,
    removeUnlinkedRecords,
    salesOrders,
    addSalesOrder,
    updateSalesOrder,
    deleteSalesOrder,
    deleteAllSalesOrders,
    referralChains,
    addReferralChain,
    chainHistories,
    addChainHistory,
    commissionTransactions,
    addCommissionTransaction,
    productLevelCommissions,
    updateProductLevelCommission,
    deleteProductLevelCommission,
    wallets,
    walletLedgers,
    payoutNotifications,
    addPayoutNotification,
    markPayoutNotificationAsRead,
    clearPayoutNotifications,
    performanceLevels,
    updatePerformanceLevel,
    addPerformanceLevel,
    deletePerformanceLevel,
    partnerPerformances,
    updatePartnerPerformance,
    recalculatePartnerPerformances,
    influencers,
    addInfluencer,
    updateInfluencer,
    deleteInfluencer,
    influencerCampaigns,
    addInfluencerCampaign,
    updateInfluencerCampaign,
    deleteInfluencerCampaign,
    influencerCollaborations,
    addInfluencerCollaboration,
    updateInfluencerCollaboration,
    deleteInfluencerCollaboration,
    influencerDispatches,
    addInfluencerDispatch,
    updateInfluencerDispatch,
    deleteInfluencerDispatch,
    influencerPayments,
    addInfluencerPayment,
    updateInfluencerPayment,
    deleteInfluencerPayment,
    influencerContents,
    addInfluencerContent,
    updateInfluencerContent,
    deleteInfluencerContent,
    syncingIndicator,
    lastSyncedAt,
    brandConfig,
    updateBrandConfig,
    defaultFallbackRates,
    updateDefaultFallbackRates,
    recalculateAllMasterRecords,
    customCategories,
    setCustomCategories,
    customBrands,
    setCustomBrands,
    customBrandOwners,
    setCustomBrandOwners,
    shoppingCart,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    wishlist,
    toggleWishlist,
    productReviews,
    addProductReview,
    customerAddresses,
    addCustomerAddress,
    updateCustomerAddress,
    deleteCustomerAddress,
    coupons,
    applyCoupon,
    addCoupon,
    orderDeliveryTracking,
    updateDeliveryTracking,
    orderReturnRequests,
    addReturnRequest,
    updateReturnRequest,
    orderRefunds,
    addRefund,
    updateRefund,
    paymentTransactions,
    addPaymentTransaction,
    updatePaymentTransaction,
    initiatePaymentFlow,
    verifyPaymentFlow,
    processRefund,
    paymentGatewaySettings,
    updatePaymentGatewaySetting,
    deliveryCharges,
    addDeliveryCharge,
    updateDeliveryCharge,
    deleteDeliveryCharge,
    firestoreError,
    dismissFirestoreError,
    reloadFirestoreData,
    isLoadingFirestore
  };

  return (
    <CRMContext.Provider value={value}>
      {children}
    </CRMContext.Provider>
  );
};

export const useCRM = () => {
  const context = useContext(CRMContext);
  if (!context) {
    throw new Error('useCRM must be used within a CRMProvider');
  }
  return context;
};
