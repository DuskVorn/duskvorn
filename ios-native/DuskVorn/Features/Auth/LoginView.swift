import SwiftUI

struct LoginView: View {

    @EnvironmentObject private var session: SessionController
    @StateObject private var viewModel = LoginViewModel()
    @State private var isRegistering = false
    @State private var isResettingPassword = false
    @FocusState private var focusedField: Field?
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private enum Field: Hashable {
        case identifier
        case password
    }

    var body: some View {
        ScrollView {
            VStack(spacing: DuskVornSpacing.xl) {
                header
                if let notice = session.expiryNotice {
                    banner(notice, isError: false)
                }
                if let error = viewModel.errorMessage {
                    banner(error, isError: true)
                }
                if viewModel.isVerificationError {
                    resendVerification
                }
                form
                footer
            }
            .padding(.horizontal, DuskVornSpacing.lg)
            .padding(.vertical, DuskVornSpacing.xxl)
            // Keeps the form a comfortable reading width on iPad and in
            // landscape instead of stretching controls edge to edge.
            .frame(maxWidth: 420)
            .frame(maxWidth: .infinity)
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .sheet(isPresented: $isRegistering) {
            NavigationStack { RegisterView() }
        }
        .sheet(isPresented: $isResettingPassword) {
            NavigationStack { ForgotPasswordView() }
        }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: viewModel.identifier) { _, _ in viewModel.clearError() }
        .onChange(of: viewModel.password) { _, _ in viewModel.clearError() }
    }

    // MARK: - Sections

    private var header: some View {
        VStack(spacing: DuskVornSpacing.md) {
            // The official DuskVorn mark, used exactly as the project ships it.
            Image("DuskVornLogo")
                .resizable()
                .scaledToFit()
                .frame(width: 96, height: 96)
                .accessibilityHidden(true)

            Text(.authWelcomeTitle)
                .font(.largeTitle.weight(.bold))
                .foregroundStyle(DuskVornColor.onSurface)

            Text(.authSignInSubtitle)
                .font(.subheadline)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
                .multilineTextAlignment(.center)
        }
        .padding(.top, DuskVornSpacing.xl)
        .accessibilityElement(children: .combine)
    }

    private var form: some View {
        VStack(spacing: DuskVornSpacing.lg) {
            field(
                label: L10n.string(.authEmailOrUsername),
                placeholder: L10n.string(.authEmailOrUsernamePlaceholder),
                text: $viewModel.identifier,
                field: .identifier,
                isSecure: false
            )

            field(
                label: L10n.string(.authPassword),
                placeholder: L10n.string(.authPassword),
                text: $viewModel.password,
                field: .password,
                isSecure: true
            )

            submitButton
            divider
            AppleSignInButton { message in viewModel.showError(message) }
        }
    }

    /// The "or" rule the website's own login page draws between the
    /// password form and the third-party buttons.
    private var divider: some View {
        HStack(spacing: DuskVornSpacing.md) {
            line
            Text(.authOr)
                .font(.footnote)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
            line
        }
        .accessibilityHidden(true)
    }

    private var line: some View {
        Rectangle()
            .fill(DuskVornColor.outline)
            .frame(height: 1)
            .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private func field(
        label: String,
        placeholder: String,
        text: Binding<String>,
        field: Field,
        isSecure: Bool
    ) -> some View {
        VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
            Text(verbatim: label)
                .font(.footnote.weight(.medium))
                .foregroundStyle(DuskVornColor.onSurfaceMuted)

            Group {
                if isSecure {
                    DuskVornSecureField(prompt: placeholder, text: text, contentType: .password)
                        .submitLabel(.go)
                        .onSubmit { Task { await signIn() } }
                } else {
                    TextField(placeholder, text: text)
                        // `.username` rather than `.emailAddress`: this
                        // field genuinely accepts either, and declaring
                        // email-only makes the keyboard and AutoFill fight
                        // a username entry.
                        .textContentType(.username)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.emailAddress)
                        .submitLabel(.next)
                        .onSubmit { focusedField = .password }
                }
            }
            .focused($focusedField, equals: field)
            .padding(DuskVornSpacing.md)
            .frame(minHeight: DuskVornMetrics.minTouchTarget)
            .background(DuskVornColor.surfaceElevated)
            .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous)
                    .strokeBorder(
                        focusedField == field ? DuskVornColor.red : DuskVornColor.outline,
                        lineWidth: focusedField == field ? 2 : 1
                    )
            )
            .foregroundStyle(DuskVornColor.onSurface)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private var submitButton: some View {
        Button {
            Task { await signIn() }
        } label: {
            ZStack {
                // The spinner replaces the label in place rather than
                // resizing the button, so the layout does not jump.
                Text(viewModel.isSubmitting ? L10nKey.authSigningIn : L10nKey.authSignIn)
                    .opacity(viewModel.isSubmitting ? 0 : 1)
                if viewModel.isSubmitting {
                    ProgressView().tint(.white)
                }
            }
            .font(.headline)
            .frame(maxWidth: .infinity)
            .frame(minHeight: DuskVornMetrics.minTouchTarget + 4)
            .background(viewModel.canSubmit ? DuskVornColor.red : DuskVornColor.red.opacity(0.4))
            .foregroundStyle(.white)
            .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
        }
        .disabled(!viewModel.canSubmit)
        .accessibilityLabel(Text(.authSignIn))
        .accessibilityAddTraits(viewModel.isSubmitting ? [] : .isButton)
    }

    private var footer: some View {
        // Stacks vertically at large Dynamic Type sizes, where the
        // side-by-side line would otherwise truncate or clip.
        let layout = dynamicTypeSize >= .accessibility1
            ? AnyLayout(VStackLayout(spacing: DuskVornSpacing.xs))
            : AnyLayout(HStackLayout(spacing: DuskVornSpacing.xs))

        return VStack(spacing: DuskVornSpacing.lg) {
            Button { isResettingPassword = true } label: {
                Text(.authForgotPassword)
                    .font(.footnote)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
            }
            .buttonStyle(.plain)

            layout {
                Text(.authNoAccount)
                    .font(.footnote)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                Button { isRegistering = true } label: {
                    Text(.authSignUp)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(DuskVornColor.red)
                }
                .buttonStyle(.plain)
            }
        }
    }

    /// Shown only when the server's own rejection said this account's
    /// email is unverified - the same recovery path `app/login/page.tsx`
    /// offers on web, previously built only into `RegisterView` here.
    private var resendVerification: some View {
        VStack(spacing: DuskVornSpacing.sm) {
            if let resendMessage = viewModel.resendMessage {
                Text(verbatim: resendMessage)
                    .font(.footnote)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            Button {
                Task { await viewModel.resendVerification() }
            } label: {
                Text(viewModel.isResendingVerification
                    ? L10nKey.authResendVerificationSending
                    : L10nKey.authResendVerification)
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(DuskVornColor.red)
            }
            .buttonStyle(.plain)
            .disabled(viewModel.isResendingVerification)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func banner(_ message: String, isError: Bool) -> some View {
        HStack(alignment: .top, spacing: DuskVornSpacing.sm) {
            Image(systemName: isError ? "exclamationmark.circle.fill" : "info.circle.fill")
                .foregroundStyle(isError ? DuskVornColor.red : DuskVornColor.blue)
            Text(verbatim: message)
                .font(.footnote)
                .foregroundStyle(DuskVornColor.onSurface)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(DuskVornSpacing.md)
        .background((isError ? DuskVornColor.red : DuskVornColor.blue).opacity(0.12))
        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isStaticText)
    }

    // MARK: -

    private func signIn() async {
        focusedField = nil
        if let user = await viewModel.submit() {
            session.signedIn(user)
        }
    }
}
