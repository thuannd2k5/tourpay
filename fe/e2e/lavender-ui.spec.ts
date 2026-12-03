import {test,expect} from '@playwright/test';

test('mobile menu preserves route access, closes with Escape and restores focus',async({page})=>{
  const writes:string[]=[];
  await page.route('**/api/backend/**',route=>{
    if(route.request().method()!=='GET')writes.push(route.request().url());
    return route.fulfill({status:401,json:{message:'Sign in required'}});
  });
  await page.goto('/trips');
  const more=page.getByRole('button',{name:'Thêm',exact:true});
  await more.click();
  const dialog=page.getByRole('dialog',{name:'Thêm tiện ích'});
  await expect(dialog).toBeVisible();
  for(const label of ['Cửa hàng','Thông báo','Hồ sơ','Cài đặt','Hướng dẫn'])await expect(dialog.getByRole('link',{name:new RegExp('^'+label)})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(more).toBeFocused();
  await more.click();
  await dialog.getByRole('link',{name:'Cài đặt',exact:true}).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(writes).toEqual([]);
});

test('desktop sidebar and compact trips remain usable at all screen sizes',async({page})=>{
  await page.route('**/api/backend/**',route=>{
    const p=new URL(route.request().url()).pathname;
    const body=p.endsWith('/auth/session')?{userId:'u',address:'qa',expiresAt:new Date(Date.now()+3600000).toISOString()}:p.endsWith('/notifications')?{enabled:true,unread:2,items:[],nextCursor:null}:p.endsWith('/trips')?[{id:'trip1',name:'Đà Lạt cuối tuần',destination:'Đà Lạt',state:'ACTIVE',startDate:'2026-12-12',endDate:'2026-12-14',fundId:'12',members:[{address:'qa'}]}]:{};
    return route.fulfill({json:body});
  });
  await page.goto('/trips');
  await expect(page.getByRole('heading',{name:'Đà Lạt cuối tuần'})).toBeVisible();
  for(const width of [360,390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
    await expect(page.getByRole('link',{name:'Quỹ và thành viên',exact:false})).toBeVisible();
  }
  const nav=page.getByRole('navigation',{name:'Điều hướng TourPay'});
  await expect(nav.getByRole('link',{name:'Chuyến đi',exact:true})).toHaveAttribute('aria-current','page');
  await expect(page.getByText('Bản thử nghiệm',{exact:true})).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await expect(page.locator('.app-splash')).not.toBeVisible();
});

test('launch splash stays dismissed after editing',async({page})=>{
  await page.setViewportSize({width:390,height:670});
  await page.route('**/api/backend/**',route=>route.fulfill({json:new URL(route.request().url()).pathname.endsWith('/auth/session')?{userId:'u',address:'qa',expiresAt:new Date(Date.now()+3600000).toISOString()}:{enabled:false,unread:0,items:[]}}));
  await page.goto('/trips/new');
  await expect(page.locator('.app-splash')).not.toBeVisible();
  await page.getByLabel('Tên chuyến đi',{exact:true}).focus();
  await page.getByRole('heading',{name:'Tạo chuyến đi',exact:true}).click();
  expect(await page.locator('.app-splash').isVisible()).toBe(false);
});

test('keyboard actions remain above mobile navigation on a long form',async({page})=>{
  await page.setViewportSize({width:390,height:670});
  await page.route('**/api/backend/**',route=>route.fulfill({json:new URL(route.request().url()).pathname.endsWith('/auth/session')?{userId:'u',address:'qa',expiresAt:new Date(Date.now()+3600000).toISOString()}:{enabled:false,unread:0,items:[]}}));
  await page.goto('/trips/new');
  await expect(page.locator('.app-splash')).not.toBeVisible();
  await page.getByLabel('Tên chuyến đi',{exact:true}).focus();
  for(let i=0;i<28;i++){
    await page.keyboard.press('Tab');
    const focus=await page.evaluate(()=>{
      const active=document.activeElement,bar=document.querySelector('.mobile-navigation');
      if(!active||!bar||!document.querySelector('#page-content')?.contains(active))return null;
      return {label:active.textContent?.slice(0,40),bottom:active.getBoundingClientRect().bottom,barTop:bar.getBoundingClientRect().top};
    });
    if(focus)expect(focus.bottom,focus.label??'Focused control').toBeLessThanOrEqual(focus.barTop);
  }
  // A dynamic notice or a larger system font can place a new action at the viewport edge.
  // Keep the app's actual shell/styles and reproduce that layout without submitting a form.
  await page.evaluate(()=>{
    window.scrollTo(0,0);
    const main=document.querySelector('main')!,bar=document.querySelector('.mobile-navigation')!;
    const spacer=bar.getBoundingClientRect().top-main.getBoundingClientRect().top-48;
    main.innerHTML=`<div style="height:${spacer}px"></div><button class="tp-button primary" id="focus-probe">Tiếp tục</button><div style="height:600px"></div>`;
  });
  await page.locator('#focus-probe').focus();
  const probe=await page.evaluate(()=>({bottom:document.activeElement!.getBoundingClientRect().bottom,barTop:document.querySelector('.mobile-navigation')!.getBoundingClientRect().top}));
  expect(probe.bottom).toBeLessThanOrEqual(probe.barTop);
});
