import PhotosUI
import SwiftUI

/// Create or edit a listing.
///
/// One screen for both, because `POST /api/listings` and
/// `PUT /api/listings/{id}` accept the same fields and enforce the same
/// rules. Two things the route decides, which this screen states rather
/// than hides:
///
/// - a new listing is created `PENDING_REVIEW`; it is not live yet
/// - a substantive edit to a live listing sends it back for review
struct ListingComposerView: View {

    /// `nil` creates; an id loads that listing and updates it.
    let listingId: String?

    @EnvironmentObject private var navigator: Navigator

    @State private var category: ListingCategory?
    @State private var title = ""
    @State private var description = ""
    @State private var price = ""
    @State private var currency = "USD"
    @State private var priceOnRequest = false
    @State private var location = ""
    @State private var domainDetails: [String: String] = [:]
    @State private var imageUrls: [String] = []
    @State private var videoUrl: String?

    @State private var photoSelections: [PhotosPickerItem] = []
    @State private var videoSelection: [PhotosPickerItem] = []
    @State private var uploadingCount = 0
    @State private var isSaving = false
    @State private var error: String?
    @State private var loadState: LoadState = .ready

    private let repository = ListingsRepository()
    private let uploader = UploadThingClient()

    private enum LoadState: Equatable {
        case loading
        case ready
        case failed(ApiError)
    }

    private var isEditing: Bool { listingId != nil }

    private var canSave: Bool {
        !isSaving
            && uploadingCount == 0
            && category != nil
            && !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !description.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !imageUrls.isEmpty
            && (priceOnRequest || (Double(price) ?? 0) > 0)
    }

    var body: some View {
        Group {
            switch loadState {
            case .loading:
                TimelineStateView.loading()
            case .failed(let apiError):
                TimelineStateView.error(apiError) { Task { await loadExisting() } }
            case .ready:
                form
            }
        }
        .background(DuskVornColor.background.ignoresSafeArea())
        .navigationTitle(Text(isEditing ? L10nKey.marketplaceEditListing : L10nKey.marketplaceCreateListing))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if isEditing { await loadExisting() }
        }
        .onChange(of: photoSelections) { _, items in
            guard !items.isEmpty else { return }
            uploadPhotos(items)
        }
        .onChange(of: videoSelection) { _, items in
            guard !items.isEmpty else { return }
            uploadVideo(items)
        }
    }

    private var form: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: DuskVornSpacing.lg) {
                Text(isEditing ? L10nKey.marketplaceEditListingNote : L10nKey.marketplaceCreateListingNote)
                    .font(.footnote)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .fixedSize(horizontal: false, vertical: true)

                Picker(selection: $category) {
                    Text(.marketplaceSelectCategory).tag(ListingCategory?.none)
                    ForEach(ListingCategory.allCases) { option in
                        Text(option.titleKey).tag(ListingCategory?.some(option))
                    }
                } label: {
                    Text(.marketplaceCategory)
                }
                .pickerStyle(.menu)
                .tint(DuskVornColor.onSurface)
                .onChange(of: category) { oldValue, newValue in
                    if oldValue != nil && oldValue != newValue { domainDetails = [:] }
                }

                field(.marketplaceListingTitle, text: $title)

                TextField(
                    text: $description,
                    prompt: Text(.marketplaceDescription),
                    axis: .vertical,
                    label: { Text(.marketplaceDescription) }
                )
                .labelsHidden()
                .lineLimit(4...10)
                .padding(DuskVornSpacing.md)
                .background(DuskVornColor.surfaceElevated)
                .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))

                Toggle(isOn: $priceOnRequest) {
                    Text(.marketplacePriceOnRequestLabel)
                        .font(.subheadline)
                        .foregroundStyle(DuskVornColor.onSurface)
                }
                .tint(DuskVornColor.red)

                if !priceOnRequest {
                    HStack(spacing: DuskVornSpacing.sm) {
                        TextField(
                            text: $price,
                            prompt: Text(.marketplacePrice),
                            label: { Text(.marketplacePrice) }
                        )
                        .labelsHidden()
                        .keyboardType(.decimalPad)
                        .padding(DuskVornSpacing.md)
                        .background(DuskVornColor.surfaceElevated)
                        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))

                        TextField(
                            text: $currency,
                            prompt: Text(.marketplaceCurrency),
                            label: { Text(.marketplaceCurrency) }
                        )
                        .labelsHidden()
                        .textInputAutocapitalization(.characters)
                        .autocorrectionDisabled()
                        .frame(width: 90)
                        .padding(DuskVornSpacing.md)
                        .background(DuskVornColor.surfaceElevated)
                        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))
                    }
                }

                field(.marketplaceLocation, text: $location)

                specialistFieldsSection

                photosSection

                if let error {
                    Text(verbatim: error)
                        .font(.footnote)
                        .foregroundStyle(DuskVornColor.red)
                        .fixedSize(horizontal: false, vertical: true)
                }

                // Said before submitting, not after: a seller should know
                // the listing will not be live immediately.
                Text(.marketplaceModerationNote)
                    .font(.caption)
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    .fixedSize(horizontal: false, vertical: true)

                Button { save() } label: {
                    Text(saveLabel)
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: DuskVornMetrics.minTouchTarget)
                        .background(canSave ? DuskVornColor.red : DuskVornColor.surfaceHighest)
                        .foregroundStyle(canSave ? .white : DuskVornColor.onSurfaceMuted)
                        .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))
                }
                .buttonStyle(.plain)
                .disabled(!canSave)
            }
            .padding(DuskVornSpacing.lg)
            .frame(maxWidth: DuskVornMetrics.contentMaxWidth, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
    }

    private var saveLabel: L10nKey {
        if isSaving { return .marketplaceSubmitting }
        return isEditing ? .marketplaceSaveChanges : .marketplaceSubmitListing
    }

    private func field(_ key: L10nKey, text: Binding<String>) -> some View {
        TextField(text: text, prompt: Text(key), label: { Text(key) })
            .labelsHidden()
            .padding(DuskVornSpacing.md)
            .background(DuskVornColor.surfaceElevated)
            .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))
    }

    private var photosSection: some View {
        VStack(alignment: .leading, spacing: DuskVornSpacing.sm) {
            HStack {
                Text(.marketplacePhotos)
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(DuskVornColor.onSurfaceMuted)
                Spacer(minLength: 0)
                if uploadingCount > 0 {
                    ProgressView().tint(DuskVornColor.red)
                }
            }

            if !imageUrls.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: DuskVornSpacing.sm) {
                        ForEach(Array(imageUrls.enumerated()), id: \.offset) { index, url in
                            ZStack(alignment: .topTrailing) {
                                ListingImageView(url: url, height: 96)
                                    .frame(width: 120)
                                    .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.sm))
                                Button {
                                    imageUrls.remove(at: index)
                                } label: {
                                    Image(systemName: "xmark.circle.fill")
                                        .foregroundStyle(.white, .black.opacity(0.6))
                                        .padding(4)
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel(Text(.marketplaceDelete))
                            }
                        }
                    }
                }
            }

            // The route requires at least one photo and caps at 30; the
            // seller's plan caps it lower still, which only the server
            // knows - so its message is what gets shown if it refuses.
            PhotosPicker(
                selection: $photoSelections,
                maxSelectionCount: 10,
                matching: .images
            ) {
                Label { Text(.marketplacePhotos) } icon: { Image(systemName: "photo.badge.plus") }
                    .font(.subheadline.weight(.medium))
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: DuskVornMetrics.minTouchTarget)
                    .background(DuskVornColor.surfaceElevated)
                    .foregroundStyle(DuskVornColor.onSurface)
                    .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))
            }
            .disabled(uploadingCount > 0)

            // One video per listing: the row stores a single `videoUrl`,
            // so a multi-select would promise something it cannot hold.
            // The size cap is the seller's plan's, applied by the
            // uploader's middleware - which is why its refusal message is
            // shown verbatim rather than a guess at the limit.
            if let videoUrl, !videoUrl.isEmpty {
                HStack(spacing: DuskVornSpacing.md) {
                    Image(systemName: "film")
                        .foregroundStyle(DuskVornColor.onSurfaceMuted)
                    Text(.iosMarketplaceVideoAttached)
                        .font(.subheadline)
                        .foregroundStyle(DuskVornColor.onSurface)
                    Spacer(minLength: 0)
                    Button {
                        // Cleared locally and then written as an explicit
                        // null on save - the write request always sends
                        // `videoUrl`, so removing it really removes it.
                        self.videoUrl = nil
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundStyle(DuskVornColor.onSurfaceMuted)
                            .frame(
                                width: DuskVornMetrics.minTouchTarget,
                                height: DuskVornMetrics.minTouchTarget
                            )
                            .contentShape(Rectangle())
                    }
                    .disabled(uploadingCount > 0)
                    .accessibilityLabel(Text(.iosA11yRemoveAttachment))
                }
            } else {
                PhotosPicker(
                    selection: $videoSelection,
                    maxSelectionCount: 1,
                    matching: .videos
                ) {
                    Label {
                        Text(.iosMarketplaceAddVideo)
                    } icon: {
                        Image(systemName: "video.badge.plus")
                    }
                    .font(.subheadline.weight(.medium))
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: DuskVornMetrics.minTouchTarget)
                    .background(DuskVornColor.surfaceElevated)
                    .foregroundStyle(DuskVornColor.onSurface)
                    .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))
                }
                .disabled(uploadingCount > 0)
            }
        }
    }

    // MARK: - Video

    private func uploadVideo(_ items: [PhotosPickerItem]) {
        videoSelection = []
        guard let item = items.first else { return }
        Task {
            uploadingCount += 1
            defer { uploadingCount -= 1 }

            guard let media = try? await item.loadTransferable(type: PickedMedia.self) else {
                error = L10n.string(.marketplaceErrCreateFailed)
                return
            }
            defer { media.discard() }

            do {
                let uploaded = try await uploader.upload(
                    media.asUploadCandidate(),
                    to: .listingMedia
                ) { _ in }
                videoUrl = uploaded.url
                error = nil
            } catch UploadThingClient.UploadError.presignFailed(let message) {
                // The plan's own wording for its video size cap.
                error = message ?? L10n.string(.marketplaceErrCreateFailed)
            } catch {
                self.error = L10n.string(.marketplaceErrCreateFailed)
            }
        }
    }

    private var specialistFieldsSection: some View {
        let fields: [(String, String)]
        switch category {
        case .luxuryCars:
            fields = [("makeName", "marketplace.specialist.make"), ("modelName", "marketplace.specialist.model"), ("variantName", "marketplace.specialist.variant"), ("registrationYear", "marketplace.specialist.registrationYear"), ("mileageKm", "marketplace.specialist.mileage"), ("fuelType", "marketplace.specialist.fuel"), ("transmission", "marketplace.specialist.transmission"), ("bodyType", "marketplace.specialist.bodyType"), ("powerKw", "marketplace.specialist.power")]
        case .luxuryRealEstate:
            fields = [("transactionType", "marketplace.specialist.transaction"), ("propertyType", "marketplace.specialist.propertyType"), ("livingAreaSqm", "marketplace.specialist.livingArea"), ("plotAreaSqm", "marketplace.specialist.plotArea"), ("roomCount", "marketplace.specialist.rooms"), ("bedroomCount", "marketplace.specialist.bedrooms"), ("bathroomCount", "marketplace.specialist.bathrooms"), ("constructionYear", "marketplace.specialist.constructionYear"), ("heatingType", "marketplace.specialist.heating"), ("energyRating", "marketplace.specialist.energyRating"), ("virtualTourUrl", "marketplace.specialist.virtualTour")]
        case .diamonds:
            fields = [("originType", "marketplace.specialist.origin"), ("shape", "marketplace.specialist.shape"), ("carat", "marketplace.specialist.carat"), ("colorGrade", "marketplace.specialist.colorGrade"), ("clarityGrade", "marketplace.specialist.clarityGrade"), ("cutGrade", "marketplace.specialist.cutGrade"), ("polishGrade", "marketplace.specialist.polish"), ("symmetryGrade", "marketplace.specialist.symmetry"), ("certificateIssuer", "marketplace.specialist.certificateIssuer"), ("certificateNumber", "marketplace.specialist.certificateNumber")]
        case .privateAircraft:
            fields = [("offerType", "marketplace.specialist.offerType"), ("manufacturer", "marketplace.specialist.manufacturer"), ("model", "marketplace.specialist.aircraftModel"), ("modelYear", "marketplace.specialist.modelYear"), ("passengerCapacity", "marketplace.specialist.passengerCapacity"), ("rangeNm", "marketplace.specialist.range"), ("cruiseSpeedKnots", "marketplace.specialist.cruiseSpeed"), ("baseAirportIata", "marketplace.specialist.baseAirport"), ("operatingRegion", "marketplace.specialist.operatingRegion"), ("operatorName", "marketplace.specialist.operator")]
        default:
            fields = []
        }
        return Group {
            if !fields.isEmpty {
                VStack(alignment: .leading, spacing: DuskVornSpacing.md) {
                    Text(LocalizedStringKey("marketplace.specialist.details"))
                        .font(.headline)
                        .foregroundStyle(DuskVornColor.onSurface)

                    // Adaptive columns keep iPhone layouts single-column while
                    // making full use of iPad and wider iOS window space.
                    LazyVGrid(
                        columns: [GridItem(.adaptive(minimum: 280), spacing: DuskVornSpacing.md)],
                        alignment: .leading,
                        spacing: DuskVornSpacing.md
                    ) {
                        ForEach(fields.indices, id: \.self) { index in
                            let key = fields[index].0
                            let label = fields[index].1
                            TextField(LocalizedStringKey(label), text: Binding(
                                get: { domainDetails[key, default: ""] },
                                set: { domainDetails[key] = $0 }
                            ))
                            .textInputAutocapitalization(.never)
                            .padding(DuskVornSpacing.md)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(DuskVornColor.surfaceElevated)
                            .clipShape(RoundedRectangle(cornerRadius: DuskVornRadius.md))
                        }
                    }
                }
            }
        }
    }

    // MARK: - Loading an existing listing

    private func loadExisting() async {
        guard let listingId else { return }
        loadState = .loading
        do {
            let listing = try await repository.listing(id: listingId)
            category = listing.category
            title = listing.title
            description = listing.description ?? ""
            price = listing.price.map { String(format: "%.0f", $0) } ?? ""
            currency = listing.currency
            priceOnRequest = listing.priceOnRequest
            location = listing.location ?? ""
            imageUrls = listing.imageUrls
            videoUrl = listing.videoUrl
            domainDetails = listing.specialistFormDetails
            loadState = .ready
        } catch {
            loadState = .failed(error as? ApiError ?? .transport(underlying: "\(error)"))
        }
    }

    // MARK: - Photos

    private func uploadPhotos(_ items: [PhotosPickerItem]) {
        photoSelections = []
        Task {
            uploadingCount += items.count
            defer { uploadingCount = max(0, uploadingCount - items.count) }

            var candidates: [UploadCandidate] = []
            var picked: [PickedMedia] = []
            for item in items {
                guard let media = try? await item.loadTransferable(type: PickedMedia.self) else { continue }
                picked.append(media)
                candidates.append(media.asUploadCandidate())
            }
            defer { picked.forEach { $0.discard() } }

            guard !candidates.isEmpty else {
                error = L10n.string(.marketplaceErrPhotoRequired)
                return
            }

            do {
                // One presign for the whole selection, as the website's
                // own uploader does: the router's middleware then applies
                // the plan's images-per-listing cap to the real set.
                let uploaded = try await uploader.upload(candidates, to: .listingMedia) { _ in }
                imageUrls.append(contentsOf: uploaded.map(\.url))
                error = nil
            } catch UploadThingClient.UploadError.presignFailed(let message) {
                // The middleware's message is the plan limit's own
                // wording, which is what the seller needs to read.
                error = message ?? L10n.string(.marketplaceErrCreateFailed)
            } catch {
                self.error = L10n.string(.marketplaceErrCreateFailed)
            }
        }
    }

    // MARK: - Saving

    private func save() {
        guard let category else {
            error = L10n.string(.marketplaceErrCategoryRequired)
            return
        }
        guard !imageUrls.isEmpty else {
            error = L10n.string(.marketplaceErrPhotoRequired)
            return
        }

        let trimmedCurrency = currency.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let request = ListingWriteRequest(
            category: category.rawValue,
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            description: description.trimmingCharacters(in: .whitespacesAndNewlines),
            price: priceOnRequest ? nil : Double(price),
            // The route only accepts a 3-letter code and otherwise falls
            // back to USD; sending a malformed one silently would change
            // the price's meaning, so it is normalised here too.
            currency: trimmedCurrency.count == 3 ? trimmedCurrency : "USD",
            priceOnRequest: priceOnRequest,
            location: location.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty,
            imageUrls: imageUrls,
            videoUrl: videoUrl,
            domainDetails: domainDetails
        )

        Task {
            isSaving = true
            defer { isSaving = false }
            do {
                if let listingId {
                    _ = try await repository.update(id: listingId, request)
                } else {
                    _ = try await repository.create(request)
                }
                navigator.pop()
            } catch {
                // The listings routes return specific, useful reasons -
                // a plan's active-listing cap, a too-long title - which
                // beat a generic failure line.
                self.error = (error as? ApiError)?.serverMessage
                    ?? L10n.string(isEditing ? .marketplaceErrUpdateFailed : .marketplaceErrCreateFailed)
            }
        }
    }
}
