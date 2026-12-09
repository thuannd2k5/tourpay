import {Controller,Get,Header,Inject,Req,UseGuards} from '@nestjs/common';import {SessionGuard,ExpectedWalletGuard,type AuthRequest} from '../auth/session.guard';import {FiatLedgerService} from './fiat-ledger.service';
@Controller('v1/simulated-money') @UseGuards(SessionGuard,ExpectedWalletGuard)
export class SimulatedMoneyController {constructor(@Inject(FiatLedgerService) readonly ledger:FiatLedgerService){} @Get('accounts') @Header('Cache-Control','no-store') accounts(@Req() req:AuthRequest){return this.ledger.accounts({userId:req.authSession!.userId,address:req.authSession!.address});}}
