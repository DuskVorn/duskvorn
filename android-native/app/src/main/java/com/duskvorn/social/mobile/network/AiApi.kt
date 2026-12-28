package com.duskvorn.social.mobile.network

import retrofit2.http.Body
import retrofit2.http.POST

data class AiChatRequest(
    val message: String,
    val conversationId: String? = null,
    val stream: Boolean = false,
)

data class AiChatMessage(
    val id: String,
    val role: String,
    val content: String,
)

data class AiChatResponse(
    val message: AiChatMessage,
    val conversationId: String,
    val remaining: Int,
)

/**
 * Dormant internal API contract retained for a future first-party AI service.
 * The backend currently returns HTTP 503 and the native UI does not invoke it.
 * No third-party model provider is contacted by this client.
 */
interface AiApi {
    @POST("ai/chat")
    suspend fun chat(@Body request: AiChatRequest): AiChatResponse
}
