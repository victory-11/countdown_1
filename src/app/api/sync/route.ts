import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Generate a random 6-character code
function generateSyncCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// POST /api/sync/create - Create a new sync group
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body.action;

    if (action === 'create') {
      // Generate unique code
      let code = generateSyncCode();
      let existingGroup = await db.syncGroup.findUnique({
        where: { code },
      });

      // Keep generating until we find a unique code
      while (existingGroup) {
        code = generateSyncCode();
        existingGroup = await db.syncGroup.findUnique({
          where: { code },
        });
      }

      const syncGroup = await db.syncGroup.create({
        data: { code },
      });

      return NextResponse.json(syncGroup, { status: 201 });
    }

    if (action === 'join') {
      const { code } = body;

      if (!code || code.length !== 6) {
        return NextResponse.json(
          { error: 'Invalid sync code' },
          { status: 400 }
        );
      }

      const syncGroup = await db.syncGroup.findUnique({
        where: { code: code.toUpperCase() },
      });

      if (!syncGroup) {
        return NextResponse.json(
          { error: 'Sync group not found' },
          { status: 404 }
        );
      }

      return NextResponse.json(syncGroup);
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error with sync group:', error);
    return NextResponse.json(
      { error: 'Failed to process sync request' },
      { status: 500 }
    );
  }
}
