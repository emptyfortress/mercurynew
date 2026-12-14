export type AssistantChatMessage = {
	id: string
	role: 'user' | 'assistant'
	text: string
	sentAt?: number
	contextId?: string
	contextIds?: string[]
}
