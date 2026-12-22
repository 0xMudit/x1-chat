package com.x1chat.mobile

import android.app.Activity
import android.app.AlertDialog
import android.app.Dialog
import android.graphics.Color
import android.net.Uri
import android.view.*
import android.webkit.*
import android.widget.*
import com.facebook.react.bridge.Promise
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.net.URI

/** Visible browser, with no JavaScript bridge into the app. Only native UI can import page text. */
class Reader(private val host: Activity, private val result: Promise) {
    companion object {
        fun safe(value: String): Boolean = try {
            val u = URI(value)
            val domain = u.host?.lowercase() ?: ""
            u.scheme == "https" && u.rawUserInfo == null && u.port in listOf(-1,443) &&
                domain.matches(Regex("[a-z0-9.-]+\\.[a-z]{2,}")) &&
                !domain.endsWith(".local") && !domain.endsWith(".localhost") &&
                value.length <= 4096
        } catch (_: Exception) { false }
    }
    private val dialog = Dialog(host, android.R.style.Theme_Material_NoActionBar)
    private val web = WebView(host)
    private val state = TextView(host)
    private val steps = ArrayDeque<JSONObject>()
    private var generation = 0
    private var finished = false
    private var awaiting = false
    private var failed = false
    private fun show(text: String) { state.text = text + "\n" + (Uri.parse(web.url ?: "").host ?: "") }
    private fun unpack(value: String?): String {
        return try { JSONTokener(value ?: "").nextValue() as? String ?: "" } catch (_: Exception) { "" }
    }
    private fun importText() {
        val url = web.url ?: return
        if (!safe(url) || failed || awaiting) return
        val stamp = generation
        web.evaluateJavascript("""(function(){
          const root=document.querySelector('article,main,[role="main"]')||document.body;
          return (root.innerText||'').trim().slice(0,6000)
        })()""") { raw ->
            if (stamp != generation || !dialog.isShowing) return@evaluateJavascript
            val text = unpack(raw)
            if (text.isBlank()) { show("No readable text. Try another page."); return@evaluateJavascript }
            val source = url.substringBefore('?').substringBefore('#').take(350)
            awaiting = true
            AlertDialog.Builder(host).setTitle("Use this page in X1?")
                .setMessage(source + "\n\n" + text.take(200) + "\n\nSave excerpts with the source or add up to 6,000 characters to a draft for AI review.")
                .setNegativeButton("Cancel", null)
                .setNeutralButton("Draft") { _, _ ->
                    if (!finished && stamp == generation) {
                        finished = true
                        result.resolve(source + "\n\n" + text)
                        dialog.dismiss()
                    }
                }.setPositiveButton("Save excerpts") { _, _ ->
                    if (!finished && stamp == generation) {
                        finished = true
                        result.resolve("EXCERPTS\n" + source + "\n\n" + text)
                        dialog.dismiss()
                    }
                }.setOnDismissListener { awaiting = false }.show()
        }
    }
    private fun advance() {
        if (awaiting || failed || !dialog.isShowing || !safe(web.url ?: "")) return
        val step = steps.removeFirstOrNull() ?: run { show("Ready · Select a result or use this page"); return }
        val text = step.optString("text").take(160)
        val stamp = generation
        when (step.optString("action")) {
            "notes" -> importText()
            "scroll" -> { web.pageDown(false); web.postDelayed({ if (stamp == generation) advance() }, 480) }
            "find" -> {
                web.setFindListener { _, count, done ->
                    if (done && stamp == generation) {
                        web.setFindListener(null)
                        show("$count matches")
                        if (count > 0 && steps.isNotEmpty()) web.postDelayed({ if (stamp == generation) advance() }, 800)
                    }
                }
                web.findAllAsync(text)
            }
            "link" -> {
                val quoted = JSONObject.quote(text)
                web.evaluateJavascript("""(function(){
                  const q=$quoted.toLowerCase();
                  const links=Array.from(document.links).filter(a=>a.getClientRects().length && !a.hasAttribute('download'));
                  const matches=links.filter(a=>a.innerText.trim().toLowerCase()===q);
                  return matches.length===1 ? matches[0].href : ''
                })()""") { value ->
                    val next = unpack(value)
                    if (stamp != generation || !dialog.isShowing) return@evaluateJavascript
                    if (!safe(next)) { show("Choose a link manually to continue"); return@evaluateJavascript }
                    awaiting = true
                    AlertDialog.Builder(host).setTitle("Open “$text”?").setMessage(next)
                        .setPositiveButton("Open") { _, _ -> if (stamp == generation) web.loadUrl(next) }
                        .setNegativeButton("Cancel") { _, _ -> steps.clear() }
                        .setOnDismissListener { awaiting = false }.show()
                }
            }
        }
    }
    fun open(url: String, plan: String) {
        require(safe(url))
        val list = JSONArray(plan)
        for (i in 0 until minOf(6, list.length())) steps.add(list.getJSONObject(i))
        val root = LinearLayout(host).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(25,25,28))
            setFitsSystemWindows(true)
        }
        val bar = LinearLayout(host)
        fun button(label: String, run: () -> Unit) {
            bar.addView(Button(host).apply {
                isAllCaps = false
                text = label
                textSize = 13f
                setTextColor(Color.rgb(255,164,124))
                setBackgroundColor(Color.rgb(42,42,47))
                setOnClickListener { run() }
            }, LinearLayout.LayoutParams(0, -2, 1f))
        }
        button("Close") { dialog.dismiss() }
        button("Back") { steps.clear(); if (web.canGoBack()) web.goBack() else dialog.dismiss() }
        button("Use page") { steps.clear(); importText() }
        root.addView(bar)
        state.setPadding(24,8,24,16)
        state.setTextColor(Color.WHITE)
        state.textSize = 14f
        root.addView(state)
        root.addView(web, LinearLayout.LayoutParams(-1,0,1f))
        web.settings.apply {
            javaScriptEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            domStorageEnabled = false
            saveFormData = false
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false)
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = !safe(request.url.toString())
            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                generation++
                failed = !safe(url)
                if (failed) view.stopLoading()
                show(if (failed) "Only public HTTPS links are supported" else "Loading…")
            }
            override fun onReceivedError(view: WebView, req: WebResourceRequest, err: WebResourceError) {
                if (req.isForMainFrame) { failed = true; show("Unable to load this page") }
            }
            override fun onPageFinished(view: WebView, url: String) {
                if (url != view.url || failed) return
                val token = ++generation
                web.postDelayed({ if (generation == token) advance() }, 850)
            }
        }
        dialog.setContentView(root)
        dialog.setOnDismissListener {
            generation++
            if (!finished) result.resolve(null)
            finished = true
            web.stopLoading()
            root.removeView(web)
            web.destroy()
        }
        dialog.show()
        web.loadUrl(url)
    }
}
