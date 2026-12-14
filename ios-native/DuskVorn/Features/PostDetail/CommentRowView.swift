import SwiftUI
import UIKit

/// One comment in a thread.
///
/// Nesting is shown with a leading indent and a rule rather than nested
/// containers: a thread can be arbitrarily deep, and stacked containers
/// would push the text off a phone screen within a few levels.
struct CommentRowView: View {

    let comment: Comment
    let depth: Int
    let interaction: CommentInteraction
    let isOwnComment: Bool
    /// True for the ~2 seconds after a comment/reply notification tap
    /// scrolls this row into view - the same brief highlight-then-fade
    /// the website and Android give the same target, so it's findable
    /// among possibly many other comments on screen.
    var isHighlighted: Bool = false

    var onLike: () -> Void
    var onReply: () -> Void
    var onEdit: () -> Void
    var onDelete: () -> Void
    var onRepost: () -> Void
    var onBookmark: () -> Void

    /// `nil` for a signed-out reader: the translate route answers 401
    /// without a session, so the item would only ever fail.
    var onTranslate: (() -> Void)?

    @EnvironmentObject private var navigator: Navigator
    @State private var isConfirmingDelete = false
    @State private var isReporting = false

    /// Indentation stops growing after four levels. Deeper replies stay
    /// readable on a 320-point screen instead of collapsing into a
    /// column two words wide.
    private var indent: CGFloat {
        CGFloat(min(depth, 4)) * DuskVornSpacing.lg
    }

    var body: some View {
        HStack(alignment: .top, spacing: 0) {
            if depth > 0 {
                Rectangle()
                    .fill(DuskVornColor.outline)
                    .frame(width: 1)
                    .padding(.leading, indent)
                    .padding(.trailing, DuskVornSpacing.md)
                    .accessibilityHidden(true)
            }

            VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
                header
                // Post text has always gone through `LinkifiedText`; this
                // row rendered its own text with a plain `Text(verbatim:)`
                // instead, so a comment's #hashtags/@mentions/links were
                // inert here while web's `ParsedContent` makes them
                // tappable on comments too.
                LinkifiedText(
                    content: comment.content,
                    onHashtag: { navigator.push(.hashtag(tag: $0)) },
                    onMention: { navigator.push(.profile(username: $0)) },
                    onDuskVornLink: { navigator.push($0) },
                    font: .subheadline
                )
                .fixedSize(horizontal: false, vertical: true)
                translation
                actions
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, DuskVornSpacing.lg)
        .padding(.vertical, DuskVornSpacing.md)
        .background(isHighlighted ? DuskVornColor.red.opacity(0.12) : Color.clear)
        .animation(.easeOut(duration: 0.6), value: isHighlighted)
        .overlay(alignment: .bottom) {
            Rectangle().fill(DuskVornColor.outlineFaint).frame(height: 0.5)
        }
        .confirmationDialog(
            Text(.iosCommentDeleteConfirmTitle),
            isPresented: $isConfirmingDelete,
            titleVisibility: .visible
        ) {
            Button(role: .destructive) { onDelete() } label: { Text(.actionDelete) }
            Button(role: .cancel) {} label: { Text(.actionCancel) }
        }
        .sheet(isPresented: $isReporting) {
            ReportSheet(target: .comment(comment.id))
        }
    }

    private var header: some View {
        HStack(spacing: DuskVornSpacing.sm) {
            Button {
                navigator.push(.profile(username: comment.author.username))
            } label: {
                HStack(spacing: DuskVornSpacing.sm) {
                    AvatarView(
                        url: comment.author.avatarUrl,
                        displayName: comment.author.displayName,
                        size: DuskVornMetrics.avatarSmall
                    )
                    Text(verbatim: comment.author.displayName)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(DuskVornColor.onSurface)
                        .lineLimit(1)
                    VerifiedBadge(badgeType: comment.author.badgeType, size: 12)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(
                Text(.iosA11yOpenProfile, ["name": comment.author.displayName])
            )

            Spacer(minLength: 0)

            Text(verbatim: RelativeTime.compact(from: comment.createdAt))
                .font(.caption2)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
                .accessibilityLabel(
                    Text(verbatim: RelativeTime.accessible(from: comment.createdAt))
                )

            Menu {
                if isOwnComment {
                    // Editing and deleting are author-only and enforced
                    // server-side with a 403; this menu only hides what
                    // the backend would refuse anyway.
                    Button { onEdit() } label: {
                        Label { Text(.actionEdit) } icon: { Image(systemName: "pencil") }
                    }
                    Button(role: .destructive) {
                        isConfirmingDelete = true
                    } label: {
                        Label { Text(.actionDelete) } icon: { Image(systemName: "trash") }
                    }
                } else {
                    // Reporting your own comment is meaningless when you
                    // can simply delete it.
                    Button { isReporting = true } label: {
                        Label { Text(.reportModalTitle) } icon: { Image(systemName: "flag") }
                    }
                }

                if let onTranslate, !comment.content.isEmpty {
                    Button(action: onTranslate) {
                        Label {
                            Text(interaction.isShowingTranslation
                                ? L10nKey.iosPostShowOriginal
                                : L10nKey.iosPostShowTranslation)
                        } icon: {
                            Image(systemName: "globe")
                        }
                    }
                    .disabled(interaction.isTranslating)
                }
            } label: {
                Image(systemName: "ellipsis")
                    .font(.caption)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .frame(width: DuskVornMetrics.minTouchTarget, height: DuskVornMetrics.minTouchTarget)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel(Text(.iosA11yPostOptions))
        }
    }

    /// The translation, shown beside the original rather than replacing
    /// it, as on the website and on a post card.
    @ViewBuilder
    private var translation: some View {
        if interaction.isTranslating {
            ProgressView()
                .tint(DuskVornColor.onSurfaceMuted)
        } else if interaction.translationFailed {
            Text(.iosPostTranslationUnavailable)
                .font(.caption)
                .foregroundStyle(DuskVornColor.onSurfaceMuted)
        } else if interaction.isShowingTranslation, let text = interaction.translation {
            Text(verbatim: text)
                .font(.subheadline)
                .foregroundStyle(DuskVornColor.onSurface)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.leading, DuskVornSpacing.md)
                .overlay(alignment: .leading) {
                    Rectangle()
                        .fill(DuskVornColor.outline)
                        .frame(width: 2)
                        .accessibilityHidden(true)
                }
        }
    }

    private var actions: some View {
        HStack(spacing: DuskVornSpacing.lg) {
            Button {
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
                onLike()
            } label: {
                HStack(spacing: DuskVornSpacing.xs) {
                    Image(systemName: interaction.liked ? "heart.fill" : "heart")
                        .font(.caption)
                    if let count = CountFormatting.compact(interaction.likeCount) {
                        Text(verbatim: count)
                            .font(.caption)
                            .monospacedDigit()
                    }
                }
                .foregroundStyle(interaction.liked ? DuskVornColor.red : DuskVornColor.onSurfaceMuted)
                .frame(minHeight: DuskVornMetrics.minTouchTarget)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(interaction.isMutating)
            .accessibilityLabel(
                Text(interaction.liked ? L10nKey.iosA11yUnlikeComment : L10nKey.iosA11yLikeComment)
            )
            .accessibilityValue(
                Text(verbatim: CountFormatting.exact(interaction.likeCount))
            )

            Button(action: onReply) {
                Text(.postDetailReply)
                    .font(.caption.weight(.medium))
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .frame(minHeight: DuskVornMetrics.minTouchTarget)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(
                Text(.iosA11yReplyToComment, ["name": comment.author.displayName])
            )

            // A comment can be reposted and bookmarked independently of
            // its post; the website shows both inline here with their
            // counts, and both flags arrive with the comment itself.
            counterButton(
                systemImage: "arrow.2.squarepath",
                isOn: interaction.reposted,
                tint: DuskVornColor.green,
                count: interaction.repostCount,
                action: onRepost
            )
            .accessibilityLabel(
                Text(interaction.reposted ? L10nKey.iosA11yUndoRepost : L10nKey.actionRepost)
            )
            .accessibilityValue(
                Text(verbatim: CountFormatting.exact(interaction.repostCount))
            )

            counterButton(
                systemImage: interaction.bookmarked ? "bookmark.fill" : "bookmark",
                isOn: interaction.bookmarked,
                tint: DuskVornColor.red,
                count: interaction.bookmarkCount,
                action: onBookmark
            )
            .accessibilityLabel(
                Text(interaction.bookmarked ? L10nKey.iosA11yRemoveBookmark : L10nKey.iosA11yBookmark)
            )
            .accessibilityValue(
                Text(verbatim: CountFormatting.exact(interaction.bookmarkCount))
            )

            Spacer(minLength: 0)
        }
    }

    /// The repost and bookmark controls differ only in glyph, tint and
    /// count, so they share one builder rather than two near-identical
    /// blocks that could drift apart.
    private func counterButton(
        systemImage: String,
        isOn: Bool,
        tint: Color,
        count: Int,
        action: @escaping () -> Void
    ) -> some View {
        Button {
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            action()
        } label: {
            HStack(spacing: DuskVornSpacing.xs) {
                Image(systemName: systemImage)
                    .font(.caption)
                if let text = CountFormatting.compact(count) {
                    Text(verbatim: text)
                        .font(.caption)
                        .monospacedDigit()
                }
            }
            .foregroundStyle(isOn ? tint : DuskVornColor.onSurfaceMuted)
            .frame(minHeight: DuskVornMetrics.minTouchTarget)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(interaction.isMutating)
    }
}
