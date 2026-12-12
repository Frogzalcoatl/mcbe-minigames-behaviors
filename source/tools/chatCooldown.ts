import {
	type ChatSendBeforeEvent,
	type Player,
	type PlayerLeaveAfterEvent,
	system,
	world,
} from "@minecraft/server";
import { EventSignal } from "./shared/eventSignal";

export interface ChatCooldownRejectEvent {
	readonly message: string;
	readonly sender: Player;
	ticksRemaining: number;
}

export interface ChatCooldownAcceptEvent {
	// Set to true to suppress vanilla minecraft chat messages
	cancelVanillaEvent: boolean;
	readonly message: string;
	readonly sender: Player;
}

export class ChatCooldownManager {
	public cooldownTicks: number;
	public readonly onChatAccept: EventSignal<ChatCooldownAcceptEvent>; // restricted execution
	public readonly onChatReject: EventSignal<ChatCooldownRejectEvent>; // restricted execution
	public isBypassed: ((player: Player) => boolean) | null;
	private readonly _timestamps: Map<string, number>;
	private _isInitialized: boolean;

	public constructor(cooldownTicks: number) {
		this.cooldownTicks = cooldownTicks;
		this.onChatAccept = new EventSignal();
		this.onChatReject = new EventSignal();
		this.isBypassed = null;
		this._timestamps = new Map();
		this._isInitialized = false;
	}

	private chatSend = (event: ChatSendBeforeEvent): void => {
		if (event.cancel) {
			// In case event was already cancelled by another callback for whatever reason
			return;
		}
		const bypassed: boolean =
			this.cooldownTicks <= 0 || (this.isBypassed?.(event.sender) ?? false);
		const currentTick = system.currentTick;
		const senderId: string = event.sender.id;
		if (!bypassed) {
			const timestamp: number | undefined = this._timestamps.get(senderId);
			if (timestamp !== undefined && timestamp + this.cooldownTicks > currentTick) {
				event.cancel = true;
				this.onChatReject.triggerEvent({
					message: event.message,
					sender: event.sender,
					ticksRemaining: timestamp + this.cooldownTicks - currentTick,
				});
				return;
			}
		}
		const acceptEvent: ChatCooldownAcceptEvent = {
			cancelVanillaEvent: false,
			message: event.message,
			sender: event.sender,
		};
		this.onChatAccept.triggerEvent(acceptEvent);
		if (acceptEvent.cancelVanillaEvent) {
			event.cancel = true;
		}
		if (!bypassed) {
			this._timestamps.set(senderId, currentTick);
		}
	};

	private playerLeave = (event: PlayerLeaveAfterEvent): void => {
		this._timestamps.delete(event.playerId);
	};

	public init(): void {
		if (!this._isInitialized) {
			world.beforeEvents.chatSend.subscribe(this.chatSend);
			world.afterEvents.playerLeave.subscribe(this.playerLeave);
			this._isInitialized = true;
		}
	}

	public shutdown(): void {
		if (this._isInitialized) {
			world.beforeEvents.chatSend.unsubscribe(this.chatSend);
			world.afterEvents.playerLeave.unsubscribe(this.playerLeave);
			this._timestamps.clear();
			this._isInitialized = false;
		}
	}
}
