import SwiftUI

@MainActor
final class PlayHomeViewModel: ObservableObject {

    enum Phase: Equatable {
        case idle
        case loading
        case loaded(PlayHome)
        case failed(ApiError)
    }

    @Published private(set) var phase: Phase = .idle

    private let repository: PlayRepositoryProtocol

    init(repository: PlayRepositoryProtocol = PlayRepository()) {
        self.repository = repository
    }

    func loadIfNeeded() async {
        if case .idle = phase { await load() }
    }

    func load() async {
        do {
            phase = .loaded(try await repository.home())
        } catch {
            if case .loaded = phase { return }
            phase = .failed(error as? ApiError ?? .transport(underlying: "\(error)"))
        }
    }
}

/// DuskVorn PLAY.
///
/// Today's challenge, what is trending, the top of the leaderboard, and
/// the viewer's own standing - all from `GET /api/play/home`, which
/// serves a signed-out reader too with the personal parts absent.
///
/// Duels (`PlayDuelsView`) are reached from the toolbar's own icon, not
/// shown inline here - the same split PlayScreen.kt makes.
struct PlayHomeView: View {

    @EnvironmentObject private var navigator: Navigator
    @EnvironmentObject private var session: SessionController
    @StateObject private var viewModel = PlayHomeViewModel()

    var body: some View {
        Group {
            switch viewModel.phase {
            case .idle, .loading:
                TimelineStateView.loading()
            case .failed(let error):
                TimelineStateView.error(error) {
                    Task { await viewModel.load() }
                }
            case .loaded(let home):
                content(home)
            }
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .navigationTitle(Text(.navPlay))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            // Matches PlayScreen.kt's own `state.isSignedIn` gate - a
            // signed-out reader can browse and play, but creating a
            // challenge is `POST /api/play/challenges` requiring a
            // session, so the entry point stays hidden rather than
            // reaching a 401 after filling out a whole form.
            if session.currentUser != nil {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        navigator.push(.playDuels)
                    } label: {
                        Image(systemName: "flag.2.crossed")
                    }
                    .accessibilityLabel(Text(.playDuelsTitle))
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        navigator.push(.playCreateChallenge)
                    } label: {
                        Image(systemName: "plus")
                    }
                    .accessibilityLabel(Text(.playCreateChallenge))
                }
            }
        }
        .task { await viewModel.loadIfNeeded() }
    }

    private func content(_ home: PlayHome) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: DuskVornSpacing.xl) {
                if let profile = home.myProfile {
                    standing(profile)
                }
                daily(home.dailyChallenge)
                trending(home.trending)
                leaderboard(home.topLeaderboard)
            }
            .padding(DuskVornSpacing.lg)
            .frame(maxWidth: DuskVornMetrics.contentMaxWidth)
            .frame(maxWidth: .infinity)
        }
        .refreshable { await viewModel.load() }
    }

    /// The viewer's level, XP and streak - every figure computed by the
    /// server's own `xpProgress`, never recalculated here. The level
    /// curve is the backend's to define.
    private func standing(_ profile: PlayProfile) -> some View {
        VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
            HStack {
                Text(.playLevel, ["n": CountFormatting.exact(profile.level)])
                    .font(.headline)
                    .foregroundStyle(DuskVornColor.onSurface)
                Spacer()
                Text(.playXp, ["n": CountFormatting.exact(profile.totalXp)])
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.red)
            }

            ProgressView(value: profile.levelFraction)
                .tint(DuskVornColor.red)

            HStack(spacing: DuskVornSpacing.lg) {
                if let streak = profile.currentStreak {
                    stat(.playLongestStreak, value: streak)
                }
                if let completed = profile.challengesCompleted {
                    stat(.playChallengesCompleted, value: completed)
                }
            }
        }
        .padding(DuskVornSpacing.lg)
        .background(DuskVornColor.surfaceElevated)
        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
        .accessibilityElement(children: .combine)
    }

    private func stat(_ key: L10nKey, value: Int) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(verbatim: CountFormatting.exact(value))
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(DuskVornColor.onSurface)
            Text(key)
                .font(.caption2)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
        }
    }

    @ViewBuilder
    private func daily(_ challenge: PlayChallenge?) -> some View {
        VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
            Text(.playTodaysChallenge)
                .font(.headline)
                .foregroundStyle(DuskVornColor.onSurface)

            if let challenge {
                Button {
                    navigator.push(.playChallenge(id: challenge.id, duelId: nil))
                } label: {
                    PlayChallengeCard(challenge: challenge, isDaily: true)
                }
                .buttonStyle(.plain)
            } else {
                Text(.playNoDailyChallenge)
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
            }
        }
    }

    @ViewBuilder
    private func trending(_ challenges: [PlayChallenge]) -> some View {
        // This build has a player for TRIVIA/MEMORY/LOGIC only - a
        // REACTION or SEQUENCE challenge decodes as `.unknown` and would
        // otherwise show here looking like any other card, only to land
        // on the honest "not supported yet" message the moment it's
        // tapped. Filtered out of browsing instead, matching the Android
        // sibling's `filterPlayableChallenges`.
        let playable = challenges.filter { $0.type != .unknown }
        VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
            Text(.playTrending)
                .font(.headline)
                .foregroundStyle(DuskVornColor.onSurface)

            if playable.isEmpty {
                Text(.playNoTrendingYet)
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
            } else {
                ForEach(playable) { challenge in
                    Button {
                        navigator.push(.playChallenge(id: challenge.id, duelId: nil))
                    } label: {
                        PlayChallengeCard(challenge: challenge, isDaily: false)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    @ViewBuilder
    private func leaderboard(_ entries: [PlayLeaderboardEntry]) -> some View {
        VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
            HStack {
                Text(.playLeaderboard)
                    .font(.headline)
                    .foregroundStyle(DuskVornColor.onSurface)
                Spacer()
                Button {
                    navigator.push(.playLeaderboard)
                } label: {
                    Text(.playViewLeaderboard)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(DuskVornColor.red)
                }
                .buttonStyle(.plain)
            }

            if entries.isEmpty {
                Text(.playNoLeaderboardData)
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
            } else {
                ForEach(entries) { entry in
                    PlayLeaderboardRow(entry: entry)
                }
            }
        }
    }
}

/// One challenge, as a card.
struct PlayChallengeCard: View {

    let challenge: PlayChallenge
    let isDaily: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: DuskVornSpacing.xs) {
            HStack(spacing: DuskVornSpacing.sm) {
                if let key = challenge.type.titleKey {
                    Text(key)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(DuskVornColor.red)
                }
                if let key = challenge.difficulty?.titleKey {
                    Text(key)
                        .font(.caption2)
                        .foregroundStyle(DuskVornColor.onSurfaceMuted)
                }
                Spacer(minLength: 0)
                if isDaily, challenge.alreadyPlayed == true {
                    Text(.playPlayed)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(DuskVornColor.green)
                }
            }

            Text(verbatim: challenge.title)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(DuskVornColor.onSurface)
                .multilineTextAlignment(.leading)
                .fixedSize(horizontal: false, vertical: true)

            if let description = challenge.description, !description.isEmpty {
                Text(verbatim: description)
                    .font(.caption)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .multilineTextAlignment(.leading)
                    .lineLimit(2)
            }

            if let plays = challenge.playCount, plays > 0 {
                Text(.playPlays, ["n": CountFormatting.exact(plays)])
                    .font(.caption2)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
            }
        }
        .padding(DuskVornSpacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(DuskVornColor.surfaceElevated)
        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

/// One leaderboard row.
struct PlayLeaderboardRow: View {

    @EnvironmentObject private var navigator: Navigator

    let entry: PlayLeaderboardEntry

    var body: some View {
        content
            .padding(.vertical, DuskVornSpacing.xs)
            .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private var content: some View {
        if let user = entry.user {
            Button {
                navigator.push(.profile(username: user.username))
            } label: {
                row(user: user)
            }
            .buttonStyle(.plain)
        } else {
            row(user: nil)
        }
    }

    private func row(user: PostAuthor?) -> some View {
        HStack(spacing: DuskVornSpacing.md) {
            if let rank = entry.rank {
                Text(verbatim: CountFormatting.exact(rank))
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .frame(minWidth: 24, alignment: .trailing)
            }
            if let user {
                AvatarView(
                    url: user.avatarUrl,
                    displayName: user.displayName,
                    size: DuskVornMetrics.avatarSmall
                )
                Text(verbatim: user.displayName)
                    .font(.subheadline)
                    .foregroundStyle(DuskVornColor.onSurface)
                    .lineLimit(1)
                VerifiedBadge(badgeType: user.badgeType)
            }
            Spacer(minLength: 0)
            Text(.playXp, ["n": CountFormatting.exact(entry.totalXp)])
                .font(.caption)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
        }
    }
}

/// The full leaderboard.
struct PlayLeaderboardView: View {

    @StateObject private var viewModel = PlayLeaderboardViewModel()

    var body: some View {
        Group {
            switch viewModel.phase {
            case .idle, .loading:
                TimelineStateView.loading()
            case .failed(let error):
                TimelineStateView.error(error) {
                    Task { await viewModel.load() }
                }
            case .loaded:
                if viewModel.entries.isEmpty {
                    TimelineStateView.empty(
                        systemImage: "trophy",
                        title: .playNoLeaderboardData,
                        subtitle: nil
                    )
                } else {
                    ScrollView {
                        LazyVStack(spacing: 0) {
                            ForEach(viewModel.entries) { entry in
                                PlayLeaderboardRow(entry: entry)
                                    .padding(.horizontal, DuskVornSpacing.lg)
                                    .padding(.vertical, DuskVornSpacing.sm)
                                    .overlay(alignment: .bottom) {
                                        Rectangle()
                                            .fill(DuskVornColor.outlineFaint)
                                            .frame(height: 0.5)
                                    }
                            }
                        }
                        .frame(maxWidth: DuskVornMetrics.contentMaxWidth)
                        .frame(maxWidth: .infinity)
                    }
                    .refreshable { await viewModel.load() }
                }
            }
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .navigationTitle(Text(.playLeaderboardTitle))
        .navigationBarTitleDisplayMode(.inline)
        .task { await viewModel.loadIfNeeded() }
    }
}

@MainActor
final class PlayLeaderboardViewModel: ObservableObject {

    enum Phase: Equatable {
        case idle
        case loading
        case loaded
        case failed(ApiError)
    }

    @Published private(set) var entries: [PlayLeaderboardEntry] = []
    @Published private(set) var phase: Phase = .idle

    private let repository: PlayRepositoryProtocol

    init(repository: PlayRepositoryProtocol = PlayRepository()) {
        self.repository = repository
    }

    func loadIfNeeded() async {
        guard phase == .idle else { return }
        await load()
    }

    func load() async {
        if entries.isEmpty { phase = .loading }
        do {
            entries = try await repository.leaderboard()
            phase = .loaded
        } catch {
            if entries.isEmpty {
                phase = .failed(error as? ApiError ?? .transport(underlying: "\(error)"))
            } else {
                phase = .loaded
            }
        }
    }
}
