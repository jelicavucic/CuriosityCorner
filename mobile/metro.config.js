const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const katalogRute = new Map([
  ['/katalog-api/kategorije', '/api/kategorije'],
  ['/katalog-api/igrice', '/api/igrice'],
]);

config.server.enhanceMiddleware = (middleware) => async (request, response, next) => {
  const putanja = katalogRute.get(request.url);
  if (request.method !== 'GET' || !putanja) {
    return middleware(request, response, next);
  }

  try {
    const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
    if (!apiUrl) {
      response.writeHead(503).end();
      return;
    }
    const rezultat = await fetch(new URL(putanja, apiUrl), {
      signal: AbortSignal.timeout(10000),
    });
    const tijelo = Buffer.from(await rezultat.arrayBuffer());
    response.writeHead(rezultat.status, {
      'Content-Type': rezultat.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'no-store',
    }).end(tijelo);
  } catch {
    response.writeHead(502).end();
  }
};

module.exports = config;
