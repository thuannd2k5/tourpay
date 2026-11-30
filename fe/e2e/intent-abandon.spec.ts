import {test,expect} from '@playwright/test';
const address='GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D',other='GA2YCYEYIH4BFFPFO66K7MU3BS77SHKBH2Z32KAJK3ZIR2GQYVCOUIQZ',contractId='CC5WVLCY5EQJJPOZZK76NDNGQWU5I7OTI54HBXD7MZUZ7GJD7XKJK6QU';
test('refused approval can be abandoned and a different QR order signed without waiting for expiry',async({page})=>{
 const now=Math.floor(Date.now()/1000),prepared:Array<{id:string;requestId:string;status:string}>=[];let signatures=0,submissions=0;
 await page.exposeFunction('qaRefusedSignature',()=>{signatures++;});
 await page.addInitScript(address=>{(window as unknown as {freighter:boolean}).freighter=true;window.addEventListener('message',async e=>{const d=e.data;if(e.source!==window||d?.source!=='FREIGHTER_EXTERNAL_MSG_REQUEST')return;const response={source:'FREIGHTER_EXTERNAL_MSG_RESPONSE',messagedId:d.messageId,publicKey:address,isConnected:true,isAllowed:true,networkDetails:{network:'TESTNET',networkPassphrase:'Test SDF Network ; September 2015',networkUrl:'https://horizon-testnet.stellar.org'}};if(d.type==='SUBMIT_TRANSACTION'){await (window as unknown as {qaRefusedSignature:()=>Promise<void>}).qaRefusedSignature();Object.assign(response,{apiError:{message:'User rejected'}});}window.postMessage(response,location.origin);});},address);
 const trip={id:'trip1',name:'QR approval fixture',state:'ACTIVE',ownerAddress:other,contractId,proposedFundId:'12',fundId:'12',description:null,destination:null,startDate:null,endDate:null,suggestedContributionAtomic:null,members:[{address,accepted:true,role:'MEMBER'},{address:other,accepted:true,role:'OWNER'}]},fund={id:'12',state:'ACTIVE',ownerAddress:other,memberAddresses:[other,address],invitedAddresses:[],contributions:[],balanceAtomic:'1000000000',reservedAtomic:'0',availableAtomic:'1000000000',ledger:'1'},requests=['1','2'].map(id=>({id,fundId:'12',creatorAddress:other,token:'DEMOUSD',version:1,state:'PENDING',input:{memo:id==='1'?'Đơn cũ':'Đơn mới',recipient:other,amountAtomic:'100000000',allocations:[{memberAddress:address,amountAtomic:'100000000'}]},approvalAddresses:[],createdAt:String(now),expiresAt:String(now+900),paidAt:null,reason:null,expenseId:null,kind:'QR',orderRef:{merchantAddress:other,orderId:'CAFE-00'+id}}));
 await page.route('**/api/backend/**',async route=>{const r=route.request(),path=new URL(r.url()).pathname.replace('/api/backend','');let body:unknown;
  if(path==='/v1/auth/session')body={userId:'u',address,displayName:null,expiresAt:new Date(Date.now()+3600000).toISOString()};
  else if(path==='/v1/auth/logout')body={};
  else if(path==='/v1/demo/config')body={ready:true,networkPassphrase:'Test SDF Network ; September 2015',assetCode:'DEMOUSD',merchantAddress:other};
  else if(path.endsWith('/balances'))body={address,funded:true,trustline:true,xlmBalance:'10000',demoUsdBalance:'1000'};
  else if(path==='/v1/trips')body=[trip];else if(path==='/v1/trips/trip1')body=trip;
  else if(path==='/v1/trips/trip1/fund')body={contractId,contractVersion:5,supportsSpending:true,currentContractId:contractId,history:[],fund};
  else if(path==='/v1/trips/trip1/requests')body={contractId,fund,chainTimestamp:String(now),nextOffset:null,requests};
  else if(path==='/v1/transaction-intents'&&r.method()==='POST'){const input=r.postDataJSON();prepared.push({id:input.clientRequestId,requestId:input.action.input.requestId,status:'PREPARED'});body={intentId:input.clientRequestId,unsignedXdr:'fixture',networkPassphrase:'Test SDF Network ; September 2015',expiresAt:new Date(Date.now()+180000).toISOString()};}
  else if(path.endsWith('/abandon')){const row=prepared.find(x=>path.includes(x.id))!;row.status='CANCELLED';body={intentId:row.id,status:row.status,txHash:null,errorCode:null};}
  else if(path.startsWith('/v1/transactions/')){const row=prepared.find(x=>path.endsWith(x.id))!;body={intentId:row.id,status:row.status,txHash:row.status==='CANCELLED'?null:'a'.repeat(64),errorCode:null};}
  else if(path.endsWith('/submit')){submissions++;body={message:'Unexpected broadcast'};}
  else {await route.fulfill({status:400,json:{message:'Unexpected fixture request '+path}});return;}
  await route.fulfill({json:body});
 });
 await page.goto('/');await page.getByRole('button',{name:'Kết nối Varial / Freighter',exact:true}).click();await page.getByRole('link',{name:'Vào TourPay',exact:true}).click();await page.locator('a[href="/trips/trip1"]').first().click();await page.locator('a[href="/trips/trip1/requests"]').click();
 await page.getByRole('button',{name:'Ký duyệt',exact:true}).click();await expect(page.getByRole('button',{name:'Bỏ lượt ký chưa gửi',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Bỏ lượt ký chưa gửi',exact:true}).click();await expect(page.getByText('Đã bỏ lượt ký · Chưa gửi lên Stellar',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:/Đơn mới/}).click();await page.getByRole('button',{name:'Ký duyệt',exact:true}).click();await expect.poll(()=>signatures).toBe(2);expect(prepared.map(x=>x.requestId)).toEqual(['1','2']);expect(prepared[0]!.status).toBe('CANCELLED');expect(submissions).toBe(0);
 await page.getByRole('button',{name:'Bỏ lượt ký chưa gửi',exact:true}).click();await expect(page.getByRole('link',{name:'Xem giao dịch trên Testnet ↗',exact:true})).toHaveCount(0);
});
