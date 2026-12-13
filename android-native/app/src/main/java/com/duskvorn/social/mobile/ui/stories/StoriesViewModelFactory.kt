package com.duskvorn.social.mobile.ui.stories

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import com.duskvorn.social.mobile.data.StoriesRepository

class StoriesViewModelFactory(private val repository: StoriesRepository) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        return StoriesViewModel(repository) as T
    }
}
