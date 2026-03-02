import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/countdowns - Get all countdowns
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const syncGroupId = searchParams.get('syncGroupId');

    const countdowns = await db.countdown.findMany({
      where: syncGroupId ? { syncGroupId } : undefined,
      orderBy: { targetDate: 'asc' },
    });

    return NextResponse.json(countdowns);
  } catch (error) {
    console.error('Error fetching countdowns:', error);
    return NextResponse.json(
      { error: 'Failed to fetch countdowns' },
      { status: 500 }
    );
  }
}

// POST /api/countdowns - Create new countdown
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, targetDate, description, color, icon, syncGroupId, notify, soundId, loopSound, volume } = body;

    if (!title || !targetDate || !color) {
      return NextResponse.json(
        { error: 'Title, targetDate, and color are required' },
        { status: 400 }
      );
    }

    const countdown = await db.countdown.create({
      data: {
        title,
        targetDate: new Date(targetDate),
        description,
        color,
        icon,
        syncGroupId,
        notify: notify ?? true,
        soundId,
        loopSound: loopSound ?? false,
        volume: volume ?? 1.0,
      },
    });

    return NextResponse.json(countdown, { status: 201 });
  } catch (error) {
    console.error('Error creating countdown:', error);
    return NextResponse.json(
      { error: 'Failed to create countdown' },
      { status: 500 }
    );
  }
}
