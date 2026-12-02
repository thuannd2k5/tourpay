import {test,expect} from '@playwright/test';
import publicDemo from '../../infrastructure/stellar/demo-public-config.json';

// UI fixture only: actual transfers are covered by the public Testnet proof and Rust tests.
test('canonical four-member report keeps costs separate from refunds across reload and offline recovery',async({page,context})=>{
 const people=['an','linh','minh','vy'].map(k=>publicDemo.identities[k as 'an'].address),address=people[0]!,contractId='CANDOAYV5C7GZ5533NXPMOHKKFUHWVODMIDPT3IPAKRA4SO3NINUEX3I';
 const phases=[{balance:400,cost:0,refund:0},{balance:280,cost:120,refund:0},{balance:240,cost:160,refund:0},{balance:200,cost:200,refund:0},{balance:0,cost:200,refund:200}];let phase=0;const writes:string[]=[];
 const atomic=(n:number)=>String(BigInt(n)*10000000n);
 await page.route('**/api/backend/**',async route=>{const req=route.request(),p=new URL(req.url()).pathname.replace('/api/backend',''),v=phases[phase]!,fund={id:'12',ownerAddress:address,state:phase===4?'CLOSED':'ACTIVE',memberAddresses:people,invitedAddresses:[],contributions:people.map(address=>({address,amountAtomic:atomic(100)})),expenses:people.map(address=>({address,amountAtomic:atomic(v.cost/4)})),balanceAtomic:atomic(v.balance),reservedAtomic:'0',availableAtomic:atomic(v.balance),outstandingAtomic:'0',spentAtomic:atomic(v.cost),ledger:String(100+phase)};let body:unknown;if(req.method()!=='GET')writes.push(p);
 if(p==='/v1/auth/session')body={userId:'demo-owner',address,expiresAt:new Date(Date.now()+3600000).toISOString()};
 else if(p==='/v1/me')body={address,displayName:'An',notificationsEnabled:true,onboardingComplete:true};
 else if(p==='/v1/notifications')body={enabled:true,unread:0,items:[],nextCursor:null};
 else if(p==='/v1/trips/demo/reports')body={contractId,fund,totals:{contributedAtomic:atomic(400),costAtomic:atomic(v.cost),paidOutAtomic:atomic(v.cost),outstandingAtomic:'0',settlementDepositsAtomic:'0',settlementRefundsAtomic:atomic(v.refund)},members:people.map(address=>({address,contributionAtomic:atomic(100),costAtomic:atomic(v.cost/4),netAtomic:atomic(100-v.cost/4)})),reconciliation:{actualAtomic:atomic(v.balance),accountedAtomic:atomic(v.balance),surplusAtomic:'0',ledger:fund.ledger},sync:{indexedThroughLedger:fund.ledger,partial:false}};
 else if(p==='/v1/trips/demo/history')body={items:[],nextCursor:null,sync:{indexedThroughLedger:fund.ledger,partial:false}};
 else {await route.fulfill({status:400,json:{message:'Unexpected demo fixture request '+p}});return;}await route.fulfill({json:body});});
 for(phase=0;phase<phases.length;phase++){await page.goto('/trips/demo/reports');const v=phases[phase]!;for(const [label,n]of [['Đã góp',400],['Chi phí đã ghi nhận',v.cost],['Số dư quỹ',v.balance],['Đã hoàn quỹ',v.refund]] as const)await expect(page.locator('.report-totals .wallet-information-card').filter({has:page.getByText(label,{exact:true})})).toContainText(n.toFixed(2)+' DEMOUSD');await expect(page.locator('.report-member')).toHaveCount(4);}
 phase=4;await context.setOffline(true);await page.getByRole('button',{name:'Làm mới báo cáo và lịch sử'}).click();await expect(page.getByRole('alert').first()).toBeVisible();await context.setOffline(false);await page.reload();await expect(page.locator('.report-totals .wallet-information-card').filter({has:page.getByText('Số dư quỹ',{exact:true})})).toContainText('0.00 DEMOUSD');await expect(page.locator('.report-member').first()).toContainText('50.00');expect(writes).toEqual([]);
});
