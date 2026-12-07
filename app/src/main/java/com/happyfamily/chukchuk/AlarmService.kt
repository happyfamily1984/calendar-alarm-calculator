package com.happyfamily.chukchuk

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

class AlarmService : Service() {
    companion object {
        const val CHANNEL = "alarm_ring"
        const val NOTI_ID = 4242
        const val ACTION_DISMISS = "dismiss"
        const val ACTION_SNOOZE = "snooze"
        const val MAX_SNOOZE = 3
        private const val AUTO_STOP_MS = 10 * 60_000L

        /** 현재 울리는 알람 (AlarmActivity 표시용) */
        var ringing: Alarm? = null; private set
        var ringingSnooze: Int = 0; private set
        val listeners = mutableSetOf<() -> Unit>()

        fun ensureChannel(ctx: Context) {
            val nm = ctx.getSystemService(NotificationManager::class.java)
            if (nm.getNotificationChannel(CHANNEL) == null) {
                nm.createNotificationChannel(NotificationChannel(CHANNEL, "알람", NotificationManager.IMPORTANCE_HIGH).apply {
                    description = "알람이 울릴 때 표시됩니다"
                    setSound(null, null)
                    enableVibration(false)
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                })
            }
        }
    }

    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null
    private var wake: PowerManager.WakeLock? = null
    private val handler = Handler(Looper.getMainLooper())
    private var popup: AlarmPopup? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_DISMISS -> { finishRinging(snooze = false); return START_NOT_STICKY }
            ACTION_SNOOZE -> { finishRinging(snooze = true); return START_NOT_STICKY }
        }
        val id = intent?.getLongExtra(AlarmScheduler.EXTRA_ID, -1L) ?: -1L
        val alarm = AlarmStore.find(this, id)
        if (alarm == null) { stopSelf(); return START_NOT_STICKY }
        stopFeedback()
        ringing = alarm
        ringingSnooze = intent?.getIntExtra(AlarmScheduler.EXTRA_SNOOZE, 0) ?: 0

        ensureChannel(this)
        val noti = buildNotification(alarm)
        ServiceCompat.startForeground(this, NOTI_ID, noti,
            if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0)

        wake = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "chukchuk:alarm").apply { acquire(AUTO_STOP_MS + 5000) }

        if (alarm.sound) startSound()
        if (alarm.vibrate) startVibrate()
        showOnScreen(alarm)
        listeners.toList().forEach { it() }

        handler.removeCallbacksAndMessages(null)
        handler.postDelayed({ finishRinging(snooze = true) }, AUTO_STOP_MS)
        return START_NOT_STICKY
    }

    /** 잠금/화면 꺼짐 → 전체 알람 화면, 사용 중 → 작은 알람 창 */
    private fun showOnScreen(a: Alarm) {
        val km = getSystemService(android.app.KeyguardManager::class.java)
        val pm = getSystemService(PowerManager::class.java)
        val inUse = pm.isInteractive && !km.isKeyguardLocked
        if (inUse) {
            val p = popup ?: AlarmPopup(this).also { popup = it }
            val shown = p.show(a, a.snooze && ringingSnooze < MAX_SNOOZE,
                onSnooze = { finishRinging(snooze = true) }, onDismiss = { finishRinging(snooze = false) })
            if (shown) return
        }
        try { startActivity(Intent(this, AlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
    }

    private fun buildNotification(a: Alarm): Notification {
        val full = PendingIntent.getActivity(this, 1, Intent(this, AlarmActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val dismiss = PendingIntent.getService(this, 2, Intent(this, AlarmService::class.java).setAction(ACTION_DISMISS),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val snooze = PendingIntent.getService(this, 3, Intent(this, AlarmService::class.java).setAction(ACTION_SNOOZE),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val ap = if (a.hour < 12) "오전" else "오후"
        val h12 = if (a.hour % 12 == 0) 12 else a.hour % 12
        val b = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_alarm)
            .setContentTitle("$ap $h12:${"%02d".format(a.minute)} 알람")
            .setContentText(a.label.ifBlank { "척척일상 알람" })
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setFullScreenIntent(full, true)
            .setContentIntent(full)
            .setDeleteIntent(dismiss)
            .addAction(0, "알람 끄기", dismiss)
        if (a.snooze && ringingSnooze < MAX_SNOOZE) b.addAction(0, "다시 울림 (5분)", snooze)
        return b.build()
    }

    private fun startSound() {
        val uri = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        try {
            player = MediaPlayer().apply {
                setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                setDataSource(this@AlarmService, uri)
                isLooping = true
                prepare(); start()
            }
        } catch (_: Exception) { player = null }
    }

    private fun startVibrate() {
        vibrator = if (Build.VERSION.SDK_INT >= 31) getSystemService(VibratorManager::class.java).defaultVibrator
        else @Suppress("DEPRECATION") getSystemService(Vibrator::class.java)
        val effect = VibrationEffect.createWaveform(longArrayOf(0, 800, 600), 0)
        if (Build.VERSION.SDK_INT >= 33) {
            vibrator?.vibrate(effect, android.os.VibrationAttributes.createForUsage(android.os.VibrationAttributes.USAGE_ALARM))
        } else {
            @Suppress("DEPRECATION")
            vibrator?.vibrate(effect, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
        }
    }

    private fun stopFeedback() {
        try { player?.stop() } catch (_: Exception) {}
        player?.release(); player = null
        vibrator?.cancel(); vibrator = null
    }

    private fun finishRinging(snooze: Boolean) {
        val a = ringing
        if (a != null) {
            if (snooze && a.snooze && ringingSnooze < MAX_SNOOZE) AlarmScheduler.scheduleSnooze(this, a.id, ringingSnooze + 1)
            else AlarmScheduler.cancelSnooze(this, a.id)
        }
        ringing = null
        popup?.hide()
        handler.removeCallbacksAndMessages(null)
        stopFeedback()
        wake?.let { if (it.isHeld) it.release() }; wake = null
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        stopSelf()
        listeners.toList().forEach { it() }
    }

    override fun onDestroy() {
        popup?.hide()
        stopFeedback()
        wake?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }
}
