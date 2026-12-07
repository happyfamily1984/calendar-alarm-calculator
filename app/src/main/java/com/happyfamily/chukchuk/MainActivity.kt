package com.happyfamily.chukchuk

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {
    lateinit var web: WebView
    private var pendingTab: String? = null

    private val notiPerm = registerForActivityResult(ActivityResultContracts.RequestPermission()) { checkPermissions() }
    private val ringListener: () -> Unit = { js("window.onRingChange && window.onRingChange()") }
    private var askedThisRun = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        val root = FrameLayout(this).apply {
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#A8D3FA"), Color.parseColor("#EEF4FD"), Color.parseColor("#EEF4FD")))
        }
        web = WebView(this).apply { setBackgroundColor(Color.TRANSPARENT) }
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, maxOf(b.bottom, ime.bottom))
            WindowInsetsCompat.CONSUMED
        }

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            textZoom = 100
            allowFileAccess = false
            mediaPlaybackRequiresUserGesture = true
        }
        web.overScrollMode = WebView.OVER_SCROLL_NEVER
        web.addJavascriptInterface(WebBridge(this), "Android")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == "appassets.androidplatform.net") return false
                try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: Exception) {}
                return true
            }
            override fun onPageFinished(view: WebView, url: String) {
                pendingTab?.let { js("window.__app && window.__app.showTab('$it')") }
                pendingTab = null
            }
        }
        pendingTab = intent?.getStringExtra("tab")
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { js("window.onBack && window.onBack()") }
        })

        AlarmService.ensureChannel(this)
        AlarmScheduler.rescheduleAll(this)
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notiPerm.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else checkPermissions()
        AlarmService.listeners += ringListener
    }

    override fun onDestroy() {
        AlarmService.listeners -= ringListener
        super.onDestroy()
    }

    /** 알람 창을 띄우는 데 필요한 권한 안내: 다른 앱 위에 표시 → 전체 화면 알림 */
    fun checkPermissions(force: Boolean = false) {
        if (askedThisRun && force) return
        if (!Settings.canDrawOverlays(this)) {
            val p = getSharedPreferences("app", MODE_PRIVATE)
            if (!force && p.getBoolean("overlay_asked", false)) { checkFullScreen(); return }
            p.edit().putBoolean("overlay_asked", true).apply()
            askedThisRun = true
            AlertDialog.Builder(this)
                .setTitle("알람 창 표시 허용")
                .setMessage("휴대폰을 사용하는 중에 알람이 울리면 화면에 작은 알람 창을 띄워 바로 끌 수 있게 합니다.\n\n다음 화면에서 '척척일상'의 '다른 앱 위에 표시'를 켜 주세요.")
                .setPositiveButton("허용하러 가기") { _, _ ->
                    try { startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))) } catch (_: Exception) {}
                }
                .setNegativeButton("나중에") { _, _ -> checkFullScreen() }
                .show()
        } else checkFullScreen()
    }

    private fun checkFullScreen() {
        if (Build.VERSION.SDK_INT < 34) return
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.canUseFullScreenIntent()) return
        val p = getSharedPreferences("app", MODE_PRIVATE)
        if (p.getBoolean("fsi_asked", false)) return
        p.edit().putBoolean("fsi_asked", true).apply()
        AlertDialog.Builder(this)
            .setTitle("알람 화면 표시 허용")
            .setMessage("잠금 화면에서도 알람 화면이 바로 뜨도록 '전체 화면 알림'을 허용해 주세요.")
            .setPositiveButton("설정으로 이동") { _, _ ->
                try {
                    startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$packageName")))
                } catch (_: Exception) {}
            }
            .setNegativeButton("나중에", null)
            .show()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra("tab")?.let { js("window.__app && window.__app.showTab('$it')") }
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        js("window.onAppResume && window.onAppResume()")
    }

    override fun onPause() {
        js("window.onAppPause && window.onAppPause()")
        web.onPause()
        super.onPause()
    }

    fun js(code: String) = runOnUiThread { web.evaluateJavascript(code, null) }
}

class WebBridge(private val act: MainActivity) {
    private val pool = Executors.newFixedThreadPool(3)

    @JavascriptInterface
    fun getAlarms(): String = AlarmStore.rawJson(act)

    @JavascriptInterface
    fun saveAlarms(json: String) {
        try {
            AlarmStore.saveRaw(act, json)
            AlarmScheduler.rescheduleAll(act)
            if (!Settings.canDrawOverlays(act)) act.runOnUiThread { act.checkPermissions(force = true) }
        } catch (_: Exception) {}
    }

    @JavascriptInterface
    fun httpGet(url: String, id: Int) {
        if (!url.startsWith("https://query1.finance.yahoo.com/") && !url.startsWith("https://query2.finance.yahoo.com/")) {
            act.js("window.__http($id,false,'blocked')"); return
        }
        pool.execute {
            var ok = false
            var body = ""
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                c.connectTimeout = 10000; c.readTimeout = 15000
                c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) AppleWebKit/537.36 Chrome Mobile Safari/537.36")
                c.setRequestProperty("Accept", "application/json")
                ok = c.responseCode in 200..299
                body = (if (ok) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
                c.disconnect()
            } catch (e: Exception) { body = e.message ?: "error" }
            act.js("window.__http($id,$ok,${JSONObject.quote(body)})")
        }
    }

    @JavascriptInterface
    fun getRinging(): String {
        val a = AlarmService.ringing ?: return ""
        return JSONObject().put("h", a.hour).put("m", a.minute).put("label", a.label)
            .put("snooze", a.snooze && AlarmService.ringingSnooze < AlarmService.MAX_SNOOZE).toString()
    }

    @JavascriptInterface
    fun stopRinging(snooze: Boolean) {
        act.startService(Intent(act, AlarmService::class.java).setAction(if (snooze) AlarmService.ACTION_SNOOZE else AlarmService.ACTION_DISMISS))
    }

    @JavascriptInterface
    fun exitApp() { act.runOnUiThread { act.finishAndRemoveTask() } }
}
