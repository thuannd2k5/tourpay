import {BadRequestException,Body,Controller,Get,Header,Inject,Post,Req,UseGuards,Param} from '@nestjs/common';
import {FxBindingService} from './fx-binding.service';
import type {FxScope,ChainAction,FxQuoteInput,OrderRef} from '@tourpay/shared-types';
import {SUPPORTED_FIAT_CURRENCIES} from '@tourpay/shared-types';
import {SessionGuard,ExpectedWalletGuard,type AuthRequest} from '../auth/session.guard';
import {FxQuotesService} from './fx-quotes.service';
@Controller('v1/fx')
@UseGuards(SessionGuard,ExpectedWalletGuard)
export class FxController {
 constructor(@Inject(FxQuotesService) readonly quotes:FxQuotesService,@Inject(FxBindingService) readonly bindings:FxBindingService){}
 @Get('bindings/:id') @Header('Cache-Control','no-store') get(@Req() req:AuthRequest,@Param('id') id:string){return this.bindings.ownedView({userId:req.authSession!.userId,address:req.authSession!.address},id);}
 @Post('bindings') @Header('Cache-Control','no-store') bind(@Req() req:AuthRequest,@Body() input:{quoteId?:string;source?:{orderRef?:OrderRef;reimbursement?:true};scope:FxScope;action:ChainAction}){
  if(!input||Object.keys(input).some(k=>!['quoteId','source','scope','action'].includes(k))||!input.scope||!input.action||!input.action.input)throw new BadRequestException('Sai nội dung bản xem lại');
  const actor={userId:req.authSession!.userId,address:req.authSession!.address};
  if(input.source){if(input.quoteId||Object.keys(input.source).length!==1)throw new BadRequestException('Sai nguồn bản xem lại');if(input.source.orderRef)return this.bindings.bindOrderRequest(actor,input.scope,input.source.orderRef,input.action);if(input.source.reimbursement===true)return this.bindings.bindReimbursementRetry(actor,input.scope,input.action);throw new BadRequestException('Nguồn không được hỗ trợ');}
  return this.bindings.bind(actor,input.quoteId!,input.scope,input.action);
 }
 @Get('policy') @Header('Cache-Control','no-store') async policy(){return {...await this.quotes.policy(),supportedCurrencies:Object.values(SUPPORTED_FIAT_CURRENCIES),source:'DEMO',quoteTtlSeconds:300};}
 @Post('quotes') @Header('Cache-Control','no-store') create(@Req() req:AuthRequest,@Body() input:FxQuoteInput){return this.quotes.create({userId:req.authSession!.userId,address:req.authSession!.address},input);}
}
