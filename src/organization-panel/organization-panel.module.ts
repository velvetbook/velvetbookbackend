import { Module } from "@nestjs/common";
import { OrganizationPanelController } from "./organization-panel.controller";
import { OrganizationPanelService } from "./organization-panel.service";
import { OrganizationOnboardingController } from "./organization-onboarding.controller";
import { OrganizationOnboardingService } from "./organization-onboarding.service";
import { MailModule } from "../mail";
import { PaymentsModule } from "../payments/payments.module";

@Module({
  imports: [MailModule.forRoot(), PaymentsModule],
  controllers: [OrganizationPanelController, OrganizationOnboardingController],
  providers: [OrganizationPanelService, OrganizationOnboardingService],
  exports: [OrganizationPanelService, OrganizationOnboardingService],
})
export class OrganizationPanelModule {}
