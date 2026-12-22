const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const katalogRute = new Map([
  ['/katalog-api/kategorije', '/api/kategorije'],
  ['/katalog-api/igrice', '/api/igrice'],
]);

config.server.enhanceMiddleware = (middleware) => async (request, response, next) => {
  const katalog = request.method === 'GET' && katalogRute.get(request.url);
  const mobilna = /^\/mobilni-api(\/api\/(?:auth\/(?:csrf|session|login|logout|roditeljski-kutak(?:\/lozinka)?)|registracija\/email\/(?:posalji-kod|potvrdi-kod)|igraci(?:\/\d+\/(?:avatar|napredak|bodovi-igrica|rezultati-aktivnosti|pokusaji-igre))?|kategorije(?:\/\d+)?|igrice(?:\/\d+)?|nivoi(?:\/\d+\/aktivnosti)?|aktivnosti(?:\/\d+(?:\/(?:memorija|osmosmjerka|pitanje|razvrstavanje|spajanje)(?:\/provjera)?)?)?|tipovi-aktivnosti|sadrzaji(?:\/\d+)?|avatari(?:\?[^/]*)?|pokusaji-igre(?:\/[^/]+)*|pokusaji-aktivnosti(?:\/[^/]+)*))$/.exec(request.url);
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
