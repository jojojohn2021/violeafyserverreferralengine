import { BaseRepository } from './baseRepository';
import { uploadFileToStorage } from '../utils/storageUpload';
import { 
  User, 
  ProductPerformance, 
  SalesOrder, 
  CustomerPerformance, 
  Task, 
  CalendarEvent, 
  MarketingCampaign, 
  Referral, 
  WhatsAppMessage,
  WhatsAppSequenceStep,
  WhatsAppTemplate,
  Influencer,
  InfluencerCampaign,
  InfluencerCollaboration,
  InfluencerDispatch,
  InfluencerPayment,
  InfluencerContent,
  BrandConfig,
  RolePermissions,
  SystemAuditLog,
  PaymentGatewaySetting,
  CustomerDeliveryAddress,
  PartnerLevel,
  CommissionRule,
  CommissionTransaction
} from '../types';

export class UserRepository extends BaseRepository<User> {
  constructor() {
    super('users');
  }
}

export class ProductRepository extends BaseRepository<ProductPerformance> {
  constructor() {
    super('products');
  }
}

export class ShoppingRepository extends ProductRepository {
  async uploadProduct(product: Omit<ProductPerformance, 'id'>, file?: File): Promise<ProductPerformance> {
    const productId = `product_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const uploaded = file
      ? await uploadFileToStorage(file, `products/${productId}/main.jpg`)
      : undefined;
    const data = {
      ...product,
      ...(uploaded ? { imageUrl: uploaded.downloadUrl, storagePath: uploaded.storagePath } : {}),
    };
    await this.create({ ...data, id: productId });
    return { ...data, id: productId };
  }
}

export class OrderRepository extends BaseRepository<SalesOrder> {
  constructor() {
    super('sales_orders');
  }
}

export class CustomerRepository extends BaseRepository<CustomerPerformance> {
  constructor() {
    super('customers');
  }
}

export class CustomerDeliveryAddressRepository extends BaseRepository<CustomerDeliveryAddress> {
  constructor() {
    super('customer_delivery_addresses');
  }
}

export class TaskRepository extends BaseRepository<Task> {
  constructor() {
    super('tasks');
  }
}

export class EventRepository extends BaseRepository<CalendarEvent> {
  constructor() {
    super('calendar_events');
  }
}

export class CampaignRepository extends BaseRepository<MarketingCampaign> {
  constructor() {
    super('campaigns');
  }
}

export class ReferralRepository extends BaseRepository<Referral> {
  constructor() {
    super('referrals');
  }
}

export class WhatsAppMessageRepository extends BaseRepository<WhatsAppMessage> {
  constructor() {
    super('whatsapp_messages');
  }
}

export class WhatsAppSequenceRepository extends BaseRepository<WhatsAppSequenceStep> {
  constructor() {
    super('whatsapp_sequences');
  }
}

export class WhatsAppTemplateRepository extends BaseRepository<WhatsAppTemplate> {
  constructor() {
    super('whatsapp_templates');
  }
}

export class SystemAuditLogRepository extends BaseRepository<SystemAuditLog> {
  constructor() {
    super('audit_logs');
  }
}

export class InfluencerRepository extends BaseRepository<Influencer> {
  constructor() {
    super('influencers');
  }
}

export class InfluencerCampaignRepository extends BaseRepository<InfluencerCampaign> {
  constructor() {
    super('influencer_campaigns');
  }
}

export class InfluencerCollaborationRepository extends BaseRepository<InfluencerCollaboration> {
  constructor() {
    super('influencer_collaborations');
  }
}

export class InfluencerDispatchRepository extends BaseRepository<InfluencerDispatch> {
  constructor() {
    super('influencer_dispatches');
  }
}

export class InfluencerPaymentRepository extends BaseRepository<InfluencerPayment> {
  constructor() {
    super('influencer_payments');
  }
}

export class InfluencerContentRepository extends BaseRepository<InfluencerContent> {
  constructor() {
    super('influencer_contents');
  }
}

export class BrandConfigRepository extends BaseRepository<BrandConfig & { id?: string }> {
  constructor() {
    super('settings');
  }
}

export class RolePermissionsRepository extends BaseRepository<{ id: string; permissions: RolePermissions }> {
  constructor() {
    super('permissions');
  }
}

export class PaymentGatewaySettingRepository extends BaseRepository<PaymentGatewaySetting> {
  constructor() {
    super('payment_gateway_settings');
  }
}

export class PartnerLevelRepository extends BaseRepository<PartnerLevel> {
  constructor() {
    super('performance_levels');
  }
}

export class CommissionRuleRepository extends BaseRepository<CommissionRule> {
  constructor() {
    super('commission_rules');
  }
}

export class CommissionTransactionRepository extends BaseRepository<CommissionTransaction> {
  constructor() {
    super('commission_transactions');
  }
}

export const userRepository = new UserRepository();
export const productRepository = new ProductRepository();
export const shoppingRepository = new ShoppingRepository();
export const orderRepository = new OrderRepository();
export const customerRepository = new CustomerRepository();
export const customerDeliveryAddressRepository = new CustomerDeliveryAddressRepository();
export const taskRepository = new TaskRepository();
export const eventRepository = new EventRepository();
export const campaignRepository = new CampaignRepository();
export const referralRepository = new ReferralRepository();
export const whatsAppMessageRepository = new WhatsAppMessageRepository();
export const whatsAppSequenceRepository = new WhatsAppSequenceRepository();
export const whatsAppTemplateRepository = new WhatsAppTemplateRepository();
export const auditLogRepository = new SystemAuditLogRepository();
export const influencerRepository = new InfluencerRepository();
export const influencerCampaignRepository = new InfluencerCampaignRepository();
export const influencerCollaborationRepository = new InfluencerCollaborationRepository();
export const influencerDispatchRepository = new InfluencerDispatchRepository();
export const influencerPaymentRepository = new InfluencerPaymentRepository();
export const influencerContentRepository = new InfluencerContentRepository();
export const brandConfigRepository = new BrandConfigRepository();
export const rolePermissionsRepository = new RolePermissionsRepository();
export const paymentGatewaySettingRepository = new PaymentGatewaySettingRepository();
export const partnerLevelRepository = new PartnerLevelRepository();
export const commissionRuleRepository = new CommissionRuleRepository();
export const commissionTransactionRepository = new CommissionTransactionRepository();


