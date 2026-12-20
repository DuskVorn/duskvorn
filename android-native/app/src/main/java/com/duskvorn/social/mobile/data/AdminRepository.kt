package com.duskvorn.social.mobile.data

import android.content.ContentResolver
import android.net.Uri
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.RequestBody.Companion.toRequestBody
import com.duskvorn.social.mobile.network.AdminAdsResponse
import com.duskvorn.social.mobile.network.AdminAnalyticsGeographyResponse
import com.duskvorn.social.mobile.network.AdminAnalyticsResponse
import com.duskvorn.social.mobile.network.AdminAppealsResponse
import com.duskvorn.social.mobile.network.AdminAuditLogResponse
import com.duskvorn.social.mobile.network.AdminCharityDisbursementsResponse
import com.duskvorn.social.mobile.network.AdminMarketplaceResponse
import com.duskvorn.social.mobile.network.AdminMusicArtistsResponse
import com.duskvorn.social.mobile.network.AdminOpportunityResponse
import com.duskvorn.social.mobile.network.AdminPaymentRequest
import com.duskvorn.social.mobile.network.AdminPostsResponse
import com.duskvorn.social.mobile.network.AdminReport
import com.duskvorn.social.mobile.network.AdminReportsResponse
import com.duskvorn.social.mobile.network.AdminStats
import com.duskvorn.social.mobile.network.AdminStorageCleanupResult
import com.duskvorn.social.mobile.network.AdminStorageScan
import com.duskvorn.social.mobile.network.AdminSupportStats
import com.duskvorn.social.mobile.network.AdminSubscriptionDetailResponse
import com.duskvorn.social.mobile.network.AdminSubscriptionsResponse
import com.duskvorn.social.mobile.network.AdminSupportTicketDetail
import com.duskvorn.social.mobile.network.AdminSupportTicketsResponse
import com.duskvorn.social.mobile.network.AdminTicketReply
import com.duskvorn.social.mobile.network.AdminTicketReplyRequest
import com.duskvorn.social.mobile.network.AdminUpgradeRequest
import com.duskvorn.social.mobile.network.AdminUser
import com.duskvorn.social.mobile.network.AdminUserPlanResponse
import com.duskvorn.social.mobile.network.AdminUsersResponse
import com.duskvorn.social.mobile.network.AdminWithdrawal
import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.CancelSubscriptionRequest
import com.duskvorn.social.mobile.network.GrantSubscriptionRequest
import com.duskvorn.social.mobile.network.ResolveAppealRequest
import com.duskvorn.social.mobile.network.ResolveTicketRequest
import com.duskvorn.social.mobile.network.RecordCharityDisbursementRequest
import com.duskvorn.social.mobile.network.ReviewAdRequest
import com.duskvorn.social.mobile.network.ReviewSubmissionRequest
import com.duskvorn.social.mobile.network.SubscriptionActionResponse
import com.duskvorn.social.mobile.network.ToggleBanResponse
import com.duskvorn.social.mobile.network.UpdateReportRequest
import com.duskvorn.social.mobile.network.UpdateSupportTicketRequest
import com.duskvorn.social.mobile.network.UpdateUserPlanRequest
import com.duskvorn.social.mobile.network.UpdateUserRoleRequest
import com.duskvorn.social.mobile.network.UpgradeRequestActionRequest
import com.duskvorn.social.mobile.network.VerifyArtistRequest
import com.duskvorn.social.mobile.network.VerifyPaymentRequest
import com.duskvorn.social.mobile.network.duskvornErrorMessage
import org.json.JSONObject
import retrofit2.HttpException

/**
 * The native surface onto the exact same /api/admin routes the
 * website's own /admin pages call - see AdminApi's own KDoc. Every
 * write here can still 401/403 server-side regardless of what the
 * calling screen shows (requireStaff for stats/reports/users-list/
 * posts, requireAdmin for role changes, plan changes, user deletion,
 * every support-ticket call, every financial call and all four
 * internal ops calls below) - the Settings entry point and in-screen
 * role gating exist only to keep a MODERATOR (or lower) from being
 * shown controls the server would reject anyway, never as the actual
 * authorization boundary.
 */
class AdminRepository {
    suspend fun getStats(): Result<AdminStats> = runCatching {
        ApiClient.adminApi.getStats()
    }

    suspend fun getReports(status: String, page: Int): Result<AdminReportsResponse> = runCatching {
        ApiClient.adminApi.getReports(status, page)
    }

    suspend fun updateReport(id: String, status: String, actionType: String?, actionNote: String?): Result<AdminReport> {
        return try {
            Result.success(ApiClient.adminApi.updateReport(id, UpdateReportRequest(status, actionType, actionNote)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update the report."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getUsers(search: String, page: Int, role: String, status: String): Result<AdminUsersResponse> = runCatching {
        ApiClient.adminApi.getUsers(search, page, role, status)
    }

    suspend fun toggleBan(userId: String): Result<ToggleBanResponse> {
        return try {
            Result.success(ApiClient.adminApi.toggleBan(userId))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this user's status."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun updateUserRole(userId: String, role: String): Result<AdminUser> {
        return try {
            Result.success(ApiClient.adminApi.updateUserRole(userId, UpdateUserRoleRequest(role)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this user's role."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // badgeType is one of verified/organization/government/team/journalist,
    // or null to clear it - see AdminApi.updateUserBadge's own KDoc for
    // why this builds the JSON body itself (a Kotlin null has to reach
    // the wire as a real JSON `null` to clear the badge, and the shared
    // Gson converter never sends one). Journalist is deliberately never
    // offered from AdminUsersScreen's own badge dropdown - see its KDoc.
    suspend fun updateUserBadge(userId: String, badgeType: String?): Result<AdminUser> {
        return try {
            val json = JSONObject()
            json.put("badgeType", badgeType ?: JSONObject.NULL)
            val body = json.toString().toRequestBody("application/json; charset=utf-8".toMediaTypeOrNull())
            Result.success(ApiClient.adminApi.updateUserBadge(userId, body))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this user's badge."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun deleteUser(userId: String): Result<Unit> {
        return try {
            ApiClient.adminApi.deleteUser(userId)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to delete this user."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getPosts(search: String, page: Int): Result<AdminPostsResponse> = runCatching {
        ApiClient.adminApi.getPosts(search, page)
    }

    suspend fun deletePost(postId: String): Result<Unit> {
        return try {
            ApiClient.adminApi.deletePost(postId)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to delete this post."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getAppeals(status: String, page: Int): Result<AdminAppealsResponse> = runCatching {
        ApiClient.adminApi.getAppeals(status, page)
    }

    // The route 409s on an appeal someone else already resolved, and
    // that specific message is worth surfacing verbatim - hence
    // duskvornErrorMessage() ahead of the generic fallback, same as every
    // other write here.
    suspend fun resolveAppeal(appealId: String, status: String, resolutionNote: String?): Result<Unit> {
        return try {
            ApiClient.adminApi.resolveAppeal(appealId, ResolveAppealRequest(status, resolutionNote))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to resolve this appeal."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getAdCampaigns(status: String, page: Int): Result<AdminAdsResponse> = runCatching {
        ApiClient.adminApi.getAdCampaigns(status, page)
    }

    suspend fun reviewAdCampaign(
        campaignId: String,
        action: String,
        rejectionReason: String? = null,
        adminNote: String? = null,
    ): Result<Unit> {
        return try {
            ApiClient.adminApi.reviewAdCampaign(campaignId, ReviewAdRequest(action, rejectionReason, adminNote))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to review this campaign."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getAdminListings(status: String, page: Int): Result<AdminMarketplaceResponse> = runCatching {
        ApiClient.adminApi.getAdminListings(status, page)
    }

    suspend fun reviewListing(listingId: String, action: String, rejectionReason: String?): Result<Unit> {
        return try {
            ApiClient.adminApi.reviewListing(listingId, ReviewSubmissionRequest(action, rejectionReason))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to review this listing."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getAdminOpportunityListings(status: String, page: Int): Result<AdminOpportunityResponse> = runCatching {
        ApiClient.adminApi.getAdminOpportunityListings(status, page)
    }

    suspend fun reviewOpportunityListing(listingId: String, action: String, rejectionReason: String?): Result<Unit> {
        return try {
            ApiClient.adminApi.reviewOpportunityListing(listingId, ReviewSubmissionRequest(action, rejectionReason))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to review this listing."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

        runCatching { ApiClient.adminApi.getJournalistProfiles(status, search, page) }

    // userId, not the JournalistProfile id - the route keys off the
    // target user (see AdminApi's own note).
    suspend fun updateJournalistStatus(userId: String, action: String, reason: String?): Result<Unit> {
        return try {
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this journalist."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun grantJournalistStatus(username: String): Result<Unit> {
        return try {
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to grant journalist status."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getMusicArtists(status: String, query: String?, page: Int): Result<AdminMusicArtistsResponse> =
        runCatching { ApiClient.adminApi.getMusicArtists(status, query, page) }

    suspend fun setMusicArtistVerified(artistId: String, verified: Boolean): Result<Unit> {
        return try {
            ApiClient.adminApi.setMusicArtistVerified(artistId, VerifyArtistRequest(verified))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this artist."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun deleteMusicArtist(artistId: String): Result<Unit> {
        return try {
            ApiClient.adminApi.deleteMusicArtist(artistId)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to delete this artist."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // ─── Support tickets (ADMIN only, server-side) ───────────────────
    suspend fun getSupportTickets(
        status: String,
        priority: String,
        category: String,
        page: Int,
    ): Result<AdminSupportTicketsResponse> = runCatching {
        ApiClient.adminApi.getSupportTickets(status, priority, category, page)
    }

    suspend fun getSupportTicketStats(): Result<AdminSupportStats> = runCatching {
        ApiClient.adminApi.getSupportTicketStats()
    }

    suspend fun getSupportTicket(id: String): Result<AdminSupportTicketDetail> = runCatching {
        ApiClient.adminApi.getSupportTicket(id)
    }

    // assignedTo is passed straight through: an empty string unassigns
    // (the route's own '' branch), anything else has to be a real user
    // id or the route 400s with "Assigned admin not found".
    suspend fun updateSupportTicket(
        id: String,
        status: String,
        priority: String,
        assignedTo: String,
    ): Result<Unit> {
        return try {
            ApiClient.adminApi.updateSupportTicket(id, UpdateSupportTicketRequest(status, priority, assignedTo))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this ticket."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun deleteSupportTicket(id: String): Result<Unit> {
        return try {
            ApiClient.adminApi.deleteSupportTicket(id)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to delete this ticket."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun replyToSupportTicket(id: String, message: String, isInternal: Boolean): Result<AdminTicketReply> {
        return try {
            Result.success(ApiClient.adminApi.replyToSupportTicket(id, AdminTicketReplyRequest(message, isInternal)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to send your reply."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun resolveSupportTicket(id: String, resolution: String): Result<Unit> {
        return try {
            ApiClient.adminApi.resolveSupportTicket(id, ResolveTicketRequest(resolution))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to resolve this ticket."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // ─── Internal ops tooling (ADMIN only, server-side) ──────────────
    suspend fun getAnalytics(): Result<AdminAnalyticsResponse> = runCatching {
        ApiClient.adminApi.getAnalytics()
    }

    suspend fun getAnalyticsGeography(): Result<AdminAnalyticsGeographyResponse> = runCatching {
        ApiClient.adminApi.getAnalyticsGeography()
    }

    // Every filter is passed straight through: null means "no filter"
    // (see AdminApi's own note), and cursor is null for the first page.
    suspend fun getAuditLog(
        action: String?,
        targetType: String?,
        targetId: String?,
        cursor: String?,
    ): Result<AdminAuditLogResponse> = runCatching {
        ApiClient.adminApi.getAuditLog(action, targetType, targetId, cursor)
    }

    // Both storage calls answer a failure as {success:false, error} with
    // a 500, so duskvornErrorMessage() surfaces the route's own wording
    // ("Failed to scan UploadThing storage") rather than a bare status -
    // the same thing the website's own storage page displays.
    suspend fun scanStorage(): Result<AdminStorageScan> {
        return try {
            Result.success(ApiClient.adminApi.scanStorage())
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to scan UploadThing storage."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // Irreversible: deletes every orphan the route's own re-run scan
    // finds eligible. The caller is expected to have confirmed the real
    // count/size with the user first - see AdminStorageScreen.
    suspend fun cleanUpStorage(): Result<AdminStorageCleanupResult> {
        return try {
            Result.success(ApiClient.adminApi.cleanUpStorage())
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to clean up UploadThing storage."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getCharityDisbursements(): Result<AdminCharityDisbursementsResponse> = runCatching {
        ApiClient.adminApi.getCharityDisbursements()
    }

    // The route validates beneficiary/cause/amount/date itself and 400s
    // with a specific message for each, so that message is surfaced
    // verbatim - the form's own checks only exist to stop an obviously
    // incomplete financial record from being sent at all.
    suspend fun recordCharityDisbursement(
        beneficiaryName: String,
        cause: String,
        amount: Double,
        currency: String,
        disbursedAt: String,
        note: String,
        proofUrl: String,
    ): Result<Unit> {
        return try {
            ApiClient.adminApi.recordCharityDisbursement(
                RecordCharityDisbursementRequest(
                    beneficiaryName = beneficiaryName,
                    cause = cause,
                    amount = amount,
                    currency = currency,
                    disbursedAt = disbursedAt,
                    note = note,
                    proofUrl = proofUrl,
                ),
            )
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to record this disbursement."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // ─── Payments (ADMIN only, server-side) ──────────────────────────
    suspend fun getPendingPayments(): Result<List<AdminPaymentRequest>> = runCatching {
        ApiClient.adminApi.getPendingPayments()
    }

    // 400s on a payment another admin already verified ("Payment
    // already processed") - worth surfacing verbatim, so duskvornErrorMessage
    // leads here the same way it does for every other write.
    suspend fun verifyPayment(paymentId: String): Result<Unit> {
        return try {
            ApiClient.adminApi.verifyPayment(VerifyPaymentRequest(paymentId))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to verify this payment."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // ─── Withdrawals (ADMIN only, server-side) ───────────────────────
    suspend fun getWithdrawals(status: String): Result<List<AdminWithdrawal>> = runCatching {
        ApiClient.adminApi.getWithdrawals(status)
    }

    // The approve route can fail after it has already claimed the row
    // (the on-chain transfer itself failing), and its message says the
    // amount went back to the creator's balance - exactly the kind of
    // message that has to reach the admin verbatim rather than as a
    // generic failure.
    suspend fun approveWithdrawal(id: String): Result<Unit> {
        return try {
            ApiClient.adminApi.approveWithdrawal(id)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to approve this withdrawal."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun rejectWithdrawal(id: String): Result<Unit> {
        return try {
            ApiClient.adminApi.rejectWithdrawal(id)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to reject this withdrawal."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // ─── Upgrade requests (ADMIN only, server-side) ──────────────────
    suspend fun getUpgradeRequests(status: String): Result<List<AdminUpgradeRequest>> = runCatching {
        ApiClient.adminApi.getUpgradeRequests(status)
    }

    // action is "approve" or "deny" - see AdminApi's own note.
    suspend fun reviewUpgradeRequest(id: String, action: String): Result<Unit> {
        return try {
            ApiClient.adminApi.reviewUpgradeRequest(id, UpgradeRequestActionRequest(action))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to process this request."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // ─── Plan management (ADMIN only, server-side) ───────────────────
    suspend fun updateUserPlan(userId: String, plan: String): Result<AdminUserPlanResponse> {
        return try {
            Result.success(ApiClient.adminApi.updateUserPlan(userId, UpdateUserPlanRequest(plan)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this user's plan."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // ─── Subscriptions & Billing (ADMIN only, server-side) ───────────
    suspend fun getSubscriptions(
        search: String,
        page: Int,
        plan: String,
        status: String,
    ): Result<AdminSubscriptionsResponse> = runCatching {
        ApiClient.adminApi.getSubscriptions(search, page, plan, status)
    }

    suspend fun getSubscriptionDetail(userId: String): Result<AdminSubscriptionDetailResponse> = runCatching {
        ApiClient.adminApi.getSubscriptionDetail(userId)
    }

    suspend fun grantSubscription(userId: String, plan: String, billingInterval: String): Result<SubscriptionActionResponse> {
        return try {
            Result.success(ApiClient.adminApi.grantSubscription(userId, GrantSubscriptionRequest(plan, billingInterval)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to grant this subscription."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // 409s with "No active subscription to cancel" if another admin (or
    // the user's own lapse) already claimed it - worth surfacing
    // verbatim, hence duskvornErrorMessage ahead of the fallback.
    suspend fun cancelSubscription(userId: String, reason: String?): Result<SubscriptionActionResponse> {
        return try {
            Result.success(ApiClient.adminApi.cancelSubscription(userId, CancelSubscriptionRequest(reason)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to cancel this subscription."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // 409s with "No canceled subscription with remaining time to
    // restore" - same reasoning as cancel above.
    suspend fun restoreSubscription(userId: String): Result<SubscriptionActionResponse> {
        return try {
            Result.success(ApiClient.adminApi.restoreSubscription(userId))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to restore this subscription."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }


}
