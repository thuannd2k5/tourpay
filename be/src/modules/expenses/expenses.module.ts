import {Module} from '@nestjs/common';
import {FxModule} from '../fx/fx.module';
import {DatabaseModule} from '../../database/database.module';
import {AuthModule} from '../auth/auth.module';
import {TripsModule} from '../trips/trips.module';
import {FundsModule} from '../funds/funds.module';
import {ExpensesService} from './expenses.service';
import {ExpensesController} from './expenses.controller';
@Module({imports:[DatabaseModule,AuthModule,TripsModule,FundsModule,FxModule],providers:[ExpensesService],controllers:[ExpensesController],exports:[ExpensesService]})
export class ExpensesModule{}
