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
import com.duskvorn.social.mobile.network.AdminHelpResponse
import com.duskvorn.social.mobile.network.AdminHelpWithdrawal
import com.duskvorn.social.mobile.network.AdminJournalistsResponse
import com.duskvorn.social.mobile.network.AdminMarketplaceResponse
import com.duskvorn.social.mobile.network.AdminMusicArtistsResponse
import com.duskvorn.social.mobile.network.AdminNewsCycleResult
import com.duskvorn.social.mobile.network.AdminNewsFeedsResponse
import com.duskvorn.social.mobile.network.AdminNewsNetworkStatusResponse
import com.duskvorn.social.mobile.network.AdminNewsProvisionResponse
import com.duskvorn.social.mobile.network.AdminNewsPublicationsResponse
import com.duskvorn.social.mobile.network.AdminNewsResponse
import com.duskvorn.social.mobile.network.AdminNewsSeedResponse
import com.duskvorn.social.mobile.network.AdminNewsSourceVerifyResponse
import com.duskvorn.social.mobile.network.AdminNewsSourcesResponse
import com.duskvorn.social.mobile.network.AdminNewsStoriesResponse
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
import com.duskvorn.social.mobile.network.GrantJournalistRequest
import com.duskvorn.social.mobile.network.GrantSubscriptionRequest
import com.duskvorn.social.mobile.network.JournalistActionRequest
import com.duskvorn.social.mobile.network.NewsStoryActionRequest
import com.duskvorn.social.mobile.network.ProvisionNewsFeedsRequest
import com.duskvorn.social.mobile.network.RemoveNewsPublicationRequest
import com.duskvorn.social.mobile.network.ResolveAppealRequest
import com.duskvorn.social.mobile.network.ResolveTicketRequest
import com.duskvorn.social.mobile.network.RecordCharityDisbursementRequest
import com.duskvorn.social.mobile.network.ReviewAdRequest
import com.duskvorn.social.mobile.network.ReviewNewsArticleRequest
import com.duskvorn.social.mobile.network.ReviewSubmissionRequest
import com.duskvorn.social.mobile.network.SaveNewsArticleRequest
import com.duskvorn.social.mobile.network.SubscriptionActionResponse
import com.duskvorn.social.mobile.network.ToggleBanResponse
import com.duskvorn.social.mobile.network.UpdateNewsAutomationRequest
import com.duskvorn.social.mobile.network.UpdateNewsFeedRequest
import com.duskvorn.social.mobile.network.UpdateNewsSourceRequest
import com.duskvorn.social.mobile.network.UpdateReportRequest
import com.duskvorn.social.mobile.network.UpdateSupportTicketRequest
import com.duskvorn.social.mobile.network.UpdateUserPlanRequest
import com.duskvorn.social.mobile.network.UpdateUserRoleRequest
import com.duskvorn.social.mobile.network.UpgradeRequestActionRequest
import com.duskvorn.social.mobile.network.VerifyArtistRequest
import com.duskvorn.social.mobile.network.VerifyPaymentRequest
import com.duskvorn.social.mobile.network.buildNamedFileMultipart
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

    suspend fun getAdminHelpCampaigns(status: String, page: Int): Result<AdminHelpResponse> = runCatching {
        ApiClient.adminApi.getAdminHelpCampaigns(status, page)
    }

    suspend fun reviewHelpCampaign(campaignId: String, action: String, rejectionReason: String?): Result<Unit> {
        return try {
            ApiClient.adminApi.reviewHelpCampaign(campaignId, ReviewSubmissionRequest(action, rejectionReason))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to review this campaign."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getJournalistProfiles(status: String?, search: String?, page: Int): Result<AdminJournalistsResponse> =
        runCatching { ApiClient.adminApi.getJournalistProfiles(status, search, page) }

    // userId, not the JournalistProfile id - the route keys off the
    // target user (see AdminApi's own note).
    suspend fun updateJournalistStatus(userId: String, action: String, reason: String?): Result<Unit> {
        return try {
            ApiClient.adminApi.updateJournalistStatus(userId, JournalistActionRequest(action, reason))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this journalist."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun grantJournalistStatus(username: String): Result<Unit> {
        return try {
            ApiClient.adminApi.grantJournalistStatus(GrantJournalistRequest(username))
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

    // ─── HELP campaign withdrawals (ADMIN only, server-side) ─────────
    suspend fun getHelpWithdrawals(status: String): Result<List<AdminHelpWithdrawal>> = runCatching {
        ApiClient.adminApi.getHelpWithdrawals(status)
    }

    suspend fun approveHelpWithdrawal(id: String): Result<Unit> {
        return try {
            ApiClient.adminApi.approveHelpWithdrawal(id)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to approve this withdrawal."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun rejectHelpWithdrawal(id: String): Result<Unit> {
        return try {
            ApiClient.adminApi.rejectHelpWithdrawal(id)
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

    // ─── DuskVorn News CMS (STAFF, server-side) ───────────────────────────
    // requireStaff, not requireAdmin - a MODERATOR really can run the
    // News desk, same as reports/posts/appeals (see AdminApi's own
    // note), so nothing here is gated client-side either.
    suspend fun getNewsArticles(
        status: String,
        category: String,
        search: String,
        page: Int,
        limit: Int,
    ): Result<AdminNewsResponse> = runCatching {
        ApiClient.adminApi.getNewsArticles(status, category, search, page, limit)
    }

    // The route 409s on a slug another article already owns and 400s on
    // an authorId that isn't a real user - both messages name the exact
    // problem and have to reach the editor verbatim, which is why
    // duskvornErrorMessage() leads here as it does for every other write.
    suspend fun createNewsArticle(request: SaveNewsArticleRequest): Result<Unit> {
        return try {
            ApiClient.adminApi.createNewsArticle(request)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to create this article."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun updateNewsArticle(id: String, request: SaveNewsArticleRequest): Result<Unit> {
        return try {
            ApiClient.adminApi.updateNewsArticle(id, request)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this article."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // status is "PUBLISHED" (approve) or "REJECTED" (send back);
    // reviewNote is left null on approve so the route never touches the
    // stored note - see ReviewNewsArticleRequest's own KDoc.
    suspend fun reviewNewsArticle(id: String, status: String, reviewNote: String?): Result<Unit> {
        return try {
            ApiClient.adminApi.reviewNewsArticle(id, ReviewNewsArticleRequest(status, reviewNote))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to review this article."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun deleteNewsArticle(id: String): Result<Unit> {
        return try {
            ApiClient.adminApi.deleteNewsArticle(id)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to delete this article."))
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

    // ─── News Network (reads staff-wide, every write ADMIN-only) ─────
    // The five reads the console opens with are requireStaff; every
    // write below is requireAdmin server-side (see AdminApi's own note),
    // so a MODERATOR who somehow reached this screen would still be
    // refused by the route on any action.
    suspend fun getNewsNetworkStatus(): Result<AdminNewsNetworkStatusResponse> = runCatching {
        ApiClient.adminApi.getNewsNetworkStatus()
    }

    suspend fun getNewsNetworkFeeds(): Result<AdminNewsFeedsResponse> = runCatching {
        ApiClient.adminApi.getNewsNetworkFeeds()
    }

    suspend fun getNewsNetworkSources(): Result<AdminNewsSourcesResponse> = runCatching {
        ApiClient.adminApi.getNewsNetworkSources()
    }

    suspend fun getNewsNetworkStories(limit: Int): Result<AdminNewsStoriesResponse> = runCatching {
        ApiClient.adminApi.getNewsNetworkStories(limit)
    }

    suspend fun getNewsNetworkPublications(limit: Int): Result<AdminNewsPublicationsResponse> = runCatching {
        ApiClient.adminApi.getNewsNetworkPublications(limit)
    }

    suspend fun setNewsAutomationPaused(paused: Boolean): Result<Unit> {
        return try {
            ApiClient.adminApi.updateNewsAutomation(UpdateNewsAutomationRequest(paused))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update the automation setting."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // 429s once four manual cycles have been run in an hour, and that
    // message ("Too many requests...") is exactly what the admin needs
    // to see - hence duskvornErrorMessage ahead of the fallback, as
    // everywhere else. A 200 can still carry ran=false with a reason
    // (paused, or another cycle holds the lock), which is a real result
    // the caller reports rather than an error.
    suspend fun runNewsNetworkCycle(): Result<AdminNewsCycleResult> {
        return try {
            Result.success(ApiClient.adminApi.runNewsNetworkCycle().result)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "The cycle failed to run."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // scope is "pilot" or "all". Both create every feed DISABLED, and
    // re-running is safe: existing feeds are refreshed without losing an
    // admin's enable/disable or cadence choices.
    suspend fun provisionNewsFeeds(scope: String): Result<AdminNewsProvisionResponse> {
        return try {
            Result.success(ApiClient.adminApi.provisionNewsFeeds(ProvisionNewsFeedsRequest(scope)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to provision the editorial feeds."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun setNewsFeedEnabled(feedId: String, enabled: Boolean): Result<Unit> {
        return try {
            ApiClient.adminApi.updateNewsFeed(feedId, UpdateNewsFeedRequest(enabled))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this feed."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // field is "avatarFile" or "coverFile" - the route decides which
    // image it is from which form field arrives, so this is passed
    // through rather than inferred anywhere else.
    suspend fun uploadNewsFeedImage(
        feedId: String,
        contentResolver: ContentResolver,
        uri: Uri,
        field: String,
    ): Result<Unit> {
        return try {
            ApiClient.adminApi.uploadNewsFeedImage(feedId, buildNamedFileMultipart(contentResolver, uri, field))
            Result.success(Unit)
        } catch (e: HttpException) {
            // The route's own validation messages (wrong type, over 5MB)
            // are the useful ones here.
            Result.failure(Exception(e.duskvornErrorMessage() ?: "That upload failed."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun seedNewsSources(): Result<AdminNewsSeedResponse> {
        return try {
            Result.success(ApiClient.adminApi.seedNewsSources())
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to install the starter sources."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun setNewsSourceEnabled(sourceId: String, enabled: Boolean): Result<Unit> {
        return try {
            ApiClient.adminApi.updateNewsSource(sourceId, UpdateNewsSourceRequest(enabled = enabled))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to update this source."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun clearNewsSourceBackoff(sourceId: String): Result<Unit> {
        return try {
            ApiClient.adminApi.updateNewsSource(sourceId, UpdateNewsSourceRequest(clearBackoff = true))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to clear the backoff."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // A failed verification comes back as a 200 with ok=false, so this
    // succeeds with the report and lets the caller present it - only a
    // transport/auth failure is a Result.failure here.
    suspend fun verifyNewsSource(sourceId: String): Result<AdminNewsSourceVerifyResponse> {
        return try {
            Result.success(ApiClient.adminApi.verifyNewsSource(sourceId))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Verification failed."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun rejectNewsStory(storyId: String, reason: String): Result<Unit> {
        return try {
            ApiClient.adminApi.updateNewsStory(storyId, NewsStoryActionRequest(action = "reject", reason = reason))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to reject this story."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    // The note is appended visibly to every live post for the story
    // rather than the original being rewritten, so this changes what
    // readers already saw - never fired without a confirmation.
    suspend fun correctNewsStory(storyId: String, note: String): Result<Unit> {
        return try {
            ApiClient.adminApi.updateNewsStory(storyId, NewsStoryActionRequest(action = "correct", note = note))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to publish the correction."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun removeNewsPublication(publicationId: String, reason: String): Result<Unit> {
        return try {
            ApiClient.adminApi.removeNewsPublication(publicationId, RemoveNewsPublicationRequest(reason))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Failed to remove this post."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }
}
