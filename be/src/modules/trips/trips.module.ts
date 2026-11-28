import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { TripsService } from './trips.service';
import { TripsController } from './trips.controller';
@Module({imports:[DatabaseModule,AuthModule],providers:[TripsService],controllers:[TripsController],exports:[TripsService]})
export class TripsModule {}
