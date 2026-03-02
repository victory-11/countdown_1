import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/sync/[code] - Get all countdowns in a sync group
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;

    const syncGroup = await db.syncGroup.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        countdowns: {
          orderBy: { targetDate: 'asc' },
        },
      },
    });

    if (!syncGroup) {
      return NextResponse.json(
        { error: 'Sync group not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      syncGroup: {
        id: syncGroup.id,
        code: syncGroup.code,
        createdAt: syncGroup.createdAt,
        updatedAt: syncGroup.updatedAt,
      },
      countdowns: syncGroup.countdowns,
    });
  } catch (error) {
    console.error('Error fetching sync group:', error);
    return NextResponse.json(
      { error: 'Failed to fetch sync group' },
      { status: 500 }
    );
  }
}
