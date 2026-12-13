package com.duskvorn.social.mobile

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.push.DuskVornFirebaseMessagingService

class DuskVornApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        ApiClient.init(this)
        createNotificationChannel()
    }

    // Created once at startup rather than lazily when the first push
    // arrives - Android silently drops any notification posted to a
    // channel that doesn't exist yet on API 26+.
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

        val channel = NotificationChannel(
            DuskVornFirebaseMessagingService.CHANNEL_ID,
            getString(R.string.notification_channel_general_name),
            NotificationManager.IMPORTANCE_DEFAULT,
        )
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }
}


@Deprecated("Use DuskVornApplication")
typealias ZrpApplication = DuskVornApplication
