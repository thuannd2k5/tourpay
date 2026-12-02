import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { OriginGuard,SessionGuard,ExpectedWalletGuard } from './session.guard';
@Module({imports:[DatabaseModule],providers:[AuthService,OriginGuard,SessionGuard,ExpectedWalletGuard],controllers:[AuthController],exports:[AuthService,OriginGuard,SessionGuard,ExpectedWalletGuard]})
export class AuthModule {}
