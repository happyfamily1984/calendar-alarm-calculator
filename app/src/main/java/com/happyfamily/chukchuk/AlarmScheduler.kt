package com.happyfamily.chukchuk

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object AlarmScheduler {
    const val EXTRA_ID = "alarm_id"
    const val EXTRA_SNOOZE = "snooze_count"
    private const val SNOOZE_OFFSET = 1_000_000

    private fun reqCode(id: Long) = (id % 900_000L).toInt()

    private fun firePi(ctx: Context, id: Long, snoozeCount: Int, snooze: Boolean): PendingIntent {
        val i = Intent(ctx, AlarmReceiver::class.java).apply {
            action = "com.happyfamily.chukchuk.ALARM"
            putExtra(EXTRA_ID, id); putExtra(EXTRA_SNOOZE, snoozeCount)
        }
        val code = reqCode(id) + if (snooze) SNOOZE_OFFSET else 0
        return PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun showPi(ctx: Context): PendingIntent =
        PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java).putExtra("tab", "alarm"),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    private fun set(ctx: Context, at: Long, pi: PendingIntent) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        am.setAlarmClock(AlarmManager.AlarmClockInfo(at, showPi(ctx)), pi)
    }

    /** 저장된 알람 전체를 다시 예약 */
    fun rescheduleAll(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        AlarmStore.scheduledIds(ctx).forEach { am.cancel(firePi(ctx, it.toLong(), 0, false)) }
        val ids = mutableSetOf<String>()
        val now = System.currentTimeMillis()
        AlarmStore.all(ctx).filter { it.on }.forEach { a ->
            a.nextFire(now)?.let { set(ctx, it, firePi(ctx, a.id, 0, false)); ids += a.id.toString() }
        }
        AlarmStore.setScheduledIds(ctx, ids)
    }

    fun scheduleSnooze(ctx: Context, id: Long, count: Int) {
        set(ctx, System.currentTimeMillis() + 5 * 60_000L, firePi(ctx, id, count, true))
    }

    fun cancelSnooze(ctx: Context, id: Long) {
        ctx.getSystemService(AlarmManager::class.java).cancel(firePi(ctx, id, 0, true))
    }
}
