import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  date,
  timestamp,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Stored trimmed + lowercased by lib/data/users.ts.
    username: text("username").notNull(),
    email: text("email"),
    // scrypt$N$r$p$salt$hash (lib/password.ts); "!" for the non-loginable demo user.
    passwordHash: text("password_hash").notNull(),
    isAdmin: boolean("is_admin").notNull().default(false),
    displayName: text("display_name"),
    avatarEmoji: text("avatar_emoji"),
    paymentHandle: text("payment_handle"),
    currency: text("currency").notNull().default("USD"),
    theme: text("theme").notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_username_key").on(t.username),
    uniqueIndex("users_email_key").on(t.email),
  ],
);

// user_id is nullable in the DB on purpose: legacy rows are unowned until /setup
// claims them (see lib/data/users.ts claimLegacyRows). No cascade: users are never deleted in v1.
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    color: text("color"),
    emoji: text("emoji"),
    monthlyBudgetCents: integer("monthly_budget_cents"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    userId: uuid("user_id").references(() => users.id),
  },
  (t) => [
    index("categories_user_id_idx").on(t.userId),
    uniqueIndex("categories_user_name_key").on(t.userId, sql`lower(${t.name})`),
  ],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Money is always integer cents, never float.
    amountCents: integer("amount_cents").notNull(),
    // No cascade: app logic reassigns transactions before deleting a category.
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "restrict" }),
    note: text("note"),
    date: date("date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    userId: uuid("user_id").references(() => users.id),
  },
  (t) => [
    index("transactions_user_id_idx").on(t.userId),
    index("transactions_user_id_date_idx").on(t.userId, t.date),
  ],
);

export const savingsGoals = pgTable(
  "savings_goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    targetCents: integer("target_cents").notNull(),
    emoji: text("emoji"),
    color: text("color"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    userId: uuid("user_id").references(() => users.id),
  },
  (t) => [index("savings_goals_user_id_idx").on(t.userId)],
);

export const savingsContributions = pgTable(
  "savings_contributions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => savingsGoals.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    date: date("date").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("savings_contributions_goal_id_idx").on(t.goalId)],
);

export const groups = pgTable(
  "groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    description: text("description"),
    joinCode: text("join_code"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("groups_join_code_key").on(t.joinCode)],
);

export const groupMembers = pgTable(
  "group_members",
  {
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: text("role").notNull().default("member"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.userId] }),
    index("group_members_user_id_idx").on(t.userId),
  ],
);

export const sharedReceipts = pgTable(
  "shared_receipts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    paidBy: uuid("paid_by")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    taxCents: integer("tax_cents").notNull().default(0),
    tipCents: integer("tip_cents").notNull().default(0),
    feeCents: integer("fee_cents").notNull().default(0),
    discountCents: integer("discount_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull(),
    receiptDate: date("receipt_date").notNull(),
    imageDataUrl: text("image_data_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("shared_receipts_group_id_created_idx").on(t.groupId, t.createdAt)],
);

export const sharedReceiptItems = pgTable(
  "shared_receipt_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiptId: uuid("receipt_id")
      .notNull()
      .references(() => sharedReceipts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    amountCents: integer("amount_cents").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("shared_receipt_items_receipt_id_idx").on(t.receiptId)],
);

export const sharedReceiptItemAssignees = pgTable(
  "shared_receipt_item_assignees",
  {
    itemId: uuid("item_id")
      .notNull()
      .references(() => sharedReceiptItems.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.userId] })],
);

export const sharedReceiptShares = pgTable(
  "shared_receipt_shares",
  {
    receiptId: uuid("receipt_id")
      .notNull()
      .references(() => sharedReceipts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    subtotalCents: integer("subtotal_cents").notNull(),
    taxCents: integer("tax_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.receiptId, t.userId] }),
    index("shared_receipt_shares_user_id_idx").on(t.userId),
  ],
);

export const recurringTransactions = pgTable(
  "recurring_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    amountCents: integer("amount_cents").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    note: text("note"),
    dayOfMonth: integer("day_of_month").notNull().default(1),
    lastLoggedMonth: text("last_logged_month"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("recurring_transactions_user_id_idx").on(t.userId)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type SavingsGoal = typeof savingsGoals.$inferSelect;
export type NewSavingsGoal = typeof savingsGoals.$inferInsert;
export type SavingsContribution = typeof savingsContributions.$inferSelect;
export type NewSavingsContribution = typeof savingsContributions.$inferInsert;
export type Group = typeof groups.$inferSelect;
export type GroupMember = typeof groupMembers.$inferSelect;
export type SharedReceipt = typeof sharedReceipts.$inferSelect;
export type SharedReceiptItem = typeof sharedReceiptItems.$inferSelect;
export type SharedReceiptShare = typeof sharedReceiptShares.$inferSelect;
export type RecurringTransaction = typeof recurringTransactions.$inferSelect;
