import type { AssistantChatMessage } from '@/types/assistantChat'

export const BUSINESS_TRIP_CHAT: readonly AssistantChatMessage[] = [
	{
		id: 'business-trips-request',
		role: 'user',
		text: 'Собери приложение для подачи и согласования заявок на командировку.',
	},
	{
		id: 'business-trips-reply',
		role: 'assistant',
		text: 'Кто согласует заявку и нужно ли учитывать расходы после поездки?',
	},
	{
		id: 'business-trips-details',
		role: 'user',
		text: 'Согласовываем с руководителем и бухгалтером, расходы учитываем.',
	},
]
