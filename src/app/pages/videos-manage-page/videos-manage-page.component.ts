import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	ChangeDetectionStrategy,
	OnDestroy,
	OnInit
} from "@angular/core"
import { HttpErrorResponse } from "@angular/common/http"
import { CombinedGraphQLErrors } from "@apollo/client/errors"
import { FaIconComponent } from "@fortawesome/angular-fontawesome"
import { faFilm, faPlay } from "@fortawesome/free-solid-svg-icons"
import { DropdownOption, DropdownOptionType } from "dav-ui-components"
import { ApiService } from "src/app/services/api-service"
import { DataService } from "src/app/services/data-service"
import { LocalizationService } from "src/app/services/localization-service"
import { RoutingService } from "src/app/services/routing-service"
import {
	Video,
	VideoCategory,
	VideoInput,
	VideoStatus,
	videoCategories
} from "src/app/misc/types"
import { formatDuration, getVideoFileUrl } from "src/app/misc/utils"

const videoTypes = ["video/mp4", "video/quicktime", "video/webm"]
const imageTypes = ["image/jpeg", "image/png", "image/webp"]
const videoMaxBytes = 1024 * 1024 * 1024
const titleMaxLength = 100
const descriptionMaxLength = 2000
// Width of the thumbnails taken from the videos
const thumbnailWidth = 960

interface VideoForm {
	title: string
	description: string
	category: VideoCategory
}

const emptyForm = (): VideoForm => ({
	title: "",
	description: "",
	category: "CRAFTS"
})

/** Waits for an event of the element, rejects on error or after the timeout */
function waitFor(element: HTMLVideoElement, event: string, timeout = 15_000) {
	return new Promise<void>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("Timeout")), timeout)
		const done = (error?: unknown) => {
			clearTimeout(timer)
			element.removeEventListener(event, onEvent)
			element.removeEventListener("error", onError)
			error ? reject(error) : resolve()
		}
		const onEvent = () => done()
		const onError = () => done(new Error("The video could not be loaded"))

		element.addEventListener(event, onEvent)
		element.addEventListener("error", onError)
	})
}

/**
 * Reads the length of the video and takes a picture from the first seconds as thumbnail.
 * Both are null if the browser cannot play the video.
 */
async function readVideo(
	file: File
): Promise<{ duration: number | null; thumbnail: Blob | null }> {
	const url = URL.createObjectURL(file)
	const video = document.createElement("video")
	video.preload = "metadata"
	video.muted = true
	video.playsInline = true

	try {
		const metadata = waitFor(video, "loadedmetadata")
		video.src = url
		await metadata

		const duration =
			Number.isFinite(video.duration) && video.duration >= 1
				? Math.round(video.duration)
				: null

		const seeked = waitFor(video, "seeked")
		video.currentTime = Math.min(1, (video.duration || 0) / 2)
		await seeked

		const scale = Math.min(1, thumbnailWidth / video.videoWidth)
		const canvas = document.createElement("canvas")
		canvas.width = Math.round(video.videoWidth * scale)
		canvas.height = Math.round(video.videoHeight * scale)
		canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height)

		const thumbnail = await new Promise<Blob | null>(resolve =>
			canvas.toBlob(resolve, "image/jpeg", 0.85)
		)

		return { duration, thumbnail }
	} catch (error) {
		console.error(error)
		return { duration: null, thumbnail: null }
	} finally {
		video.removeAttribute("src")
		URL.revokeObjectURL(url)
	}
}

/** The page where admins upload and manage the videos of the playground */
@Component({
	templateUrl: "./videos-manage-page.component.html",
	styleUrl: "./videos-manage-page.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [FaIconComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class VideosManagePageComponent implements OnInit, OnDestroy {
	locale = this.localizationService.locale.videosManagePage
	userLocale = this.localizationService.locale.userPage
	miscLocale = this.localizationService.locale.misc
	faFilm = faFilm
	faPlay = faPlay
	videoTypes = videoTypes.join(",")
	imageTypes = imageTypes.join(",")
	categoryOptions: DropdownOption[] = videoCategories.map(category => ({
		key: category,
		value: this.miscLocale.videoCategories[category],
		type: DropdownOptionType.option
	}))
	isAdmin = false
	loading = true
	saving = false
	videos: Video[] = []
	form: VideoForm = emptyForm()
	/** The video that is edited, null for a new video */
	editVideo: Video | null = null
	confirmDeleteUuid: string | null = null
	/** The selected video file, null to keep the uploaded one */
	file: File | null = null
	duration: number | null = null
	/** The new thumbnail, taken from the video or chosen by the admin */
	thumbnail: Blob | null = null
	thumbnailPreview: string | null = null
	ownThumbnail = false
	readingFile = false
	/** Share of the uploaded video between 0 and 100, null if nothing is uploaded */
	uploadProgress: number | null = null
	errors: Partial<Record<keyof VideoForm | "file" | "general", string>> = {}

	constructor(
		public dataService: DataService,
		private apiService: ApiService,
		private localizationService: LocalizationService,
		private routingService: RoutingService
	) {}

	async ngOnInit() {
		await this.dataService.userPromiseHolder.AwaitResult()

		if (this.dataService.dav.isLoggedIn) {
			try {
				this.isAdmin = (await this.apiService.retrieveMyProfile()).isAdmin
				if (this.isAdmin) await this.loadVideos()
			} catch (error) {
				console.error(error)
			}
		}

		this.loading = false
	}

	ngOnDestroy() {
		this.setThumbnail(null)
	}

	private async loadVideos() {
		this.videos = await this.apiService.listAllVideos()
	}

	get uploadingText(): string {
		return this.locale.uploading.replace(
			"{0}",
			Math.round(this.uploadProgress ?? 0).toString()
		)
	}

	/** The new thumbnail, otherwise the one of the edited video */
	get thumbnailUrl(): string | null {
		return this.thumbnailPreview ?? getVideoFileUrl(this.editVideo?.thumbnailUrl ?? null)
	}

	videoThumbnailUrl(video: Video): string | null {
		return getVideoFileUrl(video.thumbnailUrl)
	}

	videoMeta(video: Video): string {
		return [this.miscLocale.videoCategories[video.category], formatDuration(video.duration)]
			.filter(part => part != "")
			.join(" · ")
	}

	private setThumbnail(thumbnail: Blob | null) {
		if (this.thumbnailPreview != null) URL.revokeObjectURL(this.thumbnailPreview)

		this.thumbnail = thumbnail
		this.thumbnailPreview = thumbnail != null ? URL.createObjectURL(thumbnail) : null
	}

	change(field: "title" | "description", event: Event) {
		this.form[field] =
			(event as CustomEvent).detail?.value ??
			(event.target as HTMLInputElement).value
		delete this.errors[field]
		delete this.errors.general
	}

	categoryChange(event: Event) {
		this.form.category = (event as CustomEvent).detail.key as VideoCategory
	}

	async fileSelected(event: Event) {
		const input = event.target as HTMLInputElement
		const file = input.files?.[0]
		input.value = ""
		if (file == null) return

		delete this.errors.file
		delete this.errors.general

		if (!videoTypes.includes(file.type)) {
			this.errors.file = this.locale.fileInvalid
			return
		}

		if (file.size > videoMaxBytes) {
			this.errors.file = this.locale.fileTooLarge
			return
		}

		this.file = file
		this.duration = null
		this.readingFile = true

		const { duration, thumbnail } = await readVideo(file)

		// Another file may have been chosen in the meantime
		if (this.file != file) return

		this.duration = duration
		if (!this.ownThumbnail) this.setThumbnail(thumbnail)
		this.readingFile = false
	}

	thumbnailSelected(event: Event) {
		const input = event.target as HTMLInputElement
		const image = input.files?.[0]
		input.value = ""
		if (image == null || !imageTypes.includes(image.type)) return

		this.ownThumbnail = true
		this.setThumbnail(image)
	}

	edit(video: Video) {
		this.resetForm()
		this.editVideo = video
		this.duration = video.duration
		this.form = {
			title: video.title,
			description: video.description ?? "",
			category: video.category
		}

		window.scrollTo({ top: 0, behavior: "smooth" })
	}

	resetForm() {
		this.editVideo = null
		this.confirmDeleteUuid = null
		this.file = null
		this.duration = null
		this.ownThumbnail = false
		this.readingFile = false
		this.uploadProgress = null
		this.setThumbnail(null)
		this.errors = {}
		this.form = emptyForm()
	}

	async delete(video: Video) {
		try {
			await this.apiService.deleteVideo(video.uuid)
			this.confirmDeleteUuid = null

			if (this.editVideo?.uuid == video.uuid) this.resetForm()
			await this.loadVideos()
		} catch (error) {
			console.error(error)
			this.errors = { general: this.locale.error }
		}
	}

	private validate(): boolean {
		const title = this.form.title.trim()
		this.errors = {}

		if (title.length == 0 || title.length > titleMaxLength)
			this.errors.title = this.locale.titleRequired
		if (this.form.description.trim().length > descriptionMaxLength)
			this.errors.description = this.locale.descriptionTooLong
		if (this.file == null && this.editVideo?.url == null)
			this.errors.file = this.locale.fileRequired

		return Object.keys(this.errors).length == 0
	}

	private handleSaveError(error: unknown) {
		const codes: string[] = CombinedGraphQLErrors.is(error)
			? error.errors.flatMap(e => (e.extensions?.["errors"] as string[]) ?? [])
			: []

		this.errors = {}

		if (codes.some(c => c.startsWith("TITLE_")))
			this.errors.title = this.locale.titleRequired
		if (codes.includes("DESCRIPTION_TOO_LONG"))
			this.errors.description = this.locale.descriptionTooLong
		if (codes.includes("VIDEO_FILE_REQUIRED"))
			this.errors.file = this.locale.fileRequired

		if (Object.keys(this.errors).length == 0) this.errors.general = this.locale.error
	}

	private uploadErrorMessage(error: unknown): string {
		const code = error instanceof HttpErrorResponse ? error.error?.code : null

		if (code == "VIDEO_TOO_LARGE") return this.locale.fileTooLarge
		if (code == "VIDEO_INVALID") return this.locale.fileInvalid
		return this.locale.uploadError
	}

	/**
	 * Saves the video, uploads the selected file and thumbnail and publishes it if wanted.
	 * A new video is saved as draft first, because it can only be published with its file.
	 */
	async submit(status: VideoStatus) {
		if (this.saving || this.readingFile || !this.validate()) return

		const hasFile = this.editVideo?.url != null
		const input = (status: VideoStatus): VideoInput => ({
			title: this.form.title.trim(),
			description: this.form.description.trim() || null,
			category: this.form.category,
			status,
			duration: this.duration
		})

		this.saving = true
		let video: Video | null = null

		try {
			video =
				this.editVideo != null
					? await this.apiService.updateVideo(
							this.editVideo.uuid,
							input(hasFile ? status : "DRAFT")
						)
					: await this.apiService.createVideo(input("DRAFT"))

			if (video == null) throw new Error("No video returned")
		} catch (error) {
			console.error(error)
			this.handleSaveError(error)
			this.saving = false
			return
		}

		try {
			if (this.file != null) {
				this.uploadProgress = 0
				await this.apiService.uploadVideoFile(video.uuid, this.file, progress => {
					this.uploadProgress = progress * 100
				})
				this.file = null
			}

			if (this.thumbnail != null) {
				await this.apiService.uploadVideoThumbnail(video.uuid, this.thumbnail)
			}

			if (video.status != status) {
				video = (await this.apiService.updateVideo(video.uuid, input(status))) ?? video
			}

			this.resetForm()
		} catch (error) {
			console.error(error)
			// The video was saved, so a second try edits it instead of creating another one
			this.editVideo = { ...video }
			this.uploadProgress = null
			this.errors = { general: this.uploadErrorMessage(error) }
		}

		this.saving = false

		try {
			await this.loadVideos()

			// The edited video now has the uploaded files
			if (this.editVideo != null) {
				this.editVideo =
					this.videos.find(v => v.uuid == this.editVideo.uuid) ?? this.editVideo
			}
		} catch (error) {
			console.error(error)
		}
	}

	navigateToUserPage() {
		this.routingService.navigateToUserPage()
	}
}
