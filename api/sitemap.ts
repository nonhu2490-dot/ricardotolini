import { ApiRequest, ApiResponse } from './_lib/http.js';
import { Development, LandingPage, Property, readEntity } from './_lib/storage.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const host = String(req.headers.host || 'localhost:3000');
  const proto = String(req.headers['x-forwarded-proto'] || 'https');
  const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
    ? process.env.APP_URL.replace(/\/$/, '')
    : `${proto}://${host}`;

  const [props, devs, lps] = await Promise.all([
    readEntity<Property[]>('imoveis'),
    readEntity<Development[]>('empreendimentos'),
    readEntity<LandingPage[]>('landingpages'),
  ]);

  const urls: string[] = [`${baseUrl}/`, `${baseUrl}/privacidade`];

  for (const p of props) {
    if (p.status === 'publicado') urls.push(`${baseUrl}/imovel/${p.slug}`);
  }
  for (const d of devs) {
    if (d.status === 'publicado') urls.push(`${baseUrl}/empreendimento/${d.slug}`);
  }
  for (const l of lps) {
    if (l.status === 'publicado') urls.push(`${baseUrl}/oferta/${l.slug}`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u}</loc>
    <changefreq>weekly</changefreq>
  </url>`
  )
  .join('\n')}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(xml);
}
