import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ENV, loadEnv, type Env } from './config/env';
import {
  AdminController, AuthController, IngestController, PricingController, QueryController, ReviewController,
} from './http.controllers';
import { AdminService } from './modules/admin/admin.service';
import { AssistantService } from './modules/assistant/assistant.service';
import { AuthGuard } from './modules/auth/auth.guard';
import { AiCleaningService } from './modules/catalog/application/ai-cleaning.service';
import { ReviewService } from './modules/catalog/application/review.service';
import { IngestService } from './modules/ingest/application/ingest.service';
import { MarketCache } from './modules/pricing/application/market-cache';
import { InsightsService } from './modules/pricing/application/insights.service';
import { PipelineService } from './modules/pricing/application/pipeline.service';
import { PricingService } from './modules/pricing/application/pricing.service';
import { AiClient } from './shared/infrastructure/ai';
import { DomainExceptionFilter } from './shared/infrastructure/http/domain-exception.filter';
import { ALL_ENTITIES } from './shared/infrastructure/orm-entities';

const env = loadEnv();

@Module({
  imports: [
    TypeOrmModule.forRoot({ type: 'postgres', url: env.databaseUrl, entities: ALL_ENTITIES, synchronize: env.synchronize }),
    JwtModule.register({ secret: env.jwtSecret, signOptions: { expiresIn: '12h' } }),
  ],
  controllers: [IngestController, QueryController, AuthController, PricingController, ReviewController, AdminController],
  providers: [
    { provide: ENV, useValue: env satisfies Env },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: DomainExceptionFilter },
    AiClient, MarketCache, AiCleaningService, IngestService, PricingService, ReviewService, AdminService, AssistantService, PipelineService, InsightsService,
  ],
})
export class AppModule {}
