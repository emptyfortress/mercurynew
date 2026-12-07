import {
	mdiArchiveOutline,
	mdiCloudCheckOutline,
	mdiCloudClockOutline,
	mdiCreationOutline,
	mdiFileDocumentEditOutline,
} from '@quasar/extras/mdi-v7'

export const GENERATION_STATUS = 4

const APP_PUBLICATION_STATUSES = [
	{ code: 0, label: 'Черновик', icon: mdiFileDocumentEditOutline },
	{ code: GENERATION_STATUS, label: 'Генерация', icon: mdiCreationOutline },
	{ code: 1, label: 'Ожидает публикации', icon: mdiCloudClockOutline },
	{ code: 2, label: 'Опубликовано', icon: mdiCloudCheckOutline },
	{ code: 3, label: 'Архив', icon: mdiArchiveOutline },
]

export function getAppPublicationStatus(code: number) {
	return APP_PUBLICATION_STATUSES.find((status) => status.code === code)
}

export function getAppPublicationStatusLabel(code: number) {
	return getAppPublicationStatus(code)?.label
}
