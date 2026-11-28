import { Body,Controller,Get,Inject,Param,Patch,Post,Req,UseGuards } from '@nestjs/common';
import { SessionGuard,type AuthRequest } from '../auth/session.guard';
import { TripsService } from './trips.service';
@Controller('v1/trips')
@UseGuards(SessionGuard)
export class TripsController {
  constructor(@Inject(TripsService) readonly trips:TripsService) {}
  @Get() list(@Req() req:AuthRequest) {return this.trips.list(req.authSession!);}
  @Post() create(@Req() req:AuthRequest,@Body() body:unknown) {return this.trips.create(req.authSession!,body);}
  @Get(':id') get(@Req() req:AuthRequest,@Param('id') id:string) {return this.trips.get(req.authSession!,id);}
  @Patch(':id') update(@Req() req:AuthRequest,@Param('id') id:string,@Body() body:unknown) {return this.trips.update(req.authSession!,id,body);}
}
