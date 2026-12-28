import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ConfigService } from "@nestjs/config";
import { join } from "path";
import { NestExpressApplication } from "@nestjs/platform-express";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);
  const port = Number(configService.get("PORT")) || 3000;

  // Enable CORS for local frontends & production domains
  const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://localhost:3003",
    "http://localhost:3004",
    configService.get<string>("ORGANISATION_FRONTEND_URL"),
    configService.get<string>("CLIENT_FRONTEND_URL"),
    configService.get<string>("EXPERT_FRONTEND_URL"),
    configService.get<string>("ADMIN_FRONTEND_URL"),
    "https://admin.digitaloffices.com.au",
    "https://digitaloffices.com.au",
    "https://organisations.digitaloffices.com.au",
    "https://experts.digitaloffices.com.au",
  ].filter(Boolean) as string[];

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "x-store-id"],
  });

  // Serve static files from uploads directory
  app.useStaticAssets(join(process.cwd(), "uploads"), {
    prefix: "/uploads",
  });

  await app.listen(port);
  console.log(`VelvetBackend running on http://localhost:${port}`);
}

bootstrap();
