import { pgTable, uuid, text, integer, decimal, boolean, timestamp, json, index } from "drizzle-orm/pg-core";
import { expert, organisation } from "./users";

export interface MediaAssetJson {
  id: string;
  url: string;
  source: "blob" | "base64" | "remote";
  name: string;
  size: number;
  type: string;
  createdAt: string;
  durationSeconds?: number;
  originalUrl?: string;
  cropPercent?: { x: number; y: number; width: number; height: number };
  cropShape?: "rect" | "circle";
  aspectPreset?: "free" | "suggested" | "circle" | "1:1" | "4:3" | "3:4" | "16:9";
}

export interface TimeRangeJson {
  start: string;
  end: string;
}

export interface OperatingHourEntryJson {
  day: string;
  open: string;
  close: string;
  is_closed: boolean;
  breaks?: TimeRangeJson[];
  unavailable?: TimeRangeJson[];
  slotDurationMinutes?: number;
  generatedSlots?: Array<{ startTime: string; endTime: string }>;
}

export interface BannerSettingsJson {
  username?: string;
  tagline?: string;
  bannerOverlay?: "white" | "black" | "none";
  bannerOverlayRange?: number;
  bannerOverlayOpacity?: number;
  bannerTitleColor?: "black" | "white" | "golden" | "purple";
  bannerTaglineColor?: "black" | "white" | "golden" | "purple";
}

export interface StoreVisibilityJson {
  storeView: boolean;
  messageChat: boolean;
  callButton: boolean;
  videoButton: boolean;
  exploreButton: boolean;
  dealsSection: boolean;
  productSection: boolean;
  serviceSection: boolean;
  wantPointSystem: boolean;
}

export interface CatalogSettingsJson {
  serviceStoreCategoryLabel: string | null;
  serviceStoreCategoryGroupId: string | null;
  productStoreCategoryLabel: string | null;
  productStoreCategoryGroupId: string | null;
  dataVersion: number;
}

export interface OnboardingSettingsJson {
  currentStep: "organization" | "photos" | "services" | "staff" | "products" | "visibility" | "review";
  completedSteps: string[];
  skippedSteps: string[];
  status: "draft" | "pending_review" | "approved" | "rejected";
  submittedAt: string | null;
  lastSavedAt: string | null;
}

export const DEFAULT_STORE_VISIBILITY: StoreVisibilityJson = {
  storeView: true,
  messageChat: false,
  callButton: true,
  videoButton: false,
  exploreButton: true,
  dealsSection: true,
  productSection: true,
  serviceSection: true,
  wantPointSystem: false,
};

export const organizationProfile = pgTable(
  "organization_profile",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Non-unique to support multi-store / franchise (1:N organisation -> stores)
    userId: uuid("user_id")
      .references(() => organisation.id, { onDelete: "cascade" })
      .notNull(),
    isMainStore: boolean("is_main_store").default(true).notNull(),
    isFranchise: boolean("is_franchise").default(false).notNull(),
    franchiseeCount: integer("franchisee_count").default(0).notNull(),
    managerEmail: text("manager_email"),

    name: text("name").notNull(),
    storeType: text("store_type").default("unisex").notNull(), // "unisex" | "male" | "female"
    description: text("description"), // Bio
    tagline: text("tagline"),
    logo: text("logo"), // Profile Image URL
    logoUrl: text("logo_url"),
    displayPicture: json("display_picture").$type<MediaAssetJson | null>(),
    coverImageUrl: text("cover_image_url"),
    coverPhotos: json("cover_photos").$type<MediaAssetJson[]>(),
    storeTourVideo: json("store_tour_video").$type<MediaAssetJson | null>(),
    bannerSettings: json("banner_settings").$type<BannerSettingsJson>(),
    aboutUs: text("about_us"),
    category: text("category"),
    subdomain: text("subdomain"),
    industry: text("industry"),
    phone: text("phone"),
    phoneNumber: text("phone_number"),
    officialEmail: text("official_email"),
    website: text("website"),
    websiteUrl: text("website_url"),
    socialLinks: json("social_links").$type<{
      linkedin?: string;
      twitter?: string;
      instagram?: string;
    }>(),
    specialties: json("specialties").$type<string[]>(),
    location: text("location"), // Full formatted address
    isPhysicalOffice: boolean("is_physical_office").default(false),
    addressLine1: text("address_line_1"),
    city: text("city"), // Suburb / locality (matches frontend key)
    cityName: text("city_name"), // City / town
    state: text("state"),
    zipCode: text("zip_code"), // Postcode
    coordinates: json("coordinates").$type<{
      lat: number;
      lng: number;
    }>(),
    seats: integer("seats").default(0).notNull(),
    selectedSeatId: text("selected_seat_id"),
    staffMode: text("staff_mode").default("multiple").notNull(), // "multiple" | "single"
    introVideo: text("intro_video"),
    foundedYear: text("founded_year"),
    licenseNumber: text("license_number"),
    taxIdNumber: text("tax_id_number"),
    businessLicenseUrl: text("business_license_url"),
    offeredServiceTypes: json("offered_service_types").$type<string[]>(),
    operatingHours: json("operating_hours").$type<OperatingHourEntryJson[]>(),
    storeBreaks: json("store_breaks").$type<TimeRangeJson[]>(),
    storeUnavailable: json("store_unavailable").$type<TimeRangeJson[]>(),
    bookingPolicy: text("booking_policy"),
    cancellationWindowHours: integer("cancellation_window_hours"),
    bankDetails: json("bank_details").$type<{
      bankName?: string;
      accountName: string;
      accountNumber: string;
      ifscCode?: string;
      bsbCode?: string;
    }>(),
    stripeConnectAccountId: text("stripe_connect_account_id"),
    stripeConnectOnboarded: boolean("stripe_connect_onboarded").default(false),
    workingHours: text("working_hours"),
    tags: json("tags").$type<string[]>(),
    documents: json("documents").$type<
      Array<{
        title: string;
        category: string;
        url: string;
        fileType?: string;
        fileSize?: string;
      }>
    >(),
    hasPendingUpdates: boolean("has_pending_updates").default(false),
    isVisible: boolean("is_visible").default(true),
    storeVisibility: json("store_visibility").$type<StoreVisibilityJson>(),
    catalogSettings: json("catalog_settings").$type<CatalogSettingsJson>(),
    onboardingSettings: json("onboarding_settings").$type<OnboardingSettingsJson>(),
    menu: json("menu").$type<any[]>(),
    defaultLayout: json("default_layout").$type<{
      horizontal?: string[];
      vertical?: string[];
      vertical2Name?: string;
      horizontal1?: { type: string; title: string; services: string[] };
      horizontal2?: { type: string; title: string; services: string[] };
      vertical1?: { type: string; title: string; services: string[] };
      vertical2?: string[] | { type: string; title: string; services: string[] };
    }>(),
    banners: json("banners").$type<{
      horizontal: Array<{ id: string; imageUrl: string; title?: string; link?: string }>;
      vertical: Array<{ id: string; imageUrl: string; title?: string; link?: string }>;
    }>(),
    products: json("products").$type<Array<{ name: string; price: string; image: string }>>(),
    features: json("features").$type<Array<{ title: string; description: string }>>(),
    verified: boolean("verified").default(false),
    memberCount: integer("member_count").default(0),
    rating: decimal("rating", { precision: 3, scale: 2 }).default("0"),
    verificationStatus: text("verification_status").default("ONBOARDING"), // ONBOARDING, PENDING, VERIFIED, REJECTED
    rejectionReason: text("rejection_reason"),
    showCategories: boolean("show_categories").default(false),
    invoiceCustomization: json("invoice_customization").$type<{
      logoUrl?: string;
      brandName?: string;
      color?: string;
      backgroundColor?: string;
      textSize?: string;
    }>(),
    loyaltyPointsEnabled: boolean("loyalty_points_enabled").default(false).notNull(),
    loyaltyPointsAwarded: integer("loyalty_points_awarded").default(20).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    userIdx: index("idx_org_profile_user").on(table.userId),
  }),
);

export const expertOrganizations = pgTable("expert_organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  expertId: uuid("expert_id").references(() => expert.id, { onDelete: "cascade" }),
  organizationId: uuid("organization_id").references(() => organizationProfile.id, { onDelete: "cascade" }),
  role: text("role").default("Member"), // Member, Senior Consultant, Manager, etc.
  status: text("status").default("PENDING"), // PENDING, APPROVED, REJECTED
  sortOrder: integer("sort_order").default(0).notNull(),
  requestedAt: timestamp("requested_at").defaultNow().notNull(),
  approvedAt: timestamp("approved_at"),
  joinedAt: timestamp("joined_at"),
  leftAt: timestamp("left_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type OrganizationProfile = typeof organizationProfile.$inferSelect;
export type ExpertOrganization = typeof expertOrganizations.$inferSelect;
