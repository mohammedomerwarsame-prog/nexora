/// <reference path="../pb_data/types.d.ts" />
// NEXORA core database schema for PocketBase.
// Money is stored as integers in minor units (cents) in *_minor fields. Never floats.
// Posted journal entries are immutable (enforced by rules + pb_hooks/ledger.pb.js).

migrate((app) => {
  const ref = (name) => app.findCollectionByNameOrId(name).id;
  const usersId = ref("users");

  // Tenant-scoped read/update/delete: the user must hold a membership in the record's company.
  const SCOPE = "@request.auth.id != '' && company.memberships_via_company.user ?= @request.auth.id";
  const CO_SCOPE = "@request.auth.id != '' && memberships_via_company.user ?= @request.auth.id";

  const timestamps = () => [
    { type: "autodate", name: "created", onCreate: true, onUpdate: false },
    { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
  ];
  const text = (name, required = false, max = 255) => ({ type: "text", name, required, max });
  const num = (name, opts = {}) => ({ type: "number", name, required: !!opts.required, min: opts.min ?? null, max: opts.max ?? null, onlyInt: !!opts.int });
  const money = (name, required = false) => num(name, { required, min: 0, int: true });
  const bool = (name) => ({ type: "bool", name });
  const date = (name, required = false) => ({ type: "date", name, required });
  const select = (name, values, required = false) => ({ type: "select", name, values, maxSelect: 1, required });
  const rel = (name, target, opts = {}) => ({
    type: "relation",
    name,
    collectionId: target === "users" ? usersId : ref(target),
    maxSelect: 1,
    minSelect: 0,
    required: !!opts.required,
    cascadeDelete: !!opts.cascade,
  });
  const company = () => rel("company", "companies", { required: true });

  // Rules that use back-relations (memberships_via_company) can only be saved after every
  // collection exists, so collections are created first with empty rules and the rules are applied at the end.
  const pendingRules = [];
  const make = (name, fields, opts = {}) => {
    const c = new Collection({
      name,
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [...fields, ...timestamps()],
      indexes: opts.indexes || [],
    });
    app.save(c);
    pendingRules.push({
      name,
      listRule: opts.listRule ?? SCOPE,
      viewRule: opts.viewRule ?? SCOPE,
      // TODO(security): tighten create to require membership of @request.body.company.
      createRule: opts.createRule === undefined ? "@request.auth.id != ''" : opts.createRule,
      updateRule: opts.updateRule === undefined ? SCOPE : opts.updateRule,
      deleteRule: opts.deleteRule === undefined ? SCOPE : opts.deleteRule,
    });
    return c;
  };

  // ---- Tenancy and access -------------------------------------------------
  make("companies", [
    text("name", true), text("legal_name"), text("code", true, 40),
    text("country", false, 2), text("base_currency", true, 3), text("tax_id", false, 60),
    num("fiscal_year_start_month", { min: 1, max: 12, int: true }),
    text("timezone", false, 64), select("date_format", ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]),
    select("default_language", ["en", "so"]), bool("is_active"),
  ], {
    listRule: CO_SCOPE, viewRule: CO_SCOPE, updateRule: CO_SCOPE, deleteRule: null,
    indexes: ["CREATE UNIQUE INDEX idx_companies_code ON companies (code)"],
  });

  make("branches", [
    company(), text("name", true), text("code", true, 40), text("timezone", false, 64),
    text("address", false, 500), bool("is_active"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_branches_code ON branches (company, code)"] });

  make("memberships", [
    company(), rel("user", "users", { required: true }), rel("branch", "branches"),
    select("role", ["owner", "admin", "accountant", "sales", "purchasing", "hr", "cashier", "viewer"], true),
    select("status", ["active", "invited", "suspended"], true),
    select("preferred_language", ["en", "so"]),
  ], { indexes: ["CREATE UNIQUE INDEX idx_memberships_user ON memberships (company, user)"] });

  // Global reference data (not tenant-scoped). Read by any signed-in user; written by superusers only.
  make("currencies", [
    text("code", true, 3), text("name", true), text("symbol", false, 8), num("minor_units", { min: 0, max: 4, int: true }),
  ], {
    listRule: "@request.auth.id != ''", viewRule: "@request.auth.id != ''",
    createRule: null, updateRule: null, deleteRule: null,
    indexes: ["CREATE UNIQUE INDEX idx_currencies_code ON currencies (code)"],
  });

  // ---- General ledger ---------------------------------------------------
  make("fiscal_periods", [
    company(), text("name", true), date("start_date", true), date("end_date", true),
    select("status", ["open", "closed", "locked"], true),
  ]);

  make("accounts", [
    company(), text("code", true, 20), text("name", true), text("description", false, 500),
    select("type", ["asset", "liability", "equity", "revenue", "expense"], true),
    select("normal_balance", ["debit", "credit"], true),
    text("currency", false, 3), bool("is_control"), bool("is_active"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_accounts_code ON accounts (company, code)"] });

  make("tax_rates", [
    company(), text("name", true), text("code", true, 20), num("rate", { required: true, min: 0, max: 100 }),
    text("country", false, 2), rel("account", "accounts"), bool("is_active"),
  ]);

  make("journal_entries", [
    company(), rel("branch", "branches"), rel("period", "fiscal_periods"),
    text("number", true, 40), date("entry_date", true), text("memo", false, 1000),
    select("status", ["draft", "posted", "void"], true),
    text("source_type", false, 60), text("source_id", false, 64), rel("posted_by", "users"),
  ], {
    // Posted or void entries cannot be edited. Use reversing entries instead.
    updateRule: SCOPE + " && status = 'draft'",
    // Entries are never hard-deleted; they are voided.
    deleteRule: null,
    indexes: ["CREATE UNIQUE INDEX idx_journal_entries_number ON journal_entries (company, number)"],
  });

  make("journal_lines", [
    company(), rel("entry", "journal_entries", { required: true, cascade: true }),
    rel("account", "accounts", { required: true }),
    // Not "required": PocketBase rejects 0 as blank, and a line is often debit-only or credit-only.
    // The balance check in pb_hooks/ledger.pb.js enforces the rules that matter.
    money("debit_minor"), money("credit_minor"),
    text("currency", false, 3), num("fx_rate", { min: 0 }), text("description", false, 500),
  ], {
    // Lines can only change while their parent entry is still a draft.
    updateRule: SCOPE + " && entry.status = 'draft'",
    deleteRule: SCOPE + " && entry.status = 'draft'",
  });

  // ---- Customers, vendors, products ------------------------------------
  const partyFields = () => [
    company(), text("code", true, 40), text("name", true), text("email", false, 255),
    text("phone", false, 40), text("tax_id", false, 60), text("address", false, 500),
    text("currency", false, 3), num("payment_terms_days", { min: 0, int: true }), bool("is_active"),
  ];
  make("customers", partyFields(), { indexes: ["CREATE UNIQUE INDEX idx_customers_code ON customers (company, code)"] });
  make("vendors", partyFields(), { indexes: ["CREATE UNIQUE INDEX idx_vendors_code ON vendors (company, code)"] });

  make("bank_accounts", [
    company(), text("name", true), text("bank_name", true), text("account_number_masked", false, 20),
    text("currency", true, 3), rel("gl_account", "accounts", { required: true }),
    money("opening_balance_minor"), bool("is_active"),
  ]);

  make("payments", [
    company(), select("direction", ["in", "out"], true),
    rel("customer", "customers"), rel("vendor", "vendors"),
    money("amount_minor", true), text("currency", true, 3), date("payment_date", true),
    select("method", ["cash", "bank_transfer", "card", "mobile_money", "cheque"], true),
    rel("bank_account", "bank_accounts"), text("reference", false, 120),
    rel("journal_entry", "journal_entries"), select("status", ["recorded", "void"], true),
  ]);

  make("bank_transactions", [
    company(), rel("bank_account", "bank_accounts", { required: true }), date("txn_date", true),
    text("description", false, 500), num("amount_minor", { required: true, int: true }),
    text("reference", false, 120), text("external_id", false, 120), text("import_source", false, 60),
    bool("reconciled"), rel("matched_payment", "payments"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_bank_txn_external ON bank_transactions (bank_account, external_id)"] });

  make("products", [
    company(), text("sku", true, 60), text("name", true), select("kind", ["stock", "service"], true),
    text("unit", false, 20), money("cost_price_minor"), money("sale_price_minor"),
    rel("tax_rate", "tax_rates"), rel("revenue_account", "accounts"), rel("inventory_account", "accounts"),
    num("reorder_level", { min: 0 }), bool("is_active"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_products_sku ON products (company, sku)"] });

  make("warehouses", [
    company(), rel("branch", "branches"), text("code", true, 40), text("name", true), bool("is_active"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_warehouses_code ON warehouses (company, code)"] });

  // ---- Sales (AR) -------------------------------------------------------
  make("sales_invoices", [
    company(), rel("branch", "branches"), rel("customer", "customers", { required: true }),
    text("number", true, 40), date("issue_date", true), date("due_date"),
    select("status", ["draft", "sent", "partially_paid", "paid", "void"], true),
    text("currency", true, 3), money("subtotal_minor"), money("tax_minor"), money("total_minor"),
    money("paid_minor"), rel("journal_entry", "journal_entries"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_sales_invoices_number ON sales_invoices (company, number)"] });

  make("sales_invoice_lines", [
    company(), rel("invoice", "sales_invoices", { required: true, cascade: true }),
    rel("product", "products"), text("description", true, 500),
    num("quantity", { required: true, min: 0 }), money("unit_price_minor", true),
    rel("tax_rate", "tax_rates"), money("line_total_minor", true),
  ]);

  // ---- Purchasing (AP) --------------------------------------------------
  make("purchase_bills", [
    company(), rel("branch", "branches"), rel("vendor", "vendors", { required: true }),
    text("number", true, 60), date("bill_date", true), date("due_date"),
    select("status", ["draft", "approved", "partially_paid", "paid", "void"], true),
    text("currency", true, 3), money("subtotal_minor"), money("tax_minor"), money("total_minor"),
    money("paid_minor"), rel("journal_entry", "journal_entries"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_purchase_bills_vendor_no ON purchase_bills (company, vendor, number)"] });

  make("purchase_bill_lines", [
    company(), rel("bill", "purchase_bills", { required: true, cascade: true }),
    rel("product", "products"), text("description", true, 500),
    num("quantity", { required: true, min: 0 }), money("unit_cost_minor", true),
    rel("tax_rate", "tax_rates"), money("line_total_minor", true),
  ]);

  // ---- Inventory --------------------------------------------------------
  make("inventory_movements", [
    company(), rel("product", "products", { required: true }), rel("warehouse", "warehouses", { required: true }),
    date("movement_date", true), num("quantity", { required: true }), money("unit_cost_minor"),
    select("movement_type", ["opening", "purchase", "sale", "adjustment", "transfer_in", "transfer_out"], true),
    text("reference", false, 120), text("source_type", false, 60), text("source_id", false, 64),
  ]);

  // ---- HR and payroll ---------------------------------------------------
  make("employees", [
    company(), rel("branch", "branches"), text("employee_no", true, 40),
    text("first_name", true), text("last_name", true), text("email", false, 255), text("phone", false, 40),
    text("job_title", false, 120), text("department", false, 120), date("hire_date"),
    select("employment_status", ["active", "on_leave", "terminated"], true),
    money("base_salary_minor"), text("currency", false, 3), rel("user", "users"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_employees_no ON employees (company, employee_no)"] });

  make("payroll_runs", [
    company(), rel("branch", "branches"), date("period_start", true), date("period_end", true),
    select("status", ["draft", "approved", "paid"], true),
    money("total_gross_minor"), money("total_deductions_minor"), money("total_net_minor"),
    rel("journal_entry", "journal_entries"),
  ]);

  make("payslips", [
    company(), rel("payroll_run", "payroll_runs", { required: true, cascade: true }),
    rel("employee", "employees", { required: true }),
    money("gross_minor", true), money("tax_minor"), money("other_deductions_minor"), money("net_minor", true),
    text("notes", false, 500),
  ], { indexes: ["CREATE UNIQUE INDEX idx_payslips_run_emp ON payslips (payroll_run, employee)"] });

  // ---- Fixed assets and budgets ---------------------------------------
  make("fixed_assets", [
    company(), rel("branch", "branches"), text("asset_code", true, 40), text("name", true),
    text("category", false, 120), date("acquisition_date", true), money("cost_minor", true),
    money("salvage_minor"), num("useful_life_months", { required: true, min: 1, int: true }),
    select("depreciation_method", ["straight_line", "declining_balance"], true),
    money("accumulated_minor"),
    select("status", ["active", "disposed", "fully_depreciated"], true),
    rel("asset_account", "accounts"), rel("depreciation_expense_account", "accounts"),
    rel("accumulated_depreciation_account", "accounts"),
  ], { indexes: ["CREATE UNIQUE INDEX idx_fixed_assets_code ON fixed_assets (company, asset_code)"] });

  make("budgets", [
    company(), rel("branch", "branches"), rel("fiscal_period", "fiscal_periods"),
    rel("account", "accounts", { required: true }), money("amount_minor", true),
    text("currency", true, 3), text("notes", false, 500),
  ]);

  // ---- Documents and audit ---------------------------------------------
  make("documents", [
    company(), text("title", true), { type: "file", name: "file", maxSelect: 1, maxSize: 26214400 },
    text("related_collection", false, 80), text("related_id", false, 64), text("category", false, 80),
    rel("uploaded_by", "users"),
  ]);

  // Audit logs are written by the server only. No client can create, edit or delete them.
  make("audit_logs", [
    company(), rel("user", "users"), text("action", true, 60), text("collection", false, 80),
    text("record_id", false, 64), { type: "json", name: "changes", maxSize: 2000000 },
    text("ip", false, 64), text("user_agent", false, 300),
  ], { createRule: null, updateRule: null, deleteRule: null });

  // Apply access rules now that every collection (and its back-relations) exists.
  for (const r of pendingRules) {
    const c = app.findCollectionByNameOrId(r.name);
    c.listRule = r.listRule;
    c.viewRule = r.viewRule;
    c.createRule = r.createRule;
    c.updateRule = r.updateRule;
    c.deleteRule = r.deleteRule;
    app.save(c);
  }
}, (app) => {
  const names = [
    "audit_logs", "documents", "budgets", "fixed_assets", "payslips", "payroll_runs", "employees",
    "inventory_movements", "purchase_bill_lines", "purchase_bills", "sales_invoice_lines", "sales_invoices",
    "warehouses", "products", "bank_transactions", "payments", "bank_accounts", "vendors", "customers",
    "journal_lines", "journal_entries", "tax_rates", "accounts", "fiscal_periods", "currencies",
    "memberships", "branches", "companies",
  ];
  for (const n of names) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) { /* already removed */ }
  }
});
