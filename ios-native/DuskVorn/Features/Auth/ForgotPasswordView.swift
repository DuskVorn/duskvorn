import SwiftUI

/// Request a password-reset email.
///
/// Only the *request* happens here. `POST /api/auth/forgot-password`
/// emails a link, and the reset is completed through that link on the
/// web - there is no route that accepts a reset code typed into an app,
/// so this does not pretend to offer one.
///
/// The route answers identically whether or not the address has an
/// account, deliberately, so that it cannot be used to discover which
/// addresses are registered. This screen preserves that: the same
/// confirmation shows either way.
struct ForgotPasswordView: View {

    @Environment(\.dismiss) private var dismiss

    @State private var email = ""
    @State private var isSending = false
    @State private var didSend = false
    @State private var errorText: String?

    private let repository = AuthRepository()

    private var canSend: Bool {
        !isSending && email.contains("@")
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: DuskVornSpacing.lg) {
                Text(.iosAuthForgotTitle)
                    .font(.title3.weight(.bold))
                    .foregroundStyle(DuskVornColor.onSurface)

                Text(.iosAuthForgotBody)
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .fixedSize(horizontal: false, vertical: true)

                TextField(text: $email, prompt: Text(.authEmail), label: { Text(.authEmail) })
                    .labelsHidden()
                    .textContentType(.emailAddress)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .padding(DuskVornSpacing.md)
                    .background(DuskVornColor.surfaceElevated)
                    .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))

                if didSend {
                    Text(.iosAuthForgotSent)
                        .font(.footnote)
                        .foregroundStyle(DuskVornColor.green)
                        .fixedSize(horizontal: false, vertical: true)
                }

                if let errorText {
                    Text(verbatim: errorText)
                        .font(.footnote)
                        .foregroundStyle(DuskVornColor.red)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Button { send() } label: {
                    Text(isSending ? L10nKey.authResendVerificationSending : L10nKey.iosAuthForgotSend)
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: DuskVornMetrics.minTouchTarget)
                        .background(canSend ? DuskVornColor.red : DuskVornColor.surfaceHighest)
                        .foregroundStyle(canSend ? .white : DuskVornColor.onSurfaceMuted)
                        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))
                }
                .buttonStyle(.plain)
                .disabled(!canSend)
            }
            .padding(DuskVornSpacing.lg)
            .frame(maxWidth: DuskVornMetrics.contentMaxWidth, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .navigationTitle(Text(.authForgotPassword))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button { dismiss() } label: { Text(.musicStudioCancel) }
            }
        }
    }

    private func send() {
        Task {
            isSending = true
            defer { isSending = false }
            do {
                try await repository.requestPasswordReset(
                    email: email.trimmingCharacters(in: .whitespacesAndNewlines)
                )
                didSend = true
                errorText = nil
            } catch {
                // Only a genuine failure to reach the route lands here -
                // an unknown address still succeeds, by design.
                errorText = (error as? ApiError)?.serverMessage
                    ?? L10n.string(.authErrTryAgain)
            }
        }
    }
}
