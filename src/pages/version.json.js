import { VERSION } from '../lib/version.js';

export const GET = () => new Response(JSON.stringify({ v: VERSION }));
