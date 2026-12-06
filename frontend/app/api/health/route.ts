import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'kisanvaani-app',
    referenceDate: process.env.KISANVAANI_REFERENCE_DATE || '2026-12-01',
  });
}
