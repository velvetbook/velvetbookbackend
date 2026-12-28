import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, eq } from "drizzle-orm";
import {
  DEFAULT_STORE_VISIBILITY,
  expert,
  expertOrganizations,
  expertProfile,
  organizationProductCategories,
  organizationProducts,
  organizationProfile,
  organizationServiceCategories,
  organizationServices,
  type StoreVisibilityJson,
} from "../database";
import { DatabaseService } from "../database/database.service";

const EXCLUSIVE_VISIBILITY_PAIRS: Array<[keyof StoreVisibilityJson, keyof StoreVisibilityJson]> = [
  ["messageChat", "callButton"],
  ["videoButton", "exploreButton"],
];

const AT_LEAST_ONE_VISIBILITY_PAIRS: Array<[keyof StoreVisibilityJson, keyof StoreVisibilityJson]> = [
  ["productSection", "serviceSection"],
];

export function normalizeStoreVisibility(value?: Partial<StoreVisibilityJson> | null): StoreVisibilityJson {
  const next: StoreVisibilityJson = {
    ...DEFAULT_STORE_VISIBILITY,
    ...(value ?? {}),
  };
  for (const [a, b] of EXCLUSIVE_VISIBILITY_PAIRS) {
    if (next[a] && next[b]) next[a] = false;
    else if (!next[a] && !next[b]) next[b] = true;
  }
  for (const [a, b] of AT_LEAST_ONE_VISIBILITY_PAIRS) {
    if (!next[a] && !next[b]) next[b] = true;
  }
  return next;
}

@Injectable()
export class OrganizationOnboardingService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
  ) {}

  private baseUrl(): string {
    return this.configService.get("APP_URL") || "http://localhost:3000";
  }

  private toFullUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    if (url.startsWith("http")) {
      if (url.includes("/uploads/")) {
        const path = url.split("/uploads/")[1];
        return `${this.baseUrl()}/uploads/${path}`;
      }
      return url;
    }
    return `${this.baseUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
  }

  // ---- Multi-Store / Franchise ----
  async listStores(userId: string) {
    const stores = await this.databaseService.listOrganizationStores(userId);
    return {
      stores: stores.map((s: any) => ({
        ...s,
        logo: this.toFullUrl(s.logo),
        logoUrl: this.toFullUrl(s.logoUrl),
        coverImageUrl: this.toFullUrl(s.coverImageUrl),
        introVideo: this.toFullUrl(s.introVideo),
      })),
      total: stores.length,
    };
  }

  async createStore(userId: string, body: any) {
    const store = await this.databaseService.createOrganizationStore(userId, body || {});
    if (!store) throw new BadRequestException("Unable to create store");
    return { message: "Store created successfully", store };
  }

  async deleteStore(userId: string, storeId: string) {
    const result = await this.databaseService.deleteOrganizationStore(userId, storeId);
    if (!result.deleted) {
      if (result.reason === "CANNOT_DELETE_MAIN") {
        throw new BadRequestException("Cannot delete the main store");
      }
      throw new NotFoundException("Store not found");
    }
    return { message: "Store deleted successfully", storeId };
  }

  async copyBetweenStores(
    userId: string,
    body: {
      kind: "services" | "products" | "staff" | "visibility";
      sourceStoreId: string;
      targetStoreIds: string[];
      itemIds?: string[];
    },
  ) {
    const { kind, sourceStoreId, targetStoreIds, itemIds } = body || ({} as any);
    if (!sourceStoreId || !Array.isArray(targetStoreIds) || targetStoreIds.length === 0) {
      throw new BadRequestException("sourceStoreId and targetStoreIds are required");
    }

    const sourceOrg = await this.databaseService.ensureOrganizationProfile(userId, sourceStoreId);
    if (!sourceOrg) throw new NotFoundException("Source store not found");

    const validTargets = [];
    for (const targetId of targetStoreIds) {
      if (targetId === sourceOrg.id) continue;
      const target = await this.databaseService.ensureOrganizationProfile(userId, targetId);
      if (target) validTargets.push(target);
    }
    if (validTargets.length === 0) {
      return { copiedCount: 0, targetStoreCount: 0 };
    }

    let copiedCount = 0;

    if (kind === "visibility") {
      const vis = normalizeStoreVisibility(sourceOrg.storeVisibility);
      for (const target of validTargets) {
        await this.databaseService.db
          .update(organizationProfile)
          .set({
            storeVisibility: vis,
            loyaltyPointsEnabled: vis.wantPointSystem,
            updatedAt: new Date(),
          })
          .where(eq(organizationProfile.id, target.id));
      }
      return { copiedCount: 1, targetStoreCount: validTargets.length };
    }

    if (kind === "services") {
      const sourceServices = await this.databaseService.listOrganizationServices(userId, sourceOrg.id);
      const selected = itemIds?.length
        ? sourceServices.filter((s: any) => itemIds.includes(s.id))
        : sourceServices;
      for (const target of validTargets) {
        for (const svc of selected) {
          await this.databaseService.db.insert(organizationServices).values({
            organizationId: target.id,
            categoryId: null,
            name: svc.name,
            storeCategoryLabel: svc.storeCategoryLabel,
            basePrice: svc.basePrice,
            discountType: svc.discountType,
            discountValue: svc.discountValue,
            durationMinutes: svc.durationMinutes,
            imageUrl: svc.imageUrl,
            imageAsset: svc.imageAsset,
            galleryImages: svc.galleryImages,
            categoryIcon: svc.categoryIcon,
            gender: svc.gender,
            description: svc.description,
            sortOrder: svc.sortOrder,
            isActive: svc.isActive,
          });
        }
      }
      copiedCount = selected.length;
    } else if (kind === "products") {
      const sourceProducts = await this.databaseService.listOrganizationProducts(userId, sourceOrg.id);
      const selected = itemIds?.length
        ? sourceProducts.filter((p: any) => itemIds.includes(p.id))
        : sourceProducts;
      for (const target of validTargets) {
        for (const prod of selected) {
          await this.databaseService.db.insert(organizationProducts).values({
            organizationId: target.id,
            categoryId: null,
            name: prod.name,
            description: prod.description,
            price: prod.price,
            warnings: prod.warnings,
            storeCategoryLabel: prod.storeCategoryLabel,
            imageUrl: prod.imageUrl,
            imageAsset: prod.imageAsset,
            galleryImages: prod.galleryImages,
            categoryIcon: prod.categoryIcon,
            gender: prod.gender,
            sortOrder: prod.sortOrder,
            isActive: prod.isActive,
          });
        }
      }
      copiedCount = selected.length;
    } else if (kind === "staff") {
      const sourceLinks = await this.databaseService.db
        .select()
        .from(expertOrganizations)
        .where(eq(expertOrganizations.organizationId, sourceOrg.id));
      const selected = itemIds?.length
        ? sourceLinks.filter((l: any) => itemIds.includes(l.expertId))
        : sourceLinks;
      for (const target of validTargets) {
        for (const link of selected) {
          const [exists] = await this.databaseService.db
            .select()
            .from(expertOrganizations)
            .where(
              and(
                eq(expertOrganizations.expertId, link.expertId),
                eq(expertOrganizations.organizationId, target.id),
              ),
            )
            .limit(1);
          if (!exists) {
            await this.databaseService.db.insert(expertOrganizations).values({
              expertId: link.expertId,
              organizationId: target.id,
              role: link.role,
              status: "APPROVED",
              sortOrder: link.sortOrder,
              joinedAt: new Date(),
            });
          }
        }
      }
      copiedCount = selected.length;
    } else {
      throw new BadRequestException("Invalid copy kind. Expected services, products, staff, or visibility.");
    }

    return { copiedCount, targetStoreCount: validTargets.length };
  }

  // ---- Products & Categories ----
  async getProducts(userId: string, storeId?: string) {
    const products = await this.databaseService.listOrganizationProducts(userId, storeId);
    return {
      products,
      total: products.length,
      active: products.filter((p: any) => p.isActive).length,
    };
  }

  async createProduct(userId: string, body: any, storeId?: string) {
    if (!body?.name) throw new BadRequestException("Product name is required");
    if (body?.price === undefined || body?.price === null) {
      throw new BadRequestException("Product price is required");
    }
    const created = await this.databaseService.createOrganizationProduct(userId, body, storeId);
    if (!created) throw new BadRequestException("Unable to create product");
    return { message: "Product created successfully", product: created };
  }

  async updateProduct(userId: string, productId: string, body: any, storeId?: string) {
    const updated = await this.databaseService.updateOrganizationProduct(userId, productId, body || {}, storeId);
    if (!updated) throw new NotFoundException("Product not found");
    return { message: "Product updated successfully", product: updated };
  }

  async deleteProduct(userId: string, productId: string, storeId?: string) {
    const ok = await this.databaseService.deleteOrganizationProduct(userId, productId, storeId);
    if (!ok) throw new NotFoundException("Product not found");
    return { message: "Product deleted successfully", productId };
  }

  async reorderProducts(userId: string, orderedIds: string[], storeId?: string) {
    if (!Array.isArray(orderedIds)) throw new BadRequestException("orderedIds must be an array");
    const products = await this.databaseService.reorderOrganizationProducts(userId, orderedIds, storeId);
    return { message: "Products reordered successfully", products: products || [] };
  }

  async getProductCategories(userId: string, storeId?: string) {
    const categories = await this.databaseService.listOrganizationProductCategories(userId, storeId);
    return { categories };
  }

  async createProductCategory(userId: string, body: any, storeId?: string) {
    if (!body?.name) throw new BadRequestException("Category name is required");
    const category = await this.databaseService.createOrganizationProductCategory(userId, body, storeId);
    if (!category) throw new BadRequestException("Failed to create product category");
    return { message: "Product category created successfully", category };
  }

  async updateProductCategory(userId: string, categoryId: string, body: any, storeId?: string) {
    const category = await this.databaseService.updateOrganizationProductCategory(
      userId,
      categoryId,
      body || {},
      storeId,
    );
    if (!category) throw new NotFoundException("Product category not found");
    return { message: "Product category updated successfully", category };
  }

  async deleteProductCategory(userId: string, categoryId: string, storeId?: string) {
    const ok = await this.databaseService.deleteOrganizationProductCategory(userId, categoryId, storeId);
    if (!ok) throw new NotFoundException("Product category not found");
    return { message: "Product category deleted successfully", categoryId };
  }

  // ---- Reorder Services & Staff ----
  async reorderServices(userId: string, orderedIds: string[], storeId?: string) {
    if (!Array.isArray(orderedIds)) throw new BadRequestException("orderedIds must be an array");
    const services = await this.databaseService.reorderOrganizationServices(userId, orderedIds, storeId);
    return { message: "Services reordered successfully", services: services || [] };
  }

  async reorderExperts(userId: string, orderedIds: string[], storeId?: string) {
    if (!Array.isArray(orderedIds)) throw new BadRequestException("orderedIds must be an array");
    await this.databaseService.reorderOrganizationExperts(userId, orderedIds, storeId);
    return { message: "Staff reordered successfully", orderedIds };
  }

  // ---- Visibility ----
  async getVisibility(userId: string, storeId?: string) {
    const org = await this.databaseService.ensureOrganizationProfile(userId, storeId);
    if (!org) throw new NotFoundException("Store not found");
    const visibility = normalizeStoreVisibility({
      ...(org.storeVisibility || {}),
      wantPointSystem: org.storeVisibility?.wantPointSystem ?? org.loyaltyPointsEnabled ?? false,
    });
    return { visibility };
  }

  async updateVisibility(userId: string, body: Partial<StoreVisibilityJson>, storeId?: string) {
    const org = await this.databaseService.ensureOrganizationProfile(userId, storeId);
    if (!org) throw new NotFoundException("Store not found");
    const visibility = normalizeStoreVisibility({
      ...(org.storeVisibility || {}),
      ...(body || {}),
    });
    await this.databaseService.db
      .update(organizationProfile)
      .set({
        storeVisibility: visibility,
        loyaltyPointsEnabled: visibility.wantPointSystem,
        updatedAt: new Date(),
      })
      .where(eq(organizationProfile.id, org.id));
    return { message: "Visibility settings updated successfully", visibility };
  }

  // ---- Onboarding Progress & Submit ----
  async updateOnboardingProgress(
    userId: string,
    body: {
      currentStep?: string;
      completedSteps?: string[];
      skippedSteps?: string[];
    },
    storeId?: string,
  ) {
    const org = await this.databaseService.ensureOrganizationProfile(userId, storeId);
    if (!org) throw new NotFoundException("Store not found");
    const existing = org.onboardingSettings || {
      currentStep: "organization",
      completedSteps: [],
      skippedSteps: [],
      status: "draft",
      submittedAt: null,
      lastSavedAt: null,
    };
    const next = {
      ...existing,
      ...(body.currentStep ? { currentStep: body.currentStep } : {}),
      ...(Array.isArray(body.completedSteps) ? { completedSteps: body.completedSteps } : {}),
      ...(Array.isArray(body.skippedSteps) ? { skippedSteps: body.skippedSteps } : {}),
      lastSavedAt: new Date().toISOString(),
    };
    await this.databaseService.db
      .update(organizationProfile)
      .set({ onboardingSettings: next as any, updatedAt: new Date() })
      .where(eq(organizationProfile.id, org.id));
    return { message: "Onboarding progress saved", settings: next };
  }

  async submitOnboarding(userId: string, storeId?: string) {
    const org = await this.databaseService.ensureOrganizationProfile(userId, storeId);
    if (!org) throw new NotFoundException("Store not found");

    if (!org.name?.trim()) {
      throw new BadRequestException("Store name is required before submitting.");
    }

    const services = await this.databaseService.listOrganizationServices(userId, org.id);
    const products = await this.databaseService.listOrganizationProducts(userId, org.id);
    if (services.length === 0 && products.length === 0) {
      throw new BadRequestException("Add at least one service or product before submitting.");
    }

    const now = new Date().toISOString();
    const settings = {
      currentStep: "review",
      completedSteps: [
        "organization",
        "photos",
        "services",
        "staff",
        "products",
        "visibility",
        "review",
      ],
      skippedSteps: org.onboardingSettings?.skippedSteps || [],
      status: "pending_review" as const,
      submittedAt: now,
      lastSavedAt: now,
    };

    const [updated] = await this.databaseService.db
      .update(organizationProfile)
      .set({
        onboardingSettings: settings as any,
        verificationStatus: "PENDING",
        updatedAt: new Date(),
      })
      .where(eq(organizationProfile.id, org.id))
      .returning();

    return {
      message: "Store submitted for review successfully",
      settings,
      verificationStatus: updated.verificationStatus,
    };
  }

  // ---- Combined Hydration Endpoint ----
  async getOnboardingState(userId: string, storeId?: string) {
    const org = await this.databaseService.findOrganizationById(userId, storeId);
    if (!org) throw new NotFoundException("Store not found");

    const [stores, services, serviceCategories, products, productCategories, expertRows] =
      await Promise.all([
        this.databaseService.listOrganizationStores(userId),
        this.databaseService.listOrganizationServices(userId, org.id),
        this.databaseService.listOrganizationServiceCategories(userId, org.id),
        this.databaseService.listOrganizationProducts(userId, org.id),
        this.databaseService.listOrganizationProductCategories(userId, org.id),
        this.databaseService.db
          .select({
            id: expert.id,
            name: expert.name,
            email: expert.email,
            username: expert.username,
            avatar: expertProfile.profileImage,
            photoAsset: expertProfile.photoAsset,
            bio: expertProfile.bio,
            specialization: expertProfile.specialization,
            skills: expertProfile.skills,
            age: expertProfile.age,
            languages: expertProfile.languages,
            certifications: expertProfile.certifications,
            licenses: expertProfile.licenses,
            documents: expertProfile.documents,
            availability: expertProfile.availability,
            sortOrder: expertOrganizations.sortOrder,
            createdAt: expert.createdAt,
            updatedAt: expert.updatedAt,
          })
          .from(expertOrganizations)
          .innerJoin(expert, eq(expertOrganizations.expertId, expert.id))
          .leftJoin(expertProfile, eq(expert.id, expertProfile.userId))
          .where(eq(expertOrganizations.organizationId, org.id))
          .orderBy(expertOrganizations.sortOrder),
      ]);

    return {
      activeStoreId: org.id,
      stores: stores.map((s: any) => ({
        id: s.id,
        name: s.name,
        isMainStore: s.isMainStore,
        isFranchise: s.isFranchise,
        managerEmail: s.managerEmail,
        verificationStatus: s.verificationStatus,
      })),
      organization: {
        ...org,
        logo: this.toFullUrl(org.logo),
        logoUrl: this.toFullUrl(org.logoUrl),
        coverImageUrl: this.toFullUrl(org.coverImageUrl),
        introVideo: this.toFullUrl(org.introVideo),
        documents: (org.documents || []).map((d: any) => ({ ...d, url: this.toFullUrl(d.url) })),
      },
      services,
      serviceCategories,
      products,
      productCategories,
      staff: expertRows.map((e: any) => ({
        ...e,
        avatar: this.toFullUrl(e.avatar),
      })),
      visibility: normalizeStoreVisibility({
        ...(org.storeVisibility || {}),
        wantPointSystem: org.storeVisibility?.wantPointSystem ?? org.loyaltyPointsEnabled ?? false,
      }),
      banners: org.banners || { horizontal: [], vertical: [] },
    };
  }
}
