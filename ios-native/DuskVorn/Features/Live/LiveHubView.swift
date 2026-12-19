import SwiftUI

/// Single entry point for both Live formats. Existing room screens and
/// deep links remain unchanged while the two experiences are unified.
struct LiveHubView: View {

    @EnvironmentObject private var navigator: Navigator

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: DuskVornSpacing.lg) {
                Text("Choose how you want to connect. Host an audio-only room or a video room with your camera.")
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .padding(.top, DuskVornSpacing.sm)

                modeCard(
                    title: "Live Audio",
                    detail: "Go live with your voice. Your camera stays off.",
                    symbol: "dot.radiowaves.left.and.right",
                    action: { navigator.push(.liveAudio) }
                )

                modeCard(
                    title: "Live Video",
                    detail: "Go live with your camera and microphone.",
                    symbol: "video",
                    action: { navigator.push(.liveVideo) }
                )
            }
            .padding(DuskVornSpacing.lg)
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .navigationTitle("Live")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func modeCard(
        title: String,
        detail: String,
        symbol: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: DuskVornSpacing.md) {
                Image(systemName: symbol)
                    .font(.title2)
                    .foregroundStyle(DuskVornColor.red)
                    .frame(width: 48, height: 48)
                    .background(DuskVornColor.surfaceElevated, in: RoundedRectangle(cornerRadius: 14))
                VStack(alignment: .leading, spacing: DuskVornSpacing.xs) {
                    Text(title)
                        .font(.headline)
                        .foregroundStyle(DuskVornColor.onSurface)
                    Text(detail)
                        .font(.subheadline)
                        .foregroundStyle(DuskVornColor.onSurfaceMuted)
                        .multilineTextAlignment(.leading)
                }
                Spacer(minLength: DuskVornSpacing.sm)
                Image(systemName: "arrow.right")
                    .foregroundStyle(DuskVornColor.red)
            }
            .padding(DuskVornSpacing.lg)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(DuskVornColor.surface, in: RoundedRectangle(cornerRadius: 18))
            .overlay(RoundedRectangle(cornerRadius: 18).stroke(DuskVornColor.outline, lineWidth: 1))
            .contentShape(RoundedRectangle(cornerRadius: 18))
        }
        .buttonStyle(.plain)
    }
}
