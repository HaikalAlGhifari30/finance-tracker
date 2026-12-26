import { pgTable, text, timestamp, boolean, decimal, integer, index } from "drizzle-orm/pg-core";

export const user = pgTable("user", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	email: text("email").notNull().unique(),
	emailVerified: boolean("emailVerified").notNull(),
	image: text("image"),
	createdAt: timestamp("createdAt").notNull(),
	updatedAt: timestamp("updatedAt").notNull(),
	role: text("role").default("USER"),
	npwp: text("npwp"),
	phoneNumber: text("phoneNumber"),
	menuOrder: text("menuOrder"),
	bottomNavOrder: text("bottomNavOrder"),
	isActive: boolean("isActive").default(true).notNull()
});

export const members = pgTable("members", {
	id: text("id").primaryKey(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	name: text("name").notNull(),
	isOwner: boolean("isOwner").default(false).notNull(), // true for the main account creator
	isActive: boolean("isActive").default(true).notNull(), // for soft delete
	createdAt: timestamp("createdAt").notNull(),
}, (t) => [
	index("idx_members_user").on(t.userId),
]);

export const session = pgTable("session", {
	id: text("id").primaryKey(),
	expiresAt: timestamp("expiresAt").notNull(),
	token: text("token").notNull().unique(),
	createdAt: timestamp("createdAt").notNull(),
	updatedAt: timestamp("updatedAt").notNull(),
	ipAddress: text("ipAddress"),
	userAgent: text("userAgent"),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" })
}, (t) => [
	index("idx_session_user").on(t.userId),
]);

export const account = pgTable("account", {
	id: text("id").primaryKey(),
	accountId: text("accountId").notNull(),
	providerId: text("providerId").notNull(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	accessToken: text("accessToken"),
	refreshToken: text("refreshToken"),
	idToken: text("idToken"),
	accessTokenExpiresAt: timestamp("accessTokenExpiresAt"),
	refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt"),
	scope: text("scope"),
	password: text("password"),
	createdAt: timestamp("createdAt").notNull(),
	updatedAt: timestamp("updatedAt").notNull()
});

export const verification = pgTable("verification", {
	id: text("id").primaryKey(),
	identifier: text("identifier").notNull(),
	value: text("value").notNull(),
	expiresAt: timestamp("expiresAt").notNull(),
	createdAt: timestamp("createdAt"),
	updatedAt: timestamp("updatedAt")
});

export const categories = pgTable("categories", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	type: text("type").notNull().default("EXPENSE")
}, (t) => [
	index("idx_categories_user_type").on(t.userId, t.type),
]);

export const goals = pgTable("goals", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	targetAmount: decimal("targetAmount", { precision: 15, scale: 2 }).notNull(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	createdAt: timestamp("createdAt").notNull(),
	isMain: boolean("isMain").default(false).notNull(),
	isMonthlyPlanActive: boolean("isMonthlyPlanActive").default(false).notNull(),
	planMode: text("planMode").default("DYNAMIC").notNull(), // DYNAMIC | FIXED
	planStartDate: timestamp("planStartDate"),
	targetDate: timestamp("targetDate"),
	manualMonthlyAmount: decimal("manualMonthlyAmount", { precision: 15, scale: 2 }),
}, (t) => [
	index("idx_goals_user").on(t.userId),
]);

export const expenses = pgTable("expenses", {
	id: text("id").primaryKey(),
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
	description: text("description"),
	categoryId: text("categoryId").notNull().references(() => categories.id, { onDelete: "cascade" }),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	date: timestamp("date").notNull(),
	source: text("source").notNull().default("MAIN"), // MAIN or SAVINGS
	goalId: text("goalId").references(() => goals.id, { onDelete: "set null" })
});

export const income = pgTable("income", {
	id: text("id").primaryKey(),
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
	description: text("description"),
	categoryId: text("categoryId").references(() => categories.id, { onDelete: "set null" }),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	date: timestamp("date").notNull(),
	source: text("source").notNull().default("MAIN") // MAIN or SAVINGS
});

export const settings = pgTable("settings", {
	key: text("key").primaryKey(),
	value: text("value").notNull()
});

export const accounts = pgTable("accounts", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	type: text("type").notNull(), // BANK / EWALLET / CASH
	accountNumber: text("accountNumber"),
	cardDesign: text("cardDesign"),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	memberId: text("memberId").references(() => members.id, { onDelete: "cascade" }),
	createdAt: timestamp("createdAt").notNull(),
}, (t) => [
	index("idx_accounts_user").on(t.userId),
]);

export const transactions = pgTable("transactions", {
	id: text("id").primaryKey(),
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
	description: text("description"),
	date: timestamp("date").notNull(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	memberId: text("memberId").references(() => members.id, { onDelete: "set null" }), // Optional for older records or generic transactions
	type: text("type").notNull(), // INCOME / EXPENSE / TRANSFER / SAVING / WITHDRAWAL / ALLOCATION
	categoryId: text("categoryId").references(() => categories.id, { onDelete: "set null" }),
	accountId: text("accountId").references(() => accounts.id, { onDelete: "set null" }),
	destinationAccountId: text("destinationAccountId").references(() => accounts.id, { onDelete: "set null" }), // for transfers
	goalId: text("goalId").references(() => goals.id, { onDelete: "set null" }),
	destinationGoalId: text("destinationGoalId").references(() => goals.id, { onDelete: "set null" }),
	createdAt: timestamp("createdAt").notNull(),
}, (t) => [
	index("idx_transactions_user_date").on(t.userId, t.date),
	index("idx_transactions_user_type").on(t.userId, t.type),
	index("idx_transactions_account").on(t.accountId),
	index("idx_transactions_dest_account").on(t.destinationAccountId),
]);

export const budgetPeriods = pgTable("budget_periods", {
	id: text("id").primaryKey(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	memberId: text("memberId").references(() => members.id, { onDelete: "cascade" }),
	month: text("month").notNull(), // "1" to "12"
	year: text("year").notNull(), // e.g., "2026"
	totalBudget: decimal("totalBudget", { precision: 15, scale: 2 }).notNull().default("0"),
	createdAt: timestamp("createdAt").notNull(),
});

export const budgetItems = pgTable("budget_items", {
	id: text("id").primaryKey(),
	periodId: text("periodId").notNull().references(() => budgetPeriods.id, { onDelete: "cascade" }),
	categoryId: text("categoryId").notNull().references(() => categories.id, { onDelete: "cascade" }),
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
});

export const goldAssets = pgTable("gold_assets", {
	id: text("id").primaryKey(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	memberId: text("memberId").notNull().references(() => members.id, { onDelete: "cascade" }),
	type: text("type").notNull(), // LOGAM_MULIA | PERHIASAN
	brand: text("brand"), // Antam, UBS, Lotus Archi, Raja Emas, etc.
	productName: text("productName"), // e.g. Antam 5 Gram
	jewelryType: text("jewelryType"), // Cincin, Kalung, Gelang, Anting, etc.
	purity: text("purity"), // e.g. 70%, 75%, 99.9%
	weight: decimal("weight", { precision: 10, scale: 3 }).notNull(), // in grams
	purchasePrice: decimal("purchasePrice", { precision: 15, scale: 2 }).notNull(), // in IDR
	purchaseDate: timestamp("purchaseDate").notNull(),
	fundingSource: text("fundingSource"), // ACCOUNT | SAVINGS | NONE
	accountId: text("accountId").references(() => accounts.id, { onDelete: "set null" }),
	goalId: text("goalId").references(() => goals.id, { onDelete: "set null" }),
	purchaseTransactionId: text("purchaseTransactionId").references(() => transactions.id, { onDelete: "set null" }),
	saleTransactionId: text("saleTransactionId").references(() => transactions.id, { onDelete: "set null" }),
	status: text("status").notNull().default("OWNED"), // OWNED | SOLD
	salePrice: decimal("salePrice", { precision: 15, scale: 2 }), // in IDR
	saleDate: timestamp("saleDate"),
	note: text("note"),
	createdAt: timestamp("createdAt").notNull(),
	updatedAt: timestamp("updatedAt").notNull(),
}, (t) => [
	index("idx_gold_assets_user_status").on(t.userId, t.status),
]);

export const recurringBills = pgTable("recurring_bills", {
	id: text("id").primaryKey(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	memberId: text("memberId").references(() => members.id, { onDelete: "cascade" }),
	name: text("name").notNull(),
	billType: text("billType").notNull().default("RECURRING"), // RECURRING | INSTALLMENT
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
	totalAmount: decimal("totalAmount", { precision: 15, scale: 2 }),
	initialPaidAmount: decimal("initialPaidAmount", { precision: 15, scale: 2 }).notNull().default("0"),
	dueDay: integer("dueDay").notNull().default(1),
	startMonth: integer("startMonth"),
	startYear: integer("startYear"),
	categoryId: text("categoryId").references(() => categories.id, { onDelete: "set null" }),
	accountId: text("accountId").references(() => accounts.id, { onDelete: "set null" }),
	note: text("note"),
	isActive: boolean("isActive").notNull().default(true),
	createdAt: timestamp("createdAt").notNull(),
	updatedAt: timestamp("updatedAt").notNull(),
}, (t) => [
	index("idx_recurring_bills_user").on(t.userId),
]);

export const billPayments = pgTable("bill_payments", {
	id: text("id").primaryKey(),
	billId: text("billId").notNull().references(() => recurringBills.id, { onDelete: "cascade" }),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	periodKey: text("periodKey").notNull(),
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
	transactionId: text("transactionId").references(() => transactions.id, { onDelete: "set null" }),
	paidAt: timestamp("paidAt").notNull(),
	createdAt: timestamp("createdAt").notNull(),
}, (t) => [
	index("idx_bill_payments_user_period").on(t.userId, t.periodKey),
]);

export const debts = pgTable("debts", {
	id: text("id").primaryKey(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	memberId: text("memberId").references(() => members.id, { onDelete: "cascade" }),
	type: text("type").notNull(), // RECEIVABLE (Piutang) | PAYABLE (Hutang)
	personName: text("personName").notNull(),
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
	dueDate: timestamp("dueDate"),
	note: text("note"),
	initialTransactionId: text("initialTransactionId").references(() => transactions.id, { onDelete: "set null" }),
	createdAt: timestamp("createdAt").notNull(),
	updatedAt: timestamp("updatedAt").notNull(),
}, (t) => [
	index("idx_debts_user").on(t.userId),
]);

export const debtPayments = pgTable("debt_payments", {
	id: text("id").primaryKey(),
	debtId: text("debtId").notNull().references(() => debts.id, { onDelete: "cascade" }),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
	accountId: text("accountId").references(() => accounts.id, { onDelete: "set null" }),
	transactionId: text("transactionId").references(() => transactions.id, { onDelete: "set null" }),
	paidAt: timestamp("paidAt").notNull(),
	note: text("note"),
	createdAt: timestamp("createdAt").notNull(),
}, (t) => [
	index("idx_debt_payments_debt").on(t.debtId),
]);

export const auditLogs = pgTable("audit_logs", {
	id: text("id").primaryKey(),
	userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
	actorName: text("actorName"),
	action: text("action").notNull(), // CREATE | UPDATE | DELETE | ADJUST
	entityType: text("entityType").notNull(), // TRANSACTION | ACCOUNT | BILL | DEBT | GOLD | BUDGET | GOAL
	entityId: text("entityId"),
	summary: text("summary").notNull(),
	metadata: text("metadata"), // JSON string for amount/before-after details
	createdAt: timestamp("createdAt").notNull(),
}, (t) => [
	index("idx_audit_logs_user_created").on(t.userId, t.createdAt),
]);

