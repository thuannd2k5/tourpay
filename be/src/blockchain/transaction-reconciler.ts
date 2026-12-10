import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { IntentRepository } from './intent-repository';
import { TransactionIntentsService } from './transaction-intents.service';
@Injectable()
export class TransactionReconciler implements OnModuleInit,OnModuleDestroy {
  private timer?:NodeJS.Timeout;
  private running=false;
  constructor(@Inject(IntentRepository) private readonly repository:IntentRepository,@Inject(TransactionIntentsService) private readonly service:TransactionIntentsService) {}
  onModuleInit() {this.timer=setInterval(()=>void this.tick(),5000);this.timer.unref();void this.tick();}
  onModuleDestroy() {if(this.timer) clearInterval(this.timer);}
  private async tick() {
    if(this.running) return;
    this.running=true;
    try {await this.repository.withReconciliationLock(async()=>{for(const row of await this.repository.listUnsettled()){try{await this.service.reconcileRow(row);}catch{/* A paused withdrawal must not starve unrelated transactions. */}}});}
    catch { /* The next bounded polling cycle retries database/RPC availability. */ }
    finally {this.running=false;}
  }
}
