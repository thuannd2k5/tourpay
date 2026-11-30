import { BadRequestException, Body, Controller, Get, Headers, Inject, Param, Post,Req,UseGuards } from '@nestjs/common';
import { StrKey } from '@stellar/stellar-sdk';
import type { PrepareIntentInput } from '@tourpay/shared-types';
import { DemoConfigService } from '../../blockchain/demo-config.service';
import { StellarGateway } from '../../blockchain/stellar-gateway';
import { TransactionIntentsService } from '../../blockchain/transaction-intents.service';
import { SessionGuard,type AuthRequest } from '../auth/session.guard';
@Controller('v1')
export class TransactionsController {
  constructor(@Inject(TransactionIntentsService) private readonly intents:TransactionIntentsService,@Inject(DemoConfigService) private readonly demo:DemoConfigService,@Inject(StellarGateway) private readonly gateway:StellarGateway) {}
  @Get('demo/config') config() {return this.demo.get();}
  @Get('wallets/:address/balances') balances(@Param('address') address:string) {
    if(!StrKey.isValidEd25519PublicKey(address)) throw new BadRequestException('Invalid public address');
    return this.gateway.balances(address);
  }
  @Post('transaction-intents') @UseGuards(SessionGuard)
  prepare(@Body() body:PrepareIntentInput,@Headers('x-intent-token') token:string,@Req() req:AuthRequest) {return this.intents.prepare(body,token,req.authSession!.address);}
  @Post('transaction-intents/:id/abandon') @UseGuards(SessionGuard)
  abandon(@Param('id') id:string,@Headers('x-intent-token') token:string,@Req() req:AuthRequest) {return this.intents.abandon(id,token,req.authSession!.address);}
  @Post('transaction-intents/:id/submit') @UseGuards(SessionGuard)
  submit(@Param('id') id:string,@Body() body:{signedXdr?:string},@Headers('x-intent-token') token:string,@Req() req:AuthRequest) {return this.intents.submit(id,body?.signedXdr ?? '',token,req.authSession!.address);}
  @Get('transactions/:id') @UseGuards(SessionGuard)
  status(@Param('id') id:string,@Headers('x-intent-token') token:string,@Req() req:AuthRequest) {return this.intents.reconcile(id,token,req.authSession!.address);}
}
