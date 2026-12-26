import { sql } from "drizzle-orm";
import { users } from "./auth";
import {
  pgTable,
  varchar,
  timestamp,
  text,
  integer,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";

export const households = pgTable("households", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: varchar("name"),
  babyName: varchar("baby_name"),
  babyBirthDate: varchar("baby_birth_date"),
  babyPhotoUrl: varchar("baby_photo_url"),
  parentAName: varchar("parent_a_name").default("Mom"),
  parentBName: varchar("parent_b_name").default("Dad"),
  parentAEmail: varchar("parent_a_email"),
  parentBEmail: varchar("parent_b_email"),
  nannyName: varchar("nanny_name"),
  use24hFormat: boolean("use_24h_format").default(false),
  ownerId: varchar("owner_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}).enableRLS();

export const tasks = pgTable("tasks", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  householdId: varchar("household_id").references(() => households.id),
  taskType: varchar("task_type").notNull(),
  title: varchar("title").notNull(),
  startTime: varchar("start_time"),
  duration: integer("duration"),
  notes: text("notes"),
  assignee: varchar("assignee"),
  date: varchar("date").notNull(),
  status: varchar("status").default("upcoming"),
  completedAt: timestamp("completed_at"),
  priority: varchar("priority").default("default"),
  photoUrl: varchar("photo_url"),
  photos: jsonb("photos").default([]),
  starred: boolean("starred").default(false),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}).enableRLS();

export const householdMembers = pgTable("household_members", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  householdId: varchar("household_id")
    .references(() => households.id)
    .notNull(),
  userId: varchar("user_id").references(() => users.id),
  email: varchar("email").notNull(),
  displayName: varchar("display_name").notNull(),
  role: varchar("role").notNull().default("caregiver"),
  permission: varchar("permission").notNull().default("user"),
  status: varchar("status").notNull().default("pending"),
  inviteToken: varchar("invite_token"),
  invitedBy: varchar("invited_by"),
  invitedAt: timestamp("invited_at").defaultNow(),
  joinedAt: timestamp("joined_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}).enableRLS();

export const templates = pgTable("templates", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  householdId: varchar("household_id").references(() => households.id),
  name: varchar("name").notNull(),
  description: text("description"),
  category: varchar("category"),
  isSystem: boolean("is_system").default(false),
  tasks: jsonb("tasks").default([]),
  ownerId: varchar("owner_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}).enableRLS();

export type Household = typeof households.$inferSelect;
export type InsertHousehold = typeof households.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type InsertTask = typeof tasks.$inferInsert;
export type Template = typeof templates.$inferSelect;
export type InsertTemplate = typeof templates.$inferInsert;
export const notifications = pgTable("notifications", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  recipientId: varchar("recipient_id")
    .references(() => users.id)
    .notNull(),
  householdId: varchar("household_id")
    .references(() => households.id)
    .notNull(),
  actorId: varchar("actor_id").references(() => users.id),
  actorName: varchar("actor_name"),
  type: varchar("type").notNull(),
  taskType: varchar("task_type"),
  taskTitle: varchar("task_title"),
  taskId: varchar("task_id"),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
}).enableRLS();

export const taskComments = pgTable("task_comments", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  taskId: varchar("task_id")
    .references(() => tasks.id, { onDelete: "cascade" })
    .notNull(),
  householdId: varchar("household_id")
    .references(() => households.id)
    .notNull(),
  authorId: varchar("author_id")
    .references(() => users.id)
    .notNull(),
  authorName: varchar("author_name").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}).enableRLS();

export type HouseholdMember = typeof householdMembers.$inferSelect;
export type InsertHouseholdMember = typeof householdMembers.$inferInsert;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;
export type TaskComment = typeof taskComments.$inferSelect;
export type InsertTaskComment = typeof taskComments.$inferInsert;

// Only objects issued by this application are eligible for cleanup.
export const privateUploads = pgTable("private_uploads", {
  key: varchar("key").primaryKey(),
  scope: varchar("scope").notNull(),
  uploader: varchar("uploader"),
  revoked: boolean("revoked").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}).enableRLS();
