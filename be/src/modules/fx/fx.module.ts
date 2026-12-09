import {FxBindingService} from './fx-binding.service';
import {TripsModule} from '../trips/trips.module';
import {FundsModule} from '../funds/funds.module';
import {Module} from '@nestjs/common';
import {DatabaseModule} from '../../database/database.module';
import {AuthModule} from '../auth/auth.module';
import {FxController} from './fx.controller';
import {FxQuotesService} from './fx-quotes.service';
@Module({imports:[DatabaseModule,AuthModule,TripsModule,FundsModule],controllers:[FxController],providers:[FxQuotesService,FxBindingService],exports:[FxQuotesService,FxBindingService]})
export class FxModule{}
