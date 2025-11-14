-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);

-- Organizations table
CREATE TABLE organizations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    timezone VARCHAR(50) DEFAULT 'America/New_York',
    owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    default_alert_thresholds JSONB DEFAULT '[80, 100]',
    default_notification_emails TEXT[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_organizations_owner ON organizations(owner_user_id);

-- User-Organization mapping (for multi-user support in future)
CREATE TABLE user_organizations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'member',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, organization_id)
);

-- QuickBooks Online connections
CREATE TABLE qbo_connections (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    qbo_company_id VARCHAR(255) NOT NULL,
    qbo_company_name VARCHAR(255),
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expiry TIMESTAMP NOT NULL,
    realm_id VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    last_synced_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id)
);

CREATE INDEX idx_qbo_connections_org ON qbo_connections(organization_id);
CREATE INDEX idx_qbo_connections_status ON qbo_connections(status);

-- QBO Accounts cache (from Chart of Accounts)
CREATE TABLE qbo_accounts (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    qbo_account_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    account_type VARCHAR(100),
    account_sub_type VARCHAR(100),
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id, qbo_account_id)
);

CREATE INDEX idx_qbo_accounts_org ON qbo_accounts(organization_id);
CREATE INDEX idx_qbo_accounts_type ON qbo_accounts(account_type);

-- QBO Classes cache
CREATE TABLE qbo_classes (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    qbo_class_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id, qbo_class_id)
);

CREATE INDEX idx_qbo_classes_org ON qbo_classes(organization_id);

-- Budgets
CREATE TABLE budgets (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    qbo_account_id VARCHAR(255) NOT NULL,
    qbo_class_id VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    monthly_budget_amount DECIMAL(15, 2) NOT NULL,
    alert_thresholds JSONB DEFAULT '[80, 100]',
    alert_channels JSONB DEFAULT '["email"]',
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_budgets_org ON budgets(organization_id);
CREATE INDEX idx_budgets_active ON budgets(active);
CREATE INDEX idx_budgets_account ON budgets(qbo_account_id);

-- Monthly actuals (cached P&L data)
CREATE TABLE monthly_actuals (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER REFERENCES organizations(id) ON DELETE CASCADE,
    budget_id INTEGER REFERENCES budgets(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    actual_amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
    last_calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(budget_id, year, month)
);

CREATE INDEX idx_monthly_actuals_budget ON monthly_actuals(budget_id);
CREATE INDEX idx_monthly_actuals_period ON monthly_actuals(year, month);

-- Alert events (tracking sent alerts)
CREATE TABLE alert_events (
    id SERIAL PRIMARY KEY,
    budget_id INTEGER REFERENCES budgets(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    threshold_pct INTEGER NOT NULL,
    utilization_pct DECIMAL(5, 2) NOT NULL,
    actual_amount DECIMAL(15, 2) NOT NULL,
    budget_amount DECIMAL(15, 2) NOT NULL,
    send_channel VARCHAR(50) NOT NULL,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_alert_events_budget ON alert_events(budget_id);
CREATE INDEX idx_alert_events_period ON alert_events(year, month);
CREATE INDEX idx_alert_events_sent ON alert_events(sent_at);

-- Update timestamp trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply update triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_qbo_connections_updated_at BEFORE UPDATE ON qbo_connections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_qbo_accounts_updated_at BEFORE UPDATE ON qbo_accounts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_qbo_classes_updated_at BEFORE UPDATE ON qbo_classes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_budgets_updated_at BEFORE UPDATE ON budgets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_monthly_actuals_updated_at BEFORE UPDATE ON monthly_actuals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
