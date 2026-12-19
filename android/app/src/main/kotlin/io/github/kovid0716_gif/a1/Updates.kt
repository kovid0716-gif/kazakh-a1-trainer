package io.github.kovid0716_gif.a1

import android.content.Context
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/** A file of the latest GitHub release. */
class Remote(json: JSONObject) {
    val version = json.getInt("version")
    val url: String = json.getString("url")
    val sha256: String = json.getString("sha256")
    val size = json.getLong("size")
}

/** update.json of the latest release: the trainer page and the app itself, null when they do not suit this phone. */
class Latest(json: JSONObject) {
    val page: Remote? = json.getJSONObject("page")
        .takeIf { it.optInt("minApp") <= BuildConfig.VERSION_CODE }?.let(::Remote)
    val app: Remote? = json.getJSONObject("app")
        .takeIf { it.optInt("minSdk") <= Build.VERSION.SDK_INT }?.let(::Remote)
}

object Net {
    /** One thread for the whole app: a reopened screen must not write a file that is still being downloaded. */
    val io: ExecutorService = Executors.newSingleThreadExecutor()

    private fun open(url: String): HttpURLConnection {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000
        c.readTimeout = 30_000
        c.useCaches = false
        c.setRequestProperty("User-Agent", "kazakh-a1-trainer")
        if (c.responseCode != HttpURLConnection.HTTP_OK) {
            c.disconnect()
            throw IOException("HTTP ${c.responseCode}")
        }
        return c
    }

    fun latest() = Latest(JSONObject(open(BuildConfig.UPDATES).inputStream.use { it.readBytes().decodeToString() }))

    /** Saves the file under its final name only when the saved bytes match the release. Runs on [io]. */
    fun download(from: Remote, to: File, progress: (Int) -> Unit = {}) {
        if (to.exists()) return
        to.parentFile?.mkdirs()
        val part = File(to.path + ".part")
        try {
            open(from.url).inputStream.use { input ->
                part.outputStream().use { output ->
                    val buffer = ByteArray(64 * 1024)
                    var done = 0L
                    while (true) {
                        val n = input.read(buffer)
                        if (n < 0) break
                        done += n
                        if (done > from.size) throw IOException("The file is larger than announced")
                        output.write(buffer, 0, n)
                        progress((done * 100 / from.size).toInt())
                    }
                    output.fd.sync()
                }
            }
            if (part.length() != from.size || sha256(part) != from.sha256) throw IOException("The checksum does not match")
            if (!part.renameTo(to)) throw IOException("Cannot save ${to.name}")
        } finally {
            part.delete()
        }
    }

    private fun sha256(file: File): String {
        val hash = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val n = input.read(buffer)
                if (n < 0) break
                hash.update(buffer, 0, n)
            }
        }
        return hash.digest().joinToString("") { "%02x".format(it) }
    }
}

/** The trainer page: the copy inside the APK or a newer one downloaded later. */
class Pages(private val context: Context) {
    private val dir = File(context.filesDir, "page")
    private val prefs = context.getSharedPreferences("pages", Context.MODE_PRIVATE)

    private fun numbered() = dir.listFiles().orEmpty()
        .mapNotNull { file -> file.name.removeSuffix(".html").toIntOrNull()?.let { it to file } }

    private fun saved(): Pair<Int, File>? = numbered().filter { it.first > BuildConfig.PAGE }.maxByOrNull { it.first }

    @Volatile
    private var shown = saved()

    init {
        clean()
    }

    /** The version on screen. */
    val version: Int get() = shown?.first ?: BuildConfig.PAGE

    /** The newest version on the phone, it may be waiting to be shown. */
    val newest: Int get() = saved()?.first ?: BuildConfig.PAGE

    fun needs(page: Remote) = page.version > newest && page.version > prefs.getInt(REJECTED, 0)

    fun file(version: Int) = File(dir, "$version.html")

    fun showNewest() {
        shown = saved()
        clean()
    }

    /** The downloaded page does not work on this phone: goes back to the one inside the APK. False if it is already in use. */
    fun reject(): Boolean {
        val (number, file) = shown ?: return false
        prefs.edit().putInt(REJECTED, number).apply()
        file.delete()
        shown = null
        return true
    }

    fun open(): InputStream = try {
        shown?.second?.inputStream()
    } catch (e: IOException) {
        null
    } ?: context.assets.open("index.html")

    private fun clean() {
        numbered().filter { it.first < version || it.first <= BuildConfig.PAGE }.forEach { it.second.delete() }
    }

    private companion object {
        const val REJECTED = "rejected"
    }
}
