export function assertLocalTestDatabase(raw: string): URL {
  const url = new URL(raw);
  if (!['postgres:','postgresql:'].includes(url.protocol) ||
      !['localhost','127.0.0.1','postgres'].includes(url.hostname) || url.pathname !== '/tourpay' ||
      Array.from(url.searchParams.keys()).some(key => key !== 'schema')) {
    throw new Error('Tests require the dedicated local tourpay database without routing overrides');
  }
  return url;
}
