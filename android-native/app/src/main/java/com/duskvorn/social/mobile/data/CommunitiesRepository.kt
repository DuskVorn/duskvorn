package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.CommunityDetailResponse
import com.duskvorn.social.mobile.network.CommunityMembershipResponse
import com.duskvorn.social.mobile.network.CommunitySummary
import com.duskvorn.social.mobile.network.CreateCommunityRequest
import com.duskvorn.social.mobile.network.CreateReportRequest
import com.duskvorn.social.mobile.network.PollVoteRequest
import com.duskvorn.social.mobile.network.PostsPage
import com.duskvorn.social.mobile.network.duskvornErrorMessage
import retrofit2.HttpException

class CommunitiesRepository {
    suspend fun getCommunities(category: String?, search: String?): Result<List<CommunitySummary>> {
        return try {
            Result.success(ApiClient.communitiesApi.getCommunities(category, search, null).items)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't load communities. Please try again."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getCommunity(id: String): Result<CommunityDetailResponse> {
        return try {
            Result.success(ApiClient.communitiesApi.getCommunity(id))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't load this community."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun createCommunity(
        name: String,
        description: String,
        category: String,
        hashtag: String,
    ): Result<CommunitySummary> {
        return try {
            val response = ApiClient.communitiesApi.createCommunity(
                CreateCommunityRequest(name = name, description = description, category = category, hashtag = hashtag),
            )
            Result.success(response.community)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't create this community."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun joinCommunity(id: String): Result<CommunityMembershipResponse> {
        return try {
            Result.success(ApiClient.communitiesApi.joinCommunity(id))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't join this community."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun leaveCommunity(id: String): Result<CommunityMembershipResponse> {
        return try {
            Result.success(ApiClient.communitiesApi.leaveCommunity(id))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't leave this community."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun deleteCommunity(id: String): Result<Unit> {
        return try {
            ApiClient.communitiesApi.deleteCommunity(id)
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't delete this community. Try again."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun getCommunityFeed(id: String, cursor: String?): Result<PostsPage> {
        return try {
            Result.success(ApiClient.communitiesApi.getCommunityFeed(id, cursor))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't load this community's posts."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun toggleLike(postId: String) = runCatching { ApiClient.postsApi.toggleLike(postId) }
    suspend fun toggleRepost(postId: String) = runCatching { ApiClient.postsApi.toggleRepost(postId) }
    suspend fun toggleBookmark(postId: String) = runCatching { ApiClient.postsApi.toggleBookmark(postId) }
    suspend fun votePoll(pollId: String, optionIndex: Int) =
        runCatching { ApiClient.postsApi.votePoll(pollId, PollVoteRequest(optionIndex)) }

    suspend fun reportPost(postId: String, reason: String, details: String?): Result<Unit> {
        return try {
            ApiClient.reportsApi.createReport(CreateReportRequest(postId = postId, reason = reason, details = details))
            Result.success(Unit)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't submit this report. Please try again."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }
}
