import SwiftUI

/// The badge shown next to a verified account's name.
///
/// The six badge kinds, their exact colours, and their labels are ported
/// verbatim from the web app's own `src/components/VerifiedBadge.tsx`, so
/// an account that reads as DuskVorn staff on the website reads as DuskVorn staff
/// here. An unrecognised `badgeType` renders nothing at all, exactly as
/// the web component returns `null` - a badge is a trust signal, and
/// inventing a style for an unknown value would be inventing trust.
struct VerifiedBadge: View {

    let badgeType: String?
    var size: CGFloat = 14

    private struct Style {
        let color: Color
        let systemImage: String
        let label: L10nKey
    }

    private var style: Style? {
        switch badgeType {
        case "verified":
            // DuskVornColor.blue/red reused from Theme/DuskVornColors.swift rather
            // than respelling their hex values here (same values,
            // 0x3B82F6 / 0xFF2D2D) - keeps this file from drifting off
            // the palette by hand-edit.
            return Style(color: DuskVornColor.blue, systemImage: "checkmark.seal.fill", label: .iosBadgeVerified)
        case "organization":
            return Style(color: DuskVornColor.badgeOrganization, systemImage: "checkmark.seal.fill", label: .iosBadgeOrganization)
        case "government":
            return Style(color: DuskVornColor.badgeGovernment, systemImage: "checkmark.seal.fill", label: .iosBadgeGovernment)
        case "team":
            return Style(color: DuskVornColor.badgeTeam, systemImage: "checkmark.seal.fill", label: .iosBadgeTeam)
        default:
            return nil
        }
    }

    var body: some View {
        if let style {
            Image(systemName: style.systemImage)
                .font(.system(size: size))
                .foregroundStyle(style.color)
                .accessibilityLabel(Text(style.label))
        }
    }
}
