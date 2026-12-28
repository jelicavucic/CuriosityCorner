const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const katalogRute = new Map([
  ['/katalog-api/nivoi', '/api/nivoi'],
  ['/katalog-api/kategorije', '/api/kategorije'],
  ['/katalog-api/igrice', '/api/igrice'],
]);

config.server.enhanceMiddleware = (middleware) => async (request, response, next) => {
  const [ruta, upit] = request.url.split('?');
  const katalogRuta = request.method === 'GET' && katalogRute.get(ruta);
  const katalog = katalogRuta && katalogRuta + (/^pismo=(latinica|cirilica)$/.test(upit) ? '?' + upit : '');
  const mobilna = /^\/mobilni-api(\/api\/(?:auth\/(?:csrf|session|login|logout)|registracija\/email\/(?:posalji-kod|potvrdi-kod)|igraci(?:\/\d+\/avatar)?))$/.exec(request.url);
  const putanja = katalog || mobilna?.[1];
  if (!putanja) {
    return middleware(request, response, next);
  }

  try {
    const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
    if (!apiUrl) {
      response.writeHead(503).end();
      return;
    }
    const headers = {};
    for (const ime of ['content-type', 'cookie', 'x-csrf-token']) {
      if (mobilna && request.headers[ime]) headers[ime] = request.headers[ime];
    }
    const imaTijelo = !['GET', 'HEAD'].includes(request.method);
    const rezultat = await fetch(new URL(putanja, apiUrl), {
      method: request.method,
      headers,
      ...(imaTijelo && { body: request, duplex: 'half' }),
      redirect: 'manual',
      signal: AbortSignal.timeout(20000),
    });
    const tijelo = Buffer.from(await rezultat.arrayBuffer());
    const zaglavlja = {
      'Content-Type': rezultat.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'no-store',
    };
    const sesija = mobilna && rezultat.headers.get('set-cookie');
    if (sesija) zaglavlja['Set-Cookie'] = sesija;
    response.writeHead(rezultat.status, zaglavlja).end(tijelo);
  } catch {
    response.writeHead(502).end();
  }
};

module.exports = config;
