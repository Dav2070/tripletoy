import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	ChangeDetectionStrategy,
	ElementRef,
	OnInit,
	ViewChild
} from "@angular/core"
import { RouterLink } from "@angular/router"
import { FaIconComponent } from "@fortawesome/angular-fontawesome"
import {
	faArrowRight,
	faCalendarDays,
	faCubes,
	faGamepad,
	faGem,
	faPalette,
	IconDefinition
} from "@fortawesome/free-solid-svg-icons"
import { StartDrawingComponent } from "src/app/components/start-drawing/start-drawing.component"
import { StartPlaygroundComponent } from "src/app/components/start-playground/start-playground.component"
import { ToyMapComponent } from "src/app/components/toy-map/toy-map.component"
import { ToyCardComponent } from "src/app/components/toy-card/toy-card.component"
import { ToyListComponent } from "src/app/components/toy-list/toy-list.component"
import { ApiService } from "src/app/services/api-service"
import { LocalizationService } from "src/app/services/localization-service"
import { LocationService } from "src/app/services/location-service"
import { RoutingService } from "src/app/services/routing-service"
import { KidsEvent, Toy, ToyLocation } from "src/app/misc/types"

// How many items of each area are shown on the start page
const jewelryCount = 4
const eventsCount = 3

interface Area {
	key: string
	title: string
	hint: string
	icon: IconDefinition
	link: string
}

/** The start page, with a preview of every area of the app */
@Component({
	templateUrl: "./start-page.component.html",
	styleUrl: "./start-page.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		RouterLink,
		FaIconComponent,
		ToyCardComponent,
		ToyListComponent,
		ToyMapComponent,
		StartDrawingComponent,
		StartPlaygroundComponent
	],
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class StartPageComponent implements OnInit {
	locale = this.localizationService.locale.startPage
	miscLocale = this.localizationService.locale.misc
	faArrowRight = faArrowRight
	areas: Area[] = [
		{
			key: "toys",
			title: this.miscLocale.toys,
			hint: this.locale.areaToysHint,
			icon: faCubes,
			link: "/toys"
		},
		{
			key: "jewelry",
			title: this.miscLocale.jewelry,
			hint: this.locale.areaJewelryHint,
			icon: faGem,
			link: "/jewelry"
		},
		{
			key: "drawing",
			title: this.miscLocale.drawingShort,
			hint: this.locale.areaDrawingHint,
			icon: faPalette,
			link: "/drawing"
		},
		{
			key: "events",
			title: this.miscLocale.events,
			hint: this.locale.areaEventsHint,
			icon: faCalendarDays,
			link: "/events"
		},
		{
			key: "playground",
			title: this.miscLocale.playground,
			hint: this.locale.areaPlaygroundHint,
			icon: faGamepad,
			link: "/playground"
		}
	]
	locations: ToyLocation[] = []
	products: Toy[] = []
	jewelry: Toy[] = []
	events: KidsEvent[] = []
	eventsLoading = true
	private language = this.localizationService.language

	@ViewChild("toysSection") toysSection: ElementRef<HTMLElement>

	constructor(
		public locationService: LocationService,
		private apiService: ApiService,
		private localizationService: LocalizationService,
		private routingService: RoutingService
	) {}

	async ngOnInit() {
		await Promise.all([
			this.load(async () => (this.locations = await this.apiService.listToyLocations())),
			this.load(async () => (this.products = await this.apiService.listFixedToys())),
			this.load(
				async () =>
					(this.jewelry = (await this.apiService.listJewelry()).slice(0, jewelryCount))
			),
			this.loadEvents()
		])
	}

	/** Runs a request, a failing area is just not shown */
	private async load(request: () => Promise<unknown>) {
		try {
			await request()
		} catch (error) {
			console.error(error)
		}
	}

	/** The events nearby, only if the user shares the location (the toy list asks for it) */
	private async loadEvents() {
		const location = this.locationService

		if (location.position == null && !location.unavailable) {
			if ((await location.getPermission()) == "denied") {
				location.markUnavailable()
			} else {
				await location.determine()
			}
		}

		if (location.position != null) {
			await this.load(
				async () =>
					(this.events = (await this.apiService.listEvents(location.position)).slice(
						0,
						eventsCount
					))
			)
		}

		this.eventsLoading = false
	}

	eventDay(event: KidsEvent): string {
		return new Date(event.startsAt).toLocaleDateString(this.language, {
			day: "numeric"
		})
	}

	eventMonth(event: KidsEvent): string {
		return new Date(event.startsAt).toLocaleDateString(this.language, {
			month: "short"
		})
	}

	/** For example "Saturday, 10:00" */
	eventTime(event: KidsEvent): string {
		return new Date(event.startsAt).toLocaleString(this.language, {
			weekday: "long",
			hour: "2-digit",
			minute: "2-digit"
		})
	}

	eventDistance(event: KidsEvent): string {
		return this.localizationService.locale.eventsPage.distance.replace(
			"{0}",
			(event.distance ?? 0).toLocaleString(this.language)
		)
	}

	scrollToToys() {
		this.toysSection?.nativeElement.scrollIntoView({ behavior: "smooth" })
	}

	navigateToNewToyPage() {
		this.routingService.navigateToNewToyPage()
	}
}
