import {createHash} from 'node:crypto';
import { CanActivate,ExecutionContext,ForbiddenException,ConflictException,Inject,Injectable } from '@nestjs/common';
import { AuthService,type LoginSession } from './auth.service';
export interface AuthRequest {headers:Record<string,string|string[]|undefined>;method:string;authSession?:LoginSession;authSessionBinding?:string}
export function requestOrigin(req:AuthRequest):string {
  const origin=req.headers.origin,declared=req.headers['x-tourpay-origin'];
  if((origin!==undefined&&typeof origin!=='string')||(declared!==undefined&&typeof declared!=='string')||(origin&&declared&&origin!==declared))throw new ForbiddenException('Invalid application origin');
  if(!['GET','HEAD','OPTIONS'].includes(req.method)&&!origin)throw new ForbiddenException('Origin is required for mutations');
  return (origin||declared||'') as string;
}
export function sessionCookie(req:AuthRequest):string {
  const raw=req.headers.cookie;if(typeof raw!=='string')return '';
  const values=raw.split(';').map(v=>v.trim()).filter(v=>v.startsWith('tourpay_session='));
  return values.length===1?values[0]!.slice('tourpay_session='.length):'';
}
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(AuthService) readonly auth:AuthService) {}
  canActivate(context:ExecutionContext):boolean {this.auth.assertOrigin(requestOrigin(context.switchToHttp().getRequest<AuthRequest>()));return true;}
}
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(AuthService) readonly auth:AuthService) {}
  async canActivate(context:ExecutionContext):Promise<boolean> {
    const req=context.switchToHttp().getRequest<AuthRequest>();
    req.authSession=await this.auth.current(sessionCookie(req),requestOrigin(req));if(req.headers['x-tourpay-wallet']!==undefined)assertExpectedWallet(req);req.authSessionBinding=createHash('sha256').update(sessionCookie(req)).digest('hex');return true;
  }
}

export function assertExpectedWallet(req:AuthRequest){if(typeof req.headers['x-tourpay-wallet']!=='string'||req.headers['x-tourpay-wallet']!==req.authSession?.address)throw new ConflictException({code:'WALLET_SESSION_CHANGED',message:'Phiên trình duyệt đã chuyển sang ví khác. Đăng nhập lại đúng ví để tiếp tục.'});}
@Injectable()export class ExpectedWalletGuard implements CanActivate{canActivate(context:ExecutionContext){assertExpectedWallet(context.switchToHttp().getRequest<AuthRequest>());return true;}}
