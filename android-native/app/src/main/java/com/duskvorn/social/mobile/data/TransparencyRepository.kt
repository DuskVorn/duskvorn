package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.ModerationTransparencyResponse

class TransparencyRepository {
    suspend fun getModerationTransparency(): Result<ModerationTransparencyResponse> = runCatching {
        ApiClient.transparencyApi.getModerationTransparency()
    }
}
