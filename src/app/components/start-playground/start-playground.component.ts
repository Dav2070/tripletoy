import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	ChangeDetectionStrategy,
	OnInit
} from "@angular/core"
import { RouterLink } from "@angular/router"
import { FaIconComponent } from "@fortawesome/angular-fontawesome"
import {
	faArrowRight,
	faLock,
	faPlay,
	faPuzzlePiece
} from "@fortawesome/free-solid-svg-icons"
import { ApiService } from "src/app/services/api-service"
import { LocalizationService } from "src/app/services/localization-service"
import { Video } from "src/app/misc/types"
import { formatDuration, getVideoFileUrl } from "src/app/misc/utils"

// How many videos are shown on the start page
const videosCount = 3

/** The section of the start page with the newest videos and the puzzles of the playground */
@Component({
	selector: "app-start-playground",
	templateUrl: "./start-playground.component.html",
	styleUrl: "./start-playground.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, FaIconComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class StartPlaygroundComponent implements OnInit {
	locale = this.localizationService.locale.startPage
	miscLocale = this.localizationService.locale.misc
	faArrowRight = faArrowRight
	faLock = faLock
	faPlay = faPlay
	faPuzzlePiece = faPuzzlePiece
	videos: Video[] = []

	constructor(
		private apiService: ApiService,
		private localizationService: LocalizationService
	) {}

	async ngOnInit() {
		try {
			this.videos = (await this.apiService.listVideos()).slice(0, videosCount)
		} catch (error) {
			console.error(error)
		}
	}

	videoThumbnailUrl(video: Video): string | null {
		return getVideoFileUrl(video.thumbnailUrl)
	}

	videoDuration(video: Video): string {
		return formatDuration(video.duration)
	}
}
