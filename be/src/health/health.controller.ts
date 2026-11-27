import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Controller('health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly database: PrismaService) {}
  @Get()
  health() { return {status:'ok'}; }
  @Get('ready')
  async ready() {
    try { await this.database.$queryRaw`SELECT 1`; return {status:'ready',database:'connected'}; }
    catch { throw new ServiceUnavailableException('Database is not ready'); }
  }
}
