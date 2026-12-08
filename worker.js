import { getAssetFromKV } from '@cloudflare/kv-asset-handler';

const ALLOWED_ORIGINS = [
  'https://artistic-holistic.john25kelly.workers.dev',
  'http://localhost:3000',
];

function getCorsHeaders(origin) {
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function jsonResponse(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const corsHeaders = getCorsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/api/contact') {
      try {
        const { firstName, lastName, email, subject, message } = await request.json();
        const trimmedFirstName = (firstName || '').trim();
        const trimmedLastName = (lastName || '').trim();
        const trimmedEmail = (email || '').trim();
        const trimmedSubject = (subject || '').trim();
        const trimmedMessage = (message || '').trim();

        if (!trimmedFirstName || !trimmedLastName || !trimmedEmail || !trimmedSubject || !trimmedMessage) {
          return jsonResponse({ error: 'Missing required fields.' }, 400, corsHeaders);
        }

        await env.EMAIL.send({
          from: {
            name: 'Artistic Holistic',
            email: 'noreply@artisticholistic.com',
          },
          to: 'pmccormickart@gmail.com',
          subject: `New message from website (${trimmedSubject})`,
          text:
            `Name: ${trimmedFirstName} ${trimmedLastName}\n` +
            `Email: ${trimmedEmail}\n` +
            `Subject: ${trimmedSubject}\n\n` +
            `${trimmedMessage}`,
          html:
            `<p><strong>Name:</strong> ${trimmedFirstName} ${trimmedLastName}</p>` +
            `<p><strong>Email:</strong> ${trimmedEmail}</p>` +
            `<p><strong>Subject:</strong> ${trimmedSubject}</p>` +
            `<p><strong>Message:</strong></p><p>${trimmedMessage.replace(/\n/g, '<br />')}</p>`,
        });

        return jsonResponse({ success: true }, 200, corsHeaders);
      } catch (error) {
        return jsonResponse({ error: `Failed to send email: ${error.message}` }, 500, corsHeaders);
      }
    }

    try {
      return await getAssetFromKV(
        { request, waitUntil: () => {} },
        { ASSET_NAMESPACE: env.__STATIC_CONTENT, ASSET_MANIFEST: __STATIC_CONTENT_MANIFEST }
      );
    } catch (error) {
      // Fallback to SPA entry for route refreshes like /contact
      if (request.method === 'GET') {
        const indexRequest = new Request(new URL('/index.html', request.url).toString(), request);
        return getAssetFromKV(
          { request: indexRequest, waitUntil: () => {} },
          { ASSET_NAMESPACE: env.__STATIC_CONTENT, ASSET_MANIFEST: __STATIC_CONTENT_MANIFEST }
        );
      }

      return jsonResponse({ error: `Asset fetch failed: ${error.message}` }, 500, corsHeaders);
    }
  },
};
