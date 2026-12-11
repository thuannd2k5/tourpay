import {execFileSync} from 'node:child_process';import {homedir} from 'node:os';import {resolve} from 'node:path';
import {PrismaPg} from '@prisma/adapter-pg';import {PrismaClient} from '../../be/src/generated/prisma/client';
import {loadEnv} from '../../be/src/config/env';import {SimulationRecoveryJournal} from '../../be/src/modules/ramps/recovery-journal';
import {verifyOperatorEnvironment} from '../../be/src/modules/ramps/operator-environment';import {environmentFromConfig} from '../../be/src/modules/ramps/operator-target';
import {exportRecoverySnapshot} from '../../be/src/modules/ramps/recovery-snapshot';import {withPausedProducer} from '../../be/src/maintenance/recovery-maintenance';import {withOperatorLock} from '../stellar/operator-state';
const docker=(args:string[])=>execFileSync('docker',args,{encoding:'utf8',stdio:['pipe','pipe','pipe'],timeout:90000}).trim();
export async function withSimulationProducerPaused<T>(work:()=>Promise<T>,resumePrevious=true){
 const config=loadEnv();if(!config.simulation?.enabled)throw Error('Simulation source must be explicitly configured and enabled');
 return withOperatorLock(resolve(process.env.TOURPAY_STELLAR_CONFIG_DIR||resolve(homedir(),'.tourpay','stellar-testnet')),async()=>{
  const id=docker(['compose','ps','--all','--quiet','be']);if(!/^[a-f0-9]{12,64}$/.test(id))throw Error('Require exactly one existing Docker BE producer');
  const producer={running:async()=>docker(['inspect','--format','{{.State.Running}}',id])==='true',stop:async()=>{docker(['stop','--time','30',id]);},start:async()=>{docker(['start',id]);}};
  return withPausedProducer(producer,work,resumePrevious);
 });
}

export async function withSimulationSourcePaused<T>(work:(snapshot:Awaited<ReturnType<typeof exportRecoverySnapshot>>,config:ReturnType<typeof loadEnv>)=>Promise<T>){
 return withSimulationProducerPaused(async()=>{const config=loadEnv(),u=new URL(config.databaseUrl),db=new PrismaClient({adapter:new PrismaPg({connectionString:config.databaseUrl},{schema:u.searchParams.get('schema')??'public'})});
  try{await db.$connect();const journal=new SimulationRecoveryJournal(config.simulation!.journalDir);await verifyOperatorEnvironment(config,db,journal);return await work(await exportRecoverySnapshot(journal,environmentFromConfig(config)),config);}finally{await db.$disconnect();}
 });
}
