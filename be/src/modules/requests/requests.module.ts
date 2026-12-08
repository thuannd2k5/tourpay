import {FxModule} from '../fx/fx.module';
import {MerchantsModule} from '../merchants/merchants.module';
import {Module} from '@nestjs/common';
import {DatabaseModule} from '../../database/database.module';
import {AuthModule} from '../auth/auth.module';
import {TripsModule} from '../trips/trips.module';
import {FundsModule} from '../funds/funds.module';
import {RequestsController} from './requests.controller';
import {RequestsService} from './requests.service';
@Module({imports:[FxModule,MerchantsModule,DatabaseModule,AuthModule,TripsModule,FundsModule],providers:[RequestsService],controllers:[RequestsController],exports:[RequestsService]})
export class RequestsModule{}
