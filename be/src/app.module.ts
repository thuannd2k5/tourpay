import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { AuthModule } from './modules/auth/auth.module';
import { TripsModule } from './modules/trips/trips.module';
import {StorageModule} from './storage/storage.module';
import {ExpensesModule} from './modules/expenses/expenses.module';
@Module({imports:[AppConfigModule,DatabaseModule,AuthModule,TripsModule,TransactionsModule,StorageModule,ExpensesModule],controllers:[HealthController]})
export class AppModule {}
