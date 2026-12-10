import {RampTransitionCoordinator} from './ramp-transition-coordinator';
import {Body,Controller,Get,Header,Inject,Param,Post,Req,UseGuards} from '@nestjs/common';import type {RampChannel} from '@tourpay/shared-types';import {SessionGuard,ExpectedWalletGuard,type AuthRequest} from '../auth/session.guard';import {RampsService} from './ramps.service';import {ReserveReader} from './reserve-reader';import {OperatorDispatch} from './operator-dispatch';import {ClassicPaymentProofReader} from './classic-payment-proof';
const actor=(req:AuthRequest)=>({userId:req.authSession!.userId,address:req.authSession!.address});
@Controller('v1/ramps') @UseGuards(SessionGuard,ExpectedWalletGuard)
export class RampsController {
 constructor(@Inject(RampsService) readonly ramps:RampsService,@Inject(ReserveReader) readonly reserve:ReserveReader,@Inject(RampTransitionCoordinator) readonly coordinator?:RampTransitionCoordinator){}
 @Get('config') @Header('Cache-Control','no-store') configuration(@Req() req:AuthRequest){return this.ramps.configuration(actor(req));}
 @Get() @Header('Cache-Control','no-store') list(@Req() req:AuthRequest){return this.ramps.list(actor(req));}
 @Get('by-client-request/:id') @Header('Cache-Control','no-store') byClient(@Req() req:AuthRequest,@Param('id') id:string){return this.ramps.byClientRequest(actor(req),id);}
 @Get(':id') @Header('Cache-Control','no-store') get(@Req() req:AuthRequest,@Param('id') id:string){return this.ramps.get(actor(req),id);}
 @Post() @Header('Cache-Control','no-store') create(@Req() req:AuthRequest,@Body() body:{quoteId:string;channel:RampChannel;clientRequestId:string}){return this.ramps.create(actor(req),body);}
 @Post(':id/cancel') @Header('Cache-Control','no-store') async cancel(@Req() req:AuthRequest,@Param('id') id:string){const r=await this.ramps.get(actor(req),id);return r.direction==='WITHDRAW'?this.coordinator!.requestCancel(actor(req).address,id):this.ramps.cancel(actor(req),id);}
 @Post(':id/claim-cash') @Header('Cache-Control','no-store') cash(@Req() req:AuthRequest,@Param('id') id:string){return this.coordinator!.claimDemoCash(actor(req),id);}
 @Post(':id/reconcile') @Header('Cache-Control','no-store') async reconcile(@Req() req:AuthRequest,@Param('id') id:string){await this.ramps.assertOwnership(actor(req),id);const row=await this.ramps.db.rampOperation.findUniqueOrThrow({where:{id}});if(row.direction==='WITHDRAW'){await this.coordinator!.reconcile(id);return this.ramps.get(actor(req),id);}const operator=new OperatorDispatch(this.ramps,this.reserve.server,async()=>{throw Error('No reserve signer in backend');},new ClassicPaymentProofReader(this.reserve.server));await operator.reconcile(id);return this.ramps.get(actor(req),id);}
}
