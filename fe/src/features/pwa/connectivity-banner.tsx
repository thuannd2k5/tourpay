'use client';import {useSyncExternalStore} from 'react';
function subscribe(cb:()=>void){window.addEventListener('online',cb);window.addEventListener('offline',cb);return()=>{window.removeEventListener('online',cb);window.removeEventListener('offline',cb);};}
export function useOnline(){return useSyncExternalStore(subscribe,()=>navigator.onLine,()=>true);}
export function ConnectivityBanner(){const online=useOnline();return online?null:<aside className="connectivity-banner" role="status">Đang ngoại tuyến. Số liệu đang xem là lần đọc trước, chưa được xác minh lại. Kết nối mạng rồi làm mới; các thao tác ký bị chặn và không tự gửi khi có mạng lại.</aside>;}
