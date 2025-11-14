export interface User {
  id: number;
  email: string;
  password_hash: string;
  created_at: Date;
  updated_at: Date;
}

export interface Organization {
  id: number;
  name: string;
  timezone: string;
  owner_user_id: number;
  default_alert_thresholds: number[];
  default_notification_emails: string[];
  created_at: Date;
  updated_at: Date;
}

export interface QBOConnection {
  id: number;
  organization_id: number;
  qbo_company_id: string;
  qbo_company_name: string;
  access_token: string;
  refresh_token: string;
  token_expiry: Date;
  realm_id: string;
  status: 'active' | 'expired' | 'disconnected';
  last_synced_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface QBOAccount {
  id: number;
  organization_id: number;
  qbo_account_id: string;
  name: string;
  account_type: string;
  account_sub_type: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface QBOClass {
  id: number;
  organization_id: number;
  qbo_class_id: string;
  name: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Budget {
  id: number;
  organization_id: number;
  qbo_account_id: string;
  qbo_class_id?: string;
  name: string;
  monthly_budget_amount: number;
  alert_thresholds: number[];
  alert_channels: ('email' | 'slack')[];
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface MonthlyActual {
  id: number;
  organization_id: number;
  budget_id: number;
  year: number;
  month: number;
  actual_amount: number;
  last_calculated_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface AlertEvent {
  id: number;
  budget_id: number;
  year: number;
  month: number;
  threshold_pct: number;
  utilization_pct: number;
  actual_amount: number;
  budget_amount: number;
  send_channel: 'email' | 'slack';
  sent_at: Date;
  created_at: Date;
}

export interface BudgetStatus {
  budget: Budget;
  actual_amount: number;
  budget_amount: number;
  utilization_pct: number;
  month_progress_pct: number;
  status: 'ok' | 'warning' | 'over';
  account_name?: string;
  class_name?: string;
}

export interface AuthRequest extends Express.Request {
  user?: {
    id: number;
    email: string;
    organizationId: number;
  };
}
