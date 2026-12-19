package kz.qazaqtili.a1

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** A file of the latest GitHub release. */
class Remote(val version: Int, val url: String, val sha256: String, val size: Long) {
    constructor(json: JSONObject) : this(
        json.getInt("version"), json.getString("url"), json.getString("sha256"), json.getLong("size"),
    )
}

/** update.json of the latest release: the trainer page and the app itself. */
class Latest(val page: Remote, val app: Remote)

object Net {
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

    fun latest(): Latest {
        val json = JSONObject(open(BuildConfig.UPDATES).inputStream.use { it.readBytes().decodeToString() })
        return Latest(Remote(json.getJSONObject("page")), Remote(json.getJSONObject("app")))
    }

    /** Saves the file under its final name only when the size and checksum match the release. */
    fun download(from: Remote, to: File, progress: (Int) -> Unit = {}) {
        if (to.exists()) return
        to.parentFile?.mkdirs()
        val part = File(to.path + ".part")
        val hash = MessageDigest.getInstance("SHA-256")
        var done = 0L
        try {
            open(from.url).inputStream.use { input ->
                part.outputStream().use { output ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(buffer)
                        if (n < 0) break
                        done += n
                        if (done > from.size) throw IOException("The file is larger than announced")
                        hash.update(buffer, 0, n)
                        output.write(buffer, 0, n)
                        progress((done * 100 / from.size).toInt())
                    }
                }
            }
            val sum = hash.digest().joinToString("") { "%02x".format(it) }
            if (done != from.size || sum != from.sha256) throw IOException("The checksum does not match")
            if (!part.renameTo(to)) throw IOException("Cannot save ${to.name}")
        } finally {
            part.delete()
        }
    }
}

/** The trainer page: the copy inside the APK or a newer one downloaded later. */
class Pages(private val context: Context) {
    private val dir = File(context.filesDir, "page")

    private fun saved(): Pair<Int, File>? = dir.listFiles().orEmpty()
        .mapNotNull { file -> file.name.removeSuffix(".html").toIntOrNull()?.let { it to file } }
        .filter { it.first > BuildConfig.PAGE }
        .maxByOrNull { it.first }

    @Volatile
    private var shown = saved()

    init {
        clean()
    }

    /** The version on screen. */
    val version: Int get() = shown?.first ?: BuildConfig.PAGE

    /** The newest version on the phone, it may be waiting to be shown. */
    val newest: Int get() = saved()?.first ?: BuildConfig.PAGE

    fun file(version: Int) = File(dir, "$version.html")

    fun showNewest() {
        shown = saved()
        clean()
    }

    fun open(): InputStream = try {
        shown?.second?.inputStream()
    } catch (e: IOException) {
        null
    } ?: context.assets.open("index.html")

    private fun clean() {
        dir.listFiles().orEmpty().filter { it != shown?.second }.forEach { it.delete() }
    }
}
