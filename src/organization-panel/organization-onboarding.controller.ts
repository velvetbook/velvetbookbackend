import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { FileInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { extname } from "path";
import { AtGuard } from "../auth/guards/at.guard";
import { GetCurrentUserId } from "../common/decorators";
import { OrganizationOnboardingService } from "./organization-onboarding.service";

const makeStorage = (destination: string) =>
  diskStorage({
    destination,
    filename: (_req, file, cb) => {
      const randomName = Array(32)
        .fill(null)
        .map(() => Math.round(Math.random() * 16).toString(16))
        .join("");
      cb(null, `${randomName}${extname(file.originalname)}`);
    },
  });

const imageFileFilter = (_req: any, file: Express.Multer.File, cb: any) => {
  if (!file.mimetype.match(/\/(jpg|jpeg|png|gif|webp|avif)$/)) {
    return cb(new BadRequestException("Only image files are allowed!"), false);
  }
  cb(null, true);
};

@Controller("organizations")
@UseGuards(AtGuard)
export class OrganizationOnboardingController {
  constructor(
    private readonly onboardingService: OrganizationOnboardingService,
    private readonly configService: ConfigService,
  ) {}

  private baseUrl(): string {
    return this.configService.get("APP_URL") || "http://localhost:3000";
  }

  // ---- Combined Hydration ----
  @Get("/onboarding/state")
  async getOnboardingState(
    @GetCurrentUserId() userId: string,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.getOnboardingState(userId, storeId);
  }

  @Patch("/onboarding/progress")
  async updateOnboardingProgress(
    @GetCurrentUserId() userId: string,
    @Body() body: { currentStep?: string; completedSteps?: string[]; skippedSteps?: string[] },
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.updateOnboardingProgress(userId, body, storeId);
  }

  @Post("/onboarding/submit")
  async submitOnboarding(
    @GetCurrentUserId() userId: string,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.submitOnboarding(userId, storeId);
  }

  // ---- Multi-Store / Franchise ----
  @Get("/stores")
  async listStores(@GetCurrentUserId() userId: string) {
    return this.onboardingService.listStores(userId);
  }

  @Post("/stores")
  async createStore(@GetCurrentUserId() userId: string, @Body() body: any) {
    return this.onboardingService.createStore(userId, body);
  }

  @Delete("/stores/:storeId")
  async deleteStore(
    @GetCurrentUserId() userId: string,
    @Param("storeId") storeId: string,
  ) {
    return this.onboardingService.deleteStore(userId, storeId);
  }

  @Post("/stores/copy")
  async copyBetweenStores(
    @GetCurrentUserId() userId: string,
    @Body()
    body: {
      kind: "services" | "products" | "staff" | "visibility";
      sourceStoreId: string;
      targetStoreIds: string[];
      itemIds?: string[];
    },
  ) {
    return this.onboardingService.copyBetweenStores(userId, body);
  }

  // ---- Visibility ----
  @Get("/visibility")
  async getVisibility(
    @GetCurrentUserId() userId: string,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.getVisibility(userId, storeId);
  }

  @Put("/visibility")
  async updateVisibility(
    @GetCurrentUserId() userId: string,
    @Body() body: any,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.updateVisibility(userId, body, storeId);
  }

  // ---- Reorder Endpoints ----
  @Patch("/services/reorder")
  async reorderServices(
    @GetCurrentUserId() userId: string,
    @Body("orderedIds") orderedIds: string[],
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.reorderServices(userId, orderedIds, storeId);
  }

  @Patch("/experts/reorder")
  async reorderExperts(
    @GetCurrentUserId() userId: string,
    @Body("orderedIds") orderedIds: string[],
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.reorderExperts(userId, orderedIds, storeId);
  }

  // ---- Staff Certification / License Document Upload ----
  @Post("/experts/upload-document")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: makeStorage("./uploads/expert-documents"),
      fileFilter: (_req, file, cb) => {
        const allowed = [
          "application/pdf",
          "image/jpeg",
          "image/jpg",
          "image/png",
          "image/webp",
        ];
        if (!allowed.includes(file.mimetype)) {
          return cb(new BadRequestException("Only PDF and image files are allowed!"), false);
        }
        cb(null, true);
      },
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadExpertDocument(
    @UploadedFile() file: Express.Multer.File,
    @Body("category") category?: string,
    @Body("title") title?: string,
  ) {
    if (!file) throw new BadRequestException("No file uploaded");
    const fileUrl = `${this.baseUrl()}/uploads/expert-documents/${file.filename}`;
    return {
      message: "Expert document uploaded successfully",
      fileUrl,
      title: title || file.originalname,
      category: category || "certification",
      fileType: file.mimetype,
      fileSize: file.size,
    };
  }

  // ---- Products & Product Categories ----
  @Get("/products/categories")
  async getProductCategories(
    @GetCurrentUserId() userId: string,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.getProductCategories(userId, storeId);
  }

  @Post("/products/categories")
  async createProductCategory(
    @GetCurrentUserId() userId: string,
    @Body() body: any,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.createProductCategory(userId, body, storeId);
  }

  @Patch("/products/categories/:id")
  async updateProductCategory(
    @GetCurrentUserId() userId: string,
    @Param("id") categoryId: string,
    @Body() body: any,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.updateProductCategory(userId, categoryId, body, storeId);
  }

  @Delete("/products/categories/:id")
  async deleteProductCategory(
    @GetCurrentUserId() userId: string,
    @Param("id") categoryId: string,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.deleteProductCategory(userId, categoryId, storeId);
  }

  @Post("/products/categories/upload-image")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: makeStorage("./uploads/organization-product-categories"),
      fileFilter: imageFileFilter,
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadProductCategoryImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException("No file uploaded");
    return {
      imageUrl: `${this.baseUrl()}/uploads/organization-product-categories/${file.filename}`,
    };
  }

  @Post("/products/upload-image")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: makeStorage("./uploads/organization-products"),
      fileFilter: imageFileFilter,
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadProductImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException("No file uploaded");
    return {
      imageUrl: `${this.baseUrl()}/uploads/organization-products/${file.filename}`,
    };
  }

  @Patch("/products/reorder")
  async reorderProducts(
    @GetCurrentUserId() userId: string,
    @Body("orderedIds") orderedIds: string[],
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.reorderProducts(userId, orderedIds, storeId);
  }

  @Get("/products")
  async getProducts(
    @GetCurrentUserId() userId: string,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.getProducts(userId, storeId);
  }

  @Post("/products")
  async createProduct(
    @GetCurrentUserId() userId: string,
    @Body() body: any,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.createProduct(userId, body, storeId);
  }

  @Put("/products/:productId")
  async updateProduct(
    @GetCurrentUserId() userId: string,
    @Param("productId") productId: string,
    @Body() body: any,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.updateProduct(userId, productId, body, storeId);
  }

  @Delete("/products/:productId")
  async deleteProduct(
    @GetCurrentUserId() userId: string,
    @Param("productId") productId: string,
    @Headers("x-store-id") storeId?: string,
  ) {
    return this.onboardingService.deleteProduct(userId, productId, storeId);
  }
}
