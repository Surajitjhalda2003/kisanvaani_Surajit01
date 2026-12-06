import { apiSuccess } from '@backend/services/api-response';

export async function GET() {
  return apiSuccess({
    environment: process.env.NODE_ENV,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    sttConfigured: Boolean(process.env.STT_PROVIDER_URL?.trim() && process.env.STT_API_KEY?.trim()),
    ttsConfigured: Boolean(process.env.TTS_PROVIDER_URL?.trim() && process.env.TTS_API_KEY?.trim()),
    databaseConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    vectorDatabaseConfigured: Boolean(process.env.PGVECTOR_URL?.trim()),
    mandiProviderConfigured: Boolean(process.env.MANDI_PROVIDER_URL?.trim()),
    weatherProviderConfigured: Boolean(process.env.WEATHER_PROVIDER_URL?.trim()),
    schemeProviderConfigured: Boolean(process.env.SCHEME_PROVIDER_URL?.trim()),
  });
}
