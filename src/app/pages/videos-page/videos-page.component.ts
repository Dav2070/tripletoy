import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	ChangeDetectionStrategy,
	OnInit
} from "@angular/core"
import { RouterLink } from "@angular/router"
import { FaIconComponent } from "@fortawesome/angular-fontawesome"
import { faArrowLeft, faPlay } from "@fortawesome/free-solid-svg-icons"
import { ApiService } from "src/app/services/api-service"
import { LocalizationService } from "src/app/services/localization-service"
import { Video, VideoCategory, videoCategories } from "src/app/misc/types"
import { formatDuration, getVideoFileUrl } from "src/app/misc/utils"

// Videos published within this many days are marked as new
const newVideoDays = 14

/** The published videos for kids on the playground, filtered by category */
@Component({
	templateUrl: "./videos-page.component.html",
	styleUrl: "./videos-page.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, FaIconComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class VideosPageComponent implements OnInit {
	locale = this.localizationService.locale.videosPage
	categoryNames = this.localizationService.locale.misc.videoCategories
	faArrowLeft = faArrowLeft
	faPlay = faPlay
	categories = videoCategories
	videos: Video[] = []
	loading = true
	/** The selected category, null for all videos */
	category: VideoCategory | null = null

	constructor(
		private apiService: ApiService,
		private localizationService: LocalizationService
	) {}

	async ngOnInit() {
		try {
			this.videos = await this.apiService.listVideos()
		} catch (error) {
			console.error(error)
		}

		this.loading = false
	}

	get filteredVideos(): Video[] {
		return this.category == null
			? this.videos
			: this.videos.filter(video => video.category == this.category)
	}

	thumbnailUrl(video: Video): string | null {
		return getVideoFileUrl(video.thumbnailUrl)
	}

	duration(video: Video): string {
		return formatDuration(video.duration)
	}

	isNew(video: Video): boolean {
		if (video.publishedAt == null) return false

		const age = Date.now() - new Date(video.publishedAt).getTime()
		return age < newVideoDays * 24 * 60 * 60 * 1000
	}
}
