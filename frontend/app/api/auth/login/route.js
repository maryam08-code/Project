import { proxyAuth } from '../../../utils/auth-proxy.mjs';

export const runtime = 'nodejs';
export async function POST(request) {
  return proxyAuth(request, 'auth/login');
}
