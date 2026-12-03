import type {CSSProperties} from 'react';

const paths={
  wallet:'M20 8V5a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h15v11H5a3 3 0 0 1-3-3V6m18 6h-5v5h5m-3-2.5h.01',
  trip:'M8 6V4h8v2M4 7h16v14H4V7m4 0v14m8-14v14',
  qr:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M7 7h2v2H7zm8 0h2v2h-2zM7 15h2v2H7zm8-2v4h3m-5 4v-2m6-6h2',
  store:'M3 10l2-7h14l2 7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M4 13v8h16v-8M9 21v-6h6v6',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 8 0 0 1 16 0v2H4',
  settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3m7 9a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 8a3 3 0 0 1 6 0c0 2-3 2-3 5m0 4h.01',
  more:'M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h6v6h-6z',
  close:'M6 6l12 12M18 6 6 18',
  arrow:'m9 5 7 7-7 7',
  people:'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 21v-3a6 6 0 0 1 12 0v3m1-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v1',
  mountain:'m2 19 7-12 5 8 3-5 5 9H2m6-10 3 3',
  plus:'M12 5v14M5 12h14',
};
export type IconName=keyof typeof paths;
export function UiIcon({name,className,style}:{name:IconName;className?:string;style?:CSSProperties}){
  return <svg className={className} style={style} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

export function WalletIllustration(){
  return <svg className="wallet-illustration" width="206" height="150" viewBox="0 0 206 150" fill="none" aria-hidden="true"><ellipse cx="104" cy="134" rx="66" ry="8" fill="#E9E3F7"/><rect x="43" y="35" width="112" height="74" rx="13" transform="rotate(-16 43 35)" fill="#A994EA"/><rect x="52" y="37" width="108" height="60" rx="8" transform="rotate(-7 52 37)" fill="#fff" stroke="#E3DBF4"/><rect x="40" y="50" width="126" height="79" rx="17" fill="#D5C6F5"/><path d="M41 66c0-9 7-16 16-16h92c9 0 17 7 17 16" stroke="#BDA7EB" strokeWidth="3"/><rect x="126" y="78" width="48" height="31" rx="10" fill="#9072DB"/><circle cx="141" cy="93" r="6" fill="#fff"/><path d="m24 70-8-6m10 20-11 1m166-39 5-9m2 19 10-1" stroke="#7760D2" strokeWidth="3" strokeLinecap="round"/></svg>;
}
