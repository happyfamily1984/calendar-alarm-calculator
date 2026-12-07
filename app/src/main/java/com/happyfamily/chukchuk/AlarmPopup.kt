package com.happyfamily.chukchuk

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs

/** 화면이 켜져 있을 때 다른 앱 위에 띄우는 작은 알람 창 */
class AlarmPopup(private val ctx: Context) {
    private val wm = ctx.getSystemService(WindowManager::class.java)
    private var view: View? = null
    private val blue = Color.parseColor("#1E5EF2")
    private val navy = Color.parseColor("#101B3A")

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.resources.displayMetrics)

    val showing get() = view != null

    @SuppressLint("ClickableViewAccessibility")
    fun show(a: Alarm, canSnooze: Boolean, onSnooze: () -> Unit, onDismiss: () -> Unit): Boolean {
        if (!Settings.canDrawOverlays(ctx)) return false
        hide()
        val ap = if (a.hour < 12) "오전" else "오후"
        val h12 = if (a.hour % 12 == 0) 12 else a.hour % 12

        val card = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18f).toInt(), dp(16f).toInt(), dp(18f).toInt(), dp(16f).toInt())
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#E3F0FE"), Color.WHITE)).apply { cornerRadius = dp(28f) }
            elevation = dp(14f)
        }
        val top = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        top.addView(ImageView(ctx).apply { setImageResource(R.drawable.alarm_clock); adjustViewBounds = true },
            LinearLayout.LayoutParams(dp(56f).toInt(), dp(56f).toInt()))
        val texts = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(14f).toInt(), 0, 0, 0) }
        texts.addView(TextView(ctx).apply {
            text = "$ap $h12:${"%02d".format(a.minute)}"; textSize = 30f; setTextColor(navy); typeface = Typeface.DEFAULT_BOLD
        })
        texts.addView(TextView(ctx).apply {
            text = a.label.ifBlank { "알람이 울리고 있어요" }; textSize = 15f; setTextColor(blue); typeface = Typeface.DEFAULT_BOLD
            maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END
        })
        top.addView(texts, LinearLayout.LayoutParams(0, -2, 1f))
        card.addView(top)

        val btns = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; setPadding(0, dp(14f).toInt(), 0, 0) }
        if (canSnooze) {
            btns.addView(button("5분 뒤 다시", false, onSnooze), LinearLayout.LayoutParams(0, dp(54f).toInt(), 1f).apply { marginEnd = dp(10f).toInt() })
        }
        btns.addView(button("알람 끄기", true, onDismiss), LinearLayout.LayoutParams(0, dp(54f).toInt(), if (canSnooze) 1.3f else 1f))
        card.addView(btns)
        card.addView(TextView(ctx).apply {
            text = "옆으로 밀어도 알람이 꺼집니다"; textSize = 12f; setTextColor(Color.parseColor("#8A94AA")); gravity = Gravity.CENTER
            setPadding(0, dp(8f).toInt(), 0, 0)
        })

        // 좌우로 밀어서 끄기
        var downX = 0f
        card.setOnTouchListener { v, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { downX = e.rawX; true }
                MotionEvent.ACTION_MOVE -> { v.translationX = e.rawX - downX; v.alpha = 1f - minOf(0.7f, abs(v.translationX) / v.width); true }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (abs(v.translationX) > v.width * 0.35f) onDismiss()
                    else v.animate().translationX(0f).alpha(1f).setDuration(150).start()
                    true
                }
                else -> false
            }
        }

        val wrap = LinearLayout(ctx).apply {
            setPadding(dp(12f).toInt(), 0, dp(12f).toInt(), dp(16f).toInt())
            addView(card, LinearLayout.LayoutParams(-1, -2))
        }
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply { gravity = Gravity.TOP; y = dp(36f).toInt() }
        return try { wm.addView(wrap, lp); view = wrap; true } catch (_: Exception) { false }
    }

    private fun button(label: String, primary: Boolean, onClick: () -> Unit) = TextView(ctx).apply {
        text = label; textSize = 17f; typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
        setTextColor(if (primary) Color.WHITE else navy)
        background = GradientDrawable().apply {
            cornerRadius = dp(27f)
            if (primary) { colors = intArrayOf(Color.parseColor("#3C82FF"), blue); orientation = GradientDrawable.Orientation.TOP_BOTTOM }
            else { setColor(Color.WHITE); setStroke(dp(1.5f).toInt(), Color.parseColor("#D5DEEE")) }
        }
        setOnClickListener { onClick() }
    }

    fun hide() {
        view?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        view = null
    }
}
