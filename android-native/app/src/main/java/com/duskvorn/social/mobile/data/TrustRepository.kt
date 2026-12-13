package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.TrustPassportResponse

class TrustRepository {
    suspend fun getTrustPassport(username: String): Result<TrustPassportResponse> = runCatching {
        ApiClient.trustApi.getTrustPassport(username)
    }
}
