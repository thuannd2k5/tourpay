export interface ProducerPort {running():Promise<boolean>;stop():Promise<void>;start():Promise<void>}
/** Caller holds the same host operator lock as the reserve worker. No signing capability. */
export async function withPausedProducer<T>(producer:ProducerPort,work:()=>Promise<T>,resumePrevious:boolean):Promise<T>{
 const wasRunning=await producer.running();
 try{if(wasRunning)await producer.stop();if(await producer.running())throw Error('Producer is still running; recovery is forbidden');return await work();}
 finally{if(wasRunning&&resumePrevious)await producer.start();}
}
