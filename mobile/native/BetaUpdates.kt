package com.x1chat.mobile

import android.app.*
import android.app.job.*
import android.content.*
import android.content.pm.*
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject
import java.io.File
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection

// GitHub sideload builds only. Cache APKs separately from files/models and SQLite.
private const val PERIOD = 6 * 60 * 60 * 1000L
private const val JOB = 7102
private const val FEED = "https://x1-chat-0x-mudit.vercel.app/api/android"
private const val ROOT = "https://github.com/0xMudit/x1-chat/releases/download/"
private const val CERT = "0c9e323685b19291ee4545c90a6a5c4df5ae767b16bfafbaea0d17c490b7ae83"
private val worker = Executors.newSingleThreadExecutor()
private fun Context.prefsBeta() = getSharedPreferences("android-beta", Context.MODE_PRIVATE)
private fun Context.selfInfo() = packageManager.getPackageInfo(packageName, 0)
@Suppress("DEPRECATION")
private fun PackageInfo.code() = if (Build.VERSION.SDK_INT >= 28) longVersionCode else versionCode.toLong()
private fun Context.updateFile() = File(cacheDir,"x1-next.apk")
private fun ByteArray.hex() = joinToString("") { "%02x".format(it.toInt() and 255) }
private fun Context.canInstall() = Build.VERSION.SDK_INT < 26 || packageManager.canRequestPackageInstalls()
private fun Context.autoEnabled() = prefsBeta().getBoolean("auto",true)
private fun Context.unmetered():Boolean {
    val cm = getSystemService(android.net.ConnectivityManager::class.java)
    return cm.activeNetwork != null && !cm.isActiveNetworkMetered
}
private fun Context.scheduleUpdates() {
    val jobs=getSystemService(JobScheduler::class.java)
    if(!autoEnabled()) { jobs.cancel(JOB); return }
    if(jobs.getPendingJob(JOB)==null) jobs.schedule(JobInfo.Builder(JOB, ComponentName(this,BetaJob::class.java))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED).setPersisted(true)
        .setPeriodic(PERIOD).build())
}
private fun connection(url:String):HttpsURLConnection {
    val c=URL(url).openConnection() as HttpsURLConnection
    c.connectTimeout=15000
    c.readTimeout=45000
    c.setRequestProperty("User-Agent","X1-Chat-Android")
    c.setRequestProperty("Accept-Encoding","identity")
    return c
}
private fun version(s:String):Long {
    require(s.matches(Regex("""\d{1,4}\.\d{1,4}\.\d{1,4}""")))
    return s.split('.').fold(0L){a,b->a*10000+b.toLong()}
}
private data class Release(val name:String,val bytes:Long,val sha:String,val url:String)
private fun latestBeta():Release {
    val c=connection(FEED)
    val data=try {
        check(c.responseCode==200)
        val text=c.inputStream.bufferedReader().use { reader ->
            val buf=CharArray(4096)
            var pos=0
            while(pos<buf.size){
                val n=reader.read(buf,pos,buf.size-pos)
                if(n<0)break
                pos+=n
            }
            require(pos<buf.size)
            String(buf,0,pos)
        }
        JSONObject(text)
    } finally {c.disconnect()}
    val v=data.getString("version")
    version(v)
    val tag=data.getString("tag")
    val bytes=data.getLong("bytes")
    val sha=data.getString("sha256")
    require(tag.matches(Regex("android-v"+Regex.escape(v)+"""-beta\.[1-9]\d{0,5}""")))
    require(bytes in 1L..(256L*1024*1024) && sha.matches(Regex("[a-f0-9]{64}")))
    return Release(v,bytes,sha,"$ROOT$tag/X1-Chat-$v-Android-Beta.apk")
}
@Suppress("DEPRECATION")
private fun Context.validate(file:File, name:String, sha:String) {
    val d=MessageDigest.getInstance("SHA-256")
    file.inputStream().buffered().use { stream ->
        val buf=ByteArray(131072)
        while(true){val n=stream.read(buf);if(n<0)break;d.update(buf,0,n)}
    }
    check(d.digest().hex()==sha)
    val modern=Build.VERSION.SDK_INT>=28
    val info=requireNotNull(packageManager.getPackageArchiveInfo(file.path,
        if(modern) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES))
    val installed=selfInfo()
    check(info.packageName==packageName && info.versionName==name && info.code()>installed.code())
    check(version(name)>version(requireNotNull(installed.versionName)))
    val certs=if(modern) info.signingInfo?.apkContentsSigners else info.signatures
    val signer=requireNotNull(certs?.singleOrNull())
    check(d.digest(signer.toByteArray()).hex()==CERT)
}
private fun Context.readyName():String {
    val p=prefsBeta()
    val name=p.getString("ready","").orEmpty()
    if(name.isEmpty())return ""
    if(updateFile().exists() && version(name)>version(requireNotNull(selfInfo().versionName))) return name
    updateFile().delete()
    p.edit().remove("ready").remove("hash").remove("prompt").apply()
    return ""
}
private fun Context.download(r:Release,manual:Boolean) {
    val temp=File(cacheDir,"x1-next.partial.apk")
    val c=connection(r.url)
    try {
        check(c.responseCode==200)
        check(c.url.protocol=="https" && c.url.host in setOf("github.com","release-assets.githubusercontent.com","objects.githubusercontent.com"))
        var count=0L
        c.inputStream.use { input ->
            temp.outputStream().buffered().use { out->
                val b=ByteArray(131072)
                while(true) {
                    if(Thread.currentThread().isInterrupted || (!manual && (!autoEnabled() || (count % 1048576 < 131072 && !unmetered())))) error("Stopped")
                    val n=input.read(b)
                    if(n<0)break
                    count+=n
                    check(count<=r.bytes)
                    out.write(b,0,n)
                }
            }
        }
        check(count==r.bytes)
        validate(temp,r.name,r.sha)
        check(temp.renameTo(updateFile()))
        prefsBeta().edit().putString("ready",r.name).putString("hash",r.sha).remove("prompt").commit()
    } finally {c.disconnect();temp.delete()}
}

private fun Context.installReady(manual:Boolean) {
    val name=readyName()
    check(name.isNotEmpty() && canInstall())
    val file=updateFile()
    validate(file,name,prefsBeta().getString("hash","").orEmpty())
    val installer=packageManager.packageInstaller
    val params=PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
    params.setAppPackageName(packageName)
    params.setSize(file.length())
    if(Build.VERSION.SDK_INT>=31) params.setRequireUserAction(if(manual)
        PackageInstaller.SessionParams.USER_ACTION_REQUIRED else PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
    val id=installer.createSession(params)
    try {
        installer.openSession(id).use { session ->
            session.openWrite("base.apk",0,file.length()).use { out ->
                file.inputStream().use { it.copyTo(out) }
                session.fsync(out)
            }
            if(!manual){
                val state=ActivityManager.RunningAppProcessInfo()
                ActivityManager.getMyMemoryState(state)
                check(autoEnabled() && prefsBeta().getBoolean("install",false) && canInstall() && !YuriService.running &&
                    state.importance>ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE)
            }
            val result=Intent(this,BetaResult::class.java).putExtra("manual",manual)
            val flags=PendingIntent.FLAG_UPDATE_CURRENT or (if(Build.VERSION.SDK_INT>=31) PendingIntent.FLAG_MUTABLE else 0)
            session.commit(PendingIntent.getBroadcast(this,id,result,flags).intentSender)
        }
    } catch(t:Exception) { runCatching { installer.abandonSession(id) };throw t }
}

class BetaResult:BroadcastReceiver(){
    @Suppress("DEPRECATION")
    override fun onReceive(ctx:Context, intent:Intent) {
        val status=intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE)
        if(status==PackageInstaller.STATUS_SUCCESS)return
        val prefs=ctx.prefsBeta()
        if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
            if(intent.getBooleanExtra("manual",false)){
                val confirm=intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                if(confirm!=null && runCatching {ctx.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))}.isSuccess)return
            }
            runCatching {ctx.packageManager.packageInstaller.abandonSession(intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-1))}
        }
        prefs.edit().putBoolean("prompt",true).apply()
    }
}

private fun Context.scan(manual:Boolean, background:Boolean) {
    val p=prefsBeta()
    if(!manual && (!autoEnabled() || !unmetered()))return
    val current=readyName()
    val now=System.currentTimeMillis()
    val elapsed=now-p.getLong("checked",0)
    if(manual || elapsed !in 0L until PERIOD){
        val next=latestBeta()
        val installed=requireNotNull(selfInfo().versionName)
        if(version(next.name)>version(current.ifEmpty { installed })) download(next,manual)
        p.edit().putLong("checked",now).apply()
    }
    if(background && Build.VERSION.SDK_INT>=31 && canInstall() && autoEnabled() &&
        p.getBoolean("install",false) && !p.getBoolean("prompt",false) && readyName().isNotEmpty())
        installReady(false)
}

class BetaJob:JobService(){
    private var task:java.util.concurrent.Future<*>?=null
    override fun onStartJob(params:JobParameters):Boolean {
        task=worker.submit {
            val retry=runCatching {scan(false,true)}.isFailure
            if(!Thread.currentThread().isInterrupted) jobFinished(params,retry)
        }
        return true
    }
    override fun onStopJob(params:JobParameters):Boolean { task?.cancel(true);return autoEnabled() }
}

class BetaModule(private val ctx:ReactApplicationContext):ReactContextBaseJavaModule(ctx){
    override fun getName()="X1Beta"
    @ReactMethod fun update(action:String,p:Promise){
        val prefs=ctx.prefsBeta()
        if(action=="off")prefs.edit().putBoolean("auto",false).putBoolean("install",false).apply()
        worker.execute {
            try {
                when(action){
                    "on" -> prefs.edit().putBoolean("auto",true).apply()
                    "enable" -> prefs.edit().putBoolean("install",true).remove("prompt").apply()
                    "disable" -> prefs.edit().putBoolean("install",false).apply()
                }
                ctx.scheduleUpdates()
                when(action){
                    "start","on","check" -> ctx.scan(action=="check",false)
                    "install","permission" -> {
                        if(!ctx.canInstall() && Build.VERSION.SDK_INT>=26)
                            ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:"+ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        else if(action=="install")ctx.installReady(true)
                    }
                }
                val result=com.facebook.react.bridge.Arguments.createMap()
                result.putString("version",ctx.selfInfo().versionName)
                result.putString("ready",ctx.readyName())
                result.putBoolean("auto",ctx.autoEnabled())
                result.putBoolean("install",prefs.getBoolean("install",false))
                result.putBoolean("allowed",ctx.canInstall())
                result.putDouble("checked",prefs.getLong("checked",0).toDouble())
                p.resolve(result)
            }catch(e:Exception){
                p.reject("E_BETA",if(action=="install") "Could not start the verified update. Check storage and try again." else "Could not verify an update. Check your connection and try again.")
            }
        }
    }
}
