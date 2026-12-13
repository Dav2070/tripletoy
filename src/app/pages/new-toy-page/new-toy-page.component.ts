import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	ChangeDetectionStrategy,
	OnDestroy
} from "@angular/core"
import { ActivatedRoute } from "@angular/router"
import { CombinedGraphQLErrors } from "@apollo/client/errors"
import { DropdownOption, DropdownOptionType } from "dav-ui-components"
import { ApiService } from "src/app/services/api-service"
import { DataService } from "src/app/services/data-service"
import { LocalizationService } from "src/app/services/localization-service"
import { RoutingService } from "src/app/services/routing-service"
import {
	Address,
	Toy,
	ToyCategory,
	toyCategories,
	ToyPhoto
} from "src/app/misc/types"
import { getToyPhotoUrl, parsePriceToCents } from "src/app/misc/utils"
import {
	toyPriceMax,
	toyPriceMin,
	toyPhotoMaxBytes,
	toyPhotoMaxCount,
	toyPhotoTypes
} from "src/constants/constants"

/** A photo in the form, either already uploaded or selected and not uploaded yet */
type FormPhoto =
	| { uploaded: ToyPhoto; file?: undefined; previewUrl: string }
	| { uploaded?: undefined; file: File; previewUrl: string }

@Component({
	templateUrl: "./new-toy-page.component.html",
	styleUrl: "./new-toy-page.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class NewToyPageComponent implements OnDestroy {
	locale = this.localizationService.locale.newToyPage
	profileLocale = this.localizationService.locale.profileEditPage
	userLocale = this.localizationService.locale.userPage
	miscLocale = this.localizationService.locale.misc
	// Only admins can choose the category, it can be preselected with ?category=
	isAdmin: boolean = false
	category: ToyCategory = "NORMAL"
	// The category of the edited toy, it is only changed if the admin selects another one
	originalCategory: ToyCategory = "NORMAL"
	categoryOptions: DropdownOption[] = toyCategories.map(category => ({
		key: category,
		value: this.localizationService.locale.misc.toyCategories[category],
		type: DropdownOptionType.option
	}))
	title: string = ""
	titleError: string = ""
	description: string = ""
	price: string = ""
	priceError: string = ""
	/** All photos in the order in which they are shown, the first one is the cover */
	photos: FormPhoto[] = []
	/** The uuids of the uploaded photos in the order of the API, to find out if the order changed */
	private savedOrder: string[] = []
	photoTypes = toyPhotoTypes.join(",")
	photoError: string = ""
	// The address is needed to sell toys, it is asked for if the profile has none
	needsAddress: boolean = false
	address: Address = {
		name: "",
		line1: "",
		line2: "",
		postalCode: "",
		city: "",
		country: "Deutschland"
	}
	addressError: string = ""
	// Set when an existing toy is edited
	editUuid: string = null
	notEditable: boolean = false
	// The toy is created only once, even if uploading the photos has to be retried
	createdToy: Toy = null
	error: string = ""
	loading: boolean = false

	constructor(
		public dataService: DataService,
		private activatedRoute: ActivatedRoute,
		private apiService: ApiService,
		private localizationService: LocalizationService,
		private routingService: RoutingService
	) {}

	get isEdit(): boolean {
		return this.editUuid != null
	}

	get pageTitle(): string {
		if (this.isEdit) return this.locale.editTitle
		return this.category == "NORMAL" ? this.locale.title : this.locale.newProductTitle
	}

	async ngOnInit() {
		this.editUuid = this.activatedRoute.snapshot.paramMap.get("uuid")

		await this.dataService.userPromiseHolder.AwaitResult()

		if (!this.dataService.dav.isLoggedIn) return

		await this.loadProfile()

		if (this.isEdit) {
			await this.loadToy()
		} else if (this.isAdmin) {
			const category = this.activatedRoute.snapshot.queryParamMap.get(
				"category"
			) as ToyCategory

			if (toyCategories.includes(category)) this.category = category
		}
	}

	private async loadProfile() {
		try {
			const profile = await this.apiService.retrieveMyProfile()

			this.isAdmin = profile.isAdmin
			this.needsAddress =
				!this.isEdit && !this.isAddressComplete(profile.address)
		} catch (error) {
			console.error(error)

			// The API ignores the address if the profile already has one
			this.needsAddress = !this.isEdit
		}
	}

	categoryChange(event: Event) {
		this.category = (event as CustomEvent).detail.key as ToyCategory
	}

	/** A shipping address needs everything except the second address line */
	private isAddressComplete(address: Partial<Address> | null): boolean {
		return (["name", "line1", "postalCode", "city", "country"] as const).every(
			key => (address?.[key] ?? "").trim().length > 0
		)
	}

	addressChange(field: keyof Address, event: Event) {
		this.address[field] = (event as CustomEvent).detail.value
		this.addressError = ""
	}

	private async loadToy() {
		this.loading = true
		let toy: Toy = null

		try {
			toy = await this.apiService.retrieveToy(this.editUuid)
		} catch (error) {
			console.error(error)
		}

		// Admins can edit the toys of every user
		if (toy == null || (!toy.mine && !this.isAdmin) || toy.sold) {
			this.notEditable = true
		} else {
			this.title = toy.title
			this.description = toy.description ?? ""
			this.price = (toy.price / 100).toString().replace(".", ",")
			this.photos = toy.photos.map(photo => ({
				uploaded: photo,
				previewUrl: getToyPhotoUrl(photo)
			}))
			this.savedOrder = toy.photos.map(photo => photo.uuid)
			this.category = toy.category
			this.originalCategory = toy.category
		}

		this.loading = false
	}

	titleChange(event: Event) {
		this.title = (event as CustomEvent).detail.value
		this.titleError = ""
	}

	descriptionChange(event: Event) {
		this.description = (event as CustomEvent).detail.value
	}

	priceChange(event: Event) {
		this.price = (event as CustomEvent).detail.value
		this.priceError = ""
	}

	photosSelected(event: Event) {
		const input = event.target as HTMLInputElement
		this.photoError = ""

		for (const file of Array.from(input.files ?? [])) {
			if (this.photos.length >= toyPhotoMaxCount) {
				this.photoError = this.locale.tooManyPhotos
				break
			}

			if (
				!toyPhotoTypes.includes(file.type) ||
				file.size > toyPhotoMaxBytes
			) {
				this.photoError = this.locale.photoInvalid
				continue
			}

			this.photos.push({ file, previewUrl: URL.createObjectURL(file) })
		}

		// Allow selecting the same file again
		input.value = ""
	}

	/** Moves a photo to another place, the photos in between move up by one */
	movePhoto(from: number, to: number) {
		if (from == to || to < 0 || to >= this.photos.length) return

		const photos = [...this.photos]
		photos.splice(to, 0, ...photos.splice(from, 1))
		this.photos = photos
	}

	// The photos can also be sorted with drag and drop on devices with a mouse
	dragIndex: number = null

	dragStart(index: number, event: DragEvent) {
		this.dragIndex = index
		event.dataTransfer.effectAllowed = "move"
		// Firefox only starts dragging with data
		event.dataTransfer.setData("text/plain", "")
	}

	/** Moves the dragged photo to the place of the photo below the pointer */
	dragOver(index: number, event: DragEvent) {
		if (this.dragIndex == null) return

		event.preventDefault()
		if (index == this.dragIndex) return

		this.movePhoto(this.dragIndex, index)
		this.dragIndex = index
	}

	async removePhoto(photo: FormPhoto) {
		this.photoError = ""

		if (photo.uploaded != null) {
			this.loading = true

			try {
				await this.apiService.deleteToyPhoto(
					this.createdToy?.uuid ?? this.editUuid,
					photo.uploaded.uuid
				)
			} catch (error) {
				console.error(error)
				this.photoError = this.locale.saveError
				this.loading = false
				return
			}

			this.loading = false
		} else {
			URL.revokeObjectURL(photo.previewUrl)
		}

		this.photos = this.photos.filter(p => p != photo)
		this.savedOrder = this.savedOrder.filter(
			uuid => uuid != photo.uploaded?.uuid
		)
	}

	ngOnDestroy() {
		this.photos
			.filter(p => p.file != null)
			.forEach(p => URL.revokeObjectURL(p.previewUrl))
	}

	navigateToUserPage() {
		this.routingService.navigateToUserPage()
	}

	private handleError(error: unknown) {
		const codes: string[] = CombinedGraphQLErrors.is(error)
			? error.errors.flatMap(e => (e.extensions?.["errors"] as string[]) ?? [])
			: []

		if (codes.some(c => c.startsWith("TITLE_"))) {
			this.titleError = this.locale.titleInvalid
		}

		if (codes.includes("ADDRESS_REQUIRED")) {
			this.addressError = this.locale.addressRequired
		} else if (codes.includes("ADDRESS_INVALID")) {
			this.addressError = this.profileLocale.addressTooLong
		}

		if (codes.includes("PRICE_INVALID")) {
			this.priceError = this.locale.priceInvalid
		}

		const apiCodes: string[] = CombinedGraphQLErrors.is(error)
			? error.errors.map(e => e.extensions?.["code"] as string)
			: []

		if (apiCodes.includes("TOY_ALREADY_SOLD")) {
			this.notEditable = true
		} else if (codes.includes("DESCRIPTION_TOO_LONG")) {
			this.error = this.locale.descriptionTooLong
		} else if (codes.length == 0) {
			this.error = this.isEdit ? this.locale.saveError : this.locale.error
		}
	}

	async submit() {
		this.error = ""

		const title = this.title.trim()

		const price = parsePriceToCents(this.price)

		this.titleError = title.length == 0 ? this.locale.titleRequired : ""
		this.priceError =
			price == null || price < toyPriceMin || price > toyPriceMax
				? this.locale.priceInvalid
				: ""

		this.addressError =
			this.needsAddress && !this.isAddressComplete(this.address)
				? this.locale.addressRequired
				: ""

		if (this.titleError || this.priceError || this.addressError) return

		this.loading = true

		try {
			if (this.isEdit) {
				this.createdToy = await this.apiService.updateToy({
					uuid: this.editUuid,
					title,
					description: this.description.trim() || undefined,
					price
				})

				if (this.createdToy == null) throw new Error("No toy returned")

				if (this.isAdmin && this.category != this.originalCategory) {
					this.createdToy = await this.apiService.updateToyCategory(
						this.editUuid,
						this.category
					)
					this.originalCategory = this.category
				}

				if (this.createdToy == null) throw new Error("No toy returned")
			} else if (this.createdToy == null) {
				this.createdToy = await this.apiService.createToy({
					title,
					description: this.description.trim() || undefined,
					price,
					address: this.needsAddress ? this.address : undefined,
					category: this.isAdmin ? this.category : undefined
				})

				if (this.createdToy == null) throw new Error("No toy returned")
			}
		} catch (error) {
			console.error(error)
			this.handleError(error)
			this.loading = false
			return
		}

		// Upload the photos one by one, uploaded photos keep their place in the list
		for (const photo of [...this.photos]) {
			if (photo.file == null) continue

			try {
				const uploaded = await this.apiService.uploadToyPhoto(
					this.createdToy.uuid,
					photo.file
				)
				URL.revokeObjectURL(photo.previewUrl)

				this.photos[this.photos.indexOf(photo)] = {
					uploaded,
					previewUrl: getToyPhotoUrl(uploaded)
				}

				// The API adds new photos at the end
				this.savedOrder.push(uploaded.uuid)
			} catch (error) {
				console.error(error)
				this.error = this.locale.photoUploadError
				this.loading = false
				return
			}
		}

		const order = this.photos.map(p => p.uploaded.uuid)

		if (order.join() != this.savedOrder.join()) {
			try {
				await this.apiService.updateToyPhotoOrder(this.createdToy.uuid, order)
				this.savedOrder = order
			} catch (error) {
				console.error(error)
				this.error = this.locale.photoOrderError
				this.loading = false
				return
			}
		}

		this.routingService.navigateToToyPage(this.createdToy.uuid)
		this.loading = false
	}
}
