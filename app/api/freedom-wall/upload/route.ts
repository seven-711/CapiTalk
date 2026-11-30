import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: 'Image uploads are disabled to conserve Firebase Spark storage.',
    },
    { status: 410 }
  );
}
