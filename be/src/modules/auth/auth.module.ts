import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { OriginGuard,SessionGuard } from './session.guard';
@Module({imports:[DatabaseModule],providers:[AuthService,OriginGuard,SessionGuard],controllers:[AuthController],exports:[AuthService,OriginGuard,SessionGuard]})
export class AuthModule {}
