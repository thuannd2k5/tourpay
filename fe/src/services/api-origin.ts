export function apiBaseUrl(configured:string|undefined,protocol:string):string {
  return protocol==='https:'?'/api/backend':configured ?? '/api/backend';
}
export function currentApiBaseUrl():string {
  return apiBaseUrl(process.env.NEXT_PUBLIC_API_URL,typeof window==='undefined'?'https:':window.location.protocol);
}
