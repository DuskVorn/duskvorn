import SwiftUI

/// Who applied to one of your listings, and what you decided.
///
/// `GET /api/opportunity/{id}/applications` is poster-or-staff only and
/// answers 403 to everyone else. That 403 is shown as the route words
/// it rather than translated into a generic failure - it is the correct
/// answer, not an error, and it says why.
struct OpportunityApplicantsView: View {

    let listingId: String

    @EnvironmentObject private var navigator: Navigator

    @State private var applicants: [OpportunityApplicant] = []
    @State private var cursor: String?
    @State private var phase: Phase = .loading
    @State private var isPaging = false

    private let repository = OpportunityRepository()

    private enum Phase: Equatable {
        case loading
        case loaded
        case failed(ApiError)
    }

    var body: some View {
        Group {
            switch phase {
            case .loading:
                TimelineStateView.loading()
            case .failed(let error):
                TimelineStateView.error(error) { Task { await load() } }
            case .loaded:
                if applicants.isEmpty {
                    TimelineStateView.empty(
                        systemImage: "person.2",
                        title: .opportunityNoApplicantsYet,
                        subtitle: nil
                    )
                } else {
                    list
                }
            }
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .navigationTitle(Text(.opportunityApplicants))
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
    }

    private var list: some View {
        ScrollView {
            LazyVStack(spacing: DuskVornSpacing.md) {
                ForEach(applicants) { applicant in
                    row(applicant)
                }
                if cursor != nil {
                    ProgressView()
                        .tint(DuskVornColor.red)
                        .padding(DuskVornSpacing.lg)
                        .task { await page() }
                }
            }
            .padding(DuskVornSpacing.lg)
            .frame(maxWidth: DuskVornMetrics.contentMaxWidth)
            .frame(maxWidth: .infinity)
        }
        .refreshable { await load() }
    }

    private func row(_ applicant: OpportunityApplicant) -> some View {
        VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
            HStack(alignment: .top, spacing: DuskVornSpacing.sm) {
                if let person = applicant.applicant {
                    Button {
                        navigator.push(.profile(username: person.username))
                    } label: {
                        HStack(spacing: DuskVornSpacing.sm) {
                            AvatarView(url: person.avatarUrl, displayName: person.displayName, size: 36)
                            VStack(alignment: .leading, spacing: 0) {
                                HStack(spacing: 2) {
                                    Text(verbatim: person.displayName)
                                        .font(.subheadline.weight(.semibold))
                                        .foregroundStyle(DuskVornColor.onSurface)
                                    VerifiedBadge(badgeType: person.badgeType, size: 12)
                                }
                                Text(verbatim: "@" + person.username)
                                    .font(.caption)
                                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                            }
                        }
                    }
                    .buttonStyle(.plain)
                }
                Spacer(minLength: 0)
                if let key = applicant.status.titleKey {
                    Text(key)
                        .font(.caption2.weight(.semibold))
                        .padding(.horizontal, DuskVornSpacing.sm)
                        .padding(.vertical, DuskVornSpacing.xs)
                        .background(tint(applicant.status).opacity(0.15))
                        .foregroundStyle(tint(applicant.status))
                        .clipShape(Capsule())
                }
            }

            if let note = applicant.coverNote, !note.isEmpty {
                Text(verbatim: note)
                    .font(.footnote)
                    .foregroundStyle(DuskVornColor.onSurface)
                    .fixedSize(horizontal: false, vertical: true)
            }

            // Only the three statuses the route lets a listing owner
            // set. WITHDRAWN belongs to the applicant, and offering it
            // here would produce a 403 saying exactly that.
            HStack(spacing: DuskVornSpacing.sm) {
                decisionButton(.reviewed, for: applicant, tint: DuskVornColor.blue)
                decisionButton(.accepted, for: applicant, tint: DuskVornColor.green)
                decisionButton(.rejected, for: applicant, tint: DuskVornColor.red)
                Spacer(minLength: 0)
            }
        }
        .padding(DuskVornSpacing.md)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(
            RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous)
                .strokeBorder(DuskVornColor.outline, lineWidth: 1)
        )
    }

    @ViewBuilder
    private func decisionButton(
        _ status: OpportunityApplicationStatus,
        for applicant: OpportunityApplicant,
        tint: Color
    ) -> some View {
        if let key = status.titleKey {
            Button {
                decide(applicant, status)
            } label: {
                Text(key)
                    .font(.caption.weight(.medium))
                    .padding(.horizontal, DuskVornSpacing.sm)
                    .padding(.vertical, DuskVornSpacing.xs)
                    .overlay(
                        Capsule().strokeBorder(
                            applicant.status == status ? tint : DuskVornColor.outline,
                            lineWidth: 1
                        )
                    )
            }
            .buttonStyle(.plain)
            .foregroundStyle(applicant.status == status ? tint : DuskVornColor.onSurfaceMuted)
            .disabled(applicant.status == status)
        }
    }

    private func tint(_ status: OpportunityApplicationStatus) -> Color {
        switch status {
        case .pending: return DuskVornColor.amber
        case .reviewed: return DuskVornColor.blue
        case .accepted: return DuskVornColor.green
        case .rejected: return DuskVornColor.red
        case .withdrawn, .unknown: return DuskVornColor.onSurfaceMuted
        }
    }

    private func decide(_ applicant: OpportunityApplicant, _ status: OpportunityApplicationStatus) {
        Task {
            try? await repository.setApplicationStatus(
                applicationId: applicant.id,
                status: status
            )
            await load()
        }
    }

    private func load() async {
        if applicants.isEmpty { phase = .loading }
        do {
            let page = try await repository.applicants(listingId: listingId, cursor: nil)
            applicants = page.applications
            cursor = page.nextCursor
            phase = .loaded
        } catch ApiError.cancelled {
            return
        } catch {
            if applicants.isEmpty {
                phase = .failed(error as? ApiError ?? .transport(underlying: "\(error)"))
            }
        }
    }

    private func page() async {
        guard let current = cursor, !isPaging else { return }
        isPaging = true
        defer { isPaging = false }
        do {
            let next = try await repository.applicants(listingId: listingId, cursor: current)
            let known = Set(applicants.map(\.id))
            applicants.append(contentsOf: next.applications.filter { !known.contains($0.id) })
            cursor = next.nextCursor
        } catch {
            cursor = nil
        }
    }
}
