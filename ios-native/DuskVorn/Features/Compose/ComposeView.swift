import PhotosUI
import SwiftUI

/// The post composer.
///
/// Text, images, a video, and GIFs - all against the real backend.
/// Attachments upload the moment they are picked, through the same
/// UploadThing router the website uses, with real progress, cancellation
/// and retry. Nothing here is simulated.
struct ComposeView: View {

    /// The post being quoted, if the composer was opened from a Quote
    /// action.
    var quoting: Post? = nil

    /// Called with the created post so the caller can show it without a
    /// refetch.
    let onPosted: (Post) -> Void

    @EnvironmentObject private var session: SessionController
    @Environment(\.dismiss) private var dismiss
    @StateObject private var viewModel = ComposeViewModel()

    @State private var pickerSelection: [PhotosPickerItem] = []
    @State private var isShowingGifPicker = false
    @State private var isConfirmingDiscard = false
    @FocusState private var isTextFocused: Bool

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: DuskVornSpacing.lg) {
                    postTypeSelector
                    editor
                    articleBodyField
                    recruitmentFields
                    quotedPreview
                    scheduler
                    pollBuilder
                    attachmentsSection
                }
                .padding(DuskVornSpacing.lg)
                .frame(maxWidth: DuskVornMetrics.contentMaxWidth)
                .frame(maxWidth: .infinity)
            }
            .background(DuskVornColor.background.ignoresSafeArea())
            .scrollDismissesKeyboard(.interactively)
            .safeAreaInset(edge: .bottom) { toolbar }
            .navigationTitle(Text(.iosComposeTitle))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { navigationButtons }
            .onAppear {
                viewModel.plan = session.currentUser?.plan
                viewModel.quotedPost = quoting
                isTextFocused = true
            }
            .onChange(of: pickerSelection) { _, items in
                guard !items.isEmpty else { return }
                Task { await load(items) }
            }
            .onChange(of: viewModel.createdPost) { _, post in
                guard let post else { return }
                onPosted(post)
                dismiss()
            }
            .sheet(isPresented: $isShowingGifPicker) {
                GifPickerView { viewModel.add(gif: $0) }
            }
            .confirmationDialog(
                Text(.iosComposeDiscardTitle),
                isPresented: $isConfirmingDiscard,
                titleVisibility: .visible
            ) {
                Button(role: .destructive) {
                    viewModel.discardDraft()
                    dismiss()
                } label: {
                    Text(.iosComposeDiscard)
                }
                Button(role: .cancel) {} label: { Text(.iosComposeKeepEditing) }
            } message: {
                Text(.iosComposeDiscardMessage)
            }
            .alert(
                Text(.iosErrorGenericTitle),
                isPresented: Binding(
                    get: { viewModel.errorMessage != nil },
                    set: { if !$0 { viewModel.errorMessage = nil } }
                )
            ) {
                Button { viewModel.errorMessage = nil } label: { Text(.actionCancel) }
            } message: {
                Text(verbatim: viewModel.errorMessage ?? "")
            }
        }
        .interactiveDismissDisabled(hasUnsavedWork)
    }

    /// A compact, non-interactive rendering of the quoted post, so the
    /// author can see what they are quoting. Deliberately not tappable:
    /// opening it would abandon the draft.
    @ViewBuilder
    private var quotedPreview: some View {
        if let quoting {
            VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
                HStack(spacing: DuskVornSpacing.sm) {
                    AvatarView(
                        url: quoting.author.avatarUrl,
                        displayName: quoting.author.displayName,
                        size: DuskVornMetrics.avatarSmall
                    )
                    Text(verbatim: quoting.author.displayName)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(DuskVornColor.onSurface)
                        .lineLimit(1)
                    VerifiedBadge(badgeType: quoting.author.badgeType, size: 12)
                    Text(verbatim: quoting.author.handle)
                        .font(.footnote)
                        .foregroundStyle(DuskVornColor.onSurfaceMuted)
                        .lineLimit(1)
                        .layoutPriority(-1)
                    Spacer(minLength: 0)
                }
                if !quoting.content.isEmpty {
                    Text(verbatim: quoting.content)
                        .font(.footnote)
                        .foregroundStyle(DuskVornColor.onSurface)
                        .lineLimit(4)
                }
            }
            .padding(DuskVornSpacing.md)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(
                RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous)
                    .strokeBorder(DuskVornColor.outline, lineWidth: 1)
            )
            .accessibilityElement(children: .combine)
        }
    }

    private var hasUnsavedWork: Bool {
        !viewModel.text.isEmpty
            || !viewModel.attachments.isEmpty
            || !viewModel.pollQuestion.isEmpty
            || viewModel.pollOptions.contains { !$0.isEmpty }
            || !viewModel.company.isEmpty
            || !viewModel.location.isEmpty
            || !viewModel.applyUrl.isEmpty
            || !viewModel.articleBody.isEmpty
    }

    // MARK: - Sections

    private var editor: some View {
        HStack(alignment: .top, spacing: DuskVornSpacing.md) {
            AvatarView(
                url: session.currentUser?.avatarUrl,
                displayName: session.currentUser?.displayName ?? "",
                size: DuskVornMetrics.avatarMedium
            )
            .accessibilityHidden(true)

            // The same field doubles as a RECRUITMENT post's own text and
            // an ARTICLE's title/teaser - matching PostComposer.tsx and
            // CreatePostScreen.kt, which both use one `content` field for
            // every type rather than a separate title field.
            TextField(
                L10n.string(editorPlaceholderKey),
                text: $viewModel.text,
                axis: .vertical
            )
            .focused($isTextFocused)
            .font(.body)
            .foregroundStyle(DuskVornColor.onSurface)
            // Both branches as a `ClosedRange` (rather than the default
            // case's more natural `6...`) so the ternary type-checks -
            // `ClosedRange<Int>` and `PartialRangeFrom<Int>` are not the
            // same type, and 999 is unbounded in any real post anyway.
            .lineLimit(viewModel.postType == .article ? 1...3 : 6...999)
            .accessibilityLabel(Text(editorPlaceholderKey))
        }
    }

    private var editorPlaceholderKey: L10nKey {
        switch viewModel.postType {
        case .recruitment: return .composerPlaceholderRecruitment
        case .article: return .composerPlaceholderArticleTitle
        case .post, .unknown: return .composerPlaceholderDefault
        }
    }

    /// Shown only while a plan allows RECRUITMENT or ARTICLE, and never
    /// while quoting - matches `ComposeViewModel.showsTypeSelector`.
    @ViewBuilder
    private var postTypeSelector: some View {
        if viewModel.showsTypeSelector {
            HStack(spacing: DuskVornSpacing.sm) {
                Text(.composerPostAs)
                    .font(.caption)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)

                PostTypePill(
                    title: L10n.string(.actionPost),
                    isSelected: viewModel.postType == .post,
                    onTap: { viewModel.setPostType(.post) }
                )
                if viewModel.canSelectRecruitment {
                    PostTypePill(
                        title: L10n.string(.composerRecruitment),
                        isSelected: viewModel.postType == .recruitment,
                        onTap: { viewModel.setPostType(.recruitment) }
                    )
                }
                if viewModel.canSelectArticle {
                    PostTypePill(
                        title: L10n.string(.composerArticle),
                        isSelected: viewModel.postType == .article,
                        onTap: { viewModel.setPostType(.article) }
                    )
                }
            }
        }
    }

    /// An ARTICLE's body, separate from `editor`'s title/teaser field -
    /// matches CreatePostScreen.kt's own split.
    @ViewBuilder
    private var articleBodyField: some View {
        if viewModel.postType == .article {
            VStack(alignment: .leading, spacing: DuskVornSpacing.xs) {
                TextField(
                    L10n.string(.composerPlaceholderArticleBody),
                    text: $viewModel.articleBody,
                    axis: .vertical
                )
                .font(.body)
                .foregroundStyle(DuskVornColor.onSurface)
                .lineLimit(8...)
                .padding(DuskVornSpacing.md)
                .background(DuskVornColor.surfaceElevated)
                .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
                .accessibilityLabel(Text(.composerPlaceholderArticleBody))

                Text(.composerArticleMarkdown)
                    .font(.caption)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
            }
        }
    }

    /// Company (required), location and an apply link - matches
    /// CreatePostScreen.kt's `RecruitmentFields`. The route itself
    /// validates `applyUrl` (`isSafeApplyUrl`, http(s)/mailto only,
    /// since it is rendered as a raw href); this client sends whatever
    /// was typed and surfaces the route's own refusal rather than
    /// re-implementing that check.
    @ViewBuilder
    private var recruitmentFields: some View {
        if viewModel.postType == .recruitment {
            VStack(spacing: DuskVornSpacing.sm) {
                TextField(L10n.string(.composerCompanyPlaceholder), text: $viewModel.company)
                    .textFieldStyle(.roundedBorder)
                TextField(L10n.string(.composerLocationPlaceholder), text: $viewModel.location)
                    .textFieldStyle(.roundedBorder)
                TextField(L10n.string(.composerApplyUrlPlaceholder), text: $viewModel.applyUrl)
                    .textFieldStyle(.roundedBorder)
                    .keyboardType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
            }
            .padding(DuskVornSpacing.sm)
            .background(DuskVornColor.surfaceElevated)
            .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
        }
    }

    @ViewBuilder
    private var attachmentsSection: some View {
        if !viewModel.attachments.isEmpty {
            VStack(spacing: DuskVornSpacing.md) {
                ForEach(viewModel.attachments) { attachment in
                    AttachmentRow(
                        attachment: attachment,
                        onRemove: { viewModel.remove(attachment) },
                        onRetry: { viewModel.retry(attachment) }
                    )
                }
            }
        }
    }

    private var toolbar: some View {
        HStack(spacing: DuskVornSpacing.lg) {
            PhotosPicker(
                selection: $pickerSelection,
                maxSelectionCount: max(1, viewModel.remainingMediaSlots),
                matching: .any(of: [.images, .videos])
            ) {
                Image(systemName: "photo.on.rectangle")
                    .font(.title3)
                    .frame(width: DuskVornMetrics.minTouchTarget, height: DuskVornMetrics.minTouchTarget)
                    .contentShape(Rectangle())
            }
            .disabled(!viewModel.canAddMoreMedia)
            .accessibilityLabel(Text(.iosComposeAddPhoto))

            Button {
                isShowingGifPicker = true
            } label: {
                Image(systemName: "square.grid.2x2")
                    .font(.title3)
                    .frame(width: DuskVornMetrics.minTouchTarget, height: DuskVornMetrics.minTouchTarget)
                    .contentShape(Rectangle())
            }
            .disabled(!viewModel.canAddMoreMedia)
            .accessibilityLabel(Text(.composerAddGif))

            Button {
                viewModel.isBuildingPoll.toggle()
            } label: {
                Image(systemName: viewModel.isBuildingPoll ? "chart.bar.fill" : "chart.bar")
                    .font(.title3)
                    .frame(width: DuskVornMetrics.minTouchTarget, height: DuskVornMetrics.minTouchTarget)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel(Text(.iosComposeAddPoll))

            Button {
                viewModel.isScheduling.toggle()
            } label: {
                Image(systemName: viewModel.isScheduling ? "clock.fill" : "clock")
                    .font(.title3)
                    .frame(width: DuskVornMetrics.minTouchTarget, height: DuskVornMetrics.minTouchTarget)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel(Text(.iosComposeSchedule))

            Spacer()

            characterCounter
        }
        .foregroundStyle(DuskVornColor.red)
        .padding(.horizontal, DuskVornSpacing.lg)
        .padding(.vertical, DuskVornSpacing.sm)
        .background(.bar)
    }

    /// The scheduling control.
    ///
    /// The post route takes a naive wall-clock time and reads it in the
    /// server's own zone, so the note says the time is the one on this
    /// device rather than implying a guarantee the backend does not
    /// make. See the timezone note in PARITY.md.
    @ViewBuilder
    private var scheduler: some View {
        if viewModel.isScheduling {
            VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
                DatePicker(
                    selection: Binding(
                        get: { viewModel.scheduledAt ?? ComposeViewModel.defaultScheduleDate },
                        set: { viewModel.scheduledAt = $0 }
                    ),
                    in: Date()...,
                    displayedComponents: [.date, .hourAndMinute]
                ) {
                    Text(.iosComposeSchedule)
                        .font(.subheadline)
                }

                Text(.iosComposeScheduleNote)
                    .font(.caption)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
            }
            .padding(DuskVornSpacing.md)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(
                RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous)
                    .strokeBorder(DuskVornColor.outline, lineWidth: 1)
            )
        }
    }

    /// The poll builder.
    ///
    /// Closing it discards the poll outright rather than keeping fields
    /// that would be silently sent later. Two options is the floor - the
    /// route creates a poll only when there is more than one - and six
    /// the ceiling, which is the website's own default.
    @ViewBuilder
    private var pollBuilder: some View {
        if viewModel.isBuildingPoll {
            VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
                TextField(
                    L10n.string(.iosComposePollQuestion),
                    text: $viewModel.pollQuestion,
                    axis: .vertical
                )
                .font(.subheadline)
                .lineLimit(1...3)
                .padding(DuskVornSpacing.md)
                .background(DuskVornColor.surfaceElevated)
                .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.sm, style: .continuous))

                // Indexed rather than by value: two options may legally
                // hold the same text, and identity by content would then
                // collapse them into one row. The bounds check guards the
                // frame in which a removal has happened but the list has
                // not yet been re-evaluated.
                ForEach(Array(viewModel.pollOptions.indices), id: \.self) { index in
                    if viewModel.pollOptions.indices.contains(index) {
                        HStack(spacing: DuskVornSpacing.sm) {
                            TextField(
                                L10n.string(.iosComposePollOption),
                                text: $viewModel.pollOptions[index]
                            )
                            .font(.subheadline)
                            .padding(DuskVornSpacing.md)
                            .background(DuskVornColor.surfaceElevated)
                            .clipShape(
                                RoundedRectangle(cornerRadius: DuskVornRadius.sm, style: .continuous)
                            )

                            if viewModel.canRemovePollOption {
                                Button {
                                    viewModel.removePollOption(at: index)
                                } label: {
                                    Image(systemName: "minus.circle")
                                        .foregroundStyle(DuskVornColor.onSurfaceMuted)
                                        .frame(
                                            width: DuskVornMetrics.minTouchTarget,
                                            height: DuskVornMetrics.minTouchTarget
                                        )
                                        .contentShape(Rectangle())
                                }
                                .accessibilityLabel(Text(.iosComposeRemovePollOption))
                            }
                        }
                    }
                }

                if viewModel.canAddPollOption {
                    Button {
                        viewModel.addPollOption()
                    } label: {
                        Label {
                            Text(.iosComposeAddPollOption)
                        } icon: {
                            Image(systemName: "plus.circle")
                        }
                        .font(.subheadline)
                        .frame(minHeight: DuskVornMetrics.minTouchTarget)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(DuskVornColor.red)
                }

                // An end date is optional: a poll with no `expiresAt`
                // never closes, which is what the route stores when the
                // field is absent.
                Toggle(isOn: pollExpiryBinding) {
                    Text(.iosComposePollEnds)
                        .font(.subheadline)
                }
                .tint(DuskVornColor.red)

                if viewModel.pollExpiry != nil {
                    DatePicker(
                        selection: Binding(
                            get: { viewModel.pollExpiry ?? Self.defaultPollExpiry },
                            set: { viewModel.pollExpiry = $0 }
                        ),
                        in: Date()...,
                        displayedComponents: [.date, .hourAndMinute]
                    ) {
                        Text(.iosComposePollEnds)
                    }
                    .labelsHidden()
                }
            }
            .padding(DuskVornSpacing.md)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(
                RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous)
                    .strokeBorder(DuskVornColor.outline, lineWidth: 1)
            )
        }
    }

    /// A day out, which is the span most polls want and a sane starting
    /// point for the picker.
    private static var defaultPollExpiry: Date {
        Date().addingTimeInterval(24 * 60 * 60)
    }

    private var pollExpiryBinding: Binding<Bool> {
        Binding(
            get: { viewModel.pollExpiry != nil },
            set: { viewModel.pollExpiry = $0 ? Self.defaultPollExpiry : nil }
        )
    }

    private var characterCounter: some View {
        // Only appears as the limit approaches - a permanent counter is
        // noise for a short post, and the plan's limit can be 999,999.
        Group {
            if viewModel.remainingCharacters <= 40 {
                Text(verbatim: "\(viewModel.remainingCharacters)")
                    .font(.footnote.monospacedDigit())
                    .foregroundStyle(
                        viewModel.isOverCharacterLimit ? DuskVornColor.red : DuskVornColor.onSurfaceMuted
                    )
                    .accessibilityLabel(
                        Text(verbatim: CountFormatting.exact(viewModel.remainingCharacters))
                    )
            }
        }
    }

    @ToolbarContentBuilder
    private var navigationButtons: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            Button {
                if hasUnsavedWork {
                    isConfirmingDiscard = true
                } else {
                    dismiss()
                }
            } label: {
                Text(.actionCancel)
            }
        }
        ToolbarItem(placement: .topBarTrailing) {
            Button {
                Task { await viewModel.post() }
            } label: {
                if viewModel.isPosting {
                    ProgressView().tint(.white)
                } else {
                    Text(.composerPostButton)
                        .font(.subheadline.weight(.semibold))
                }
            }
            .buttonStyle(.borderedProminent)
            .tint(DuskVornColor.red)
            .disabled(!viewModel.canPost)
        }
    }

    // MARK: -

    private func load(_ items: [PhotosPickerItem]) async {
        var loaded: [PickedMedia] = []
        for item in items {
            // `PickedMedia` copies the file out of the picker's
            // short-lived sandbox as part of loading, so the upload can
            // still read it afterwards.
            if let media = try? await item.loadTransferable(type: PickedMedia.self) {
                loaded.append(media)
            }
        }
        pickerSelection = []
        guard !loaded.isEmpty else { return }
        viewModel.add(loaded)
    }
}

/// One option in the RECRUITMENT/ARTICLE type-selector row.
private struct PostTypePill: View {
    let title: String
    let isSelected: Bool
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            Text(verbatim: title)
                .font(.footnote.weight(.semibold))
                .padding(.horizontal, DuskVornSpacing.md)
                .padding(.vertical, DuskVornSpacing.xs)
                .background(isSelected ? DuskVornColor.red : DuskVornColor.surfaceElevated)
                .foregroundStyle(isSelected ? .white : DuskVornColor.onSurface)
                .clipShape(Capsule())
        }
    }
}

/// One attachment with its real upload state.
private struct AttachmentRow: View {

    let attachment: Attachment
    let onRemove: () -> Void
    let onRetry: () -> Void

    var body: some View {
        HStack(spacing: DuskVornSpacing.md) {
            thumbnail

            VStack(alignment: .leading, spacing: DuskVornSpacing.xs) {
                switch attachment.state {
                case .pending:
                    Text(.composerUploading)
                        .font(.footnote)
                        .foregroundStyle(DuskVornColor.onSurfaceMuted)

                case .uploading(let progress):
                    // A real byte-level progress bar driven by
                    // URLSession, not an indeterminate spinner - a video
                    // upload can take minutes and the user deserves to
                    // see it move.
                    ProgressView(value: progress)
                        .tint(DuskVornColor.red)
                    Text(verbatim: "\(Int(progress * 100))%")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(DuskVornColor.onSurfaceMuted)

                case .uploaded:
                    Label {
                        Text(.iosComposeUploaded)
                    } icon: {
                        Image(systemName: "checkmark.circle.fill")
                    }
                    .font(.footnote)
                    .foregroundStyle(DuskVornColor.green)

                case .failed(let message):
                    Text(verbatim: message)
                        .font(.caption)
                        .foregroundStyle(DuskVornColor.red)
                        .lineLimit(3)
                    Button(action: onRetry) {
                        Text(.actionRetry)
                            .font(.caption.weight(.semibold))
                    }
                    .accessibilityLabel(Text(.iosComposeRetryUpload))
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            Button(action: onRemove) {
                Image(systemName: "xmark.circle.fill")
                    .font(.title3)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .frame(width: DuskVornMetrics.minTouchTarget, height: DuskVornMetrics.minTouchTarget)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel(Text(.iosComposeRemoveAttachment))
        }
        .padding(DuskVornSpacing.md)
        .background(DuskVornColor.surfaceElevated)
        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md, style: .continuous))
    }

    private var thumbnail: some View {
        AttachmentThumbnail(
            fileURL: attachment.media?.url,
            remoteURL: attachment.remoteURL,
            isVideo: attachment.isVideo
        )
    }
}
