package com.duskvorn.social.mobile.ui.theme

import androidx.compose.ui.graphics.Color

// Mirrors the DuskVorn palette in tailwind.config.js exactly - this is the
// single native source of truth for DuskVorn brand color, kept in sync by
// hand with the web app's values rather than generated, since there is
// no shared design-token pipeline between the two frontends yet.
val DuskVornRed = Color(0xFFFF2D2D)
val DuskVornDarkRed = Color(0xFFB10000)
val DuskVornWhite = Color(0xFFFFFFFF)
val DuskVornSilver = Color(0xFFBDBDBD)
val DuskVornCharcoal = Color(0xFF0D0D0D)
val DuskVornDeepBlack = Color(0xFF050505)
val DuskVornBlue = Color(0xFF3B82F6)
val DuskVornBlueDark = Color(0xFF1D4ED8)

// Tailwind's green-500 - matches the website's repost/success accent
// (see PostCard.tsx's reposted state: text-green-500) exactly, since
// that's the one UI meaning the DuskVorn palette doesn't already cover.
val DuskVornGreen = Color(0xFF22C55E)

// A short ramp of near-black grays, each a little lighter than the
// last, used only as dark-theme surface elevation levels (see Theme.kt)
// - not part of the website's palette, since the web has no equivalent
// to Android's "lighter = higher" dark-surface convention. Without
// this, every card/sheet/row in dark mode sat on the exact same flat
// charcoal as the page background, with nothing but a hairline divider
// to separate them.
val DuskVornSurfaceDim = Color(0xFF050505)
val DuskVornSurfaceLow = Color(0xFF0A0A0A)
val DuskVornSurfaceContainer = Color(0xFF121212)
val DuskVornSurfaceHigh = Color(0xFF1A1A1A)
val DuskVornSurfaceHighest = Color(0xFF242424)
val DuskVornOutline = Color(0xFF2E2E2E)
val DuskVornOutlineFaint = Color(0xFF1C1C1C)

// Light-theme counterparts of the above - Tailwind's gray-50/100/200,
// matching the website's own light-mode hover/border grays exactly
// (e.g. PostCard.tsx's hover:bg-gray-50/70, border-gray-200).
val DuskVornLightSurfaceContainer = Color(0xFFF9FAFB)
val DuskVornLightSurfaceHigh = Color(0xFFF3F4F6)
val DuskVornLightOutline = Color(0xFFE5E7EB)

// Temporary source-compatibility aliases. Remove only after a repository-wide reference scan and successful native build.
@Deprecated("Use DuskVornRed")
val DuskVornRed = DuskVornRed

@Deprecated("Use DuskVornDarkRed")
val DuskVornDarkRed = DuskVornDarkRed

@Deprecated("Use DuskVornWhite")
val DuskVornWhite = DuskVornWhite

@Deprecated("Use DuskVornSilver")
val DuskVornSilver = DuskVornSilver

@Deprecated("Use DuskVornCharcoal")
val DuskVornCharcoal = DuskVornCharcoal

@Deprecated("Use DuskVornDeepBlack")
val DuskVornDeepBlack = DuskVornDeepBlack

@Deprecated("Use DuskVornBlue")
val DuskVornBlue = DuskVornBlue

@Deprecated("Use DuskVornBlueDark")
val DuskVornBlueDark = DuskVornBlueDark

@Deprecated("Use DuskVornGreen")
val DuskVornGreen = DuskVornGreen

@Deprecated("Use DuskVornSurfaceDim")
val DuskVornSurfaceDim = DuskVornSurfaceDim

@Deprecated("Use DuskVornSurfaceLow")
val DuskVornSurfaceLow = DuskVornSurfaceLow

@Deprecated("Use DuskVornSurfaceContainer")
val DuskVornSurfaceContainer = DuskVornSurfaceContainer

@Deprecated("Use DuskVornSurfaceHigh")
val DuskVornSurfaceHigh = DuskVornSurfaceHigh

@Deprecated("Use DuskVornSurfaceHighest")
val DuskVornSurfaceHighest = DuskVornSurfaceHighest

@Deprecated("Use DuskVornOutline")
val DuskVornOutline = DuskVornOutline

@Deprecated("Use DuskVornOutlineFaint")
val DuskVornOutlineFaint = DuskVornOutlineFaint

@Deprecated("Use DuskVornLightSurfaceContainer")
val DuskVornLightSurfaceContainer = DuskVornLightSurfaceContainer

@Deprecated("Use DuskVornLightSurfaceHigh")
val DuskVornLightSurfaceHigh = DuskVornLightSurfaceHigh

@Deprecated("Use DuskVornLightOutline")
val DuskVornLightOutline = DuskVornLightOutline
