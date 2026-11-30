import {Body,Controller,Get,Header,Inject,Param,Post,Req,UseGuards} from '@nestjs/common';
import {SessionGuard,type AuthRequest} from '../auth/session.guard';
import {ExpensesService} from './expenses.service';
@Controller('v1/trips/:tripId/expenses')
@UseGuards(SessionGuard)
export class ExpensesController{
 constructor(@Inject(ExpensesService) readonly expenses:ExpensesService){}
 @Get() @Header('Cache-Control','no-store')
 list(@Req() req:AuthRequest,@Param('tripId') id:string){return this.expenses.get({userId:req.authSession!.userId,address:req.authSession!.address},id);}
 @Post() @Header('Cache-Control','no-store')
 register(@Req() req:AuthRequest,@Param('tripId') id:string,@Body() body:unknown){return this.expenses.register({userId:req.authSession!.userId,address:req.authSession!.address},id,body);}
 @Get(':expenseId/receipt') @Header('Cache-Control','private, no-store')
 receipt(@Req() req:AuthRequest,@Param('tripId') id:string,@Param('expenseId') expenseId:string){return this.expenses.receipt({userId:req.authSession!.userId,address:req.authSession!.address},id,expenseId);}
}
