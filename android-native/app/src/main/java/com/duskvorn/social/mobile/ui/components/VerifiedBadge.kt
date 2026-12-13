package com.duskvorn.social.mobile.ui.components

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Newspaper
import androidx.compose.material.icons.filled.RssFeed
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.duskvorn.social.mobile.ui.theme.Spacing
import com.duskvorn.social.mobile.ui.theme.DuskVornBlue
import com.duskvorn.social.mobile.ui.theme.DuskVornRed

/**
 * The same real per-account badge the website's VerifiedBadge.tsx
 * renders next to a name - same badgeType values, same real per-type
 * color, same per-type glyph (BadgeCheck for every type except
 * journalist's distinct Newspaper), sourced from the same badgeType
 * field every user-identity response already carries (PostAuthor/
 * UserProfile/SearchUser/MobileUser). Not a native reinterpretation: a
 * badgeType this map doesn't recognize (or null) renders nothing,
 * exactly like the website's own fallback.
 */
private data class BadgeStyle(val color: Color, val label: String, val icon: ImageVector)

// Icons.Filled.Verified is the same seal-with-checkmark-cutout shape as
// web's BadgeCheck glyph (unlike a plain filled circle), already used
// elsewhere in this app (NotificationsScreen's Verified filter tab).
private val BadgeCheckIcon = Icons.Filled.Verified

private val BadgeStyles: Map<String, BadgeStyle> = mapOf(
    // DuskVornBlue/DuskVornRed reused from ui/theme/Color.kt rather than respelling
    // their hex values here - same values (0xFF3B82F6 / 0xFFFF2D2D), just
    // via the token so this file can't drift from the palette by hand-edit.
    "verified" to BadgeStyle(DuskVornBlue, "Verified account", BadgeCheckIcon),
    "organization" to BadgeStyle(Color(0xFFFFD700), "Verified organization", BadgeCheckIcon),
    "government" to BadgeStyle(Color(0xFF9CA3AF), "Government official", BadgeCheckIcon),
    "team" to BadgeStyle(Color(0xFFEF4444), "DuskVorn Team", BadgeCheckIcon),
    // The website deliberately gives this one a different glyph
    // (Newspaper, not BadgeCheck) so it's never visually confused with
    // the "team" staff badge despite both leaning on DuskVorn red - matched
    // here rather than reusing the same seal shape for both.
    "journalist" to BadgeStyle(DuskVornRed, "Verified Journalist", Icons.Filled.Newspaper),
    // DuskVorn News Network editorial feed (DuskVorn News World, DuskVorn Travel, ...).
    // Same DuskVorn brand red as journalist because both mark official DuskVorn
    // editorial identities, but an RssFeed glyph so an automated feed is
    // never mistaken for a verified human journalist - matches
    // VerifiedBadge.tsx's "editorial" entry exactly.
    "editorial" to BadgeStyle(DuskVornRed, "Official DuskVorn editorial feed (automated)", Icons.Filled.RssFeed),
)

/**
 * The three sizes this badge is ever drawn at, named rather than
 * respelled as a dp literal per screen.
 *
 * Web draws it at a single 16px because its layouts are one density;
 * here a display name in a profile header and a name in a dense
 * notification row are genuinely different type sizes, so the badge
 * tracks them.
 */
object BadgeSize {
    /** Dense secondary rows - notifications, a quoted post's byline. */
    val small = 14.dp

    /** The default: inline with a name in a list row or post header. */
    val default = 16.dp

    /** A profile header's display name. */
    val large = 20.dp
}

/**
 * @param leadingGap space between the name this badge follows and the
 *   badge itself. Owned by the component on purpose: it was previously
 *   left to each call site, and across the app's 30-odd usages that
 *   produced 2dp, 3dp, 4dp, 6dp and no gap at all, so the badge sat a
 *   different distance from the name on nearly every screen. Pass
 *   0.dp for the rare case where the badge is not following text.
 * @param trailingGap space after the badge, for the few rows that
 *   continue with more text on the same line (notifications).
 */
@Composable
fun VerifiedBadge(
    badgeType: String?,
    size: Dp = BadgeSize.default,
    leadingGap: Dp = Spacing.xs,
    trailingGap: Dp = 0.dp,
    modifier: Modifier = Modifier,
) {
    val style = badgeType?.let { BadgeStyles[it] } ?: return
    Icon(
        imageVector = style.icon,
        contentDescription = style.label,
        tint = style.color,
        modifier = modifier
            .padding(start = leadingGap, end = trailingGap)
            .size(size),
    )
}
