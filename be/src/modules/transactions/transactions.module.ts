import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { DemoConfigService } from '../../blockchain/demo-config.service';
import { StellarGateway } from '../../blockchain/stellar-gateway';
import { IntentRepository } from '../../blockchain/intent-repository';
import { TransactionIntentsService } from '../../blockchain/transaction-intents.service';
import { TransactionReconciler } from '../../blockchain/transaction-reconciler';
import { TransactionsController } from './transactions.controller';
import { AuthModule } from '../auth/auth.module';
import { FundsModule } from '../funds/funds.module';
@Module({imports:[DatabaseModule,AuthModule,FundsModule],controllers:[TransactionsController],providers:[DemoConfigService,StellarGateway,IntentRepository,TransactionIntentsService,TransactionReconciler]})
export class TransactionsModule {}
