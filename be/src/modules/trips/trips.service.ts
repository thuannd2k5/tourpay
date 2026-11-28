import { BadRequestException,ForbiddenException,Inject,Injectable,NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { PrismaClient,Prisma } from '../../generated/prisma/client';
import type { TripView } from '@tourpay/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { formatMoney,parseMoney } from '@tourpay/validators';
export interface TripActor {userId:string;address:string}
const include={owner:true,members:{include:{user:true},orderBy:{id:'asc' as const}}};
type TripRecord=Prisma.TripGetPayload<{include:typeof include}>;
function metadata(input:unknown) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Invalid trip data');
  const data=input as Record<string,unknown>;
  if(Object.keys(data).some(k=>!['name','description','destination','startDate','endDate','suggestedContribution'].includes(k)))throw new BadRequestException('Only trip metadata may be edited');
  const text=(key:string,max:number,required=false)=>{
    const value=data[key];if(value===undefined&&!required)return null;
    if(typeof value!=='string'||value.trim().length>max||(required&&value.trim().length<3))throw new BadRequestException(`Invalid ${key}`);
    return value.trim()||null;
  };
  const date=(key:string)=>{
    const value=data[key];if(value===undefined||value==='')return null;
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new BadRequestException('Use YYYY-MM-DD dates');
    const d=new Date(value+'T00:00:00.000Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)throw new BadRequestException('Invalid trip date');return d;
  };
  const startDate=date('startDate'),endDate=date('endDate');
  if(!!startDate!==!!endDate||(startDate&&endDate&&startDate>endDate))throw new BadRequestException('Invalid trip date range');
  let suggestedContributionAtomic:string|null=null;
  if(data.suggestedContribution!==undefined&&data.suggestedContribution!=='') {
    try {suggestedContributionAtomic=parseMoney(data.suggestedContribution as string);if(BigInt(suggestedContributionAtomic)<=0n)throw new Error('positive');}catch{throw new BadRequestException('Invalid suggested contribution');}
  }
  return {name:text('name',80,true)!,description:text('description',1000),destination:text('destination',120),startDate,endDate,suggestedContributionAtomic};
}
@Injectable()
export class TripsService {
  constructor(@Inject(PrismaService) readonly db:PrismaClient) {}
  private view(row:TripRecord):TripView {
    return {id:row.id,name:row.name,description:row.description,destination:row.destination,startDate:row.startDate?.toISOString().slice(0,10)??null,endDate:row.endDate?.toISOString().slice(0,10)??null,state:row.state,ownerAddress:row.owner.walletAddress,proposedFundId:row.proposedFundId?.toString()??'',fundId:row.fundId?.toString()??null,contractId:row.contractId,suggestedContributionAtomic:row.suggestedContributionAtomic?.toString()??null,members:row.members.map(m=>({address:m.user.walletAddress,displayName:m.user.displayName,accepted:!!m.acceptedAt,role:m.userId===row.ownerId?'OWNER':'MEMBER'}))};
  }
  async create(actor:TripActor,input:unknown):Promise<TripView> {
    const data=metadata(input),fundId=(randomBytes(8).readBigUInt64BE()||1n).toString();
    const row=await this.db.trip.create({data:{...data,ownerId:actor.userId,proposedFundId:fundId,members:{create:{userId:actor.userId}}},include});
    return this.view(row);
  }
  async list(actor:TripActor):Promise<TripView[]> {
    return (await this.db.trip.findMany({where:{OR:[{ownerId:actor.userId},{members:{some:{userId:actor.userId}}}]},include,orderBy:{createdAt:'desc'}})).map(r=>this.view(r));
  }
  async record(actor:TripActor,id:string):Promise<TripRecord> {
    if(typeof id!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))throw new NotFoundException('Trip not found');
    const row=await this.db.trip.findFirst({where:{id,OR:[{ownerId:actor.userId},{members:{some:{userId:actor.userId}}}]},include});
    if(!row)throw new NotFoundException('Trip not found');return row;
  }
  async get(actor:TripActor,id:string):Promise<TripView> {return this.view(await this.record(actor,id));}
  async update(actor:TripActor,id:string,input:unknown):Promise<TripView> {
    const row=await this.record(actor,id);if(row.ownerId!==actor.userId)throw new ForbiddenException('Only the trip owner can edit metadata');
    if(!input||typeof input!=='object'||Array.isArray(input))throw new BadRequestException('Invalid trip data');
    const old=this.view(row),base={name:old.name,description:old.description??'',destination:old.destination??'',startDate:old.startDate??'',endDate:old.endDate??'',suggestedContribution:old.suggestedContributionAtomic?formatMoney(old.suggestedContributionAtomic):''};
    return this.view(await this.db.trip.update({where:{id},data:metadata({...base,...input}),include}));
  }
}
