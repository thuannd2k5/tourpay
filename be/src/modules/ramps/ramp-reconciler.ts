import {Inject,Injectable,Logger,type OnModuleInit,type OnModuleDestroy} from '@nestjs/common';
import {RampTransitionCoordinator} from './ramp-transition-coordinator';
@Injectable()
export class RampReconciler implements OnModuleInit,OnModuleDestroy {
 private timer?:NodeJS.Timeout;private running=false;private cursor?:string;private readonly logger=new Logger(RampReconciler.name);
 constructor(@Inject(RampTransitionCoordinator) readonly coordinator:RampTransitionCoordinator){}
 onModuleInit(){if(!this.coordinator.ramps.config.simulation?.enabled)return;this.timer=setInterval(()=>void this.tick(),10000);this.timer.unref();}
 onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
 async tick(){
  if(this.running)return;this.running=true;
  try{
   await this.coordinator.recoverStagedTransitions();
   const query=(cursor?:string)=>this.coordinator.ramps.db.rampOperation.findMany({where:{direction:'WITHDRAW',status:{notIn:['COMPLETED','FAILED','CANCELLED']},attempt:{isNot:null},...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:20});
   let rows=await query(this.cursor);if(!rows.length&&this.cursor){this.cursor=undefined;rows=await query();}
   for(const row of rows){try{await this.coordinator.reconcile(row.id);}catch{/* Retry this exact operation on a later rotation. */}}
   if(rows.length)this.cursor=rows.at(-1)!.id;
  }catch{this.logger.warn('Withdrawal reconciliation paused; database/journal will be checked on the next tick.');}
  finally{this.running=false;}
 }
}
