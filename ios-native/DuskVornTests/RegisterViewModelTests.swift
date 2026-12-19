import XCTest
@testable import ZRPSocial

final class RegisterViewModelTests: XCTestCase {
    @MainActor
    func testCanSubmitRequiresCombinedAgeAndTermsConfirmation() {
        let viewModel = RegisterViewModel(repository: StubAuthRepository())
        viewModel.username = "validname"
        viewModel.email = "person@example.com"
        viewModel.password = "password123"
        viewModel.ageConfirmed = true
        viewModel.termsAccepted = true
        XCTAssertTrue(viewModel.canSubmit)
        viewModel.ageConfirmed = false
        XCTAssertFalse(viewModel.canSubmit)
    }

    @MainActor
    func testCanSubmitRejectsMissingTermsAcceptance() {
        let viewModel = RegisterViewModel(repository: StubAuthRepository())
        viewModel.username = "validname"
        viewModel.email = "person@example.com"
        viewModel.password = "password123"
        viewModel.ageConfirmed = true
        viewModel.termsAccepted = false
        XCTAssertFalse(viewModel.canSubmit)
    }
}

private struct StubAuthRepository: AuthRepositoryProtocol {
    func login(identifier: String, password: String) async throws -> CurrentUser { throw ApiError.unauthorized }
    func loginWithApple(_ credential: AppleSignInCredential) async throws -> CurrentUser { throw ApiError.unauthorized }
    func restoreSession() async throws -> CurrentUser? { nil }
    func logout() async {}
    func register(_ request: RegistrationRequest) async throws {}
    func checkUsername(_ username: String) async throws -> UsernameAvailability { throw ApiError.unauthorized }
    func resendVerification(identifier: String) async throws {}
    func requestPasswordReset(email: String) async throws {}
}
