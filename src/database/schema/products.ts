import { pgTable, uuid, text, integer, decimal, boolean, timestamp, index, json } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { organizationProfile, type MediaAssetJson } from "./organizations";

export const organizationProductCategories = pgTable(
  "organization_product_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizationProfile.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    storeCategoryLabel: text("store_category_label"),
    icon: text("icon"),
    imageUrl: text("image_url"),
    price: decimal("price", { precision: 10, scale: 2 }),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    orgIdx: index("idx_org_product_category_org").on(table.organizationId),
  }),
);

export const organizationProducts = pgTable(
  "organization_products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizationProfile.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => organizationProductCategories.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    description: text("description"),
    price: decimal("price", { precision: 10, scale: 2 }).notNull(),
    warnings: text("warnings"),
    storeCategoryLabel: text("store_category_label"),
    imageUrl: text("image_url"),
    imageAsset: json("image_asset").$type<MediaAssetJson | null>(),
    galleryImages: json("gallery_images").$type<MediaAssetJson[]>(),
    categoryIcon: text("category_icon"),
    gender: text("gender").default("all").notNull(), // "all" | "male" | "female"
    sortOrder: integer("sort_order").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    orgIdx: index("idx_org_product_org").on(table.organizationId),
    categoryIdx: index("idx_org_product_category").on(table.categoryId),
  }),
);

export const organizationProductCategoriesRelations = relations(
  organizationProductCategories,
  ({ one, many }) => ({
    organization: one(organizationProfile, {
      fields: [organizationProductCategories.organizationId],
      references: [organizationProfile.id],
    }),
    products: many(organizationProducts),
  }),
);

export const organizationProductsRelations = relations(organizationProducts, ({ one }) => ({
  organization: one(organizationProfile, {
    fields: [organizationProducts.organizationId],
    references: [organizationProfile.id],
  }),
  category: one(organizationProductCategories, {
    fields: [organizationProducts.categoryId],
    references: [organizationProductCategories.id],
  }),
}));

export type OrganizationProductCategory = typeof organizationProductCategories.$inferSelect;
export type NewOrganizationProductCategory = typeof organizationProductCategories.$inferInsert;

export type OrganizationProduct = typeof organizationProducts.$inferSelect;
export type NewOrganizationProduct = typeof organizationProducts.$inferInsert;
