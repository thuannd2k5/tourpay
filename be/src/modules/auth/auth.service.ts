import { BadRequestException,ForbiddenException,Inject,Injectable,UnauthorizedException } from '@nestjs/common';
import { createHash,randomBytes } from 'node:crypto';
import { hash,Keypair,StrKey } from '@stellar/stellar-sdk';
import type { PrismaClient,WalletChallenge } from '../../generated/prisma/client';
import type { AppConfig } from '../../config/env';
import { APP_CONFIG } from '../../config/config.module';
import { PrismaService } from '../../database/prisma.service';
export interface VerifyLogin {challengeId:string;address:string;signature:string}
export interface LoginSession {userId:string;address:string;displayName:string|null;expiresAt:string}
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
@Injectable()
export class AuthService {
  constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(APP_CONFIG) readonly config:AppConfig) {}
  assertOrigin(origin:string):string {
    if(typeof origin!=='string'||!(this.config.feOrigins??[this.config.feOrigin]).includes(origin))throw new ForbiddenException('Untrusted application origin');
    return origin;
  }
  private message(c:WalletChallenge):string {
    return ['TourPay wallet sign-in','Sign in to TourPay. This message does not authorize a payment.',`Origin: ${c.domain}`,`Network: ${c.network}`,`Address: ${c.walletAddress}`,`Nonce: ${c.nonce}`,`Issued At: ${c.createdAt.toISOString()}`,`Expires At: ${c.expiresAt.toISOString()}`].join('\n');
  }
  async challenge(address:string,origin:string) {
    this.assertOrigin(origin);
    if(typeof address!=='string'||!StrKey.isValidEd25519PublicKey(address))throw new BadRequestException('Invalid wallet address');
    const now=new Date();
    const recent=await this.db.walletChallenge.count({where:{walletAddress:address,createdAt:{gt:new Date(now.getTime()-300000)}}});
    if(recent>=20)throw new BadRequestException('Too many login challenges. Try again later.');
    const row=await this.db.walletChallenge.create({data:{walletAddress:address,nonce:randomBytes(32).toString('hex'),domain:origin,network:this.config.networkPassphrase,createdAt:now,expiresAt:new Date(now.getTime()+300000)}});
    return {challengeId:row.id,message:this.message(row),expiresAt:row.expiresAt.toISOString()};
  }
  async verify(input:VerifyLogin,origin:string):Promise<{token:string;session:LoginSession}> {
    this.assertOrigin(origin);
    if(!input||!uuid(input.challengeId)||typeof input.address!=='string'||!StrKey.isValidEd25519PublicKey(input.address)||typeof input.signature!=='string'||!/^[A-Za-z0-9+/]{86}==$/.test(input.signature))throw new BadRequestException('Invalid login proof');
    const row=await this.db.walletChallenge.findUnique({where:{id:input.challengeId}}),now=new Date();
    if(!row||row.usedAt||row.expiresAt<=now||row.domain!==origin||row.network!==this.config.networkPassphrase||row.walletAddress!==input.address)throw new UnauthorizedException('Invalid or expired login challenge');
    const signature=Buffer.from(input.signature,'base64');
    if(signature.length!==64||signature.toString('base64')!==input.signature||!Keypair.fromPublicKey(input.address).verify(hash(Buffer.from('Stellar Signed Message:\n'+this.message(row))),signature))throw new UnauthorizedException('Invalid wallet signature');
    const token=randomBytes(32).toString('hex'),expiresAt=new Date(now.getTime()+12*60*60*1000);
    const user=await this.db.$transaction(async tx=>{
      const consumed=await tx.walletChallenge.updateMany({where:{id:row.id,usedAt:null,expiresAt:{gt:now},walletAddress:input.address,domain:origin,network:this.config.networkPassphrase},data:{usedAt:now}});
      if(consumed.count!==1)throw new UnauthorizedException('Login challenge was already used');
      const user=await tx.user.upsert({where:{walletAddress:input.address},create:{walletAddress:input.address},update:{}});
      await tx.session.create({data:{tokenHash:digest(token),origin,userId:user.id,expiresAt}});
      return user;
    });
    return {token,session:{userId:user.id,address:user.walletAddress,displayName:user.displayName,expiresAt:expiresAt.toISOString()}};
  }
  async current(token:string,origin:string):Promise<LoginSession> {
    this.assertOrigin(origin);
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw new UnauthorizedException('Sign in with your wallet');
    const row=await this.db.session.findUnique({where:{tokenHash:digest(token)},include:{user:true}});
    if(!row||row.expiresAt<=new Date()||row.origin!==origin)throw new UnauthorizedException('Session expired or belongs to another origin');
    return {userId:row.userId,address:row.user.walletAddress,displayName:row.user.displayName,expiresAt:row.expiresAt.toISOString()};
  }
  async logout(token:string):Promise<void> {
    if(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token))await this.db.session.deleteMany({where:{tokenHash:digest(token)}});
  }
}
