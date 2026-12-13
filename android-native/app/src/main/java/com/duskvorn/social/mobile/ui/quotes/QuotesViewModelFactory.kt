package com.duskvorn.social.mobile.ui.quotes

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import com.duskvorn.social.mobile.data.PostsRepository

class QuotesViewModelFactory(
    private val repository: PostsRepository,
    private val postId: String,
) : ViewModelProvider.Factory {
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        @Suppress("UNCHECKED_CAST")
        return QuotesViewModel(repository, postId) as T
    }
}
