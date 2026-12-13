package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.Appeal
import com.duskvorn.social.mobile.network.AppealsResponse
import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.CreateAppealRequest
import com.duskvorn.social.mobile.network.duskvornErrorMessage
import retrofit2.HttpException

/**
 * Backs the real Moderation Appeals feature - see AppealsApi's own
 * KDoc. GET returns both what's eligible for appeal and what's already
 * been filed in one call, matching the real route exactly (it does the
 * same two-query fetch server-side rather than exposing two endpoints).
 */
class AppealsRepository {
    suspend fun getAppeals(): Result<AppealsResponse> = safeCall("Couldn't load your appeals.") {
        ApiClient.appealsApi.getAppeals()
    }

    suspend fun createAppeal(reportId: String, message: String): Result<Appeal> =
        safeCall("Failed to submit your appeal. Please try again.") {
            ApiClient.appealsApi.createAppeal(CreateAppealRequest(reportId, message))
        }

    private suspend fun <T> safeCall(genericError: String, block: suspend () -> T): Result<T> {
        return try {
            Result.success(block())
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: genericError))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }
}
