package com.duskvorn.social.mobile.ui.components

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.runtime.compositionLocalOf

/**
 * Routes a tapped URL to an in-app destination when one exists.
 *
 * Provided by DuskVornNavHost (the one place that owns the NavController):
 * it returns true when the URL matched one of the graph's registered
 * `https://duskvorn.com/...` deep links (post, profile, hashtag, messages,
 * ...) and navigation happened, false otherwise. The default (no
 * provider - e.g. a logged-out surface or a preview) never claims a
 * link.
 *
 * Why this exists: a post shared into a DM arrives as a plain
 * `https://duskvorn.com/post/<id>` URL (see PostCard's Send in Message),
 * rendered by LinkifiedText + LinkPreviewBlock. Both used to fire a
 * bare ACTION_VIEW intent for every URL, which for the app's own
 * domain either bounced through Android's app-link resolver into a
 * second MainActivity task or, on a device where the App Link isn't
 * verified, opened the browser - so tapping a shared post inside the
 * app didn't open that post inside the app. The message bubble itself
 * doesn't need to know any of this: it keeps passing plain URLs.
 */
val LocalInAppLinkHandler = compositionLocalOf<(Uri) -> Boolean> { { false } }

/**
 * Opens native DuskVorn destinations in the navigation graph and ordinary
 * web URLs in an in-app Chrome Custom Tab. Custom Tabs retain browser
 * security UI, cookies, password manager and origin display.
 *
 * Only HTTP(S) URLs are accepted for external navigation, preventing
 * arbitrary intent schemes from launching from user-generated content.
 */
fun openLink(context: Context, inAppHandler: (Uri) -> Boolean, href: String) {
    val uri = runCatching { Uri.parse(href) }.getOrNull() ?: return
    if (uri.scheme !in setOf("https", "http") || uri.host.isNullOrBlank()) return
    if (inAppHandler(uri)) return

    try {
        CustomTabsIntent.Builder()
            .setShowTitle(true)
            .setUrlBarHidingEnabled(true)
            .setShareState(CustomTabsIntent.SHARE_STATE_ON)
            .build()
            .launchUrl(context, uri)
    } catch (_: ActivityNotFoundException) {
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
    }
}
