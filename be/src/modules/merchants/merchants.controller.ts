import {Controller,Get,Header,Inject,Param,Query,Req,UseGuards} from '@nestjs/common';
import {SessionGuard,type AuthRequest} from '../auth/session.guard';
import {OrdersService} from './orders.service';
@Controller('v1/merchant')
@UseGuards(SessionGuard)
export class MerchantsController {
 constructor(@Inject(OrdersService) readonly orders:OrdersService){}
 @Get('config') @Header('Cache-Control','no-store') config(){return this.orders.config();}
 @Get('orders') @Header('Cache-Control','no-store') list(@Req() req:AuthRequest){return this.orders.list(req.authSession!.address);}
 @Get('orders/:merchant/:orderId') @Header('Cache-Control','no-store') get(@Req() req:AuthRequest,@Param('merchant') merchant:string,@Param('orderId') id:string,@Query('contractId') contractId:string){return this.orders.get(req.authSession!.address,contractId,merchant,id);}
}
