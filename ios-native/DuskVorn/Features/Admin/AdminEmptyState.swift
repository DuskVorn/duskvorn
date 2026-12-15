import SwiftUI

/// The empty-list presentation shared by the admin screens.
///
/// Deliberately its own tiny view rather than reusing
/// `TimelineStateView.empty(systemImage:title:subtitle:)`: that helper
/// takes an `L10nKey`, and the admin console's copy is English-only (see
/// `AdminHomeView`'s doc comment on why) - reusing an existing key here
/// would mean either fabricating a translation this file never actually
/// has, or borrowing a key whose real meaning is a different screen's
/// empty state entirely.
struct AdminEmptyState: View {

    let systemImage: String
    let title: String
    var subtitle: String? = nil

    var body: some View {
        VStack(spacing: DuskVornSpacing.md) {
            Image(systemName: systemImage)
                .font(.largeTitle)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
            Text(verbatim: title)
                .font(.headline)
                .foregroundStyle(DuskVornColor.onSurface)
            if let subtitle {
                Text(verbatim: subtitle)
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .multilineTextAlignment(.center)
            }
        }
        .padding(DuskVornSpacing.xl)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
