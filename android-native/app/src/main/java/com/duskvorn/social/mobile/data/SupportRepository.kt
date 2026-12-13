package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.CreateTicketRequest
import com.duskvorn.social.mobile.network.SupportReply
import com.duskvorn.social.mobile.network.SupportReplyRequest
import com.duskvorn.social.mobile.network.SupportTicketDetail
import com.duskvorn.social.mobile.network.SupportTicketSummary
import com.duskvorn.social.mobile.network.duskvornErrorMessage
import retrofit2.HttpException

/**
 * DuskVorn Support - see SupportApi's own KDoc for the full real contract.
 */
class SupportRepository {
    suspend fun getTickets(): Result<List<SupportTicketSummary>> = runCatching {
        ApiClient.supportApi.getTickets()
    }

    suspend fun createTicket(subject: String, category: String, message: String): Result<SupportTicketDetail> {
        return try {
            Result.success(ApiClient.supportApi.createTicket(CreateTicketRequest(subject, category, message)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to submit your ticket."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getTicket(id: String): Result<SupportTicketDetail> = runCatching {
        ApiClient.supportApi.getTicket(id)
    }

    suspend fun deleteTicket(id: String): Result<Unit> {
        return try {
            ApiClient.supportApi.deleteTicket(id)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to delete the ticket."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun replyToTicket(id: String, message: String): Result<SupportReply> {
        return try {
            Result.success(ApiClient.supportApi.replyToTicket(id, SupportReplyRequest(message)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to send your reply."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }
}
