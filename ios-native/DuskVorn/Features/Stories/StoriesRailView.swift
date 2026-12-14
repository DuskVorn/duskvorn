import SwiftUI

/// The horizontal rail of story rings above the feed.
///
/// Renders nothing at all when there are no unexpired stories, rather
/// than an empty strip: `GET /api/stories` returns only the viewer's own
/// stories and those of accounts they follow, so an empty result is the
/// normal state for a new account.
struct StoriesRailView: View {

    let groups: [StoryGroup]
    let onOpen: (StoryGroup) -> Void
    let onCreate: () -> Void

    @EnvironmentObject private var session: SessionController

    private let ringSize: CGFloat = 62

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: DuskVornSpacing.md) {
                createButton
                ForEach(groups) { group in
                    ring(for: group)
                }
            }
            .padding(.horizontal, DuskVornSpacing.lg)
            .padding(.vertical, DuskVornSpacing.md)
        }
        .background(DuskVornColor.background)
        .overlay(alignment: .bottom) {
            Rectangle().fill(DuskVornColor.outlineFaint).frame(height: 0.5)
        }
    }

    private var createButton: some View {
        Button(action: onCreate) {
            VStack(spacing: DuskVornSpacing.xs) {
                ZStack(alignment: .bottomTrailing) {
                    AvatarView(
                        url: session.currentUser?.avatarUrl,
                        displayName: session.currentUser?.displayName ?? "",
                        size: ringSize - 6
                    )
                    Image(systemName: "plus.circle.fill")
                        .font(.system(size: 20))
                        .foregroundStyle(DuskVornColor.red, DuskVornColor.background)
                }
                .frame(width: ringSize, height: ringSize)

                Text(.storiesYourStory)
                    .font(.caption2)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .lineLimit(1)
            }
            .frame(width: 72)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(.storiesAddStory))
    }

    private func ring(for group: StoryGroup) -> some View {
        Button {
            onOpen(group)
        } label: {
            VStack(spacing: DuskVornSpacing.xs) {
                AvatarView(
                    url: group.user.avatarUrl,
                    displayName: group.user.displayName,
                    size: ringSize - 8
                )
                .padding(3)
                .overlay(
                    Circle().strokeBorder(
                        // A fully-seen group drops to a flat outline, the
                        // same signal the web and Android rails use.
                        group.isFullyViewed
                            ? AnyShapeStyle(DuskVornColor.outline)
                            : AnyShapeStyle(
                                LinearGradient(
                                    colors: [DuskVornColor.red, DuskVornColor.darkRed],
                                    startPoint: .topLeading,
                                    endPoint: .bottomTrailing
                                )
                            ),
                        lineWidth: group.isFullyViewed ? 1.5 : 2.5
                    )
                )
                .frame(width: ringSize, height: ringSize)

                Text(verbatim: group.user.displayName)
                    .font(.caption2)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .lineLimit(1)
            }
            .frame(width: 72)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(.iosA11yStoryOf, ["name": group.user.displayName]))
        .accessibilityAddTraits(.isButton)
    }
}
