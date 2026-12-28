import Foundation

/// Dormant internal API adapter reserved for a future first-party AI service.
/// The current iOS screen does not instantiate it; the backend currently
/// returns HTTP 503 and no third-party model provider is contacted.
struct AiRepository {
    // Intentionally no request implementation while private AI is disabled.
}
