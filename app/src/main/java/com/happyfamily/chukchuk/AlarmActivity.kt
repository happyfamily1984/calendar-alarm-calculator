package com.happyfamily.chukchuk

import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AlarmActivity : ComponentActivity() {
    private val blue = Color.parseColor("#1E5EF2")
    private val navy = Color.parseColor("#101B3A")
    private val stopListener: () -> Unit = { runOnUiThread { if (AlarmService.ringing == null) finish() } }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
        @Suppress("DEPRECATION")
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)

        val a = AlarmService.ringing
        if (a == null) { finish(); return }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#A8D3FA"), Color.parseColor("#D6EAFD"), Color.parseColor("#EEF4FD")))
            setPadding(dp(24f).toInt(), dp(80f).toInt(), dp(24f).toInt(), dp(48f).toInt())
        }
        val img = ImageView(this).apply {
            setImageResource(R.drawable.alarm_clock)
            adjustViewBounds = true
        }
        root.addView(img, LinearLayout.LayoutParams(dp(190f).toInt(), dp(190f).toInt()))

        val ap = if (a.hour < 12) "오전" else "오후"
        val h12 = if (a.hour % 12 == 0) 12 else a.hour % 12
        root.addView(text("$ap $h12:${"%02d".format(a.minute)}", 58f, navy, true).apply { setPadding(0, dp(24f).toInt(), 0, 0) })
        root.addView(text(SimpleDateFormat("M월 d일 (E)", Locale.KOREAN).format(Date()), 18f, Color.parseColor("#6A7591"), false))
        root.addView(text(a.label.ifBlank { "알람이 울리고 있어요" }, 22f, blue, true).apply { setPadding(0, dp(18f).toInt(), 0, 0) })

        root.addView(android.view.View(this), LinearLayout.LayoutParams(1, 0, 1f))

        if (a.snooze && AlarmService.ringingSnooze < AlarmService.MAX_SNOOZE) {
            root.addView(button("5분 후 다시 울림", false) { send(AlarmService.ACTION_SNOOZE) })
        }
        root.addView(button("알람 해제", true) { send(AlarmService.ACTION_DISMISS) }.apply {
            (layoutParams as LinearLayout.LayoutParams).topMargin = dp(14f).toInt()
        })
        setContentView(root)

        AlarmService.listeners += stopListener
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { /* 버튼으로만 끌 수 있음 */ }
        })
    }

    private fun text(s: String, size: Float, color: Int, bold: Boolean) = TextView(this).apply {
        text = s; setTextColor(color); textSize = size; gravity = Gravity.CENTER
        if (bold) typeface = Typeface.DEFAULT_BOLD
    }

    private fun button(label: String, primary: Boolean, onClick: () -> Unit) = TextView(this).apply {
        text = label; textSize = 20f; typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
        setTextColor(if (primary) Color.WHITE else navy)
        background = GradientDrawable().apply {
            cornerRadius = dp(34f)
            if (primary) { colors = intArrayOf(Color.parseColor("#3C82FF"), blue); orientation = GradientDrawable.Orientation.TOP_BOTTOM }
            else setColor(Color.WHITE)
        }
        elevation = dp(4f)
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(68f).toInt())
        setOnClickListener { onClick() }
    }

    private fun send(action: String) {
        startService(Intent(this, AlarmService::class.java).setAction(action))
        finish()
    }

    override fun onDestroy() {
        AlarmService.listeners -= stopListener
        super.onDestroy()
    }
}
