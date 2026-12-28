package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.AiChatRequest
import com.duskvorn.social.mobile.network.AiChatResponse
import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.duskvornErrorMessage
import retrofit2.HttpException

/**
 * Dormant adapter for a future first-party AI service. The current native
 * screen does not instantiate this repository; the backend fails closed
 * with HTTP 503 while private AI infrastructure is unavailable.
 */
class AiRepository {
    suspend fun sendMessage(message: String, conversationId: String?): Result<AiChatResponse> {
        return try {
            val request = AiChatRequest(message = message, conversationId = conversationId, stream = false)
            Result.success(ApiClient.aiApi.chat(request))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "AI service temporarily unavailable"))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }
}
