import {BadRequestException,Body,Controller,Get,Header,Inject,Post,Req,UseGuards} from '@nestjs/common';
import {FxBindingService} from './fx-binding.service';
import type {FxScope,ChainAction,FxQuoteInput} from '@tourpay/shared-types';
import {SUPPORTED_FIAT_CURRENCIES} from '@tourpay/shared-types';
import {SessionGuard,ExpectedWalletGuard,type AuthRequest} from '../auth/session.guard';
import {FxQuotesService} from './fx-quotes.service';
@Controller('v1/fx')
@UseGuards(SessionGuard,ExpectedWalletGuard)
export class FxController {
 constructor(@Inject(FxQuotesService) readonly quotes:FxQuotesService,@Inject(FxBindingService) readonly bindings:FxBindingService){}
 @Post('bindings') @Header('Cache-Control','no-store') bind(@Req() req:AuthRequest,@Body() input:{quoteId:string;scope:FxScope;action:ChainAction}){if(!input||Object.keys(input).some(k=>!['quoteId','scope','action'].includes(k)))throw new BadRequestException('Sai nội dung bản xem lại');return this.bindings.bind({userId:req.authSession!.userId,address:req.authSession!.address},input.quoteId,input.scope,input.action);}
 @Get('policy') @Header('Cache-Control','no-store') async policy(){return {...await this.quotes.policy(),supportedCurrencies:Object.values(SUPPORTED_FIAT_CURRENCIES),source:'DEMO',quoteTtlSeconds:300};}
 @Post('quotes') @Header('Cache-Control','no-store') create(@Req() req:AuthRequest,@Body() input:FxQuoteInput){return this.quotes.create({userId:req.authSession!.userId,address:req.authSession!.address},input);}
}
