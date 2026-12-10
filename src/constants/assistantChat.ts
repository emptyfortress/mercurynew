import type { AssistantChatMessage } from '@/types/assistantChat'

export const BUSINESS_TRIP_CHAT: readonly AssistantChatMessage[] = [
	{
		id: 'business-trips-request',
		role: 'user',
		text: 'Собери приложение для подачи и согласования заявок на командировку.',
		sentAt: Date.UTC(2026, 11, 9, 11, 41),
	},
	{
		id: 'business-trips-reply',
		role: 'assistant',
		text: 'Кто согласует заявку и нужно ли учитывать расходы после поездки?',
		sentAt: Date.UTC(2026, 11, 9, 11, 42),
	},
	{
		id: 'business-trips-details',
		role: 'user',
		text: 'Согласовываем с руководителем и бухгалтером, расходы учитываем.',
		sentAt: Date.UTC(2026, 11, 9, 11, 44),
	},
]
