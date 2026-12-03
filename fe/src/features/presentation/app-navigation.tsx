'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useRef,useState} from 'react';
import {NotificationNav} from '../notifications/notifications-client';
import {UiIcon,type IconName} from './ui-icon';

const destinations:{href:string;label:string;icon:IconName}[]=[
  {href:'/',label:'Ví cá nhân',icon:'wallet'},
  {href:'/trips',label:'Chuyến đi',icon:'trip'},
  {href:'/pay/scan',label:'Quét QR',icon:'qr'},
  {href:'/merchant',label:'Cửa hàng',icon:'store'},
  {href:'/notifications',label:'Thông báo',icon:'bell'},
  {href:'/profile',label:'Hồ sơ',icon:'user'},
  {href:'/settings',label:'Cài đặt',icon:'settings'},
  {href:'/onboarding',label:'Hướng dẫn',icon:'help'},
];

export function AppNavigation(){
  const pathname=usePathname();
  const dialog=useRef<HTMLDialogElement>(null);
  const [open,setOpen]=useState(false);
  const active=(href:string)=>href==='/'?pathname==='/':pathname===href||pathname.startsWith(href+'/');
  const links=(items:typeof destinations)=>items.map(item=>
    <div className="navigation-item" key={item.href} data-active={active(item.href)||undefined}>
      {item.href==='/notifications'?<NotificationNav current={active(item.href)}/>:<Link href={item.href} aria-current={active(item.href)?'page':undefined}><UiIcon name={item.icon}/><span>{item.label}</span></Link>}
    </div>);
  return <>
    <aside className="app-sidebar">
      <Link href="/trips" className="brand sidebar-brand" aria-label="TourPay chuyến đi">tourpay<span>.</span></Link>
      <nav aria-label="Điều hướng TourPay">{links(destinations)}</nav>
      <p className="sidebar-caption">Đi cùng nhau.<br/>Chi rõ ràng.</p>
    </aside>
    <nav className="mobile-navigation" aria-label="Điều hướng điện thoại">
      {destinations.slice(0,3).map(item=><Link key={item.href} href={item.href} aria-current={active(item.href)?'page':undefined}><UiIcon name={item.icon}/><span>{item.href==='/'?'Ví':item.label}</span></Link>)}
      <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls="more-navigation" data-active={destinations.slice(3).some(item=>active(item.href))||undefined} onClick={()=>{dialog.current?.showModal();setOpen(true);}}><UiIcon name="more"/><span>Thêm</span></button>
    </nav>
    <dialog ref={dialog} id="more-navigation" className="more-dialog" aria-labelledby="more-title" onClose={()=>setOpen(false)} onClick={event=>{if(event.target===event.currentTarget||(event.target instanceof Element&&event.target.closest('a')))dialog.current?.close();}}>
      <div className="more-dialog-heading"><div><p className="eyebrow">TOURPAY</p><h2 id="more-title">Thêm tiện ích</h2></div><button className="icon-button" type="button" aria-label="Đóng menu" autoFocus onClick={()=>dialog.current?.close()}><UiIcon name="close"/></button></div>
      <nav aria-label="Tiện ích TourPay">{links(destinations.slice(3))}<div className="navigation-item"><Link href="/install"><UiIcon name="plus"/><span>Cài TourPay</span></Link></div></nav>
    </dialog>
  </>;
}
