import SwiftUI

/// Privacy-first placeholder while DuskVorn's private AI infrastructure is
/// unavailable. This view intentionally makes no network request.
struct AiChatView: View {
    var body: some View {
        VStack(spacing: DuskVornSpacing.md) {
            Image(systemName: "sparkles")
                .font(.largeTitle)
                .foregroundStyle(DuskVornColor.red)

            Text("DuskVorn AI")
                .font(.headline)
                .foregroundStyle(DuskVornColor.onSurface)

            Text(.nativePaymentUnavailableTitle)
                .font(.subheadline)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
                .multilineTextAlignment(.center)
        }
        .padding(DuskVornSpacing.xl)
        .frame(maxWidth: DuskVornMetrics.contentMaxWidth)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(DuskVornColor.background.ignoresSafeArea())
        .navigationTitle(Text(.navAiAssistant))
        .navigationBarTitleDisplayMode(.inline)
    }
}
