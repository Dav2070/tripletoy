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
	faCirclePlay,
	faCoins,
	faLock,
	faPuzzlePiece,
	faQuestion,
	IconDefinition
} from "@fortawesome/free-solid-svg-icons"
import { ApiService } from "src/app/services/api-service"
import { DataService } from "src/app/services/data-service"
import { LocalizationService } from "src/app/services/localization-service"
import { RoutingService } from "src/app/services/routing-service"

interface PlaygroundArea {
	key: string
	title: string
	icon: IconDefinition
	/** The page of the area, not set while it is not available yet */
	link?: string
}

/** The playground with videos, puzzles and more for kids, they collect coins there */
@Component({
	templateUrl: "./playground-page.component.html",
	styleUrl: "./playground-page.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, FaIconComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class PlaygroundPageComponent implements OnInit {
	locale = this.localizationService.locale.playgroundPage
	faCoins = faCoins
	faLock = faLock
	faArrowRight = faArrowRight
	/** The coins of the logged in user, null until they are loaded */
	coins: number | null = null
	/** The areas of the playground */
	areas: PlaygroundArea[] = [
		{
			key: "videos",
			title: this.locale.videos,
			icon: faCirclePlay,
			link: "/playground/videos"
		},
		{ key: "puzzles", title: this.locale.puzzles, icon: faPuzzlePiece },
		{ key: "quiz", title: this.locale.quiz, icon: faQuestion }
	]

	constructor(
		public dataService: DataService,
		private apiService: ApiService,
		private localizationService: LocalizationService,
		private routingService: RoutingService
	) {}

	async ngOnInit() {
		await this.dataService.userPromiseHolder.AwaitResult()
		if (!this.dataService.dav.isLoggedIn) return

		try {
			const stats = await this.apiService.retrieveMyToyStats()
			this.coins = stats.coins
		} catch (error) {
			console.error(error)
		}
	}

	get coinsText(): string {
		return (this.coins ?? 0).toLocaleString(this.localizationService.language)
	}

	navigateToUserPage() {
		this.routingService.navigateToUserPage()
	}
}
