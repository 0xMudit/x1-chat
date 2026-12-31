package com.x1chat.mobile

import android.app.*
import android.content.*
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.*
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import java.io.File

class YuriPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(YuriModule(reactContext), ActionsModule(reactContext), BetaModule(reactContext))
    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class YuriModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "X1Yuri"

    private var voiceTicket = 0
    @ReactMethod fun startVoice(p: Promise) {
        UiThreadUtil.runOnUiThread {
            startWhenFocused(p, ++voiceTicket, SystemClock.elapsedRealtime() + 3000)
        }
    }
    private fun startWhenFocused(p: Promise, ticket: Int, deadline: Long) {
        UiThreadUtil.runOnUiThread {
            try {
                check(ticket == voiceTicket)
                if (context.currentActivity?.hasWindowFocus() != true &&
                    context.lifecycleState == com.facebook.react.common.LifecycleState.RESUMED &&
                    SystemClock.elapsedRealtime() < deadline) {
                    Handler(Looper.getMainLooper()).postDelayed({ startWhenFocused(p, ticket, deadline) }, 120)
                    return@runOnUiThread
                }
                check(Build.VERSION.SDK_INT >= 31 && context.currentActivity?.hasWindowFocus() == true)
                check(context.getSystemService(NotificationManager::class.java).areNotificationsEnabled())
                YuriService.changed = { active -> context.emitDeviceEvent("YuriService", active) }
                context.startForegroundService(Intent(context, YuriService::class.java))
                p.resolve(null)
            } catch (_: Exception) {
                p.reject("E_VOICE", "Keep X1 open and enable notifications to start a voice session.")
            }
        }
    }

    @ReactMethod fun endVoice() {
        UiThreadUtil.runOnUiThread {
            voiceTicket++
            context.stopService(Intent(context, YuriService::class.java))
        }
    }

    @ReactMethod fun scheduleVoice(ticket: Double, delay: Double) {
        Handler(Looper.getMainLooper()).postDelayed({
            if (YuriService.running && context.hasActiveReactInstance())
                context.emitDeviceEvent("YuriResume", ticket)
        }, delay.toLong().coerceIn(150L, 2000L))
    }

    @ReactMethod fun verifyModel(uri: String, expected: String, p: Promise) {
        Thread {
            try {
                val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
                require(file.parentFile == File(context.filesDir, "models").canonicalFile)
                require(expected.matches(Regex("[0-9a-f]{64}")))
                val digest = java.security.MessageDigest.getInstance("SHA-256")
                val chunk = ByteArray(256 * 1024)
                file.inputStream().use { stream ->
                    while (true) {
                        val length = stream.read(chunk)
                        if (length == -1) break
                        digest.update(chunk, 0, length)
                    }
                }
                val actual = digest.digest().joinToString("") { "%02x".format(it.toInt() and 255) }
                p.resolve(actual == expected)
            } catch (_: Exception) {
                p.reject("E_HASH", "Could not read the local model. Check storage and retry.")
            }
        }.start()
    }
    override fun invalidate() {
        endVoice()
        YuriService.changed = null
        super.invalidate()
    }

    @ReactMethod fun browse(url: String, steps: String, p: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                val host = context.currentActivity ?: error("No activity")
                check(!host.isFinishing && !host.isDestroyed)
                Reader(host, p).open(url, steps)
            } catch (_: Exception) { p.reject("E_BROWSER", "Unable to open that page.") }
        }
    }

    @ReactMethod fun launch(name: String, url: String, p: Promise) {
        val manager = context.packageManager
        try {
            val intent = if (url.isNotEmpty()) {
                require(Reader.safe(url))
                val packages = mapOf("chrome" to "com.android.chrome", "brave" to "com.brave.browser",
                    "firefox" to "org.mozilla.firefox")
                Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    if (name != "default") setPackage(packages.getValue(name))
                }
            } else {
                val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
                val app = manager.queryIntentActivities(launcher, 0)
                    .filter { it.loadLabel(manager).toString().trim().equals(name, ignoreCase = true) }
                    .distinctBy { it.activityInfo.packageName }.single()
                manager.getLaunchIntentForPackage(app.activityInfo.packageName) ?: error("No launcher")
            }
            val host = context.currentActivity ?: error("Not active")
            host.startActivity(intent)
            p.resolve(null)
        } catch (_: Exception) { p.reject("E_OPEN", "Could not open that app. Check the installed name.") }
    }

    // Keep credentials on the chosen origin. Some Android fetch implementations
    // follow redirects even when the caller requests redirect: 'error'.
    @ReactMethod fun rpc(url: String, body: String, session: String, token: String, p: Promise) {
        Thread {
            try {
                require(Reader.safe(url))
                val connection = java.net.URL(url).openConnection() as javax.net.ssl.HttpsURLConnection
                try {
                    connection.instanceFollowRedirects = false
                    connection.connectTimeout = 15000
                    connection.readTimeout = 30000
                    connection.requestMethod = "POST"
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type","application/json")
                    connection.setRequestProperty("Accept","application/json, text/event-stream")
                    if (session.isNotEmpty()) connection.setRequestProperty("Mcp-Session-Id",session)
                    if (token.isNotEmpty()) connection.setRequestProperty("Authorization","Bearer " + token)
                    val request = org.json.JSONObject(body)
                    if (request.optString("method") != "initialize")
                        connection.setRequestProperty("MCP-Protocol-Version","2025-06-18")
                    connection.outputStream.use { it.write(body.toByteArray()) }
                    val status = connection.responseCode
                    if (status !in 200..299) {
                        p.reject("E_HTTP","Plugin returned HTTP $status. Check the URL and access token.")
                        return@Thread
                    }
                    val answer = StringBuilder()
                    if (request.has("id")) {
                        val events = connection.contentType?.contains("text/event-stream") == true
                        connection.inputStream.bufferedReader().use { reader ->
                            val buffer = CharArray(4096)
                            val until = SystemClock.elapsedRealtime() + 30000
                            while (true) {
                                val count = reader.read(buffer)
                                if (count == -1) break
                                answer.append(buffer,0,count)
                                require(answer.length <= 1000000 && SystemClock.elapsedRealtime() < until)
                                if (events && answer.lineSequence().any { line ->
                                    line.startsWith("data:") && runCatching {
                                        org.json.JSONObject(line.drop(5)).optInt("id") == request.getInt("id")
                                    }.getOrDefault(false)
                                }) break
                            }
                        }
                    }
                    p.resolve(Arguments.createMap().apply {
                        putString("session",connection.getHeaderField("Mcp-Session-Id") ?: "")
                        putString("type",connection.contentType ?: "")
                        putString("body",answer.toString())
                    })
                } finally { connection.disconnect() }
            } catch (_: Exception) { p.reject("E_RPC","Unable to read the plugin response.") }
        }.start()
    }

    @ReactMethod fun pdf(uri: String, p: Promise) {
        Thread {
            try {
                val file = File(requireNotNull(Uri.parse(uri).path)).canonicalFile
                require(file.path.startsWith(context.cacheDir.canonicalPath + File.separator))
                require(file.length() in 1L..12582912L)
                PDFBoxResourceLoader.init(context.applicationContext)
                PDDocument.load(file).use { doc ->
                    require(!doc.isEncrypted && doc.currentAccessPermission.canExtractContent())
                    val out = StringBuilder()
                    val stripper = PDFTextStripper()
                    for (i in 1..minOf(30, doc.numberOfPages)) {
                        stripper.startPage = i
                        stripper.endPage = i
                        out.append(stripper.getText(doc)).append("\n")
                        if (out.length > 150000) break
                    }
                    require(out.isNotBlank())
                    p.resolve(out.toString().take(150000))
                }
            } catch (_: Exception) {
                p.reject("E_PDF", "Choose a readable text PDF under 12 MB. Scans and locked PDFs cannot be read.")
            }
        }.start()
    }
}

class YuriService : Service() {
    companion object {
        @Volatile var changed: ((Boolean) -> Unit)? = null
        @Volatile var running = false
    }
    private val handler = Handler(Looper.getMainLooper())
    private val lockListener = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) { stopSelf() }
    }
    override fun onBind(intent: Intent?) = null
    override fun onCreate() {
        super.onCreate()
        registerReceiver(lockListener, IntentFilter(Intent.ACTION_SCREEN_OFF))
    }
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "STOP" || Build.VERSION.SDK_INT < 31) {
            stopSelf()
            return START_NOT_STICKY
        }
        try {
            val manager = getSystemService(NotificationManager::class.java)
            val channel = "x1_yuri_voice"
            manager.createNotificationChannel(NotificationChannel(channel, "Yuri voice", NotificationManager.IMPORTANCE_LOW))
            check(manager.getNotificationChannel(channel).importance != NotificationManager.IMPORTANCE_NONE)
            val opts = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            val stop = PendingIntent.getService(this, 1, Intent(this, YuriService::class.java).setAction("STOP"), opts)
            val open = PendingIntent.getActivity(this, 2, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), opts)
            val notification = Notification.Builder(this, channel)
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentTitle("Yuri voice session")
                .setContentText("Microphone active · Tap to return to X1 Chat")
                .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
                .addAction(Notification.Action.Builder(null, "Stop Yuri", stop).build()).build()
            startForeground(188, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            running = true
            changed?.invoke(true)
            handler.postDelayed({ stopSelf() }, 30 * 60 * 1000L)
        } catch (_: Exception) { stopSelf() }
        return START_NOT_STICKY
    }
    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        unregisterReceiver(lockListener)
        running = false
        YuriControls.connected?.stopVoiceActions()
        changed?.invoke(false)
        super.onDestroy()
    }
}
