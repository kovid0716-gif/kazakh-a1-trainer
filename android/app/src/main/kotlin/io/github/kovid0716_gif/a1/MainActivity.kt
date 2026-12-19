package io.github.kovid0716_gif.a1

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.SystemClock
import android.text.format.Formatter
import android.util.Log
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.ByteArrayInputStream
import java.io.File

// Reserved by Google for pages stored inside an app, requests to it never leave the phone
private const val HOST = "appassets.androidplatform.net"
private const val HOME = "https://$HOST/"
private const val CHECK_EVERY = 6 * 60 * 60 * 1000L

// The page is updated separately from the app, so the app uses only its window.KzPage (src/android.js)
private const val BROKEN = "document.readyState==='complete'&&!(window.KzPage&&KzPage.ready)"
private const val BACK = "window.KzPage?KzPage.back():'home'"

class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var bar: View
    private lateinit var barText: TextView
    private lateinit var barGo: Button
    private lateinit var barLater: Button
    private lateinit var pages: Pages
    private var newApp: Remote? = null
    private var checkedAt = 0L
    private var loading = false

    override fun onCreate(savedInstanceState: Bundle?) {
        val scrim = Color.argb(128, 0, 0, 0)
        enableEdgeToEdge(
            SystemBarStyle.light(Color.TRANSPARENT, scrim),
            SystemBarStyle.light(Color.TRANSPARENT, scrim),
        )
        super.onCreate(savedInstanceState)
        setContentView(R.layout.main)
        web = findViewById(R.id.web)
        bar = findViewById(R.id.bar)
        barText = findViewById(R.id.bar_text)
        barGo = findViewById(R.id.bar_go)
        barLater = findViewById(R.id.bar_later)
        pages = Pages(this)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.root)) { v, insets ->
            val i = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime(),
            )
            v.setPadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) {
            web.evaluateJavascript(BACK) {
                when {
                    it == "\"closed\"" -> Unit
                    it == "\"page\"" && web.canGoBack() -> web.goBack()
                    it == "\"page\"" -> web.evaluateJavascript("KzPage.home()", null)
                    else -> finish()
                }
            }
        }
        barLater.setOnClickListener { bar.visibility = View.GONE }

        setUpWeb()
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(HOME)
        Net.io.execute { removeOldApks() }
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        if (checkedAt == 0L || SystemClock.elapsedRealtime() - checkedAt > CHECK_EVERY) checkUpdates(manual = false)
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setUpWeb() {
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
        }
        web.addJavascriptInterface(Bridge(), "KzApp")
        if (BuildConfig.TEST) WebView.setWebContentsDebuggingEnabled(true)
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                if (request.url.host != HOST) return null
                val headers = mapOf("Cache-Control" to "no-store")
                return if (request.url.path == "/") WebResourceResponse("text/html", "utf-8", 200, "OK", headers, pages.open())
                else WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, ByteArrayInputStream(ByteArray(0)))
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == HOST) return false
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                } catch (e: ActivityNotFoundException) {
                    Log.w(TAG, "No app for ${request.url}", e)
                }
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                view.evaluateJavascript(BROKEN) {
                    when {
                        it != "true" -> Unit
                        pages.reject() -> {
                            Log.w(TAG, "The downloaded page does not work")
                            view.reload()
                        }
                        else -> alert(getString(R.string.old_webview))
                    }
                }
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton(R.string.yes) { _, _ -> result.confirm() }
                    .setNegativeButton(R.string.cancel) { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }
                    .show()
                return true
            }
        }
    }

    private fun alert(text: String) {
        if (!isFinishing) AlertDialog.Builder(this).setMessage(text).setPositiveButton(R.string.ok, null).show()
    }

    private fun toast(id: Int) = Toast.makeText(this, id, Toast.LENGTH_LONG).show()

    private fun ui(action: () -> Unit) = runOnUiThread { if (!isDestroyed) action() }

    /* ---------- updates from GitHub Releases ---------- */

    private fun checkUpdates(manual: Boolean) {
        checkedAt = SystemClock.elapsedRealtime()
        Net.io.execute {
            val found = runCatching {
                Net.latest().also { it.page?.takeIf(pages::needs)?.let { page -> Net.download(page, pages.file(page.version)) } }
            }
            ui {
                found.onSuccess {
                    newApp = it.app?.takeIf { app -> app.version > BuildConfig.VERSION_CODE }
                    if (!loading) showBar()
                    if (manual && bar.visibility != View.VISIBLE) toast(R.string.latest)
                }.onFailure {
                    Log.w(TAG, "Update check failed", it)
                    checkedAt = 0L // tries again when the app is next opened
                    if (manual) toast(R.string.check_failed)
                }
            }
        }
    }

    private fun showBar() {
        val app = newApp
        when {
            pages.newest > pages.version -> bar(getString(R.string.page_ready), R.string.page_open) {
                pages.showNewest()
                web.reload()
                showBar()
            }
            app != null && apk(app).exists() -> bar(getString(R.string.app_ready), R.string.app_install) { install(app) }
            app != null -> bar(getString(R.string.app_new, Formatter.formatShortFileSize(this, app.size)), R.string.app_get) { getApp(app) }
            else -> bar.visibility = View.GONE
        }
    }

    private fun bar(text: String, button: Int, action: () -> Unit) {
        barText.text = text
        barGo.setText(button)
        barGo.setOnClickListener { action() }
        barGo.visibility = View.VISIBLE
        barLater.visibility = View.VISIBLE
        bar.visibility = View.VISIBLE
    }

    private fun apk(app: Remote) = File(cacheDir, "apk/${app.version}.apk")

    private fun getApp(app: Remote) {
        loading = true
        barText.text = getString(R.string.app_loading, 0)
        barGo.visibility = View.GONE
        barLater.visibility = View.GONE
        Net.io.execute {
            var last = 0
            val got = runCatching {
                Net.download(app, apk(app)) { p ->
                    if (p != last) {
                        last = p
                        ui { barText.text = getString(R.string.app_loading, p) }
                    }
                }
            }
            ui {
                loading = false
                showBar()
                got.onSuccess { install(app) }.onFailure {
                    Log.w(TAG, "App download failed", it)
                    toast(R.string.download_failed)
                }
            }
        }
    }

    /** Android itself asks the user to allow the installation and checks that the signature is the same. */
    private fun install(app: Remote) {
        val uri = FileProvider.getUriForFile(this, "$packageName.files", apk(app))
        try {
            startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),
            )
        } catch (e: ActivityNotFoundException) {
            Log.w(TAG, "No installer", e)
            alert(getString(R.string.install_failed))
        }
    }

    private fun removeOldApks() {
        File(cacheDir, "apk").listFiles().orEmpty()
            .filter { (it.name.removeSuffix(".apk").toIntOrNull() ?: 0) <= BuildConfig.VERSION_CODE }
            .forEach { it.delete() }
    }

    /** What the page can ask from the app: window.KzApp */
    private inner class Bridge {
        @JavascriptInterface
        fun version(): String = "${BuildConfig.VERSION_NAME}, материалы ${pages.version}"

        @JavascriptInterface
        fun check() = ui { checkUpdates(manual = true) }
    }

    private companion object {
        const val TAG = "KazakhA1"
    }
}
