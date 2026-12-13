package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.CharityTransparencyResponse

class CharityRepository {
    suspend fun getCharityTransparency(): Result<CharityTransparencyResponse> = runCatching {
        ApiClient.charityApi.getCharityTransparency()
    }
}
