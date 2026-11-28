import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { TransactionsModule } from './modules/transactions/transactions.module';
@Module({imports:[AppConfigModule,DatabaseModule,TransactionsModule],controllers:[HealthController]})
export class AppModule {}
