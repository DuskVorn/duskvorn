import SwiftUI

/// The first screen of the app.
///
/// A chooser, not a form. `LoginView` and `RegisterView` are unchanged
/// and still do all the real work of signing in and signing up - this
/// puts DuskVorn in front of them and offers the three ways in rather than
/// opening on a password field, which is what the design reference asks
/// for and what every social app a new person has used already does.
///
/// Sign in with Apple is offered here as well as inside the form,
/// because it is a one-tap path that needs no form at all; it is the
/// same `AppleSignInButton`, calling the same endpoint.
struct WelcomeView: View {

    @EnvironmentObject private var session: SessionController
    @State private var isSigningIn = false
    @State private var isRegistering = false
    @State private var appleError: String?

    var body: some View {
        ScrollView {
            VStack(spacing: DuskVornSpacing.xl) {
                Spacer(minLength: DuskVornSpacing.xxl)
                hero
                Spacer(minLength: DuskVornSpacing.lg)
                actions
                Spacer(minLength: DuskVornSpacing.lg)
            }
            .padding(.horizontal, DuskVornSpacing.xl)
            .padding(.vertical, DuskVornSpacing.xxl)
            // The same reading width the sign-in form uses, so the two
            // do not jump in size as one replaces the other.
            .frame(maxWidth: 420)
            .frame(maxWidth: .infinity)
            // Fills the screen so the hero sits in the upper half and the
            // buttons near the thumb, rather than both bunching at the
            // top of a tall display.
            .frame(minHeight: minimumContentHeight)
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .scrollBounceBehavior(.basedOnSize)
        .sheet(isPresented: $isSigningIn) {
            NavigationStack {
                LoginView()
                    .navigationTitle(Text(.authSignIn))
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            Button { isSigningIn = false } label: {
                                Text(.actionCancel)
                            }
                        }
                    }
            }
        }
        .sheet(isPresented: $isRegistering) {
            NavigationStack { RegisterView() }
        }
        .alert(
            Text(.iosErrorGenericTitle),
            isPresented: Binding(
                get: { appleError != nil },
                set: { if !$0 { appleError = nil } }
            )
        ) {
            Button { appleError = nil } label: { Text(.actionCancel) }
        } message: {
            Text(verbatim: appleError ?? "")
        }
        // A session that expired or was revoked lands back here. Being
        // told "your session expired" only after tapping Sign in would
        // bury the one piece of information that explains why the app
        // just signed you out, so the form is opened for it.
        .task {
            if session.expiryNotice != nil { isSigningIn = true }
        }
        .onChange(of: session.expiryNotice) { _, notice in
            guard notice != nil else { return }
            isSigningIn = true
        }
    }

    private var minimumContentHeight: CGFloat {
        // A conservative floor rather than a GeometryReader: this only
        // needs to beat the content's natural height on a tall phone,
        // and the ScrollView handles anything shorter.
        560
    }

    // MARK: - Hero

    private var hero: some View {
        VStack(spacing: DuskVornSpacing.lg) {
            // The official DuskVorn mark, used exactly as the project ships
            // it - not recoloured, cropped or redrawn.
            Image("DuskVornLogo")
                .resizable()
                .scaledToFit()
                .frame(width: 120, height: 120)
                .accessibilityHidden(true)

            VStack(spacing: DuskVornSpacing.sm) {
                Text(.authWelcomeTitle)
                    .font(.largeTitle.weight(.bold))
                    .foregroundStyle(DuskVornColor.onSurface)
                    .multilineTextAlignment(.center)

                Text(.aboutSubtitle)
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityElement(children: .combine)
    }

    // MARK: - Actions

    private var actions: some View {
        VStack(spacing: DuskVornSpacing.md) {
            Button {
                isRegistering = true
            } label: {
                Text(.authCreateAccount)
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: DuskVornMetrics.minTouchTarget + 4)
                    .background(DuskVornColor.red)
                    .foregroundStyle(.white)
                    .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
            }
            .buttonStyle(.plain)

            Button {
                isSigningIn = true
            } label: {
                Text(.authSignIn)
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: DuskVornMetrics.minTouchTarget + 4)
                    .foregroundStyle(DuskVornColor.onSurface)
                    .background(DuskVornColor.surfaceElevated)
                    .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous)
                            .strokeBorder(DuskVornColor.outline, lineWidth: 1)
                    )
            }
            .buttonStyle(.plain)

            divider

            AppleSignInButton { message in appleError = message }
        }
    }

    /// The "or" rule the website's own login page draws between the form
    /// and the third-party buttons.
    private var divider: some View {
        HStack(spacing: DuskVornSpacing.md) {
            line
            Text(.authOr)
                .font(.footnote)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
            line
        }
        .padding(.vertical, DuskVornSpacing.xs)
        .accessibilityHidden(true)
    }

    private var line: some View {
        Rectangle()
            .fill(DuskVornColor.outline)
            .frame(height: 1)
            .frame(maxWidth: .infinity)
    }
}
