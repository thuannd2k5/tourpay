import {Controller,Get,Inject,Param,Query,Req,UseGuards} from '@nestjs/common';
import {SessionGuard,type AuthRequest} from '../auth/session.guard';
import {RequestsService} from './requests.service';
@Controller('v1/trips')
@UseGuards(SessionGuard)
export class RequestsController {
  constructor(@Inject(RequestsService) readonly service:RequestsService){}
  @Get(':id/requests') get(@Req() req:AuthRequest,@Param('id') id:string,@Query('offset') offset?:string){return this.service.get(req.authSession!,id,offset===undefined?0:Number(offset));}
}
