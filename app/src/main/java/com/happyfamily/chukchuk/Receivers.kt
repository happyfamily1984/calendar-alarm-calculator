package com.happyfamily.chukchuk

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val id = intent.getLongExtra(AlarmScheduler.EXTRA_ID, -1L)
        val snoozeCount = intent.getIntExtra(AlarmScheduler.EXTRA_SNOOZE, 0)
        val alarm = AlarmStore.find(ctx, id) ?: return
        if (snoozeCount == 0) {
            if (!alarm.on) return
            if (!alarm.repeating) AlarmStore.turnOff(ctx, id)
            AlarmScheduler.rescheduleAll(ctx)
        }
        val svc = Intent(ctx, AlarmService::class.java).apply {
            putExtra(AlarmScheduler.EXTRA_ID, id); putExtra(AlarmScheduler.EXTRA_SNOOZE, snoozeCount)
        }
        ContextCompat.startForegroundService(ctx, svc)
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        AlarmScheduler.rescheduleAll(ctx)
    }
}
