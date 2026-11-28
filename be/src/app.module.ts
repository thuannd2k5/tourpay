import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { AuthModule } from './modules/auth/auth.module';
import { TripsModule } from './modules/trips/trips.module';
@Module({imports:[AppConfigModule,DatabaseModule,AuthModule,TripsModule,TransactionsModule],controllers:[HealthController]})
export class AppModule {}
