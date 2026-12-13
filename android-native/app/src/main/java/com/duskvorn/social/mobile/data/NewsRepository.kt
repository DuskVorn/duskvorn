package com.duskvorn.social.mobile.data

import com.duskvorn.social.mobile.network.ApiClient
import com.duskvorn.social.mobile.network.NewsArticleDetail
import com.duskvorn.social.mobile.network.NewsListResponse

/**
 * DuskVorn News - the same real GET /news and GET /news/{slug} routes the
 * website's /news pages use.
 */
class NewsRepository {
    suspend fun getNews(cursor: String? = null, category: String? = null, limit: Int = 12): Result<NewsListResponse> = runCatching {
        ApiClient.newsApi.getNews(cursor = cursor, category = category, limit = limit)
    }

    suspend fun getArticle(slug: String): Result<NewsArticleDetail> = runCatching {
        ApiClient.newsApi.getArticle(slug).article
    }
}
