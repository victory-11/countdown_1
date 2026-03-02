import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/countdowns/[id] - Get single countdown
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const countdown = await db.countdown.findUnique({
      where: { id },
    });

    if (!countdown) {
      return NextResponse.json(
        { error: 'Countdown not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(countdown);
  } catch (error) {
    console.error('Error fetching countdown:', error);
    return NextResponse.json(
      { error: 'Failed to fetch countdown' },
      { status: 500 }
    );
  }
}

// PUT /api/countdowns/[id] - Update countdown
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, targetDate, description, color, icon, syncGroupId, notify, completed, soundId, loopSound, volume } = body;

    const existingCountdown = await db.countdown.findUnique({
      where: { id },
    });

    if (!existingCountdown) {
      return NextResponse.json(
        { error: 'Countdown not found' },
        { status: 404 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (title !== undefined) updateData.title = title;
    if (targetDate !== undefined) updateData.targetDate = new Date(targetDate);
    if (description !== undefined) updateData.description = description;
    if (color !== undefined) updateData.color = color;
    if (icon !== undefined) updateData.icon = icon;
    if (syncGroupId !== undefined) updateData.syncGroupId = syncGroupId;
    if (notify !== undefined) updateData.notify = notify;
    if (completed !== undefined) updateData.completed = completed;
    if (soundId !== undefined) updateData.soundId = soundId;
    if (loopSound !== undefined) updateData.loopSound = loopSound;
    if (volume !== undefined) updateData.volume = volume;

    const countdown = await db.countdown.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(countdown);
  } catch (error) {
    console.error('Error updating countdown:', error);
    return NextResponse.json(
      { error: 'Failed to update countdown' },
      { status: 500 }
    );
  }
}

// DELETE /api/countdowns/[id] - Delete countdown
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const existingCountdown = await db.countdown.findUnique({
      where: { id },
    });

    if (!existingCountdown) {
      return NextResponse.json(
        { error: 'Countdown not found' },
        { status: 404 }
      );
    }

    await db.countdown.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting countdown:', error);
    return NextResponse.json(
      { error: 'Failed to delete countdown' },
      { status: 500 }
    );
  }
}
