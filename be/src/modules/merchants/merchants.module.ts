import {FxModule} from '../fx/fx.module';
import {Module} from '@nestjs/common';import {DatabaseModule} from '../../database/database.module';import {AuthModule} from '../auth/auth.module';import {FundsModule} from '../funds/funds.module';import {OrdersService} from './orders.service';import {MerchantsController} from './merchants.controller';
@Module({imports:[FxModule,DatabaseModule,AuthModule,FundsModule],providers:[OrdersService],controllers:[MerchantsController],exports:[OrdersService]})export class MerchantsModule {}
