import {describe,it,expect} from 'vitest';
import {PrivateOperationScope} from './private-operation';
import {transactionRoute} from './transaction-route';
describe('session-scoped private work',()=>{
 it('invalidates old work on logout and on a new login to the same wallet',async()=>{const scope=new PrivateOperationScope(),first={wallet:'same'};scope.update(first,Date.now()+60000);const old=scope.capture();scope.invalidate();expect(old.signal.aborted).toBe(true);expect(()=>scope.capture()).toThrow();scope.update({wallet:'same'},Date.now()+60000);await expect(scope.capture().assertCurrent()).resolves.toBeUndefined();await expect(old.assertCurrent()).rejects.toThrow();});
 it('checks expiry and routes a pending claim back to its evidence screen',()=>{const scope=new PrivateOperationScope();scope.update({},Date.now()-1);expect(()=>scope.capture()).toThrow();expect(transactionRoute({action:'CREATE_REIMBURSEMENT_REQUEST',input:{tripId:'trip'}} as Parameters<typeof transactionRoute>[0])).toBe('/trips/trip/expenses');});
});
