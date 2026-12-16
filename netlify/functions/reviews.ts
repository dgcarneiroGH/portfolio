import type { Handler, HandlerResponse } from '@netlify/functions';

const MAX_NAME_LENGTH = 120;
const MAX_MESSAGE_LENGTH = 5000;

function isValidReview(data: Record<string, unknown>): boolean {
  const { fullName, email, message, rating } = data;
  return (
    typeof email === 'string' &&
    email.trim().length > 0 &&
    typeof message === 'string' &&
    message.trim().length > 0 &&
    message.length <= MAX_MESSAGE_LENGTH &&
    (fullName == null ||
      (typeof fullName === 'string' && fullName.length <= MAX_NAME_LENGTH)) &&
    typeof rating === 'number' &&
    Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5
  );
}

/**
 * Guarda la reseña en Sanity como borrador (se publica a mano desde el Studio).
 * Nunca lanza: cuando se llama, la reseña ya está en Notion y devolver un error
 * haría reintentar al usuario y la duplicaría. El email no se envía: los
 * datasets son públicos.
 */
async function saveDraftToSanity(data: {
  fullName?: string | null;
  message: string;
  rating: number;
}): Promise<void> {
  const token = process.env.SANITY_WRITE_TOKEN?.trim();
  const dataset = process.env.SANITY_DATASET?.trim();

  if (!token || !dataset) {
    console.error('Review not saved to Sanity: missing SANITY_WRITE_TOKEN or SANITY_DATASET');
    return;
  }

  try {
    const response = await fetch(
      `https://a5eryyb2.api.sanity.io/v2025-05-11/data/mutate/${dataset}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          mutations: [
            {
              create: {
                _id: `drafts.${crypto.randomUUID()}`,
                _type: 'review',
                name: data.fullName?.trim() || 'Anónimo',
                message: data.message.trim(),
                rating: data.rating,
                createdAt: new Date().toISOString()
              }
            }
          ]
        })
      }
    );

    if (!response.ok) {
      console.error('Sanity review draft failed:', response.status, await response.text());
    }
  } catch (error) {
    console.error('Sanity review draft failed:', error);
  }
}

const handler: Handler = async (event, context): Promise<HandlerResponse> => {
  const allowedOrigins = [
    'https://nomacoda.com',
    'http://localhost:4200',
    'http://localhost:4201',
    'http://localhost:4202',
    'http://localhost:8888'
  ];

  const origin = event.headers.origin;
  const allowedOrigin =
    origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

  const corsHeaders = {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        ...corsHeaders,
        'Access-Control-Max-Age': '86400' // Cache preflight for 1 day
      },
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  if (!origin || !allowedOrigins.includes(origin)) {
    return {
      statusCode: 403,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Forbidden: Invalid origin' })
    };
  }

  try {
    const portfolioToken = process.env.PORTFOLIO_TOKEN?.trim();
    const n8nWebhookUrl = process.env.N8N_REVIEWS_WEBHOOK_URL?.trim(); // Asegúrate de configurar esta variable de entorno en Netlify

    if (!portfolioToken || !n8nWebhookUrl) {
      return {
        statusCode: 500,
        headers: corsHeaders,
        body: JSON.stringify({ error: 'Server configuration error' })
      };
    }

    const data = JSON.parse(event.body || '{}');

    if (!data || typeof data !== 'object' || !isValidReview(data)) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ error: 'Missing or invalid fields' })
      };
    }

    const response = await fetch(n8nWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Portfolio-Token': portfolioToken,
        Origin: allowedOrigin
      },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      throw new Error(`N8N webhook failed: ${response.statusText}`);
    }

    const result = await response.json();

    await saveDraftToSanity(data);

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ success: true, data: result })
    };
  } catch (error) {
    console.error('Reviews function error:', error);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      })
    };
  }
};

export { handler };
