package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.BookmarkResponse
import com.duskvorn.social.mobile.network.CreatePostRequest
import com.duskvorn.social.mobile.network.CreateReportRequest
import com.duskvorn.social.mobile.network.FollowListPage
import com.duskvorn.social.mobile.network.LikeResponse
import com.duskvorn.social.mobile.network.Post
import com.duskvorn.social.mobile.network.PollCreateRequest
import com.duskvorn.social.mobile.network.PollVoteRequest
import com.duskvorn.social.mobile.network.PollVoteResponse
import com.duskvorn.social.mobile.network.PostsPage
import com.duskvorn.social.mobile.network.RepostResponse
import com.duskvorn.social.mobile.network.UpdatePostRequest
import com.duskvorn.social.mobile.network.duskvornErrorMessage
import retrofit2.HttpException

/**
 * Thin wrapper around PostsApi for the Home screen's two real feed
 * tabs, the like toggle, and post creation. No caching, ranking, or
 * length/limit logic lives here - the backend (the same explore/
 * following/posts endpoints the website itself uses) already owns
 * that.
 */
class PostsRepository {
    suspend fun getOwnUserId(): Result<String?> = runCatching {
        ApiClient.authApi.getSession().user?.id
    }

    suspend fun getForYouFeed(cursor: String?, forceRefresh: Boolean = false): Result<PostsPage> = runCatching {
        ApiClient.postsApi.getForYouFeed(cursor, refresh = if (forceRefresh) "1" else null)
    }

    suspend fun getFollowingFeed(cursor: String?): Result<PostsPage> = runCatching {
        ApiClient.postsApi.getFollowingFeed(cursor = cursor)
    }

    suspend fun getVideos(cursor: String? = null, startId: String? = null): Result<PostsPage> = runCatching {
        ApiClient.postsApi.getVideos(cursor = cursor, startId = startId)
    }

    suspend fun toggleLike(postId: String): Result<LikeResponse> = runCatching {
        ApiClient.postsApi.toggleLike(postId)
    }

    suspend fun toggleRepost(postId: String): Result<RepostResponse> = runCatching {
        ApiClient.postsApi.toggleRepost(postId)
    }

    suspend fun toggleBookmark(postId: String): Result<BookmarkResponse> = runCatching {
        ApiClient.postsApi.toggleBookmark(postId)
    }

    suspend fun deletePost(postId: String): Result<Unit> = runCatching {
        ApiClient.postsApi.deletePost(postId)
    }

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

    suspend fun createPost(
        content: String,
        quotePostId: String? = null,
        mediaUrls: List<String> = emptyList(),
        mediaType: String? = null,
        scheduledAt: String? = null,
        poll: PollCreateRequest? = null,
        scheduledAtOffsetMinutes: Int? = null,
        type: String? = null,
        company: String? = null,
        location: String? = null,
        applyUrl: String? = null,
        articleBody: String? = null,
    ): Result<Post> {
        return try {
            val request = CreatePostRequest(
                content = content,
                quotePostId = quotePostId,
                imageUrls = mediaUrls.ifEmpty { null },
                mediaType = mediaType,
                scheduledAt = scheduledAt,
                scheduledAtOffsetMinutes = scheduledAtOffsetMinutes,
                poll = poll,
                type = type,
                company = company,
                location = location,
                applyUrl = applyUrl,
                articleBody = articleBody,
            )
            Result.success(ApiClient.postsApi.createPost(request).post)
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't create this post. Please try again."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }

    suspend fun votePoll(pollId: String, optionIndex: Int): Result<PollVoteResponse> = runCatching {
        ApiClient.postsApi.votePoll(pollId, PollVoteRequest(optionIndex))
    }

    suspend fun getPost(postId: String): Result<Post> = runCatching {
        ApiClient.postsApi.getPost(postId)
    }

    suspend fun getReposts(postId: String, cursor: String?): Result<FollowListPage> = runCatching {
        ApiClient.postsApi.getReposts(postId, cursor)
    }

    suspend fun getQuotes(postId: String, cursor: String?): Result<PostsPage> = runCatching {
        val page = ApiClient.postsApi.getQuotes(postId, cursor)
        PostsPage(posts = page.items ?: emptyList(), nextCursor = page.nextCursor)
    }

    suspend fun getHashtagPosts(tag: String): Result<List<Post>> = runCatching {
        ApiClient.postsApi.getHashtagPosts(tag)
    }

    suspend fun updatePost(postId: String, content: String): Result<Post> {
        return try {
            Result.success(ApiClient.postsApi.updatePost(postId, UpdatePostRequest(content)))
        } catch (e: HttpException) {
            Result.failure(Exception(e.duskvornErrorMessage() ?: "Couldn't save this post. Please try again."))
        } catch (e: Exception) {
            Result.failure(Exception(DuskVornErrors.NETWORK))
        }
    }
}
