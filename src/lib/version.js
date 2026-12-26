// Identifica cada despliegue: la app instalada lo compara para avisar que hay una versión nueva
export const VERSION = process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now());
