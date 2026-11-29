import {Module} from '@nestjs/common';
import {DatabaseModule} from '../database/database.module';
import {AuthModule} from '../modules/auth/auth.module';
import {TripsModule} from '../modules/trips/trips.module';
import {S3StorageService} from './s3-storage.service';
import {UploadsService} from './uploads.service';
import {UploadsController} from './uploads.controller';
@Module({imports:[DatabaseModule,AuthModule,TripsModule],providers:[S3StorageService,UploadsService],controllers:[UploadsController],exports:[UploadsService]})
export class StorageModule{}
