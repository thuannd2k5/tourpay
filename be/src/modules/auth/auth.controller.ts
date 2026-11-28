import { Body,Controller,Get,HttpCode,Inject,Post,Req,Res,UseGuards } from '@nestjs/common';
import { AuthService,type VerifyLogin } from './auth.service';
import { OriginGuard,SessionGuard,requestOrigin,sessionCookie,type AuthRequest } from './session.guard';
interface CookieResponse {setHeader(name:string,value:string):void}
function cookie(token:string,origin:string):string {return `tourpay_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token?'43200':'0'}${origin.startsWith('https:')?'; Secure':''}`;}
@Controller('v1/auth')
@UseGuards(OriginGuard)
export class AuthController {
  constructor(@Inject(AuthService) readonly auth:AuthService) {}
  @Post('challenge') @HttpCode(200)
  challenge(@Body() body:{address?:string},@Req() req:AuthRequest) {return this.auth.challenge(body?.address??'',requestOrigin(req));}
  @Post('verify') @HttpCode(200)
  async verify(@Body() body:VerifyLogin,@Req() req:AuthRequest,@Res({passthrough:true}) response:CookieResponse) {
    const origin=requestOrigin(req),result=await this.auth.verify(body,origin);
    await this.auth.logout(sessionCookie(req));response.setHeader('Set-Cookie',cookie(result.token,origin));
    response.setHeader('Cache-Control','no-store');return result.session;
  }
  @Get('session') @UseGuards(SessionGuard)
  session(@Req() req:AuthRequest,@Res({passthrough:true}) response:CookieResponse) {response.setHeader('Cache-Control','no-store');return req.authSession;}
  @Post('logout') @HttpCode(200)
  async logout(@Req() req:AuthRequest,@Res({passthrough:true}) response:CookieResponse) {await this.auth.logout(sessionCookie(req));response.setHeader('Set-Cookie',cookie('',requestOrigin(req)));return {signedOut:true};}
}
