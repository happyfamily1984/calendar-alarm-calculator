package com.happyfamily.chukchuk

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

data class Alarm(
    val id: Long,
    val hour: Int,
    val minute: Int,
    val days: BooleanArray, // 0=일 ~ 6=토
    val label: String,
    val on: Boolean,
    val sound: Boolean,
    val vibrate: Boolean,
    val snooze: Boolean,
) {
    val repeating: Boolean get() = days.any { it }

    /** from 이후 가장 가까운 울림 시각(ms) */
    fun nextFire(from: Long = System.currentTimeMillis()): Long? {
        val base = Calendar.getInstance().apply { timeInMillis = from }
        for (i in 0..7) {
            val c = (base.clone() as Calendar).apply {
                add(Calendar.DAY_OF_YEAR, i)
                set(Calendar.HOUR_OF_DAY, hour); set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            }
            if (c.timeInMillis <= from) continue
            if (!repeating || days[c.get(Calendar.DAY_OF_WEEK) - 1]) return c.timeInMillis
        }
        return null
    }

    companion object {
        fun from(o: JSONObject): Alarm {
            val d = o.optJSONArray("days")
            val days = BooleanArray(7) { i -> d != null && i < d.length() && (d.opt(i) == true || d.optInt(i, 0) == 1) }
            return Alarm(
                id = o.optLong("id"), hour = o.optInt("h"), minute = o.optInt("m"), days = days,
                label = o.optString("label", ""), on = o.optBoolean("on", true),
                sound = o.optBoolean("sound", true), vibrate = o.optBoolean("vib", true),
                snooze = o.optBoolean("snooze", true),
            )
        }
    }
}

object AlarmStore {
    private const val PREF = "alarms"
    private const val KEY = "list"

    private fun prefs(ctx: Context) =
        ctx.createDeviceProtectedStorageContext().getSharedPreferences(PREF, Context.MODE_PRIVATE)

    fun rawJson(ctx: Context): String = prefs(ctx).getString(KEY, "[]") ?: "[]"

    fun saveRaw(ctx: Context, json: String) {
        JSONArray(json) // 형식 검증
        prefs(ctx).edit().putString(KEY, json).apply()
    }

    fun all(ctx: Context): List<Alarm> {
        val arr = try { JSONArray(rawJson(ctx)) } catch (e: Exception) { JSONArray() }
        return (0 until arr.length()).mapNotNull { arr.optJSONObject(it)?.let(Alarm::from) }
    }

    fun find(ctx: Context, id: Long): Alarm? = all(ctx).firstOrNull { it.id == id }

    /** 1회 알람이 울린 뒤 꺼짐 처리 */
    fun turnOff(ctx: Context, id: Long) {
        val arr = try { JSONArray(rawJson(ctx)) } catch (e: Exception) { return }
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optLong("id") == id) o.put("on", false)
        }
        prefs(ctx).edit().putString(KEY, arr.toString()).apply()
    }

    fun scheduledIds(ctx: Context): Set<String> = prefs(ctx).getStringSet("scheduled", emptySet()) ?: emptySet()
    fun setScheduledIds(ctx: Context, ids: Set<String>) = prefs(ctx).edit().putStringSet("scheduled", ids).apply()
}
