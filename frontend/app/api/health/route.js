import { proxyAuth } from '../../utils/auth-proxy.mjs';

export const runtime = 'nodejs';
export async function GET(request) {
  return proxyAuth(request, 'health');
}
