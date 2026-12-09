import {test,expect} from '@playwright/test';
const address='GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D',contractId='CC5WVLCY5EQJJPOZZK76NDNGQWU5I7OTI54HBXD7MZUZ7GJD7XKJK6QU',token='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
const policy={id:'policy',revision:'DEMO-FX-1',rates:{THB:{numerator:'35',denominator:'1'},VND:{numerator:'25000',denominator:'1'}}};
const snapshot={quoteId:'quote',purpose:'SPEND',currency:'THB',localMinor:'10500',usdcAtomic:'30000000',rounding:'UP_USDC_CENT',policy};
test('responsive merchant/customer original-currency review and precise profile balances never sign automatically',async({page})=>{
 const writes:string[]=[],now=Math.floor(Date.now()/1000);
 await page.addInitScript(address=>{(window as unknown as {freighter:boolean}).freighter=true;window.addEventListener('message',e=>{const d=e.data;if(e.source!==window||d?.source!=='FREIGHTER_EXTERNAL_MSG_REQUEST')return;window.postMessage({source:'FREIGHTER_EXTERNAL_MSG_RESPONSE',messagedId:d.messageId,publicKey:address,isConnected:true,isAllowed:true,networkDetails:{network:'TESTNET',networkPassphrase:'Test SDF Network ; September 2015',networkUrl:'https://horizon-testnet.stellar.org'},...(d.type==='SUBMIT_TRANSACTION'||d.type==='SUBMIT_BLOB'?{apiError:{message:'UI fixture never signs'}}:{})},location.origin);});},address);
 await page.route('**/api/backend/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname.replace('/api/backend','');if(req.method()!=='GET')writes.push(p);let body:unknown;
  if(p==='/v1/auth/session')body={userId:'u',address,expiresAt:new Date(Date.now()+3600000).toISOString()};
  else if(p==='/v1/demo/config')body={ready:true,assetCode:'USDC',sacId:token,merchantAddress:address,networkPassphrase:'Test SDF Network ; September 2015'};
  else if(p.endsWith('/balances'))body={address,funded:true,trustline:true,assetCode:'USDC',assetBalance:'3.1234567',demoUsdBalance:'3.1234567',xlmBalance:'9999.1234567'};
  else if(p==='/v1/fx/policy')body={...policy,supportedCurrencies:[{code:'VND',enabled:true,minorDecimals:0},{code:'THB',enabled:true,minorDecimals:2}]};
  else if(p==='/v1/fx/quotes')body={...snapshot,id:'quote',network:'testnet',asset:'USDC',expiresAt:new Date(Date.now()+300000).toISOString()};
  else if(p==='/v1/fx/bindings'){const b=req.postDataJSON(),action=b.action;if('request'in action.input)action.input.request.memo+='\n[FX1:'+'a'.repeat(64)+']';body={id:'binding',digest:'a'.repeat(64),scope:b.scope,snapshot,boundAction:action,expiresAt:new Date(Date.now()+300000).toISOString()};}
  else if(p==='/v1/merchant/config')body={contractId,token,network:'testnet',supportsFx:true};
  else if(p.startsWith('/v1/merchant/orders/'))body={contractId,chainTimestamp:String(now),ledger:'100',order:{merchantAddress:address,orderId:'FX-1',amountAtomic:'30000000',token,createdAt:String(now-10),expiresAt:String(now+890),paidAt:null,fx:{status:'VERIFIED',snapshot,digest:'a'.repeat(64)}}};
  else if(p==='/v1/merchant/orders')body=[];
  else if(p==='/v1/trips')body=[{id:'trip1',name:'Bangkok',state:'ACTIVE',contractId,ownerAddress:address,members:[]}];
  else if(p==='/v1/trips/trip1/fund')body={contractId,contractVersion:7,fund:{id:'1',assetCode:'USDC',state:'ACTIVE',memberAddresses:[address],balanceAtomic:'150000000',reservedAtomic:'0'}};
  else if(p==='/v1/me')body={address,displayName:'Thuận',notificationsEnabled:true,onboardingComplete:true};
  else if(p==='/v1/notifications')body={enabled:true,unread:0,items:[],nextCursor:null};
  else {await route.fulfill({status:400,json:{message:'Unexpected fixture path '+p}});return;}await route.fulfill({json:body});
 });
 await page.goto('/');await page.getByRole('button',{name:'Kết nối Varial / Freighter',exact:true}).click();await page.getByRole('link',{name:'Vào TourPay',exact:true}).click();await page.getByRole('button',{name:'Thêm',exact:true}).click();await page.getByRole('dialog',{name:'Thêm tiện ích'}).getByRole('link',{name:'Cửa hàng',exact:true}).click();
 await page.getByLabel('Mã đơn',{exact:true}).fill('FX-1');await page.getByLabel('Loại tiền',{exact:true}).selectOption('THB');await page.getByLabel('Số tiền · THB',{exact:true}).fill('105');await page.getByRole('button',{name:'Xem lại đơn',exact:true}).click();await expect(page.getByText('105,00 THB',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Ký tạo đơn',exact:true})).toBeEnabled();
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);}
 await page.setViewportSize({width:390,height:844});await page.getByRole('link',{name:'Quét QR',exact:true}).click();await page.getByLabel('Nhập nội dung QR',{exact:true}).fill(JSON.stringify({v:1,network:'testnet',contractId,merchantAddress:address,orderId:'FX-1'}));await page.getByRole('button',{name:'Đọc đơn QR',exact:true}).click();await page.getByRole('button',{name:'Xem lại yêu cầu',exact:true}).click();await expect(page.getByRole('button',{name:'Ký tạo yêu cầu trả QR',exact:true})).toBeEnabled();expect(writes.filter(p=>p==='/v1/fx/quotes')).toHaveLength(1);expect(writes.some(p=>/transaction/.test(p))).toBe(false);
 await page.goto('/profile');await expect(page.getByText('3,1234567',{exact:true})).toBeVisible();for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('main *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent?.slice(0,45),width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right})));expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),JSON.stringify({width,overflow})).toBe(false);}
});
