import {Controller,Get,Inject,Param,Req,UseGuards} from '@nestjs/common';
import {SessionGuard,type AuthRequest} from '../auth/session.guard';
import {FundsService} from './funds.service';
@Controller('v1/trips')
@UseGuards(SessionGuard)
export class FundsController {
  constructor(@Inject(FundsService) readonly funds:FundsService){}
  @Get(':id/fund') get(@Req() request:AuthRequest,@Param('id') id:string){return this.funds.get(request.authSession!,id);}
}
