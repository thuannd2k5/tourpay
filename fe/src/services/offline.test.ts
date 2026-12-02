import {afterEach,it,expect,vi} from 'vitest';import {apiRequest} from './api-client';
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
it('refuses an offline mutation before fetching or storing a transaction',async()=>{vi.stubGlobal('navigator',{onLine:false});const fetch=vi.fn();vi.stubGlobal('fetch',fetch);await expect(apiRequest('/v1/transaction-intents',{method:'POST'})).rejects.toThrow(/kết nối|offline/i);expect(fetch).not.toHaveBeenCalled();});
