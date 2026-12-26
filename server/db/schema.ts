import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const reviewStatusEnum = pgEnum("review_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
]);

// 证书补充的独立子状态。与成果本身的 reviewStatus 分离，避免补充证书影响
// 成果的计分与公开可见性（成果 status 始终保持 approved）。
// none: 未补充 / pending: 补充待审 / approved: 补充已通过 / rejected: 补充被拒（可重新补充）
export const certificateStatusEnum = pgEnum("certificate_status", [
  "none",
  "pending",
  "approved",
  "rejected",
]);

export const awardLevelEnum = pgEnum("award_level", [
  "national",
  "provincial",
  "municipal",
  "school",
  "college",
]);

export const awardTypeEnum = pgEnum("award_type", [
  "first_prize",
  "second_prize",
  "third_prize",
  "first_place",
  "second_place",
  "third_place",
  "fourth_place",
  "fifth_place",
  "sixth_place",
  "other",
  "recommended_not_awarded",
]);

export const paperTypeEnum = pgEnum("paper_type", ["influential", "other"]);

export const patentTypeEnum = pgEnum("patent_type", [
  "domestic_invention",
  "international_invention",
  "utility_model",
  "design",
  "software_copyright",
]);

export const innovationTypeEnum = pgEnum("innovation_type", [
  "excellent",
  "qualified",
]);

export const innovationAchievementTypeEnum = pgEnum(
  "innovation_achievement_type",
  ["award", "paper", "patent"],
);

export const achievementTypeEnum = pgEnum("achievement_type", [
  "award",
  "paper",
  "patent",
  "innovation",
]);

export type ScoringValue = string | number | boolean | number[];
export type ScoringConfig = Record<string, ScoringValue>;

export const defaultScoringConfig: ScoringConfig = {
  "cap.award": 999,
  "cap.paper": 999,
  "cap.patent": 20,
  "cap.innovation": 999,

  // 国家级
  "award.national.first_place": 20,
  "award.national.second_place": 18,
  "award.national.third_place": 16,
  "award.national.fourth_place": 14,
  "award.national.fifth_place": 13,
  "award.national.sixth_place": 12,
  "award.national.first_prize": 20,
  "award.national.second_prize": 17,
  "award.national.third_prize": 14,
  "award.national.other": 6,
  "award.national.recommended_not_awarded": 5,

  // 省级
  "award.provincial.first_place": 15,
  "award.provincial.second_place": 13,
  "award.provincial.third_place": 11,
  "award.provincial.fourth_place": 9,
  "award.provincial.fifth_place": 8,
  "award.provincial.sixth_place": 7,
  "award.provincial.first_prize": 15,
  "award.provincial.second_prize": 12,
  "award.provincial.third_prize": 9,
  "award.provincial.other": 4,
  "award.provincial.recommended_not_awarded": 3,

  // 市级
  "award.municipal.first_place": 11,
  "award.municipal.second_place": 9,
  "award.municipal.third_place": 7,
  "award.municipal.fourth_place": 5,
  "award.municipal.fifth_place": 4,
  "award.municipal.sixth_place": 3,
  "award.municipal.first_prize": 11,
  "award.municipal.second_prize": 8,
  "award.municipal.third_prize": 5,
  "award.municipal.other": 3,
  "award.municipal.recommended_not_awarded": 2,

  // 校级
  "award.school.first_place": 6,
  "award.school.second_place": 5,
  "award.school.third_place": 4,
  "award.school.fourth_place": 3,
  "award.school.fifth_place": 2,
  "award.school.sixth_place": 1,
  "award.school.first_prize": 6,
  "award.school.second_prize": 4,
  "award.school.third_prize": 2,
  "award.school.other": 1,

  // 学院级
  "award.college.first_place": 3,
  "award.college.second_place": 2,
  "award.college.third_place": 1,
  "award.college.recommended_not_awarded": 1,
  "ranking.award": [1, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2],

  // 论文
  "paper.influential": 20,
  "paper.other": 10,
  "ranking.paper": [1, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2],

  // 专利
  "patent.domestic_invention": 20,
  "patent.international_invention": 25,
  "patent.utility_model": 10,
  "patent.design": 5,
  "patent.software_copyright": 10,
  "ranking.patent": [1, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2],

  // 大创
  "innovation.excellent": 5,
  "innovation.qualified": 3,
  "ranking.innovation": [1, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2],
};

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password"),
  name: text("name"),
  bio: text("bio"),
  email: text("email"),
  gender: text("gender", { enum: ["male", "female"] }),
  college: text("college"),
  avatar: text("avatar"),
  // 账号来源：cas 表示由统一身份认证建立并接管，其姓名由学校提供，用户端不可修改
  authProvider: text("auth_provider", { enum: ["cas", "local"] })
    .notNull()
    .default("local"),
  displayAchievements: jsonb("display_achievements")
    .$type<Record<string, number[]>>()
    .notNull()
    .default({}),
  admin: boolean("admin").notNull().default(false),
});

export const notices = pgTable("notices", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const qaContents = pgTable("qa_contents", {
  id: integer("id").primaryKey(),
  content: text("content").notNull().default(""),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const adminManual = pgTable("admin_manual", {
  id: integer("id").primaryKey(),
  content: text("content").notNull().default(""),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const userNotifications = pgTable(
  "user_notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    title: text("title").notNull(),
    content: text("content").notNull(),
    category: text("category"),
    resourceType: achievementTypeEnum("resource_type"),
    resourceId: integer("resource_id"),
    reviewStatus: reviewStatusEnum("review_status"),
    reason: text("reason"),
    readAt: timestamp("read_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("user_notifications_user_id_idx").on(table.userId),
    resourceIdx: index("user_notifications_resource_idx").on(
      table.resourceType,
      table.resourceId,
    ),
  }),
);

export const contests = pgTable("contests", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const awards = pgTable("awards", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  contestId: integer("contest_id")
    .notNull()
    .references(() => contests.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  level: awardLevelEnum("level").notNull(),
  type: awardTypeEnum("type").notNull(),
  members: text("members").array().notNull().default([]),
  evidences: text("evidences").array().notNull().default([]),
  status: reviewStatusEnum("status").notNull().default("draft"),
  date: timestamp("date", { mode: "date" }).notNull().defaultNow(),
  certificateDate: timestamp("certificate_date", { mode: "date" }),
  certificateStatus: certificateStatusEnum("certificate_status")
    .notNull()
    .default("none"),
  certificateEvidences: text("certificate_evidences").array().notNull().default([]),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const papers = pgTable("papers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  name: text("name").notNull(),
  type: paperTypeEnum("type").notNull(),
  members: text("members").array().notNull().default([]),
  evidences: text("evidences").array().notNull().default([]),
  status: reviewStatusEnum("status").notNull().default("draft"),
  date: timestamp("date", { mode: "date" }).notNull(),
  certificateDate: timestamp("certificate_date", { mode: "date" }),
  certificateStatus: certificateStatusEnum("certificate_status")
    .notNull()
    .default("none"),
  certificateEvidences: text("certificate_evidences").array().notNull().default([]),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const patents = pgTable("patents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  name: text("name").notNull(),
  type: patentTypeEnum("type").notNull(),
  members: text("members").array().notNull().default([]),
  evidences: text("evidences").array().notNull().default([]),
  status: reviewStatusEnum("status").notNull().default("draft"),
  date: timestamp("date", { mode: "date" }).notNull(),
  certificateDate: timestamp("certificate_date", { mode: "date" }),
  certificateStatus: certificateStatusEnum("certificate_status")
    .notNull()
    .default("none"),
  certificateEvidences: text("certificate_evidences").array().notNull().default([]),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const innovations = pgTable("innovations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
  }),
  name: text("name").notNull(),
  type: innovationTypeEnum("type").notNull(),
  sourceType: innovationAchievementTypeEnum("source_type"),
  sourceId: integer("source_id"),
  members: text("members").array().notNull().default([]),
  evidences: text("evidences").array().notNull().default([]),
  status: reviewStatusEnum("status").notNull().default("draft"),
  date: timestamp("date", { mode: "date" }).notNull(),
  certificateDate: timestamp("certificate_date", { mode: "date" }),
  certificateStatus: certificateStatusEnum("certificate_status")
    .notNull()
    .default("none"),
  certificateEvidences: text("certificate_evidences").array().notNull().default([]),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  startDate: timestamp("start_date", { mode: "date" }).notNull(),
  endDate: timestamp("end_date", { mode: "date" }).notNull(),
  maxAchievementsPerUser: integer("max_achievements_per_user"),
  scoringConfig: jsonb("scoring_config")
    .$type<ScoringConfig>()
    .notNull()
    .default(defaultScoringConfig),
});

export const applications = pgTable("applications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  activityId: integer("activity_id")
    .notNull()
    .references(() => activities.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  totalScore: integer("total_score").notNull().default(0),
    effectiveTotalScore: integer("effective_total_score").notNull().default(0),
    effectiveScoreManual: boolean("effective_score_manual").notNull().default(false),
    scoreSummary: jsonb("score_summary")
      .$type<Record<string, { totalScore: number; effectiveTotalScore: number }>>()
      .notNull()
      .default({}),
  status: reviewStatusEnum("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}, (table) => ({
  userActivityUnique: uniqueIndex("applications_user_activity_unique").on(
    table.userId,
    table.activityId,
  ),
}));

export const applicationItems = pgTable(
  "application_items",
  {
    id: serial("id").primaryKey(),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    achievementType: achievementTypeEnum("achievement_type").notNull(),
    achievementId: integer("achievement_id").notNull(),
    baseScore: integer("base_score").notNull().default(0),
    multiplier: numeric("multiplier", { precision: 8, scale: 2 })
      .notNull()
      .default("1"),
    extraScore: integer("extra_score").notNull().default(0),
    finalScore: integer("final_score").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    applicationIdIdx: index("application_items_application_id_idx").on(
      table.applicationId,
    ),
    achievementLookupIdx: index("application_items_achievement_lookup_idx").on(
      table.achievementType,
      table.achievementId,
    ),
    applicationAchievementUnique: uniqueIndex(
      "application_items_application_achievement_unique",
    ).on(table.applicationId, table.achievementType, table.achievementId),
  }),
);

export const activitiesRelations = relations(activities, ({ many }) => ({
  applications: many(applications),
}));

export const awardsRelations = relations(awards, ({ one }) => ({
  contest: one(contests, {
    fields: [awards.contestId],
    references: [contests.id],
  }),
  user: one(users, {
    fields: [awards.userId],
    references: [users.id],
  }),
}));

export const papersRelations = relations(papers, ({ one }) => ({
  user: one(users, {
    fields: [papers.userId],
    references: [users.id],
  }),
}));

export const patentsRelations = relations(patents, ({ one }) => ({
  user: one(users, {
    fields: [patents.userId],
    references: [users.id],
  }),
}));

export const innovationsRelations = relations(innovations, ({ one }) => ({
  user: one(users, {
    fields: [innovations.userId],
    references: [users.id],
  }),
}));

export const applicationsRelations = relations(
  applications,
  ({ one, many }) => ({
    user: one(users, {
      fields: [applications.userId],
      references: [users.id],
    }),
    activity: one(activities, {
      fields: [applications.activityId],
      references: [activities.id],
    }),
    items: many(applicationItems),
  }),
);

export const applicationItemsRelations = relations(
  applicationItems,
  ({ one }) => ({
    application: one(applications, {
      fields: [applicationItems.applicationId],
      references: [applications.id],
    }),
  }),
);

export const usersRelations = relations(users, ({ many }) => ({
  notifications: many(userNotifications),
}));

export const userNotificationsRelations = relations(
  userNotifications,
  ({ one }) => ({
    user: one(users, {
      fields: [userNotifications.userId],
      references: [users.id],
    }),
  }),
);
