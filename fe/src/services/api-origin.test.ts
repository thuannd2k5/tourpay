import { describe, expect, it } from 'vitest';
import { apiBaseUrl } from './api-origin';
describe('API routing for an iPhone HTTPS origin',()=>{
  it('keeps HTTPS API requests on the same origin instead of the phone localhost',()=>expect(apiBaseUrl('http://localhost:3001','https:')).toBe('/api/backend'));
  it('preserves an explicitly configured backend in local HTTP development',()=>expect(apiBaseUrl('http://localhost:4301','http:')).toBe('http://localhost:4301'));
  it('defaults to the same-origin backend proxy',()=>expect(apiBaseUrl(undefined,'http:')).toBe('/api/backend'));
});
