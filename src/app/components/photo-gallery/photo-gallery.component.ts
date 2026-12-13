import {
	Component,
	ChangeDetectionStrategy,
	ElementRef,
	HostListener,
	Input,
	OnChanges,
	OnDestroy,
	ViewChild
} from "@angular/core"
import { ToyPhoto } from "src/app/misc/types"
import { getToyPhotoUrl } from "src/app/misc/utils"
import { LocalizationService } from "src/app/services/localization-service"
import { defaultToyImageUrl } from "src/constants/constants"

/**
 * The photos of a toy: a swipeable slider with arrows and thumbnails,
 * a click on a photo opens it in full screen.
 */
@Component({
	selector: "app-photo-gallery",
	templateUrl: "./photo-gallery.component.html",
	styleUrl: "./photo-gallery.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager
})
export class PhotoGalleryComponent implements OnChanges, OnDestroy {
	locale = this.localizationService.locale.toyPage
	@Input() photos: ToyPhoto[] = []
	/** Used as alt text of the photos */
	@Input() title: string = ""
	@ViewChild("track") track: ElementRef<HTMLDivElement>
	@ViewChild("thumbnails") thumbnails: ElementRef<HTMLDivElement>
	selectedIndex: number = 0
	fullscreen: boolean = false
	defaultImageUrl = defaultToyImageUrl
	getPhotoUrl = getToyPhotoUrl

	constructor(
		private element: ElementRef<HTMLElement>,
		private localizationService: LocalizationService
	) {}

	/** E.g. "Photo 2 of 5", for screen readers */
	getPositionText(index: number): string {
		return this.locale.photoPosition
			.replace("{0}", (index + 1).toString())
			.replace("{1}", this.photos.length.toString())
	}

	get selectedPhotoUrl(): string {
		const photo = this.photos[this.selectedIndex]
		return photo ? getToyPhotoUrl(photo) : defaultToyImageUrl
	}

	ngOnChanges() {
		// The toy is loaded again after the login, keep the photo if it is still there
		if (this.selectedIndex >= this.photos.length) this.selectedIndex = 0
	}

	ngOnDestroy() {
		this.setScrollLocked(false)
	}

	private get isRtl(): boolean {
		return getComputedStyle(this.element.nativeElement).direction == "rtl"
	}

	/** Updates the selected photo when the slider was swiped */
	trackScroll() {
		const track = this.track.nativeElement
		if (track.clientWidth == 0) return

		// scrollLeft is negative in right-to-left layouts
		const index = Math.round(Math.abs(track.scrollLeft) / track.clientWidth)

		if (index != this.selectedIndex && index < this.photos.length) {
			this.selectedIndex = index
			this.scrollThumbnailIntoView()
		}
	}

	select(index: number, smooth: boolean = true) {
		const count = this.photos.length
		if (count == 0) return

		// Going past the last photo starts again with the first one
		this.selectedIndex = (index + count) % count
		this.scrollThumbnailIntoView()

		const track = this.track?.nativeElement
		if (track == null) return

		track.scrollTo({
			left: this.selectedIndex * track.clientWidth * (this.isRtl ? -1 : 1),
			behavior: smooth ? "smooth" : "instant"
		})
	}

	previous() {
		this.select(this.selectedIndex - 1)
	}

	next() {
		this.select(this.selectedIndex + 1)
	}

	private scrollThumbnailIntoView() {
		const thumbnails = this.thumbnails?.nativeElement
		const thumbnail = thumbnails?.children[this.selectedIndex] as HTMLElement
		if (thumbnail == null) return

		// Only scroll the thumbnail list, scrollIntoView would also scroll the page
		thumbnails.scrollTo({
			left:
				thumbnail.offsetLeft -
				(thumbnails.clientWidth - thumbnail.offsetWidth) / 2,
			behavior: "smooth"
		})
	}

	openFullscreen() {
		if (this.photos.length == 0) return

		this.fullscreen = true
		this.setScrollLocked(true)
	}

	closeFullscreen() {
		this.fullscreen = false
		this.setScrollLocked(false)

		// The photo may have been changed in the full screen view
		this.select(this.selectedIndex, false)
	}

	private setScrollLocked(locked: boolean) {
		if (typeof document == "undefined") return
		document.body.style.overflow = locked ? "hidden" : ""
	}

	@HostListener("document:keydown", ["$event"])
	keydown(event: KeyboardEvent) {
		if (!this.fullscreen) return

		// In right-to-left layouts the next photo is on the left
		const forward = this.isRtl ? "ArrowLeft" : "ArrowRight"
		const backward = this.isRtl ? "ArrowRight" : "ArrowLeft"

		if (event.key == "Escape") this.closeFullscreen()
		else if (event.key == forward) this.next()
		else if (event.key == backward) this.previous()
		else return

		event.preventDefault()
	}

	// Swipes in the full screen view, it shows only one photo at a time
	private touchStartX: number = null

	touchStart(event: TouchEvent) {
		this.touchStartX = event.touches[0]?.clientX ?? null
	}

	touchEnd(event: TouchEvent) {
		if (this.touchStartX == null) return

		const distance = event.changedTouches[0].clientX - this.touchStartX
		this.touchStartX = null
		if (Math.abs(distance) < 50) return

		const towardsStart = this.isRtl ? distance < 0 : distance > 0
		if (towardsStart) this.previous()
		else this.next()
	}
}
