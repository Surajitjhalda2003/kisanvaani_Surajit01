import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    environment: process.env.NODE_ENV,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    sttConfigured: Boolean(process.env.STT_PROVIDER_URL?.trim() && process.env.STT_API_KEY?.trim()),
    ttsConfigured: Boolean(process.env.TTS_PROVIDER_URL?.trim() && process.env.TTS_API_KEY?.trim()),
    databaseConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    vectorDatabaseConfigured: Boolean(process.env.PGVECTOR_URL?.trim()),
  });
}
