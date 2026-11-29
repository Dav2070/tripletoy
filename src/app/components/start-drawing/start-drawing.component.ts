import { Component, ChangeDetectionStrategy } from "@angular/core"
import { RouterLink } from "@angular/router"
import { LocalizationService } from "src/app/services/localization-service"
import { formatPrice } from "src/app/misc/utils"
import { drawingPrice } from "src/constants/constants"

/** The section of the start page about turning a drawing into a toy */
@Component({
	selector: "app-start-drawing",
	templateUrl: "./start-drawing.component.html",
	styleUrl: "./start-drawing.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterLink]
})
export class StartDrawingComponent {
	locale = this.localizationService.locale.startPage
	miscLocale = this.localizationService.locale.misc
	priceText = this.locale.drawingPrice.replace(
		"{0}",
		formatPrice(drawingPrice, this.localizationService.language)
	)

	constructor(private localizationService: LocalizationService) {}
}
