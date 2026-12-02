import {VerifiedReceiptReader} from '../../blockchain/verified-receipt-reader';
import {Module} from '@nestjs/common';
import {DatabaseModule} from '../../database/database.module';
import {AuthModule} from '../auth/auth.module';
import {TripsModule} from '../trips/trips.module';
import {FundReader} from '../../blockchain/fund-reader';
import {DemoConfigService} from '../../blockchain/demo-config.service';
import {FundsService} from './funds.service';
import {FundsController} from './funds.controller';
import {EventProjector} from '../../blockchain/event-projector';
@Module({imports:[DatabaseModule,AuthModule,TripsModule],providers:[VerifiedReceiptReader,DemoConfigService,FundReader,FundsService,EventProjector],controllers:[FundsController],exports:[FundsService,FundReader]})
export class FundsModule {}
