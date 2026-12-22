package com.x1chat.mobile

import android.accessibilityservice.AccessibilityService
import android.app.KeyguardManager
import android.app.SearchManager
import android.content.Context
import android.content.Intent
import android.os.*
import android.provider.Settings
import android.provider.AlarmClock
import android.provider.CalendarContract
import android.net.Uri
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo as Node
import com.facebook.react.bridge.*
import com.facebook.react.common.LifecycleState
import org.json.JSONArray
import java.util.ArrayDeque

private fun Context.prefs() = getSharedPreferences("yuri_controls", Context.MODE_PRIVATE)
private fun Context.allowed() = prefs().getStringSet("apps", emptySet()).orEmpty().toSet()
private fun Context.unlocked() = getSystemService(PowerManager::class.java).isInteractive &&
    !getSystemService(KeyguardManager::class.java).isKeyguardLocked

private val excluded = Regex("settings|permissioncontroller|installer|systemui|launcher|password|passkey|keychain|authenticator|bank|wallet|payment|paytm|phonepe|gpay|paypal|credential|devicepolicy|security|autofill|keyguard|lockscreen", RegexOption.IGNORE_CASE)
private fun Context.launchers(): Map<String,String> {
    val main = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    return packageManager.queryIntentActivities(main, 0)
        .filter { it.activityInfo.exported && it.activityInfo.packageName != packageName }
        .associate { it.activityInfo.packageName to it.loadLabel(packageManager).toString().trim() }
        .filter { (pkg, name) -> name.isNotBlank() && !excluded.containsMatchIn("$pkg $name") }
}

class ActionsModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "X1Actions"
    private fun ui(p: Promise, task: () -> Unit) {
        UiThreadUtil.runOnUiThread {
            try { task() } catch (_: Exception) {
                p.reject("E_ACTION", "Return to X1 Chat and check Yuri setup.")
            }
        }
    }
    @ReactMethod fun status(p: Promise) = ui(p) { p.resolve(YuriControls.connected != null) }
    @ReactMethod fun settings(p: Promise) = ui(p) {
        val activity = checkNotNull(ctx.currentActivity)
        check(activity.hasWindowFocus() && ctx.unlocked())
        activity.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        p.resolve(null)
    }
    @ReactMethod fun apps(p: Promise) {
        try {
            val result = Arguments.createArray()
            val enabled = ctx.allowed()
            ctx.launchers().toList().sortedBy { it.second.lowercase() }.forEach { (pkg, label) ->
                result.pushMap(Arguments.createMap().apply {
                    putString("id", pkg)
                    putString("name", label)
                    putBoolean("allowed", pkg in enabled)
                })
            }
            p.resolve(result)
        } catch (_: Exception) { p.reject("E_APPS", "Could not list available apps.") }
    }
    @ReactMethod fun allow(pkg: String, enable: Boolean, p: Promise) = ui(p) {
        check(ctx.currentActivity?.hasWindowFocus() == true && ctx.unlocked())
        val before = ctx.allowed()
        check(!enable || pkg in ctx.launchers())
        ctx.prefs().edit().putStringSet("apps", if (enable) before + pkg else before - pkg).apply()
        YuriControls.connected?.refresh()
        p.resolve(null)
    }
    private var generation = 0
    @ReactMethod fun runSteps(input: String, voice: Boolean, p: Promise) = ui(p) {
        startWhenReady(input, voice, p, ++generation, SystemClock.elapsedRealtime() + 2000)
    }
    // Android can take several frames to transfer focus from the confirmation
    // dialog. Only wait while the same X1 activity is resumed and unlocked.
    private fun startWhenReady(input: String, voice: Boolean, p: Promise, ticket: Int, until: Long) {
        if (ticket != generation || !ctx.unlocked()) return p.reject("E_STOP", "Routine stopped.")
        if (voice) {
            if (!YuriService.running) return p.reject("E_STOP", "Voice session ended.")
        } else if (ctx.currentActivity?.hasWindowFocus() != true) {
            if (ctx.lifecycleState != LifecycleState.RESUMED || SystemClock.elapsedRealtime() >= until)
                return p.reject("E_FOCUS","Keep X1 Chat on screen while confirming the routine.")
            Handler(Looper.getMainLooper()).postDelayed({
                ui(p) { startWhenReady(input, false, p, ticket, until) }
            }, 100)
            return
        }
        val service = YuriControls.connected
        if (service == null) p.reject("E_DISABLED", "Turn on Yuri app controls in Yuri setup first.")
        else service.begin(input, voice, p)
    }
    @ReactMethod fun cancel() {
        UiThreadUtil.runOnUiThread {
            generation++
            YuriControls.connected?.cancel()
        }
    }
    override fun invalidate() {
        cancel()
        super.invalidate()
    }
}

private data class Step(val kind: String, val value: String, val pkg: String, val intent: Intent? = null)
private val searchButtons = Regex("^(search|find|search (in )?[\\p{L}0-9 .'-]{1,42}|open search|find (in )?[\\p{L}0-9 .'-]{1,42})$",RegexOption.IGNORE_CASE)

// Only known destinations, always bound to an app the owner selected. No raw
// URIs, component names, extras or Android actions come from chat.
private fun taskIntent(op: String, pkg: String, value: String): Intent? {
    if (value.length !in 1..240 || value.any { it.isISOControl() }) return null
    val encoded = Uri.encode(value)
    val request = when (op) {
        "timer", "alarm" -> {
            if (pkg !in setOf("com.android.deskclock", "com.google.android.deskclock", "com.sec.android.app.clockpackage")) return null
            val number = value.toIntOrNull() ?: return null
            if (op == "timer" && number in 1..86400) {
                Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, number)
                    .putExtra(AlarmClock.EXTRA_SKIP_UI, true)
            } else if (op == "alarm" && number in 0..1439) {
                Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, number / 60)
                    .putExtra(AlarmClock.EXTRA_MINUTES, number % 60)
            } else return null
        }
        "directions" -> {
            if (pkg != "com.google.android.apps.maps") return null
            Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/maps/dir/?api=1&destination=$encoded"))
        }
        "lookup" -> {
            val base = when (pkg) {
                "com.google.android.youtube" -> "https://www.youtube.com/results?search_query="
                "com.google.android.apps.maps" -> "https://www.google.com/maps/search/?api=1&query="
                "com.android.chrome", "com.brave.browser", "org.mozilla.firefox" -> "https://www.google.com/search?q="
                else -> return null
            }
            Intent(Intent.ACTION_VIEW, Uri.parse(base + encoded)).addCategory(Intent.CATEGORY_BROWSABLE)
        }
        "email" -> Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:?body=$encoded"))
            .putExtra(Intent.EXTRA_TEXT, value)
        "sms" -> Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")).putExtra("sms_body", value)
        "event" -> Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE, value)
        else -> return null
    }
    return request.setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
private val navigation = setOf("alarm","alarms","timer","clock","stopwatch","world clock",
    "search","home","library","explore","favorites","favourites","albums","recent","recents",
    "photos","videos","downloads","collections","browse","play","pause","next","previous",
    "today","week","month","day","calendar","history","bookmarks","tabs","trending","music",
    "podcasts","artists","songs","playlists","shuffle","repeat","subtitles","captions")
private val mathKeys = setOf("+","-","−","×","÷","=","plus","minus","multiply","divide","equals","point",".","clear")
private val stopwatchKeys = setOf("start","pause","resume","lap")
// Clock and other tab bars often remove ACTION_CLICK on the active tab.
// Only navigation labels can be satisfied by selection, never an action.
private val tabLabels = navigation - setOf("play","pause","next","previous","shuffle","repeat","search","captions","subtitles")

// No event history or screenshots. Inspect controls only while executing an
// explicit sequence. No window text is returned to JavaScript.
class YuriControls : AccessibilityService() {
    companion object {
        var connected: YuriControls? = null
            private set
    }
    private val handler = Handler(Looper.getMainLooper())
    private var reply: Promise? = null
    private var voice = false
    private var steps = emptyList<Step>()
    private var index = 0
    private var target = ""
    private var previous: String? = null
    private var launched = false
    private var deadline = 0L
    override fun onServiceConnected() {
        connected = this
        refresh()
    }
    fun refresh() {
        cancel()
        serviceInfo = serviceInfo.apply {
            packageNames = allowed().ifEmpty { setOf(packageName) }.toTypedArray()
        }
    }
    override fun onInterrupt() = cancel()
    override fun onUnbind(intent: Intent?): Boolean {
        if (connected === this) connected = null
        cancel()
        return super.onUnbind(intent)
    }
    override fun onDestroy() {
        if (connected === this) connected = null
        cancel()
        super.onDestroy()
    }
    fun stopVoiceActions() { if (voice) cancel() }
    fun cancel() { finish("Task stopped.") }
    private fun finish(reason: String? = null, message: String? = null) {
        handler.removeCallbacksAndMessages(null)
        val result = reply
        reply = null
        steps = emptyList()
        target = ""
        previous = null
        if (reason == null) result?.resolve(message ?: if (index == 1) "Completed one step." else "Completed $index steps.")
        else result?.reject("E_STEPS", reason)
    }
    fun begin(input: String, spoken: Boolean, result: Promise) {
        if (reply != null) return result.reject("E_BUSY","Another routine is running.")
        check(unlocked() && input.length <= 3000)
        val arr = JSONArray(input)
        check(arr.length() in 1..8)
        val enabled = allowed()
        val apps = launchers().filterKeys { it in enabled }
        val routes = setOf("timer","alarm","directions","lookup","sms","email","event","searchApp","downloads")
        val first = arr.getJSONObject(0).getString("kind")
        var pkg = if (first == "open" || first in routes) "" else rootInActiveWindow?.packageName?.toString().orEmpty()
        val initial = pkg
        val plan = mutableListOf<Step>()
        for (i in 0 until arr.length()) {
            val raw = arr.getJSONObject(i)
            val op = raw.getString("kind")
            val value = raw.optString("value").trim()
            if (op == "open" || op in routes) {
                val name = if (op == "open") value else raw.getString("app").trim()
                pkg = apps.filterValues { it.equals(name, ignoreCase = true) }.keys.singleOrNull().orEmpty()
            }
            if (pkg !in apps) return result.reject("E_TARGET", "I couldn't match step " + (i+1) + " to one allowed app. Check Choose apps in Yuri setup.")
            if (op == "searchApp" || op == "downloads") {
                val downloads = op == "downloads"
                if (downloads && pkg !in setOf("com.google.android.documentsui","com.android.documentsui","com.android.providers.downloads.ui"))
                    return result.reject("E_FILES","Choose Android Files to show downloads.")
                if (!downloads && (value.length !in 1..120 || value.any { it.isISOControl() }))
                    return result.reject("E_QUERY","Use a short search term.")
                // Prefer an app's public, package-scoped search contract.
                // Preflight every step before dispatching any part of a task.
                val request = (if (downloads) Intent("android.intent.action.VIEW_DOWNLOADS")
                    else Intent(Intent.ACTION_SEARCH).putExtra(SearchManager.QUERY, value))
                    .setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (request.resolveActivity(packageManager)?.packageName == pkg) {
                    plan.add(Step(op, value, pkg, request))
                } else {
                    val launch = packageManager.getLaunchIntentForPackage(pkg)
                        ?: return result.reject("E_OPEN","This app cannot be opened.")
                    plan.add(Step("open", "", pkg, launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)))
                    plan.add(if (downloads) Step("tap","Downloads",pkg) else Step("searchBox",value,pkg))
                }
                continue
            }
            if (op == "open" || op in routes) {
                if (op in setOf("alarm","timer","event","email","sms") && i != arr.length()-1)
                    return result.reject("E_LAST","Finish with a timer, alarm or draft.")
                val intent = if (op == "open") packageManager.getLaunchIntentForPackage(pkg)
                    ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) else taskIntent(op, pkg, value)
                if (intent == null || intent.resolveActivity(packageManager)?.packageName != pkg)
                    return result.reject("E_HANDLER","The selected app can't handle step " + (i+1) + " on this phone.")
                plan.add(Step(op, value, pkg, intent))
                continue
            }
            val label = value.lowercase()
            val valid = when (op) {
                "down", "up", "back" -> true
                "tap" -> label in navigation ||
                    (pkg.contains("calculator") && (label in mathKeys || label.matches(Regex("[0-9]")))) ||
                    (pkg.contains("deskclock") && label in stopwatchKeys)
                "type" -> value.length in 1..120 && !value.any { it.isISOControl() }
                else -> false
            }
            if (!valid) return result.reject("E_INVALID","Unsupported step " + (i+1) + ". Please use the app directly.")
            plan.add(Step(op, value, pkg))
        }
        if (plan.size > 12) return result.reject("E_LENGTH","Too many actions. Try fewer apps.")
        steps = plan
        searchStage = 0
        index = 0
        target = initial
        launched = false
        readySince = 0
        earliest = 0
        backoff = 200
        expires = SystemClock.elapsedRealtime() + 120000
        deadline = SystemClock.elapsedRealtime() + 16000
        voice = spoken
        reply = result
        tick()
    }
    // A single pending check per step. Window events wake the poller early.
    // Never issue a second launch, tap or intent on timeout.
    private val wake = Runnable { tick() }
    private var expires = 0L
    private var readySince = 0L
    private var nextCheck = 0L
    private var earliest = 0L
    private var backoff = 200L
    private fun schedule(delay: Long) {
        handler.removeCallbacks(wake)
        nextCheck = maxOf(earliest, SystemClock.elapsedRealtime() + delay)
        handler.postDelayed(wake, (nextCheck - SystemClock.elapsedRealtime()).coerceAtLeast(0L))
    }
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (reply == null || target.isEmpty() || event?.packageName?.toString() != target) return
        if (SystemClock.elapsedRealtime() + 180 < nextCheck) schedule(150)
    }
    private fun waitForUi() {
        schedule(backoff)
        backoff = (backoff + 125).coerceAtMost(1100)
    }
    private fun tick() {
        if (reply == null) return
        try {
            if (!unlocked() || (voice && !YuriService.running)) return cancel()
            val now = SystemClock.elapsedRealtime()
            val step = steps[index]
            val position = "Step " + (index+1) + " of " + steps.size
            if (now > expires || now > deadline) {
                val cause = when {
                    launched -> "The app did not become ready."
                    step.kind == "searchBox" -> "I couldn't find an empty, accessible search field."
                    else -> "I couldn't find a ready control."
                }
                return finish("$position stopped. $cause Check the screen before trying again.")
            }
            if (step.pkg !in allowed()) return cancel()
            val root = rootInActiveWindow
            val visible = root?.packageName?.toString()
            if (step.intent != null && !launched) {
                if (target.isNotEmpty() && visible == null) return waitForUi()
                if (target.isNotEmpty() && visible != target) return cancel()
                previous = visible
                target = step.pkg
                launched = true
                startActivity(step.intent)
                if (step.kind in setOf("timer","alarm")) {
                    return finish(message = if (step.kind == "timer") "Timer request sent to Clock."
                        else "Alarm request sent to Clock. Check the time in Clock.")
                }
                deadline = SystemClock.elapsedRealtime() + 45000
                earliest = SystemClock.elapsedRealtime() + 280
                schedule(300)
                return
            }
            if (visible != null && visible != target && !(launched && visible == previous))
                return finish("$position stopped because the active app changed.")
            if (root == null || visible != target || !root.isVisibleToUser) {
                readySince = 0
                return waitForUi()
            }
            if (launched) {
                if (readySince == 0L) readySince = now
                if (now - readySince < 350 || (root.childCount == 0 && root.text.isNullOrBlank()))
                    return waitForUi()
            } else if (step.kind == "searchBox") {
                if (!search(root,step.value)) return waitForUi()
            } else if (step.kind == "back") {
                check(performGlobalAction(GLOBAL_ACTION_BACK))
            } else if (!perform(root, step)) return waitForUi()
            index++
            if (index == steps.size) {
                val message = when(step.kind) {
                    "email","sms","event" -> "Opened the editor. Review the draft and finish in the app."
                    "directions","lookup","searchApp" -> "Opened the requested app with your search."
                    "searchBox" -> "Filled the search field. Check the results or press Search in the app."
                    "downloads" -> "Opened Downloads in Files."
                    else -> null
                }
                return finish(message = message)
            }
            launched = false
            searchStage = 0
            readySince = 0
            backoff = 200
            deadline = SystemClock.elapsedRealtime() + 16000
            earliest = SystemClock.elapsedRealtime() + 450
            schedule(500)
        } catch (_: Exception) {
            finish("Stopped at step " + (index+1) + ". Check the visible app and its controls.")
        }
    }

    // Navigate once and fill only an empty, explicitly labelled search input.
    // No Enter key simulation, arbitrary field edits, or window content export.
    private var searchStage = 0
    private fun search(root: Node, term: String): Boolean {
        val fields = mutableSetOf<Node>()
        val buttons = mutableSetOf<Node>()
        val queue = ArrayDeque<Node>()
        queue.add(root)
        var count = 0
        while (queue.isNotEmpty()) {
            check(++count <= 450)
            val node = queue.removeFirst()
            if (node.packageName?.toString() != target || !node.isVisibleToUser) continue
            check(!node.isPassword)
            if (node.isEnabled) {
                val hint = if (Build.VERSION.SDK_INT >= 26) node.hintText else null
                val description = node.contentDescription
                if (node.isEditable) {
                    val labelled = listOf(hint,description,node.viewIdResourceName).any {
                        it?.contains("search",true) == true || it?.contains("find",true) == true
                    }
                    if (labelled && (node.text.isNullOrBlank() || (Build.VERSION.SDK_INT >= 26 && node.isShowingHintText)))
                        fields.add(node)
                } else if (node.isClickable && !node.isCheckable &&
                    listOf(description,node.text).any { it != null && searchButtons.matches(it.toString().trim()) })
                    buttons.add(node)
            }
            check(node.childCount + queue.size <= 450)
            for (i in 0 until node.childCount) node.getChild(i)?.let { queue.add(it) }
        }
        fun current(n: Node) = n.refresh() && n.isVisibleToUser && n.isEnabled && !n.isPassword &&
            n.packageName?.toString() == target && rootInActiveWindow?.windowId == root.windowId && unlocked()
        if (fields.isEmpty()) {
            if (searchStage != 0 || buttons.isEmpty()) return false
            val button = buttons.single()
            check(current(button) && !button.isEditable && button.isClickable && !button.isCheckable)
            searchStage = 1
            check(button.performAction(Node.ACTION_CLICK))
            return false
        }
        val field = fields.single()
        if (!current(field) || !field.isEditable) return false
        if (!field.isFocused) {
            if (searchStage == 2) return false
            searchStage = 2
            check(field.performAction(Node.ACTION_FOCUS))
            return false
        }
        check(field.text.isNullOrBlank() || (Build.VERSION.SDK_INT >= 26 && field.isShowingHintText))
        check(field.performAction(Node.ACTION_SET_TEXT,Bundle().apply {
            putCharSequence(Node.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,term)
        }))
        return true
    }

    private fun perform(root: Node, step: Step): Boolean {
        val queue = ArrayDeque<Node>()
        queue.add(root)
        val matches = mutableSetOf<Node>()
        val selectedTabs = mutableSetOf<Node>()
        var count = 0
        while (queue.isNotEmpty()) {
            if (++count > 450) error("Too many controls")
            val node = queue.removeFirst()
            if (node.packageName?.toString() != target || !node.isVisibleToUser) continue
            if (node.isPassword) error("Protected field")
            if (node.isEnabled) when (step.kind) {
                "tap" -> if (!node.isEditable && listOf(node.text,node.contentDescription).any {
                    it?.toString()?.trim()?.equals(step.value, ignoreCase = true) == true
                }) {
                    var parent: Node? = node
                    var selected: Node? = null
                    for (level in 0..3) {
                        val button = parent ?: break
                        if (button.packageName?.toString() != target || !button.isEnabled ||
                            button.isPassword || button.isEditable) break
                        if (button.isSelected && step.value.lowercase() in tabLabels) selected = button
                        if (button.isCheckable) break
                        if (button.isClickable) {
                            if (selected == null) matches.add(button)
                            break
                        }
                        parent = button.parent
                    }
                    selected?.let { selectedTabs.add(it) }
                }
                "up", "down" -> if (node.isScrollable) matches.add(node)
                "type" -> if (node.isFocused && node.isEditable && (node.text.isNullOrBlank() || (Build.VERSION.SDK_INT >= 26 && node.isShowingHintText)) &&
                    listOf(if (Build.VERSION.SDK_INT >= 26) node.hintText else null, node.contentDescription).any { it?.contains("search",true) == true })
                    matches.add(node)
            }
            if (node.childCount + queue.size > 450) error("Too many children")
            for (i in 0 until node.childCount) node.getChild(i)?.let { queue.add(it) }
        }
        if (selectedTabs.isNotEmpty()) {
            // Match the selected parent once even if its label is repeated
            // by a selected child. Do not click a second, unrelated control.
            check(matches.isEmpty())
            val tab = selectedTabs.single()
            return tab.refresh() && tab.isVisibleToUser && tab.isEnabled && tab.isSelected &&
                !tab.isPassword && tab.packageName?.toString() == target &&
                rootInActiveWindow?.windowId == root.windowId && unlocked()
        }
        if (matches.isEmpty()) return false
        val match = matches.single()
        check(match.refresh() && match.isVisibleToUser && match.isEnabled && !match.isPassword &&
            match.packageName?.toString() == target && rootInActiveWindow?.windowId == root.windowId && unlocked())
        val accepted = when (step.kind) {
            "tap" -> match.performAction(Node.ACTION_CLICK)
            "down" -> match.performAction(Node.ACTION_SCROLL_FORWARD)
            "up" -> match.performAction(Node.ACTION_SCROLL_BACKWARD)
            "type" -> match.performAction(Node.ACTION_SET_TEXT, Bundle().apply {
                putCharSequence(Node.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, step.value)
            })
            else -> false
        }
        check(accepted) // Never retry an action after dispatch.
        return true
    }
}
