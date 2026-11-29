import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	ChangeDetectionStrategy,
	ElementRef,
	OnDestroy,
	OnInit,
	ViewChild
} from "@angular/core"
import { ActivatedRoute, RouterLink } from "@angular/router"
import { Subscription } from "rxjs"
import { FaIconComponent } from "@fortawesome/angular-fontawesome"
import { faArrowLeft, faCheck, faPlay } from "@fortawesome/free-solid-svg-icons"
import { ApiService } from "src/app/services/api-service"
import { LocalizationService } from "src/app/services/localization-service"
import { Video } from "src/app/misc/types"
import { formatDuration, getVideoFileUrl } from "src/app/misc/utils"

// Number of videos in the list next to the player
const upNextCount = 4

/** Plays a video of the playground, with the next videos next to it */
@Component({
	templateUrl: "./video-page.component.html",
	styleUrl: "./video-page.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, FaIconComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class VideoPageComponent implements OnInit, OnDestroy {
	@ViewChild("player") player?: ElementRef<HTMLVideoElement>
	locale = this.localizationService.locale.videoPage
	categoryNames = this.localizationService.locale.misc.videoCategories
	faArrowLeft = faArrowLeft
	faCheck = faCheck
	faPlay = faPlay
	video: Video | null = null
	upNext: Video[] = []
	loading = true
	/** Whether the video was watched to the end */
	done = false
	private subscription?: Subscription

	constructor(
		private route: ActivatedRoute,
		private apiService: ApiService,
		private localizationService: LocalizationService
	) {}

	ngOnInit() {
		// The component stays the same when the next video is opened
		this.subscription = this.route.paramMap.subscribe(params =>
			this.load(params.get("uuid"))
		)
	}

	ngOnDestroy() {
		this.subscription?.unsubscribe()
	}

	private async load(uuid: string | null) {
		this.loading = true
		this.done = false
		this.video = null
		this.upNext = []

		try {
			const [video, videos] = await Promise.all([
				uuid != null ? this.apiService.retrieveVideo(uuid) : null,
				this.apiService.listVideos()
			])

			this.video = video
			const others = videos.filter(v => v.uuid != uuid)

			// Videos of the same category first
			this.upNext = [
				...others.filter(v => v.category == video?.category),
				...others.filter(v => v.category != video?.category)
			].slice(0, upNextCount)
		} catch (error) {
			console.error(error)
		}

		this.loading = false
	}

	get videoUrl(): string | null {
		return getVideoFileUrl(this.video?.url ?? null)
	}

	get posterUrl(): string | null {
		return getVideoFileUrl(this.video?.thumbnailUrl ?? null)
	}

	get nextVideo(): Video | null {
		return this.upNext[0] ?? null
	}

	thumbnailUrl(video: Video): string | null {
		return getVideoFileUrl(video.thumbnailUrl)
	}

	duration(video: Video): string {
		return formatDuration(video.duration)
	}

	replay() {
		this.done = false
		const player = this.player?.nativeElement
		if (player == null) return

		player.currentTime = 0
		player.play().catch(() => {})
	}
}
