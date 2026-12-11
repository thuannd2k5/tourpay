import {describe,it,expect} from 'vitest';
import {withPausedProducer} from './recovery-maintenance';
describe('isolated recovery maintenance boundary',()=>{
 it('does not export until producer is stopped and restores the previous running state on failure',async()=>{const calls:string[]=[];let running=true;await expect(withPausedProducer({running:async()=>running,stop:async()=>{calls.push('stop');running=false;},start:async()=>{calls.push('start');running=true;}},async()=>{expect(running).toBe(false);calls.push('snapshot');throw Error('incomplete');},true)).rejects.toThrow('incomplete');expect(calls).toEqual(['stop','snapshot','start']);expect(running).toBe(true);});
 it('never restarts an initially stopped producer or one deliberately left paused for recovery',async()=>{let starts=0,running=false;const port={running:async()=>running,stop:async()=>{running=false;},start:async()=>{starts++;}};await withPausedProducer(port,async()=>{},true);running=true;await withPausedProducer(port,async()=>{},false);expect(starts).toBe(0);expect(running).toBe(false);});
 it('fails closed if stop did not actually stop the producer',async()=>{let work=0;await expect(withPausedProducer({running:async()=>true,stop:async()=>{},start:async()=>{}},async()=>{work++;},false)).rejects.toThrow();expect(work).toBe(0);});
});
