import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  boolean,
} from "drizzle-orm/pg-core";

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
).enableRLS();

export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  passwordHash: varchar("password_hash"),
  verifiedAt: timestamp("verified_at"),
  authProvider: varchar("auth_provider").default("local"),
  googleId: varchar("google_id").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  receivesNotifications: boolean("receives_notifications").default(true),
  activeHouseholdId: varchar("active_household_id"),
  calendarToken: varchar("calendar_token").unique(),
  resetToken: varchar("reset_token"),
  resetTokenExpiresAt: timestamp("reset_token_expires_at"),
  pendingEmail: varchar("pending_email"),
  emailConfirmToken: varchar("email_confirm_token"),
  emailConfirmExpiresAt: timestamp("email_confirm_expires_at"),
  apiToken: varchar("api_token").unique(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}).enableRLS();

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export const emailChallenges = pgTable("email_challenges", {
  email: varchar("email").primaryKey(),
  codeHash: varchar("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
}).enableRLS();

export const mobileSessions = pgTable(
  "mobile_sessions",
  {
    tokenHash: varchar("token_hash").primaryKey(),
    userId: varchar("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [index("mobile_user_idx").on(table.userId)],
).enableRLS();
