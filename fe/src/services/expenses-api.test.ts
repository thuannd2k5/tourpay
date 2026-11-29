
import {afterEach,describe,it,expect,vi} from 'vitest';
import {uploadReceipt,downloadReceipt} from './expenses-api';
const mocks=vi.hoisted(()=>({api:vi.fn()}));vi.mock('./api-client',()=>({apiRequest:mocks.api,ApiError:class extends Error{}}));
function scope(){const controller=new AbortController();return {signal:controller.signal,assertCurrent:()=>{if(controller.signal.aborted)throw Error('Phiên đã thay đổi');},cancel:()=>controller.abort()};}
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();mocks.api.mockReset();});
describe('private receipt operation boundaries',()=>{
 it('does not declare or upload a file after the login changes while hashing',async()=>{const guard=scope();let finish!:(b:ArrayBuffer)=>void;const file={type:'application/pdf',size:10,name:'bill.pdf',arrayBuffer:()=>new Promise<ArrayBuffer>(resolve=>{finish=resolve;})} as File;vi.stubGlobal('crypto',{subtle:{digest:vi.fn().mockResolvedValue(new Uint8Array(32).buffer)}});const result=uploadReceipt('trip',file,guard);await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));guard.cancel();finish(new Uint8Array(10).buffer);await expect(result).rejects.toThrow();expect(mocks.api).not.toHaveBeenCalled();});
 it('does not save a receipt after logout during a download',async()=>{const guard=scope();mocks.api.mockResolvedValueOnce({id:'receipt',fileName:'bill.pdf'}).mockResolvedValueOnce({downloadUrl:'/content',token:'token'});let finish!:(blob:Blob)=>void;vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,blob:()=>new Promise<Blob>(resolve=>{finish=resolve;})}));const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});const result=downloadReceipt('trip','expense',guard);await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));guard.cancel();finish(new Blob(['pdf']));await expect(result).rejects.toThrow();expect(click).not.toHaveBeenCalled();});
});
