package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.AiChatRequest
import com.duskvorn.social.mobile.network.AiChatResponse
import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.duskvornErrorMessage
import retrofit2.HttpException

/**
 * DuskVorn AI - see AiApi's own KDoc for the real contract and the
 * non-streaming-mode decision. Every real failure this route can
 * return (401, 400 empty message, 429 daily limit with its own
 * specific "Daily limit reached (N messages)..." text, 503 when
 * DeepSeek itself is unavailable) already arrives as a plain
 * {"error": "..."} body, so duskvornErrorMessage() surfaces the server's
 * own specific message directly - the same pattern as every other
 * repository that needs the real reason rather than a generic one.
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
