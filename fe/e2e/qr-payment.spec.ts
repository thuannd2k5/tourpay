import {test,expect} from '@playwright/test';
const address='GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D',contractId='CC5WVLCY5EQJJPOZZK76NDNGQWU5I7OTI54HBXD7MZUZ7GJD7XKJK6QU';
// Deterministic browser/decoder regression. RPC/API fixtures are separate from the live Testnet proof.
for(const [assetCode,token] of [['DEMOUSD','CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5'],['USDC','CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA']] as const)test(assetCode+' merchant canvas → real image decoder → immutable money review → paid receipt; replacement clears old review',async({page})=>{
 let paid=false;const now=Math.floor(Date.now()/1000),ref={v:1,network:'testnet',contractId,merchantAddress:address,orderId:'BKK-001'},action={action:'CREATE_ORDER',input:{contractId,orderId:'BKK-001',recipient:address,amountAtomic:'400000000'}};
 await page.addInitScript(({address,action})=>{
  localStorage.setItem('tourpay:testnet:intent:'+address,JSON.stringify({clientRequestId:'00000000-0000-4000-8000-000000000001',token:'a'.repeat(64),action,prepared:{intentId:'00000000-0000-4000-8000-000000000002',unsignedXdr:'fixture',networkPassphrase:'Test SDF Network ; September 2015',expiresAt:new Date(Date.now()+180000).toISOString()},view:{intentId:'00000000-0000-4000-8000-000000000002',status:'SUCCESS',txHash:'b'.repeat(64),errorCode:null}}));
  (window as unknown as {freighter:boolean}).freighter=true;window.addEventListener('message',e=>{const d=e.data;if(e.source!==window||d?.source!=='FREIGHTER_EXTERNAL_MSG_REQUEST')return;window.postMessage({source:'FREIGHTER_EXTERNAL_MSG_RESPONSE',messagedId:d.messageId,publicKey:address,isConnected:true,isAllowed:true,networkDetails:{network:'TESTNET',networkPassphrase:'Test SDF Network ; September 2015',networkUrl:'https://horizon-testnet.stellar.org'},...(d.type==='SUBMIT_TRANSACTION'||d.type==='SUBMIT_BLOB'?{apiError:{message:'Browser fixture never signs'}}:{})},location.origin);});
 },{address,action});
 await page.route('**/api/backend/**',async route=>{
  const p=new URL(route.request().url()).pathname.replace('/api/backend','');let body:unknown;
  if(p==='/v1/auth/session')body={userId:'u',address,displayName:null,expiresAt:new Date(Date.now()+3600000).toISOString()};
  else if(p==='/v1/auth/logout')body={};
  else if(p==='/v1/demo/config')body={ready:true,networkPassphrase:'Test SDF Network ; September 2015',assetCode,merchantAddress:address,sacId:token};
  else if(p.endsWith('/balances'))body={address,funded:true,trustline:true,xlmBalance:'10000',demoUsdBalance:'1000'};
  else if(p.startsWith('/v1/transactions/'))body={intentId:'00000000-0000-4000-8000-000000000002',status:'SUCCESS',txHash:'b'.repeat(64),errorCode:null};
  else if(p==='/v1/merchant/config')body={contractId,network:'testnet',token};
  else if(p.startsWith('/v1/merchant/orders/'))body={contractId,chainTimestamp:String(now),ledger:'1',order:{...ref,token,amountAtomic:'400000000',createdAt:String(now-10),expiresAt:String(now+890),paidAt:paid?String(now):null,paidFundId:paid?'12':null,paidRequestId:paid?'3':null,txHash:paid?'c'.repeat(64):null}};
  else if(p==='/v1/merchant/orders')body=[{...ref,token,amountAtomic:'400000000',createdAt:String(now-10),expiresAt:String(now+890),paidAt:null}];
  else if(p==='/v1/trips')body=[{id:'trip1',name:'Bangkok fixture',state:'ACTIVE',contractId,ownerAddress:address,members:[]}];
  else if(p==='/v1/trips/trip1/fund')body={contractId,contractVersion:5,assetCode,fund:{assetCode,id:'12',state:'ACTIVE',memberAddresses:[address],balanceAtomic:'1000000000',reservedAtomic:'0',availableAtomic:'1000000000'}};
  else {await route.fulfill({status:400,json:{message:'Unexpected fixture request '+p}});return;}
  await route.fulfill({json:body});
 });
 await page.goto('/');await page.getByRole('button',{name:'Kết nối Varial / Freighter',exact:true}).click();await page.getByRole('link',{name:'Vào TourPay',exact:true}).click();await page.getByRole('button',{name:'Thêm',exact:true}).click();await page.getByRole('dialog',{name:'Thêm tiện ích'}).getByRole('link',{name:'Cửa hàng',exact:true}).click();
 const canvas=page.getByRole('img',{name:'QR đơn BKK-001',exact:true});await expect(canvas).toBeVisible();await expect.poll(()=>canvas.evaluate(c=>(c as HTMLCanvasElement).width)).toBe(280);const png=Buffer.from((await canvas.evaluate(c=>(c as HTMLCanvasElement).toDataURL('image/png'))).split(',')[1]!,'base64');
 await page.evaluate(address=>localStorage.removeItem('tourpay:testnet:intent:'+address),address);await page.getByRole('link',{name:'Quét QR',exact:true}).click();
 await page.getByLabel('Tải ảnh QR',{exact:true}).setInputFiles({name:'order.png',mimeType:'image/png',buffer:png});await expect(page.getByLabel(`Số tiền · ${assetCode}`,{exact:true})).toHaveValue('40.00');await expect(page.getByLabel(`Số tiền · ${assetCode}`,{exact:true})).toHaveAttribute('readonly','');await expect(page.getByLabel('Người nhận',{exact:true})).toHaveValue(address);
 await page.getByRole('button',{name:'Xem lại yêu cầu',exact:true}).click();await expect(page.getByRole('button',{name:'Ký tạo yêu cầu trả QR',exact:true})).toBeEnabled();await expect(page.getByRole('heading',{name:'Xem lại yêu cầu trả QR',exact:true}).locator('..').locator('.request-amount')).toHaveText('40.00 '+assetCode);
 await page.getByRole('textbox',{name:'Nhập nội dung QR',exact:true}).fill(JSON.stringify({...ref,network:'mainnet'}));await page.getByRole('button',{name:'Đọc đơn QR',exact:true}).click();await expect(page.getByRole('button',{name:'Ký tạo yêu cầu trả QR',exact:true})).toHaveCount(0);
 paid=true;await page.getByRole('textbox',{name:'Nhập nội dung QR',exact:true}).fill(JSON.stringify(ref));await page.getByRole('button',{name:'Đọc đơn QR',exact:true}).click();await expect(page.getByText('Đã thanh toán',{exact:true})).toBeVisible({timeout:12000});await expect(page.getByRole('button',{name:'Xem lại yêu cầu',exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'Xem biên nhận nhận tiền ↗',exact:true})).toBeVisible();
 for(const width of [320,390,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);}
});
