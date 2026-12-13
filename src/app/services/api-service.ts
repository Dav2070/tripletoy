import { Injectable } from "@angular/core"
import { Apollo, gql } from "apollo-angular"
import { HttpClient, HttpEventType } from "@angular/common/http"
import { filter, firstValueFrom, map, tap } from "rxjs"
import { Dav } from "dav-js"
import {
	Address,
	Chat,
	ChatMessage,
	ChatMessageList,
	KidsEvent,
	KidsEventInput,
	Drawing,
	List,
	Position,
	Profile,
	Toy,
	ToyCategory,
	ToyLocation,
	ToyPhoto,
	ToyStats,
	Video,
	VideoCategory,
	VideoInput
} from "src/app/misc/types"
import { environment } from "src/environments/environment"

const toyFields = `
	uuid
	title
	description
	price
	category
	photos {
		uuid
		url
	}
	sold
	handover
	mine
	distance
	createdAt
	updatedAt
`

const chatMessageFields = `
	uuid
	text
	mine
	createdAt
`

const chatFields = `
	uuid
	partner {
		firstName
		profileImage
	}
	lastMessage {
		${chatMessageFields}
	}
	unreadCount
	createdAt
`

const eventFields = `
	uuid
	title
	description
	startsAt
	endsAt
	venue
	line1
	postalCode
	city
	country
	url
	distance
`

const videoFields = `
	uuid
	title
	description
	category
	status
	duration
	url
	thumbnailUrl
	publishedAt
	createdAt
	updatedAt
`

@Injectable({ providedIn: "root" })
export class ApiService {
	constructor(
		private apollo: Apollo,
		private http: HttpClient
	) {}

	/** Lists the toys, sorted by the distance to the position if one is given */
	async listToys(
		limit: number,
		offset: number,
		position?: Position
	): Promise<List<Toy>> {
		const result = await firstValueFrom(
			this.apollo.query<{ listToys: List<Toy> }>({
				query: gql`
					query ListToys(
						$limit: Int
						$offset: Int
						$latitude: Float
						$longitude: Float
					) {
						listToys(
							limit: $limit
							offset: $offset
							latitude: $latitude
							longitude: $longitude
						) {
							total
							items {
								${toyFields}
							}
						}
					}
				`,
				variables: {
					limit,
					offset,
					latitude: position?.latitude,
					longitude: position?.longitude
				},
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listToys ?? { total: 0, items: [] }
	}

	/** Lists the handmade jewelry for kids */
	async listJewelry(): Promise<Toy[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listJewelry: Toy[] }>({
				query: gql`
					query ListJewelry {
						listJewelry {
							${toyFields}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listJewelry ?? []
	}

	/** Lists the products made from drawings, which are shown on the drawing page */
	async listDrawingToys(): Promise<Toy[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listDrawingToys: Toy[] }>({
				query: gql`
					query ListDrawingToys {
						listDrawingToys {
							${toyFields}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listDrawingToys ?? []
	}

	/** Lists the fixed products, which are shown separately from the other toys */
	async listFixedToys(): Promise<Toy[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listFixedToys: Toy[] }>({
				query: gql`
					query ListFixedToys {
						listFixedToys {
							${toyFields}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listFixedToys ?? []
	}

	/** Lists the approximate positions of the toys that are for sale */
	async listToyLocations(): Promise<ToyLocation[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listToyLocations: ToyLocation[] }>({
				query: gql`
					query ListToyLocations {
						listToyLocations {
							uuid
							title
							price
							latitude
							longitude
							photo {
								uuid
								url
							}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listToyLocations ?? []
	}

	/** Lists the drawings of the logged in user, the latest first */
	async listMyDrawings(limit: number, offset: number): Promise<List<Drawing>> {
		const result = await firstValueFrom(
			this.apollo.query<{ listMyDrawings: List<Drawing> }>({
				query: gql`
					query ListMyDrawings($limit: Int, $offset: Int) {
						listMyDrawings(limit: $limit, offset: $offset) {
							total
							items {
								uuid
								url
								status
								createdAt
								updatedAt
							}
						}
					}
				`,
				variables: { limit, offset },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listMyDrawings ?? { total: 0, items: [] }
	}

	/** Uploads a drawing of the logged in user */
	async uploadDrawing(file: File): Promise<Drawing> {
		return await firstValueFrom(
			this.http.post<Drawing>(`${environment.tripletoyApiUrl}/drawings`, file, {
				headers: {
					"Content-Type": file.type,
					Authorization: Dav.accessToken ?? ""
				}
			})
		)
	}

	/** Lists the toys of the logged in user */
	async listMyToys(limit: number, offset: number): Promise<List<Toy>> {
		const result = await firstValueFrom(
			this.apollo.query<{ listMyToys: List<Toy> }>({
				query: gql`
					query ListMyToys($limit: Int, $offset: Int) {
						listMyToys(limit: $limit, offset: $offset) {
							total
							items {
								${toyFields}
							}
						}
					}
				`,
				variables: { limit, offset },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listMyToys ?? { total: 0, items: [] }
	}

	/** Counts the active, sold and bought toys of the logged in user */
	async retrieveMyToyStats(): Promise<ToyStats> {
		const result = await firstValueFrom(
			this.apollo.query<{ retrieveMyToyStats: ToyStats }>({
				query: gql`
					query RetrieveMyToyStats {
						retrieveMyToyStats {
							active
							sold
							bought
							coins
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.retrieveMyToyStats ?? { active: 0, sold: 0, bought: 0, coins: 0 }
	}

	/** Lists the toys the logged in user has bought */
	async listMyPurchases(limit: number, offset: number): Promise<List<Toy>> {
		const result = await firstValueFrom(
			this.apollo.query<{ listMyPurchases: List<Toy> }>({
				query: gql`
					query ListMyPurchases($limit: Int, $offset: Int) {
						listMyPurchases(limit: $limit, offset: $offset) {
							total
							items {
								${toyFields}
							}
						}
					}
				`,
				variables: { limit, offset },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listMyPurchases ?? { total: 0, items: [] }
	}

	async retrieveToy(uuid: string): Promise<Toy | null> {
		const result = await firstValueFrom(
			this.apollo.query<{ retrieveToy: Toy | null }>({
				query: gql`
					query RetrieveToy($uuid: String!) {
						retrieveToy(uuid: $uuid) {
							${toyFields}
							bought
							chatUuid
							order {
								name
								email
								phone
								line1
								line2
								postalCode
								city
								state
								country
								createdAt
							}
						}
					}
				`,
				variables: { uuid },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.retrieveToy ?? null
	}

	/** Creates a toy for the logged in user */
	async createToy(params: {
		title: string
		description?: string
		price: number
		/** Needed if the profile has no address yet, it is saved to the profile */
		address?: Address
		/** Only admins can choose another category than NORMAL */
		category?: ToyCategory
	}): Promise<Toy | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ createToy: Toy }>({
				mutation: gql`
					mutation CreateToy(
						$title: String!
						$description: String
						$price: Int!
						$address: AddressInput
						$category: ToyCategory
					) {
						createToy(
							title: $title
							description: $description
							price: $price
							address: $address
							category: $category
						) {
							${toyFields}
						}
					}
				`,
				variables: params
			})
		)

		return result.data?.createToy ?? null
	}

	/** Updates a toy of the logged in user that has not been sold yet */
	async updateToy(params: {
		uuid: string
		title: string
		description?: string
		price: number
	}): Promise<Toy | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ updateToy: Toy }>({
				mutation: gql`
					mutation UpdateToy(
						$uuid: String!
						$title: String!
						$description: String
						$price: Int!
					) {
						updateToy(
							uuid: $uuid
							title: $title
							description: $description
							price: $price
						) {
							${toyFields}
						}
					}
				`,
				variables: params
			})
		)

		return result.data?.updateToy ?? null
	}

	/** Changes the category of any toy, only for admins */
	async updateToyCategory(
		uuid: string,
		category: ToyCategory
	): Promise<Toy | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ updateToyCategory: Toy }>({
				mutation: gql`
					mutation UpdateToyCategory(
						$uuid: String!
						$category: ToyCategory!
					) {
						updateToyCategory(uuid: $uuid, category: $category) {
							${toyFields}
						}
					}
				`,
				variables: { uuid, category }
			})
		)

		return result.data?.updateToyCategory ?? null
	}

	/** Deletes a toy of the logged in user that has not been sold yet */
	async deleteToy(uuid: string): Promise<void> {
		await firstValueFrom(
			this.apollo.mutate<{ deleteToy: boolean }>({
				mutation: gql`
					mutation DeleteToy($uuid: String!) {
						deleteToy(uuid: $uuid)
					}
				`,
				variables: { uuid }
			})
		)
	}

	/** Creates the Stripe checkout session for paying a drawing and returns its url */
	async createDrawingCheckoutSession(params: {
		uuid: string
		productName: string
		successUrl: string
		cancelUrl: string
	}): Promise<string> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ createDrawingCheckoutSession: { url: string } }>({
				mutation: gql`
					mutation CreateDrawingCheckoutSession(
						$uuid: String!
						$productName: String
						$successUrl: String!
						$cancelUrl: String!
					) {
						createDrawingCheckoutSession(
							uuid: $uuid
							productName: $productName
							successUrl: $successUrl
							cancelUrl: $cancelUrl
						) {
							url
						}
					}
				`,
				variables: params
			})
		)

		const url = result.data?.createDrawingCheckoutSession?.url
		if (!url) throw new Error("No checkout url returned")

		return url
	}

	/** Creates the Stripe checkout session for buying a toy and returns its url */
	async createToyCheckoutSession(params: {
		uuid: string
		successUrl: string
		cancelUrl: string
	}): Promise<string> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ createToyCheckoutSession: { url: string } }>({
				mutation: gql`
					mutation CreateToyCheckoutSession(
						$uuid: String!
						$successUrl: String!
						$cancelUrl: String!
					) {
						createToyCheckoutSession(
							uuid: $uuid
							successUrl: $successUrl
							cancelUrl: $cancelUrl
						) {
							url
						}
					}
				`,
				variables: params
			})
		)

		const url = result.data?.createToyCheckoutSession?.url
		if (!url) throw new Error("No checkout url returned")

		return url
	}

	/** Lists the upcoming events within the radius in km (default 50) around the position */
	async listEvents(position: Position, radius?: number): Promise<KidsEvent[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listEvents: KidsEvent[] }>({
				query: gql`
					query ListEvents($latitude: Float!, $longitude: Float!, $radius: Float) {
						listEvents(latitude: $latitude, longitude: $longitude, radius: $radius) {
							${eventFields}
						}
					}
				`,
				variables: { ...position, radius },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listEvents ?? []
	}

	/** Lists all events including the past ones, only for admins */
	async listAllEvents(): Promise<KidsEvent[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listAllEvents: KidsEvent[] }>({
				query: gql`
					query ListAllEvents {
						listAllEvents {
							${eventFields}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listAllEvents ?? []
	}

	/** Creates an event, only for admins */
	async createEvent(input: KidsEventInput): Promise<KidsEvent | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ createEvent: KidsEvent }>({
				mutation: gql`
					mutation CreateEvent($input: EventInput!) {
						createEvent(input: $input) {
							${eventFields}
						}
					}
				`,
				variables: { input }
			})
		)

		return result.data?.createEvent ?? null
	}

	/** Updates an event, only for admins */
	async updateEvent(
		uuid: string,
		input: KidsEventInput
	): Promise<KidsEvent | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ updateEvent: KidsEvent }>({
				mutation: gql`
					mutation UpdateEvent($uuid: String!, $input: EventInput!) {
						updateEvent(uuid: $uuid, input: $input) {
							${eventFields}
						}
					}
				`,
				variables: { uuid, input }
			})
		)

		return result.data?.updateEvent ?? null
	}

	/** Deletes an event, only for admins */
	async deleteEvent(uuid: string): Promise<void> {
		await firstValueFrom(
			this.apollo.mutate<{ deleteEvent: boolean }>({
				mutation: gql`
					mutation DeleteEvent($uuid: String!) {
						deleteEvent(uuid: $uuid)
					}
				`,
				variables: { uuid }
			})
		)
	}

	/** Lists the published videos, the newest first, optionally only of one category */
	async listVideos(category?: VideoCategory): Promise<Video[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listVideos: Video[] }>({
				query: gql`
					query ListVideos($category: VideoCategory) {
						listVideos(category: $category) {
							${videoFields}
						}
					}
				`,
				variables: { category },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listVideos ?? []
	}

	/** Retrieves a published video, admins also get the drafts */
	async retrieveVideo(uuid: string): Promise<Video | null> {
		const result = await firstValueFrom(
			this.apollo.query<{ retrieveVideo: Video | null }>({
				query: gql`
					query RetrieveVideo($uuid: String!) {
						retrieveVideo(uuid: $uuid) {
							${videoFields}
						}
					}
				`,
				variables: { uuid },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.retrieveVideo ?? null
	}

	/** Lists all videos including the drafts, only for admins */
	async listAllVideos(): Promise<Video[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listAllVideos: Video[] }>({
				query: gql`
					query ListAllVideos {
						listAllVideos {
							${videoFields}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listAllVideos ?? []
	}

	/** Creates a video without a file, only for admins */
	async createVideo(input: VideoInput): Promise<Video | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ createVideo: Video }>({
				mutation: gql`
					mutation CreateVideo($input: VideoInput!) {
						createVideo(input: $input) {
							${videoFields}
						}
					}
				`,
				variables: { input }
			})
		)

		return result.data?.createVideo ?? null
	}

	/** Updates a video, only for admins */
	async updateVideo(uuid: string, input: VideoInput): Promise<Video | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ updateVideo: Video }>({
				mutation: gql`
					mutation UpdateVideo($uuid: String!, $input: VideoInput!) {
						updateVideo(uuid: $uuid, input: $input) {
							${videoFields}
						}
					}
				`,
				variables: { uuid, input }
			})
		)

		return result.data?.updateVideo ?? null
	}

	/** Deletes a video with its files, only for admins */
	async deleteVideo(uuid: string): Promise<void> {
		await firstValueFrom(
			this.apollo.mutate<{ deleteVideo: boolean }>({
				mutation: gql`
					mutation DeleteVideo($uuid: String!) {
						deleteVideo(uuid: $uuid)
					}
				`,
				variables: { uuid }
			})
		)
	}

	/**
	 * Uploads the file of a video and replaces the previous one, only for admins.
	 * onProgress gets the uploaded share between 0 and 1.
	 */
	async uploadVideoFile(
		uuid: string,
		file: File,
		onProgress?: (progress: number) => void
	): Promise<{ uuid: string; url: string }> {
		return await firstValueFrom(
			this.http
				.put<{ uuid: string; url: string }>(
					`${environment.tripletoyApiUrl}/videos/${uuid}/file`,
					file,
					{
						headers: {
							"Content-Type": file.type,
							Authorization: Dav.accessToken ?? ""
						},
						reportProgress: true,
						observe: "events"
					}
				)
				.pipe(
					tap(event => {
						if (event.type == HttpEventType.UploadProgress && event.total)
							onProgress?.(event.loaded / event.total)
					}),
					filter(event => event.type == HttpEventType.Response),
					map(event => event.body)
				)
		)
	}

	/** Uploads the thumbnail of a video and replaces the previous one, only for admins */
	async uploadVideoThumbnail(
		uuid: string,
		image: Blob
	): Promise<{ uuid: string; thumbnailUrl: string }> {
		return await firstValueFrom(
			this.http.put<{ uuid: string; thumbnailUrl: string }>(
				`${environment.tripletoyApiUrl}/videos/${uuid}/thumbnail`,
				image,
				{
					headers: {
						"Content-Type": image.type,
						Authorization: Dav.accessToken ?? ""
					}
				}
			)
		)
	}

	/** Retrieves the profile of the logged in user */
	async retrieveMyProfile(): Promise<Profile> {
		const result = await firstValueFrom(
			this.apollo.query<{ retrieveMyProfile: Profile }>({
				query: gql`
					query RetrieveMyProfile {
						retrieveMyProfile {
							age
							birthDate
							description
							phone
							isAdmin
							address {
								name
								line1
								line2
								postalCode
								city
								country
							}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return (
			result.data?.retrieveMyProfile ?? {
				isAdmin: false,
				age: null,
				birthDate: null,
				description: null,
				phone: null,
				address: {
					name: null,
					line1: null,
					line2: null,
					postalCode: null,
					city: null,
					country: null
				}
			}
		)
	}

	/** Saves the profile of the logged in user, empty values are cleared */
	async updateMyProfile(params: {
		birthDate: string | null
		description: string | null
		phone: string | null
		address: Address
	}): Promise<Profile | null> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ updateMyProfile: Profile }>({
				mutation: gql`
					mutation UpdateMyProfile(
						$birthDate: String
						$description: String
						$phone: String
						$address: AddressInput
					) {
						updateMyProfile(
							birthDate: $birthDate
							description: $description
							phone: $phone
							address: $address
						) {
							age
							description
						}
					}
				`,
				variables: params
			})
		)

		return result.data?.updateMyProfile ?? null
	}

	/** Uploads a photo to a toy of the logged in user */
	async uploadToyPhoto(toyUuid: string, file: File): Promise<ToyPhoto> {
		return await firstValueFrom(
			this.http.post<ToyPhoto>(
				`${environment.tripletoyApiUrl}/toys/${toyUuid}/photos`,
				file,
				{
					headers: {
						"Content-Type": file.type,
						Authorization: Dav.accessToken ?? ""
					}
				}
			)
		)
	}

	/** Deletes a photo of a toy of the logged in user */
	async deleteToyPhoto(toyUuid: string, photoUuid: string): Promise<void> {
		await firstValueFrom(
			this.http.delete(
				`${environment.tripletoyApiUrl}/toys/${toyUuid}/photos/${photoUuid}`,
				{ headers: { Authorization: Dav.accessToken ?? "" } }
			)
		)
	}

	/** Changes the order of the photos of a toy, photoUuids must contain every photo of the toy */
	async updateToyPhotoOrder(
		toyUuid: string,
		photoUuids: string[]
	): Promise<void> {
		await firstValueFrom(
			this.http.put(
				`${environment.tripletoyApiUrl}/toys/${toyUuid}/photos/order`,
				{ photos: photoUuids },
				{ headers: { Authorization: Dav.accessToken ?? "" } }
			)
		)
	}

	/** Lists the chats of the logged in user, the chat with the latest message first */
	async listMyChats(): Promise<Chat[]> {
		const result = await firstValueFrom(
			this.apollo.query<{ listMyChats: Chat[] }>({
				query: gql`
					query ListMyChats {
						listMyChats {
							${chatFields}
						}
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listMyChats ?? []
	}

	/** Retrieves a chat of the logged in user including the toys they bought from each other */
	async retrieveChat(uuid: string): Promise<Chat | null> {
		const result = await firstValueFrom(
			this.apollo.query<{ retrieveChat: Chat | null }>({
				query: gql`
					query RetrieveChat($uuid: String!) {
						retrieveChat(uuid: $uuid) {
							${chatFields}
							toys {
								${toyFields}
							}
						}
					}
				`,
				variables: { uuid },
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.retrieveChat ?? null
	}

	/**
	 * Lists the messages of a chat, the oldest first. Without before and after the latest
	 * messages are returned, with before the older ones and with after the newer ones.
	 */
	async listChatMessages(params: {
		chatUuid: string
		limit?: number
		before?: string
		after?: string
	}): Promise<ChatMessageList> {
		const result = await firstValueFrom(
			this.apollo.query<{ listChatMessages: ChatMessageList }>({
				query: gql`
					query ListChatMessages(
						$chatUuid: String!
						$limit: Int
						$before: String
						$after: String
					) {
						listChatMessages(
							chatUuid: $chatUuid
							limit: $limit
							before: $before
							after: $after
						) {
							hasMore
							items {
								${chatMessageFields}
							}
						}
					}
				`,
				variables: params,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.listChatMessages ?? { hasMore: false, items: [] }
	}

	/** Counts the chats with messages the logged in user has not read yet */
	async retrieveMyUnreadChatsCount(): Promise<number> {
		const result = await firstValueFrom(
			this.apollo.query<{ retrieveMyUnreadChatsCount: number }>({
				query: gql`
					query RetrieveMyUnreadChatsCount {
						retrieveMyUnreadChatsCount
					}
				`,
				fetchPolicy: "no-cache"
			})
		)

		return result.data?.retrieveMyUnreadChatsCount ?? 0
	}

	async sendChatMessage(chatUuid: string, text: string): Promise<ChatMessage> {
		const result = await firstValueFrom(
			this.apollo.mutate<{ sendChatMessage: ChatMessage }>({
				mutation: gql`
					mutation SendChatMessage($chatUuid: String!, $text: String!) {
						sendChatMessage(chatUuid: $chatUuid, text: $text) {
							${chatMessageFields}
						}
					}
				`,
				variables: { chatUuid, text }
			})
		)

		const message = result.data?.sendChatMessage
		if (message == null) throw new Error("No message returned")

		return message
	}

	/** Saves that the logged in user has read all messages of the chat */
	async markChatAsRead(chatUuid: string): Promise<void> {
		await firstValueFrom(
			this.apollo.mutate<{ markChatAsRead: { uuid: string } }>({
				mutation: gql`
					mutation MarkChatAsRead($chatUuid: String!) {
						markChatAsRead(chatUuid: $chatUuid) {
							uuid
						}
					}
				`,
				variables: { chatUuid }
			})
		)
	}
}
