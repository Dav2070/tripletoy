import {
	Component,
	CUSTOM_ELEMENTS_SCHEMA,
	HostListener,
	Inject,
	PLATFORM_ID,
	ChangeDetectionStrategy
} from "@angular/core"
import { isPlatformBrowser } from "@angular/common"
import { Router, RouterLink, RouterOutlet, NavigationEnd } from "@angular/router"
import { FaIconComponent } from "@fortawesome/angular-fontawesome"
import { faCircleUser as faCircleUserRegular } from "@fortawesome/free-regular-svg-icons"
import {
	faCircleUser as faCircleUserSolid,
	faCalendarDays,
	faComments,
	faCubes,
	faGamepad,
	faGem,
	faGlobe,
	faHouse,
	faPalette,
	faPuzzlePiece
} from "@fortawesome/free-solid-svg-icons"
import { Dav, Environment } from "dav-js"
import * as DavUIComponents from "dav-ui-components"
import { DataService } from "./services/data-service"
import { LocalizationService } from "./services/localization-service"
import { RoutingService } from "./services/routing-service"
import { ChatService } from "./services/chat-service"
import { Language } from "./misc/types"
import { smallWindowMaxSize } from "src/constants/constants"
import { environment } from "src/environments/environment"

/** The languages to choose from, each written in its own language */
const languageOptions: { language: Language; name: string }[] = [
	{ language: Language.de, name: "Deutsch" },
	{ language: Language.en, name: "English" },
	{ language: Language.fa, name: "فارسی" }
]

// How often the number of unread chats is updated
const unreadChatsInterval = 60_000

@Component({
	selector: "app-root",
	templateUrl: "./app.component.html",
	styleUrl: "./app.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink, RouterOutlet, FaIconComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class AppComponent {
	locale = this.localizationService.locale.misc
	appNameLetters = this.locale.appName.split("")
	faCircleUserRegular = faCircleUserRegular
	faCircleUserSolid = faCircleUserSolid
	faPuzzlePiece = faPuzzlePiece
	faHouse = faHouse
	faCubes = faCubes
	faGem = faGem
	faGamepad = faGamepad
	faCalendarDays = faCalendarDays
	faPalette = faPalette
	faComments = faComments
	faGlobe = faGlobe
	languageOptions = languageOptions
	currentLanguageName =
		languageOptions.find(
			option => option.language == this.localizationService.language
		)?.name ?? ""
	languageDialogVisible: boolean = false
	/** The language selected in the dialog, null for the browser language */
	languageDialogSelection: Language | null = null
	startTabActive: boolean = false
	toysTabActive: boolean = false
	jewelryTabActive: boolean = false
	eventsTabActive: boolean = false
	drawingTabActive: boolean = false
	playgroundTabActive: boolean = false
	userButtonSelected: boolean = false
	chatsButtonSelected: boolean = false

	constructor(
		public dataService: DataService,
		private localizationService: LocalizationService,
		private routingService: RoutingService,
		private chatService: ChatService,
		private router: Router,
		@Inject(PLATFORM_ID) private platformId: object
	) {
		DavUIComponents.setLocale(this.localizationService.language)

		this.router.events.forEach(event => {
			if (event instanceof NavigationEnd) {
				const url = event.urlAfterRedirects.split("?")[0]

				// The toy pages belong to the toys tab
				this.startTabActive = url == "/"
				this.toysTabActive = url == "/toys" || url.startsWith("/toy/")
				this.jewelryTabActive = url == "/jewelry"
				this.eventsTabActive = url == "/events"
				this.drawingTabActive = url == "/drawing" || url == "/drawings"
				this.playgroundTabActive =
					url == "/playground" || url.startsWith("/playground/")
				this.userButtonSelected = url == "/user" || url.startsWith("/user/")
				this.chatsButtonSelected = url == "/chats" || url.startsWith("/chats/")

				// Check for new messages on every navigation
				if (isPlatformBrowser(this.platformId)) {
					this.chatService.refreshUnreadCount()
				}
			}
		})
	}

	async ngOnInit() {
		if (!isPlatformBrowser(this.platformId)) return

		this.setSize()
		this.dataService.applyTheme()

		new Dav({
			environment: environment.environment,
			appId: environment.appId,
			tableNames: [],
			callbacks: {
				UserLoaded: () => this.dataService.userPromiseHolder.Resolve()
			}
		})

		// Check for new messages regularly, but not while the page is in the background
		this.dataService.userPromiseHolder.AwaitResult().then(() => {
			this.chatService.refreshUnreadCount()

			setInterval(() => {
				if (!document.hidden) this.chatService.refreshUnreadCount()
			}, unreadChatsInterval)
		})

		// Log the user in if there is an access token in the url
		const url = new URL(window.location.href)
		const accessToken = url.searchParams.get("accessToken")

		if (accessToken != null) {
			await Dav.Login(accessToken)

			// Reload the page without the access token in the url
			url.searchParams.delete("accessToken")
			window.location.href = url.toString()
		}
	}

	@HostListener("window:resize")
	setSize() {
		if (!isPlatformBrowser(this.platformId)) return

		this.dataService.isMobile = window.innerWidth <= smallWindowMaxSize
	}

	showLanguageDialog(event: Event) {
		// The link button would otherwise open its url
		event.preventDefault()

		this.languageDialogSelection = this.localizationService.selectedLanguage
		this.languageDialogVisible = true
	}

	saveLanguage() {
		this.languageDialogVisible = false

		if (
			this.languageDialogSelection !=
			this.localizationService.selectedLanguage
		) {
			this.localizationService.selectLanguage(this.languageDialogSelection)
		}
	}

	navigateToToysPage() {
		this.routingService.navigateToToysPage()
	}

	navigateToJewelryPage() {
		this.routingService.navigateToJewelryPage()
	}

	navigateToEventsPage() {
		this.routingService.navigateToEventsPage()
	}

	navigateToDrawingPage() {
		this.routingService.navigateToDrawingPage()
	}

	navigateToPlaygroundPage() {
		this.routingService.navigateToPlaygroundPage()
	}

	navigateToStartPage() {
		this.routingService.navigateToStartPage()
	}

	navigateToUserPage() {
		this.routingService.navigateToUserPage()
	}

	navigateToChatsPage() {
		this.routingService.navigateToChatsPage()
	}
}
