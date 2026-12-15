package com.duskvorn.social.mobile

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Regression coverage for web-only reset and verification links on both
 * the DuskVorn domain and the retained legacy domain. */
class DeepLinkRoutingTest {

    @Test
    fun `DuskVorn reset-password link with a token is web-only`() {
        assertTrue(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/reset-password/abc123"))
        assertTrue(isWebOnlyDeepLinkPath(host = "duskvorn.com", path = "/reset-password/abc123"))
    }

    @Test
    fun `DuskVorn and legacy verify-email links are web-only`() {
        assertTrue(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/verify-email"))
        assertTrue(isWebOnlyDeepLinkPath(host = "duskvorn.com", path = "/verify-email"))
        assertTrue(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/verify-email"))
    }

    @Test
    fun `bare reset-password path with no token is not matched`() {
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/reset-password"))
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/reset-password/"))
    }

    @Test
    fun `ordinary native routes are never redirected to the browser`() {
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/"))
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/profile/someone"))
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/post/123"))
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/messages"))
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/hashtag/duskvorn"))
    }

    @Test
    fun `an unrelated host is never redirected`() {
        assertFalse(isWebOnlyDeepLinkPath(host = "evil.example", path = "/reset-password/abc123"))
        assertFalse(isWebOnlyDeepLinkPath(host = null, path = "/verify-email"))
    }

    @Test
    fun `a null path never matches`() {
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = null))
    }

    @Test
    fun `path is case-sensitive and does not fuzzy-match a similar route`() {
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/Verify-Email"))
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/verify-emails"))
        assertFalse(isWebOnlyDeepLinkPath(host = "www.duskvorn.com", path = "/not-reset-password/abc"))
    }
}
