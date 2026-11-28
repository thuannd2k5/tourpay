import { describe, expect, it } from 'vitest';
import { assertLocalTestDatabase } from './local-database';
describe('test database destination guard', () => {
  it('accepts a dedicated local database with only its schema parameter', () => expect(assertLocalTestDatabase('postgresql://dev:local@localhost:55432/tourpay?schema=public').hostname).toBe('localhost'));
  it.each([
    'https://localhost:55432/tourpay',
    'postgresql://dev:local@remote.example/tourpay',
    'postgresql://dev:local@localhost/another_project',
    'postgresql://dev:local@localhost/tourpay?host=remote.example',
    'postgresql://dev:local@localhost/tourpay?port=5432',
    'postgresql://dev:local@localhost/tourpay?service=other',
  ])('rejects an unsafe destination %s', value => expect(()=>assertLocalTestDatabase(value)).toThrow());
});
